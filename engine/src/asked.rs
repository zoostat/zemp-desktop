//! A question mark typed inside a call, taken out of the text again (release 0.1, step 16a;
//! `docs/design/boxes.md`, "The four ways a box opens", 3).
//!
//! `staff.kruskal_test(productivity, ?)` asks for the box of the call the mark stands in.
//! The text with the mark in it is no Zeff, so the mark is taken out before the engine's
//! parser reads the text into its calls (`calls`), and what is taken out with it is said, so
//! that the page can tell where the call stands in the text as the editor holds it.
//!
//! What is a question mark of the language, and what stands around it, is told by the
//! engine's own lexer, as a call is told by its own parser: a mark inside quotes or a
//! comment is no token, and is left as it was typed. The app keeps no grammar of its own.
//!
//! - The mark goes, with what was typed only to reach it: the comma before it
//!   (`f(a, ?)` is `f(a)`), or the comma after it where it stands first (`f(?, b)` is
//!   `f(b)`), and the name of an option whose value it stands for (`f(a, by: ?)` is `f(a)`,
//!   and the name is said, since that is the argument asked about).
//! - A closing bracket that is missing on the mark's line is added at the end of what the
//!   line holds, where the text is Zeff with it and is not without it.
//!
//! Places are counted in bytes here; `calls` gives them to the page in its own units.

use zeff_syntax::{TokenKind, lex};

/// A text with a question mark taken out of it.
#[derive(Debug, PartialEq)]
pub struct Mended {
    /// The text without the mark.
    pub text: String,
    /// What was taken out of the text given, from where to where.
    pub removed: (usize, usize),
    /// The closing brackets added, and where in the text given they were put.
    pub closed: Option<(usize, String)>,
    /// The option whose value the mark stood for.
    pub argument: Option<String>,
}

/// How many errors the engine finds in reading a text.
pub fn faults(text: &str) -> usize {
    zeff_syntax::parse("scripts/main.zeff", text)
        .diagnostics
        .iter()
        .filter(|one| one.severity.word() == "error")
        .count()
}

/// What closes a bracket: `None` for what opens no round or square one.
fn closer(kind: &TokenKind) -> Option<char> {
    match kind {
        TokenKind::LParen => Some(')'),
        TokenKind::LBracket => Some(']'),
        TokenKind::LBrace | TokenKind::LBlock => Some('}'),
        _ => None,
    }
}

fn closes(kind: &TokenKind) -> bool {
    matches!(
        kind,
        TokenKind::RParen | TokenKind::RBracket | TokenKind::RBrace
    )
}

/// The text without the question mark that stands at the byte `at` of it. `None` where no
/// question mark of the language stands there, or where it stands in no round or square
/// brackets.
pub fn mended(text: &str, at: usize) -> Option<Mended> {
    let lexed = lex("scripts/main.zeff", text);
    let tokens = &lexed.tokens;
    let mark = tokens
        .iter()
        .position(|one| one.kind == TokenKind::Question && one.span.start == at)?;
    // What is open where the mark stands, the innermost last.
    let mut open: Vec<char> = Vec::new();
    for one in &tokens[..mark] {
        if let Some(close) = closer(&one.kind) {
            open.push(close);
        } else if closes(&one.kind) {
            open.pop();
        }
    }
    if !matches!(open.last(), Some(')' | ']')) {
        return None;
    }
    let kind = |of: usize| tokens.get(of).map(|one| &one.kind);
    let parts = |kind: Option<&TokenKind>| {
        matches!(
            kind,
            Some(TokenKind::Comma | TokenKind::LParen | TokenKind::LBracket)
        )
    };
    let question = &tokens[mark];
    // The mark, with the name of the option it is the value of: `by: ?`.
    let (unit, before, argument) = match (mark.checked_sub(2).and_then(kind), kind(mark - 1)) {
        (Some(TokenKind::Name(name)), Some(TokenKind::Colon))
            if mark >= 3 && parts(kind(mark - 3)) =>
        {
            (tokens[mark - 2].span.start, mark - 3, Some(name.clone()))
        }
        _ => (question.span.start, mark - 1, None),
    };
    let before = &tokens[before];
    let after = tokens.get(mark + 1);
    let (from, to) = if before.kind == TokenKind::Comma {
        (before.span.start, question.span.end)
    } else if parts(Some(&before.kind)) {
        match after {
            // The mark stands first: the comma after it goes, with the spaces after that.
            Some(comma) if comma.kind == TokenKind::Comma => {
                let spaces = text[comma.span.end..]
                    .bytes()
                    .take_while(|one| *one == b' ' || *one == b'\t')
                    .count();
                (unit, comma.span.end + spaces)
            }
            _ => (unit, question.span.end),
        }
    } else {
        // After a value: the mark goes, with the space typed before it.
        (before.span.end, question.span.end)
    };
    let without = format!("{}{}", &text[..from], &text[to..]);
    // What the mark's line leaves open, where the text is no Zeff as it is.
    let mut closed = None;
    let mut whole = without;
    if faults(&whole) > 0 {
        let line_ends = text[question.span.end..]
            .find('\n')
            .map_or(text.len(), |found| question.span.end + found);
        let mut last = to;
        for one in &tokens[mark + 1..] {
            if one.span.start >= line_ends {
                break;
            }
            if let Some(close) = closer(&one.kind) {
                open.push(close);
            } else if closes(&one.kind) {
                open.pop();
            }
            last = last.max(one.span.end);
        }
        if !open.is_empty() && open.iter().all(|one| *one != '}') {
            let with: String = open.iter().rev().collect();
            let put = last - (to - from);
            let tried = format!("{}{}{}", &whole[..put], with, &whole[put..]);
            if faults(&tried) == 0 {
                whole = tried;
                closed = Some((last, with));
            }
        }
    }
    Some(Mended {
        text: whole,
        removed: (from, to),
        closed,
        argument,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The text with the mark at `^` taken out: `^` stands where the mark is typed.
    fn ask(with_mark: &str) -> Option<Mended> {
        let at = with_mark.find('^').expect("a place for the mark");
        let text = with_mark.replacen('^', "?", 1);
        mended(&text, at)
    }

    fn text_of(with_mark: &str) -> String {
        ask(with_mark)
            .map(|one| one.text)
            .unwrap_or_else(|| "none".to_string())
    }

    #[test]
    fn the_mark_goes_with_the_comma_typed_to_reach_it() {
        for (typed, left) in [
            ("staff.summary(^)\n", "staff.summary()\n"),
            (
                "staff.kruskal_test(productivity, ^)\n",
                "staff.kruskal_test(productivity)\n",
            ),
            (
                "staff.kruskal_test(productivity,^)\n",
                "staff.kruskal_test(productivity)\n",
            ),
            (
                "staff.summary(^, stats: [mean])\n",
                "staff.summary(stats: [mean])\n",
            ),
            (
                "staff.summary(age, ^, stats: [mean])\n",
                "staff.summary(age, stats: [mean])\n",
            ),
            ("staff.summary(age ^)\n", "staff.summary(age)\n"),
            ("staff.summary(age^)\n", "staff.summary(age)\n"),
            ("staff.summary( ^ )\n", "staff.summary(  )\n"),
            // Inside a list, and inside a call inside a call.
            ("staff.summary([age, ^])\n", "staff.summary([age])\n"),
            ("print(staff.mean(^))\n", "print(staff.mean())\n"),
            // Over several lines, with the brackets closed further down.
            (
                "staff.summary(\n    age,\n    ^\n)\n",
                "staff.summary(\n    age\n)\n",
            ),
            // Other lines stay as they are, to the byte.
            (
                "// où? là\nlet m2 = staff.reg(pay ~ age, ^)  // se?\nm2\n",
                "// où? là\nlet m2 = staff.reg(pay ~ age)  // se?\nm2\n",
            ),
        ] {
            assert_eq!(text_of(typed), left, "{typed}");
        }
    }

    #[test]
    fn what_was_taken_out_is_said_in_the_places_of_the_text_given() {
        let one = ask("let x = 1\nstaff.summary(age, ^)\n").unwrap();
        assert_eq!(one.removed, (27, 30));
        assert_eq!(one.closed, None);
        assert_eq!(one.argument, None);
        let first = ask("staff.summary(^,  age)\n").unwrap();
        assert_eq!(first.removed, (14, 18));
        assert_eq!(first.text, "staff.summary(age)\n");
    }

    #[test]
    fn the_name_of_an_option_goes_with_the_mark_that_is_its_value_and_is_said() {
        let one = ask("staff.summary(age, by: ^)\n").unwrap();
        assert_eq!(one.text, "staff.summary(age)\n");
        assert_eq!(one.argument.as_deref(), Some("by"));
        let first = ask("staff.summary(by: ^, stats: [n])\n").unwrap();
        assert_eq!(first.text, "staff.summary(stats: [n])\n");
        assert_eq!(first.argument.as_deref(), Some("by"));
        let only = ask("staff.summary(by: ^)\n").unwrap();
        assert_eq!(only.text, "staff.summary()\n");
        assert_eq!(only.argument.as_deref(), Some("by"));
        // A colon that is no option's: the mark alone goes.
        let formula = ask("staff.reg(pay ~ a:^)\n").unwrap();
        assert_eq!(formula.argument, None);
        assert_eq!(formula.text, "staff.reg(pay ~ a:)\n");
    }

    #[test]
    fn a_closing_bracket_missing_on_the_line_is_added_where_the_text_is_zeff_with_it() {
        let one = ask("let a = 1\nstaff.kruskal_test(productivity, ^\nprint(a)\n").unwrap();
        assert_eq!(
            one.text,
            "let a = 1\nstaff.kruskal_test(productivity)\nprint(a)\n"
        );
        assert_eq!(one.closed, Some((44, ")".to_string())));
        // Two left open, and what stands after the mark on its line is kept inside them.
        let two = ask("print(staff.summary([age, ^\n").unwrap();
        assert_eq!(
            two.text,
            "print(staff.summary([age])\n".replace("])", "]))")
        );
        assert_eq!(two.closed, Some((27, "]))".to_string())));
        let kept = ask("staff.summary(^, stats: [mean]\n").unwrap();
        assert_eq!(kept.text, "staff.summary(stats: [mean])\n");
        assert_eq!(kept.closed, Some((30, ")".to_string())));
        // Closed further down: nothing is added.
        let down = ask("staff.summary(age, ^\n)\n").unwrap();
        assert_eq!(down.text, "staff.summary(age\n)\n");
        assert_eq!(down.closed, None);
        // A fault that no bracket mends is left as it is: nothing is added for it.
        let other = ask("let = 3\nstaff.summary(age, ^)\n").unwrap();
        assert_eq!(other.text, "let = 3\nstaff.summary(age)\n");
        assert_eq!(other.closed, None);
    }

    #[test]
    fn a_mark_that_is_no_token_or_stands_in_no_brackets_is_none() {
        for typed in [
            // Inside quotes and inside a comment it is typed as it is.
            "staff.where(name == \"who^\")\n",
            "staff.summary(age) // why^\n",
            "// staff.summary(^)\n",
            // On a line of its own, and after a type in a function's head outside brackets.
            "^\n",
            "^su\n",
            "let x = 3 ^\n",
            // Inside a block and inside a record.
            "if a {\n    ^\n}\n",
        ] {
            assert_eq!(ask(typed), None, "{typed}");
        }
        // A place where no mark stands.
        assert_eq!(mended("f(a, ?)\n", 0), None);
        assert_eq!(mended("f(a, ?)\n", 99), None);
    }
}
