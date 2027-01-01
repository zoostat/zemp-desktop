//! A text of Zeff read into its calls (release 0.1, step 14a; `docs/design/boxes.md`, "A line
//! read into a box and written back").
//!
//! A box reads its settings from a line of Zeff and writes them back to it, and a call read
//! and written back unchanged must leave the script as it was, byte for byte. So the line is
//! read by the engine's own parser, the one every run and every check reads it by, and the
//! app keeps no grammar of its own that could read a line otherwise than the engine does.
//! What is given is every call of the text by its places: the statement it stands in and the
//! name that statement binds, what the call is made on, its function, and each argument with
//! its kind and its name. The page cuts the text at those places and keeps every piece.
//!
//! A place is counted in the units of UTF-16, from nought, as the page counts in a text; the
//! engine counts in bytes of UTF-8.

use crate::asked;
use serde_json::{Value, json};
use zeff_syntax::ast::{
    Arg, ArmBody, BinaryOp, Block, Else, Expr, ExprKind, ForLoop, FormulaOp, Item, ModelLine,
    RecordField, Stmt, StmtKind, UnaryOp,
};

/// The places of a text in the units of UTF-16, by their places in bytes.
struct Places {
    /// For each byte of the text and the end of it, the units before it.
    units: Vec<u32>,
}

impl Places {
    fn of(text: &str) -> Places {
        let mut units = Vec::with_capacity(text.len() + 1);
        let mut before = 0u32;
        for character in text.chars() {
            for _ in 0..character.len_utf8() {
                units.push(before);
            }
            before += character.len_utf16() as u32;
        }
        units.push(before);
        Places { units }
    }

    /// The place of a byte; one past the end of the text is the end.
    fn at(&self, byte: usize) -> u32 {
        self.units[byte.min(self.units.len() - 1)]
    }

    /// The byte a place is at: the first that has so many units before it. `None` for a
    /// place past the end of the text.
    fn byte(&self, place: u64) -> Option<usize> {
        self.units
            .iter()
            .position(|before| u64::from(*before) == place)
    }
}

/// What is gathered of a text.
struct Read<'a> {
    text: &'a str,
    places: Places,
    calls: Vec<Value>,
}

impl Read<'_> {
    fn span(&self, start: usize, end: usize) -> Value {
        json!({ "from": self.places.at(start), "to": self.places.at(end) })
    }

    /// Where `..` begins before what is spread, which begins at `value`: the tree keeps the
    /// place of the value alone. Nothing but spaces stands between the two.
    fn spread_from(&self, value: usize) -> usize {
        let before = self.text[..value.min(self.text.len())].trim_end();
        if before.ends_with("..") {
            before.len() - 2
        } else {
            value
        }
    }

    /// The terms of a sum, in order: what stands between its `+` and `-` signs, each with
    /// whether a `-` stands before it. What stands in brackets is one term.
    fn terms(&self, expr: &Expr, minus: bool, found: &mut Vec<Value>) {
        match &expr.kind {
            ExprKind::Binary {
                op: op @ (BinaryOp::Add | BinaryOp::Sub),
                lhs,
                rhs,
            } => {
                self.terms(lhs, minus, found);
                self.terms(rhs, *op == BinaryOp::Sub, found);
            }
            _ => found.push(json!({
                "from": self.places.at(expr.span.start),
                "to": self.places.at(expr.span.end),
                "minus": minus,
            })),
        }
    }

    /// What a value is written as, as far as a control of a box reads it into its parts: a
    /// name, a number, a text, `true` or `false`, a list with its items, a formula with the
    /// terms of its two sides, a sum with its terms; anything else is `other`, and a box
    /// shows it as it is written.
    fn shape(&self, expr: &Expr) -> Value {
        match &expr.kind {
            ExprKind::Name(path) if path.segments.len() == 1 => {
                json!({ "kind": "name", "name": path.segments[0].text })
            }
            ExprKind::Int(_) | ExprKind::Float(_) => json!({ "kind": "number" }),
            ExprKind::Unary {
                op: UnaryOp::Neg,
                operand,
            } if matches!(operand.kind, ExprKind::Int(_) | ExprKind::Float(_)) => {
                json!({ "kind": "number" })
            }
            ExprKind::Str(_) => json!({ "kind": "text" }),
            ExprKind::Bool(value) => json!({ "kind": "bool", "value": value }),
            ExprKind::List(items) => {
                let items: Vec<Value> = items
                    .iter()
                    .map(|item| {
                        json!({
                            "from": self.places.at(item.span.start),
                            "to": self.places.at(item.span.end),
                            "shape": self.shape(item),
                        })
                    })
                    .collect();
                json!({ "kind": "list", "items": items })
            }
            ExprKind::Formula {
                op: FormulaOp::Tilde,
                lhs,
                rhs,
            } => {
                let mut left = Vec::new();
                if let Some(lhs) = lhs {
                    self.terms(lhs, false, &mut left);
                }
                let mut right = Vec::new();
                self.terms(rhs, false, &mut right);
                json!({ "kind": "formula", "left": left, "right": right })
            }
            ExprKind::Binary {
                op: BinaryOp::Add | BinaryOp::Sub,
                ..
            } => {
                let mut terms = Vec::new();
                self.terms(expr, false, &mut terms);
                json!({ "kind": "sum", "terms": terms })
            }
            _ => json!({ "kind": "other" }),
        }
    }

    fn arguments(&self, args: &[Arg]) -> Vec<Value> {
        args.iter()
            .map(|arg| {
                let (kind, name, from, value) = match arg {
                    Arg::Positional(value) => ("place", None, value.span.start, value),
                    Arg::Named { name, value } => ("option", Some(name), name.span.start, value),
                    Arg::Define { name, value } => {
                        ("definition", Some(name), name.span.start, value)
                    }
                    Arg::Spread(value) => {
                        ("spread", None, self.spread_from(value.span.start), value)
                    }
                };
                json!({
                    "kind": kind,
                    "name": name.map(|name| name.text.as_str()),
                    "from": self.places.at(from),
                    "to": self.places.at(value.span.end),
                    "valueFrom": self.places.at(value.span.start),
                    "valueTo": self.places.at(value.span.end),
                    "shape": self.shape(value),
                })
            })
            .collect()
    }

    fn block(&mut self, block: &Block, statement: Option<usize>) {
        for one in &block.statements {
            self.statement(one, statement);
        }
    }

    fn for_loop(&mut self, looped: &ForLoop, statement: Option<usize>) {
        self.expr(&looped.iter, statement);
        self.block(&looped.body, statement);
    }

    fn statement(&mut self, one: &Stmt, statement: Option<usize>) {
        match &one.kind {
            StmtKind::Let { value, .. } | StmtKind::Expr(value) => self.expr(value, statement),
            StmtKind::For(looped) => self.for_loop(looped, statement),
            StmtKind::Return(value) => {
                if let Some(value) = value {
                    self.expr(value, statement);
                }
            }
            StmtKind::Break | StmtKind::Continue => {}
        }
    }

    fn args(&mut self, args: &[Arg], statement: Option<usize>) {
        for arg in args {
            match arg {
                Arg::Positional(value)
                | Arg::Named { value, .. }
                | Arg::Define { value, .. }
                | Arg::Spread(value) => self.expr(value, statement),
            }
        }
    }

    /// Every call in an expression, the outer before those inside it.
    fn expr(&mut self, expr: &Expr, statement: Option<usize>) {
        match &expr.kind {
            ExprKind::Int(_)
            | ExprKind::Float(_)
            | ExprKind::Str(_)
            | ExprKind::Bool(_)
            | ExprKind::Na
            | ExprKind::Inf
            | ExprKind::Name(_)
            | ExprKind::Dot
            | ExprKind::Dag(_) => {}
            ExprKind::Call { callee, args } => {
                let name = callee.segments.last().map_or("", |last| last.text.as_str());
                self.calls.push(json!({
                    "statement": statement,
                    "from": self.places.at(expr.span.start),
                    "to": self.places.at(expr.span.end),
                    "receiver": null,
                    "name": name,
                    "written": self.span(callee.span.start, callee.span.end),
                    "args": self.arguments(args),
                }));
                self.args(args, statement);
            }
            ExprKind::Method {
                receiver,
                name,
                args,
            } => {
                let last = name.segments.last().map_or("", |last| last.text.as_str());
                self.calls.push(json!({
                    "statement": statement,
                    "from": self.places.at(expr.span.start),
                    "to": self.places.at(expr.span.end),
                    "receiver": {
                        "from": self.places.at(receiver.span.start),
                        "to": self.places.at(receiver.span.end),
                        "shape": self.shape(receiver),
                    },
                    "name": last,
                    "written": self.span(name.span.start, name.span.end),
                    "args": self.arguments(args),
                }));
                self.expr(receiver, statement);
                self.args(args, statement);
            }
            ExprKind::Field { receiver, .. } => self.expr(receiver, statement),
            ExprKind::Index { receiver, index } => {
                self.expr(receiver, statement);
                self.expr(index, statement);
            }
            ExprKind::Unary { operand, .. } | ExprKind::As { operand, .. } => {
                self.expr(operand, statement);
            }
            ExprKind::Binary { lhs, rhs, .. } => {
                self.expr(lhs, statement);
                self.expr(rhs, statement);
            }
            ExprKind::Formula { lhs, rhs, .. } => {
                if let Some(lhs) = lhs {
                    self.expr(lhs, statement);
                }
                self.expr(rhs, statement);
            }
            ExprKind::Paren(inner) => self.expr(inner, statement),
            ExprKind::List(items) => {
                for item in items {
                    self.expr(item, statement);
                }
            }
            ExprKind::Mapping(pairs) => {
                for (key, value) in pairs {
                    self.expr(key, statement);
                    self.expr(value, statement);
                }
            }
            ExprKind::Record(fields) => {
                for field in fields {
                    match field {
                        RecordField::Named { value, .. } | RecordField::Spread(value) => {
                            self.expr(value, statement);
                        }
                    }
                }
            }
            ExprKind::ListFor(looped) => self.for_loop(looped, statement),
            ExprKind::If {
                cond,
                then,
                otherwise,
            } => {
                self.expr(cond, statement);
                self.block(then, statement);
                match otherwise.as_deref() {
                    Some(Else::If(next)) => self.expr(next, statement),
                    Some(Else::Block(block)) => self.block(block, statement),
                    None => {}
                }
            }
            ExprKind::Case { arms } => {
                for arm in arms {
                    if let Some(pattern) = &arm.pattern {
                        self.expr(pattern, statement);
                    }
                    match &arm.body {
                        ArmBody::Expr(body) => self.expr(body, statement),
                        ArmBody::Block(block) => self.block(block, statement),
                    }
                }
            }
            ExprKind::Model(lines) => {
                for line in lines {
                    match line {
                        ModelLine::Formula(value) | ModelLine::Define { value, .. } => {
                            self.expr(value, statement);
                        }
                    }
                }
            }
            ExprKind::FnLiteral { body, .. } => self.expr(body, statement),
        }
    }
}

/// The calls of `text`, as a message of type `calls`:
///
/// - `statements`: the statements of the script's top level in order, each with its place
///   (`from`, `to`), the name a `let` binds with the place of the name (`binds`), else null,
///   and the place of what it binds or of the expression it is (`value`), else null;
/// - `calls`: every call, the outer before those inside it, each with the statement it
///   stands in by its place in `statements` (null inside the definition of a function), its
///   own place, the place of what it is called on (`receiver`; null for a function written
///   before its values), its function's `name` and the place where the name is `written`
///   (which holds a module's name too, `functions::tidy`), and its `args` in order, each with
///   its `kind` (`place`, `option`, `definition` or `spread`), its `name` where it is
///   written with one, its place, the place of its value, and the value's `shape` (see
///   `Read::shape`), which what a call is made on has too;
/// - `faults`: how many errors the engine found in reading the text. What follows an error
///   may not be among the statements.
pub fn calls(text: &str) -> String {
    reading(text).to_string()
}

/// The calls of a text in which a question mark was typed at a place, inside a call
/// (step 16a; `asked`): the message `calls` gives of the text without the mark, with one
/// member more, `asked`, which says what was done to the text given, in its places:
///
/// - `found`: whether a question mark of the language stands at the place, inside round or
///   square brackets. Where none does, the calls are those of the text as it was given, and
///   `asked` has no other member;
/// - `text`: the text that was read, without the mark;
/// - `removed`: what was taken out, from where to where;
/// - `closed`: the closing brackets added (`with`) and where they were put (`at`), else null;
/// - `argument`: the option whose value the mark stood for, else null.
pub fn asked(text: &str, at: u64) -> String {
    let places = Places::of(text);
    let mended = places.byte(at).and_then(|byte| asked::mended(text, byte));
    let Some(mended) = mended else {
        let mut given = reading(text);
        given["asked"] = json!({ "found": false });
        return given.to_string();
    };
    let mut given = reading(&mended.text);
    given["asked"] = json!({
        "found": true,
        "text": mended.text,
        "removed": { "from": places.at(mended.removed.0), "to": places.at(mended.removed.1) },
        "closed": mended.closed.map(|(put, with)| json!({ "at": places.at(put), "with": with })),
        "argument": mended.argument,
    });
    given.to_string()
}

fn reading(text: &str) -> Value {
    let parsed = zeff_syntax::parse("scripts/main.zeff", text);
    let mut read = Read {
        text,
        places: Places::of(text),
        calls: Vec::new(),
    };
    let mut statements: Vec<Value> = Vec::new();
    for item in &parsed.script.items {
        match item {
            Item::Use(_) => {}
            Item::Fn(function) => {
                for param in &function.params {
                    if let Some(default) = &param.default {
                        read.expr(default, None);
                    }
                }
                read.block(&function.body, None);
            }
            Item::Statement(one) => {
                let at = statements.len();
                let (binds, value) = match &one.kind {
                    StmtKind::Let { name, value } => (
                        json!({
                            "name": name.text,
                            "from": read.places.at(name.span.start),
                            "to": read.places.at(name.span.end),
                        }),
                        read.span(value.span.start, value.span.end),
                    ),
                    StmtKind::Expr(value) => {
                        (Value::Null, read.span(value.span.start, value.span.end))
                    }
                    _ => (Value::Null, Value::Null),
                };
                statements.push(json!({
                    "from": read.places.at(one.span.start),
                    "to": read.places.at(one.span.end),
                    "binds": binds,
                    "value": value,
                }));
                read.statement(one, Some(at));
            }
        }
    }
    let faults = parsed
        .diagnostics
        .iter()
        .filter(|one| one.severity.word() == "error")
        .count();
    json!({
        "type": "calls",
        "statements": statements,
        "calls": read.calls,
        "faults": faults,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The text between two places of a message, in the units of UTF-16.
    fn cut(text: &str, place: &Value) -> String {
        let units: Vec<u16> = text.encode_utf16().collect();
        let from = place["from"].as_u64().unwrap() as usize;
        let to = place["to"].as_u64().unwrap() as usize;
        String::from_utf16(&units[from..to]).unwrap()
    }

    fn read(text: &str) -> Value {
        serde_json::from_str(&calls(text)).unwrap()
    }

    #[test]
    fn a_question_mark_typed_in_a_call_is_taken_out_and_said_in_the_pages_places() {
        // Two characters before the call that are two units each in the page and four bytes
        // here, and one that is one unit and two bytes.
        let text = "// \u{1F600}\u{1F600} é\nlet m2 = staff.reg(pay ~ age, se: ?\nm2\n";
        let at = text
            .encode_utf16()
            .position(|unit| unit == u16::from(b'?'))
            .unwrap();
        let said: Value = serde_json::from_str(&asked(text, at as u64)).unwrap();
        let mended = "// \u{1F600}\u{1F600} é\nlet m2 = staff.reg(pay ~ age)\nm2\n";
        assert_eq!(said["type"], "calls");
        assert_eq!(said["faults"], 0);
        assert_eq!(said["asked"]["found"], true);
        assert_eq!(said["asked"]["text"], mended);
        assert_eq!(said["asked"]["argument"], "se");
        // What was taken out and what was added, cut from the text given by the page's units.
        assert_eq!(cut(text, &said["asked"]["removed"]), ", se: ?");
        assert_eq!(said["asked"]["removed"]["to"], at as u64 + 1);
        assert_eq!(
            said["asked"]["closed"],
            json!({ "at": at as u64 + 1, "with": ")" })
        );
        // The calls are those of the text without the mark, to the letter.
        let mut whole = read(mended);
        whole["asked"] = said["asked"].clone();
        assert_eq!(said, whole);
        assert_eq!(cut(mended, &said["calls"][0]), "staff.reg(pay ~ age)");

        // No mark of the language at the place: the text is read as it was given.
        for (text, at) in [
            ("f(\"?\")\n", 3),
            ("f(a, ?)\n", 0),
            ("f(a, ?)\n", 400),
            ("?su\n", 0),
        ] {
            let said: Value = serde_json::from_str(&asked(text, at)).unwrap();
            assert_eq!(said["asked"], json!({ "found": false }), "{text}");
            let mut whole = read(text);
            whole["asked"] = json!({ "found": false });
            assert_eq!(said, whole, "{text}");
        }
    }

    #[test]
    fn a_statement_is_read_into_what_it_binds_what_is_called_on_the_function_and_each_argument() {
        let text = "let m2 = staff.reg(productivity ~ training + tenure, se: robust, level: 0.9)\n";
        let said = read(text);
        assert_eq!(said["type"], "calls");
        assert_eq!(said["faults"], 0);
        let statement = &said["statements"][0];
        assert_eq!(cut(text, statement), text.trim_end());
        assert_eq!(statement["binds"]["name"], "m2");
        assert_eq!(cut(text, &statement["binds"]), "m2");
        assert_eq!(
            cut(text, &statement["value"]),
            "staff.reg(productivity ~ training + tenure, se: robust, level: 0.9)"
        );
        let call = &said["calls"][0];
        assert_eq!(call["statement"], 0);
        assert_eq!(call["name"], "reg");
        assert_eq!(cut(text, &call["written"]), "reg");
        assert_eq!(cut(text, &call["receiver"]), "staff");
        assert_eq!(cut(text, call), cut(text, &statement["value"]));
        let args: Vec<(String, Value, String, String)> = call["args"]
            .as_array()
            .unwrap()
            .iter()
            .map(|arg| {
                (
                    arg["kind"].as_str().unwrap().to_string(),
                    arg["name"].clone(),
                    cut(text, arg),
                    cut(
                        text,
                        &json!({"from": arg["valueFrom"], "to": arg["valueTo"]}),
                    ),
                )
            })
            .collect();
        assert_eq!(
            args,
            [
                (
                    "place".to_string(),
                    Value::Null,
                    "productivity ~ training + tenure".to_string(),
                    "productivity ~ training + tenure".to_string()
                ),
                (
                    "option".to_string(),
                    json!("se"),
                    "se: robust".to_string(),
                    "robust".to_string()
                ),
                (
                    "option".to_string(),
                    json!("level"),
                    "level: 0.9".to_string(),
                    "0.9".to_string()
                ),
            ]
        );
    }

    #[test]
    fn every_call_is_given_the_outer_before_those_inside_it_with_each_kind_of_argument() {
        let text = concat!(
            "// a comment, with f(x) in it\n",
            "let wide = staff.where(year == max(year)).add(by: team, share = pay / sum(pay), big = pay > 3)\n",
            "print(\"said (1, 2)\", ..more)\n",
            "fn tidy(d: Frame, k: Int = default_k()) -> Frame {\n    d.head(k)\n}\n",
            "for i in 1..n_of(wide) {\n    print(i)\n}\n",
            "let one = functions::tidy(wide)\n",
        );
        let said = read(text);
        assert_eq!(said["faults"], 0);
        let found: Vec<(Value, String, String)> = said["calls"]
            .as_array()
            .unwrap()
            .iter()
            .map(|call| {
                (
                    call["statement"].clone(),
                    call["name"].as_str().unwrap().to_string(),
                    cut(text, call),
                )
            })
            .collect();
        let names: Vec<(Value, &str)> = found
            .iter()
            .map(|(statement, name, _)| (statement.clone(), name.as_str()))
            .collect();
        assert_eq!(
            names,
            [
                (json!(0), "add"),
                (json!(0), "where"),
                (json!(0), "max"),
                (json!(0), "sum"),
                (json!(1), "print"),
                (Value::Null, "default_k"),
                (Value::Null, "head"),
                (json!(2), "n_of"),
                (json!(2), "print"),
                (json!(3), "tidy"),
            ]
        );
        assert_eq!(found[1].2, "staff.where(year == max(year))");
        assert_eq!(found[2].2, "max(year)");
        // Definitions and an option, in the order written.
        let add = &said["calls"][0];
        assert_eq!(
            cut(text, &add["receiver"]),
            "staff.where(year == max(year))"
        );
        let kinds: Vec<(&str, &str, String)> = add["args"]
            .as_array()
            .unwrap()
            .iter()
            .map(|arg| {
                (
                    arg["kind"].as_str().unwrap(),
                    arg["name"].as_str().unwrap(),
                    cut(text, arg),
                )
            })
            .collect();
        assert_eq!(
            kinds,
            [
                ("option", "by", "by: team".to_string()),
                ("definition", "share", "share = pay / sum(pay)".to_string()),
                ("definition", "big", "big = pay > 3".to_string()),
            ]
        );
        // A text in quotation marks that holds brackets and a comma is one argument, and what
        // is spread is read from its two dots.
        let print = &said["calls"][4];
        let args = print["args"].as_array().unwrap();
        assert_eq!(args.len(), 2);
        assert_eq!(cut(text, &args[0]), "\"said (1, 2)\"");
        assert_eq!(args[1]["kind"], "spread");
        assert_eq!(cut(text, &args[1]), "..more");
        assert_eq!(
            cut(
                text,
                &json!({"from": args[1]["valueFrom"], "to": args[1]["valueTo"]})
            ),
            "more"
        );
        // A function of a module: its name, and where it is written with the module's.
        let tidy = &said["calls"][9];
        assert_eq!(tidy["name"], "tidy");
        assert_eq!(cut(text, &tidy["written"]), "functions::tidy");
        assert_eq!(tidy["receiver"], Value::Null);
        // The statements: two that bind, one that is an expression, and a loop, which is
        // neither.
        let binds: Vec<Value> = said["statements"]
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["binds"]["name"].clone())
            .collect();
        assert_eq!(
            binds,
            [json!("wide"), Value::Null, Value::Null, json!("one")]
        );
        assert_eq!(said["statements"][2]["value"], Value::Null);
        assert!(cut(text, &said["statements"][2]).starts_with("for i in 1..n_of(wide) {"));
    }

    #[test]
    fn a_place_is_counted_as_the_page_counts_whatever_letters_stand_before_it() {
        // An accent is two bytes and one unit; a face is four bytes and two units.
        // A name with an accent is written between backticks, which its place holds.
        let text = "let `été` = staff.where(ville == \"Orléans 😀\").head(3)\n";
        let said = read(text);
        assert_eq!(said["faults"], 0);
        assert_eq!(said["statements"][0]["binds"]["name"], "été");
        assert_eq!(cut(text, &said["statements"][0]["binds"]), "`été`");
        let head = &said["calls"][0];
        assert_eq!(
            cut(text, head),
            "staff.where(ville == \"Orléans 😀\").head(3)"
        );
        assert_eq!(cut(text, &head["args"][0]), "3");
        assert_eq!(
            cut(text, &said["calls"][1]["args"][0]),
            "ville == \"Orléans 😀\""
        );
        let places = Places::of("é😀x");
        assert_eq!(
            [0, 2, 6, 7, 99].map(|byte| places.at(byte)),
            [0, 1, 3, 4, 4]
        );
    }

    #[test]
    fn a_text_the_engine_cannot_read_is_told_by_its_faults_and_read_as_far_as_it_is_sound() {
        let said = read("let a = staff.head(3)\nlet b = staff.reg(y ~ x,\nlet c = 1\n");
        assert!(said["faults"].as_u64().unwrap() > 0);
        assert_eq!(said["calls"][0]["name"], "head");
        let none = read("");
        assert_eq!(
            none,
            json!({"type": "calls", "statements": [], "calls": [], "faults": 0})
        );
        let unclosed = read("staff.kruskal_test(productivity, ?)\n");
        assert!(unclosed["faults"].as_u64().unwrap() > 0);
    }
    #[test]
    fn a_value_is_given_by_its_shape_with_the_parts_a_control_reads() {
        let text = concat!(
            "let m = staff.reg(pay ~ tenure + log(age) - 1, fe: firm + year, se: robust, level: 0.9)\n",
            "staff.summary([age, x1..x9, `été`], stats: [], by: site, weights: -2.5, note: \"a, b\")\n",
            "staff.ivreg(pay ~ training, instruments: training + hours ~ offer + (a + b), robust: true)\n",
            "wages.where(year == 2020).reg(~ x, se: pick(robust))\n",
        );
        let said = read(text);
        assert_eq!(said["faults"], 0);
        let shapes = |call: &Value| -> Vec<Value> {
            call["args"]
                .as_array()
                .unwrap()
                .iter()
                .map(|arg| arg["shape"].clone())
                .collect()
        };
        let terms = |all: &Value| -> Vec<(String, bool)> {
            all.as_array()
                .unwrap()
                .iter()
                .map(|term| (cut(text, term), term["minus"].as_bool().unwrap()))
                .collect()
        };
        let named = |name: &str| {
            said["calls"]
                .as_array()
                .unwrap()
                .iter()
                .find(|call| call["name"] == name)
                .unwrap()
                .clone()
        };
        let plain = |texts: &[&str]| -> Vec<(String, bool)> {
            texts.iter().map(|text| (text.to_string(), false)).collect()
        };

        let reg = &said["calls"][0];
        assert_eq!(
            reg["receiver"]["shape"],
            json!({"kind": "name", "name": "staff"})
        );
        let of_reg = shapes(reg);
        assert_eq!(of_reg[0]["kind"], "formula");
        assert_eq!(terms(&of_reg[0]["left"]), plain(&["pay"]));
        assert_eq!(
            terms(&of_reg[0]["right"]),
            [
                ("tenure".to_string(), false),
                ("log(age)".to_string(), false),
                ("1".to_string(), true)
            ]
        );
        assert_eq!(of_reg[1]["kind"], "sum");
        assert_eq!(terms(&of_reg[1]["terms"]), plain(&["firm", "year"]));
        assert_eq!(of_reg[2], json!({"kind": "name", "name": "robust"}));
        assert_eq!(of_reg[3], json!({"kind": "number"}));

        let summary = named("summary");
        let of_summary = shapes(&summary);
        assert_eq!(of_summary[0]["kind"], "list");
        let items: Vec<(String, Value)> = of_summary[0]["items"]
            .as_array()
            .unwrap()
            .iter()
            .map(|item| (cut(text, item), item["shape"].clone()))
            .collect();
        assert_eq!(
            items,
            [
                ("age".to_string(), json!({"kind": "name", "name": "age"})),
                ("x1..x9".to_string(), json!({"kind": "other"})),
                ("`été`".to_string(), json!({"kind": "name", "name": "été"})),
            ]
        );
        assert_eq!(of_summary[1], json!({"kind": "list", "items": []}));
        assert_eq!(of_summary[2], json!({"kind": "name", "name": "site"}));
        assert_eq!(of_summary[3], json!({"kind": "number"}));
        assert_eq!(of_summary[4], json!({"kind": "text"}));

        let ivreg = named("ivreg");
        let of_ivreg = shapes(&ivreg);
        assert_eq!(terms(&of_ivreg[1]["left"]), plain(&["training", "hours"]));
        // What stands in brackets is one term.
        assert_eq!(terms(&of_ivreg[1]["right"]), plain(&["offer", "(a + b)"]));
        assert_eq!(of_ivreg[2], json!({"kind": "bool", "value": true}));

        // A formula of one side; a call is of no shape a control reads; and what a call is
        // made on may be a call.
        let second = said["calls"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|call| call["name"] == "reg")
            .nth(1)
            .unwrap()
            .clone();
        assert_eq!(second["receiver"]["shape"], json!({"kind": "other"}));
        let of_second = shapes(&second);
        assert_eq!(terms(&of_second[0]["left"]), []);
        assert_eq!(terms(&of_second[0]["right"]), plain(&["x"]));
        assert_eq!(of_second[1], json!({"kind": "other"}));
    }
}
