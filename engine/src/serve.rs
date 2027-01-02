//! The messages of Zemp Lite's worker, answered one for one.
//!
//! This is `lite/worker/js/host.mjs` again, in Rust: the worker's script carries the messages
//! between the interface and the host in a browser, and this carries the same messages
//! between the app and the same host here. Each message in is a frame whose head is the
//! message and whose body is the bytes it carries; each message out likewise. What the host
//! answers is passed on as the host wrote it, character for character; where the worker's
//! script takes an answer apart and puts it together again (the two indexes, a page, the
//! outcome of an example), so does this.
//!
//! What differs from the worker's script, and nothing else:
//!
//! - Bytes travel in a frame's body. A message that carries bytes in a browser (`file` in;
//!   `frame` and `read` out) says `"bytes": true` in its head here, and `"bytes": null` where
//!   the worker's has `null`.
//! - The cancel flag is no shared memory. `open` and `example` carry no flag here but the
//!   number of one (`"flag": n`), and a flag's value comes in frames of its own, with that
//!   number (see `flags`).
//! - Where the program was started on a folder, a project is that folder: it is read from the
//!   disk when the project is opened and looked at again before the project's code is run or
//!   checked (see `folder`). The program then says three things the worker never says:
//!   `unread`, the files it did not bring in, whenever that list is another than it last told;
//!   `budget`, which budget stands for a run, likewise; and `at`, what it is at, before each
//!   look at the folder and each keeping, which may be long. And it takes one message the worker
//!   does not know: `keep`, with the paths of files a run wrote, which it writes into the
//!   folder, and answers with `kept`: the paths written, and those that were not, each with
//!   the reason. A run by itself writes nothing into the folder.
//! - The engine is whole here. From Zeff 0.11.0 the engine a browser is sent is without its
//!   full help pages, its sample datasets and its large readers, and is given them as three
//!   files (open decision #384, point 2); the engine linked here has all three inside. So
//!   `engineFiles` answers that none is waited for, `supply` is refused in the engine's own
//!   words, and a `filed` or a `done` never asks for one.
//! - A page of the engine's help as data (open decision #388), which the worker's script does
//!   not give yet: `helpData`, with a `name`, is answered by a message of that type whose
//!   `record` is the record `zeff help <name> --format json` prints outside a project, to the
//!   letter; or, for a name nothing has, `record` null and the engine's sentence (`message`).
//!   It needs no project, and a project's own functions are not among its pages.
//! - A text of Zeff read into its calls, from which a box reads a line (see `calls`):
//!   `calls`, with a `text`, is answered by a message of that type. It needs no project and
//!   runs nothing: it is the engine's reading of the text, and no check of it.
//! - The memory a run may use. The worker's script gives the host the budget an `open`
//!   names, and none where it names none. The program gives the host that one too, read as
//!   the script reads it; and where an `open` names none and the program was started on a
//!   folder, its own, a share of the computer's memory (see `budget`).
//! - The clock of a project's runs is the Mac's, read by the program (see `clock`), where
//!   the worker's script reads the browser's.
//! - An answer too long for a frame is answered by an `error` that says so.
//! - The report of a failure names this machine, as `zeff report-bug` names it; so the hash
//!   in a report's file name is another than a browser's.
//! - Where an answer is put together again, its members are written in the order of their
//!   names, and a number of more than fifteen digits may be written with its last digit one
//!   up or down (a count, a line, a size in whole or in hundredths stays as it is).
//! - `memory.own` of a statement is counted in the words of this machine, eight bytes, where
//!   a browser's are four: the figure is the larger here.

use std::collections::BTreeSet;

use serde_json::{Value, json};
use zemp_worker::{Asked, EXAMPLES_SCRIPT, Host, Shown};

use crate::calls;
use crate::flags;
use crate::folder::{self, Folder, Left, Stands};
use crate::frames::TooLong;
use crate::hashed;

/// Where the answers go.
pub trait Port {
    /// One message out: its head, and the bytes it carries. Refused, and nothing sent, where
    /// it is too long to be carried.
    fn post(&self, head: &str, body: &[u8]) -> Result<(), TooLong>;
}

/// Post a message; where it is too long to be carried, an `error` that says so in its place,
/// with the `id` of what it answered.
fn say(port: &dyn Port, id: Option<&str>, head: &str, body: &[u8]) {
    if let Err(long) = port.post(head, body) {
        let refusal = json!({ "type": "error", "message": long.to_string() }).to_string();
        let refusal = match id {
            Some(id) => with(&refusal, "id", id),
            None => refusal,
        };
        // Nothing more can be done for a refusal that cannot be carried.
        let _ = port.post(&refusal, &[]);
    }
}

/// The project's file, by its path.
const MANIFEST: &str = "zeff.toml";

/// The messages that need a project, each with what the worker says of one that came before a
/// project was opened. The last two are the program's own.
const OF_A_PROJECT: [(&str, &str); 26] = [
    ("file", "a file was sent"),
    ("remove", "a file was to be forgotten"),
    ("run", "a run was asked for"),
    ("frame", "a frame was asked for"),
    ("read", "a file was asked for"),
    ("check", "a check was asked for"),
    ("printedAt", "the prints were asked for at another width"),
    ("plotSvg", "a plot was asked for at a size"),
    ("plotScene", "the scene of a plot was asked for"),
    ("plotWrites", "the statement of a plot was asked for"),
    ("dependencies", "the dependencies were asked for"),
    ("language", "the language server was asked"),
    ("help", "a help page was asked for"),
    ("rows", "rows of a frame were asked for"),
    ("filter", "a filter was asked for"),
    ("importPreview", "a preview of a data file was asked for"),
    ("vars", "the bindings were asked for"),
    ("report", "a report was asked for"),
    ("runs", "the runs were asked for"),
    ("runShown", "a run was asked for by its name"),
    ("runsCompared", "two runs were to be compared"),
    ("verify", "a package was to be verified"),
    ("lastOutput", "the last output of a script was asked for"),
    ("standing", "it was asked which results still stand"),
    ("keep", "files were to be kept"),
    ("hashed", "a text was to be run with its hashes"),
];

/// The page the engine's help has under `name`, as data: a message of type `helpData` whose
/// `record` is the one record `zeff help <name> --format json` prints where there is no
/// project, as the engine wrote it and not read and written again; or `record` null, with
/// what the command line says after `error: ` (`message`), for a name nothing has. The page
/// is found and written by the engine's own two calls, which are the command line's.
fn help_data(name: &str) -> String {
    let record = match zeff_engine::registry::registry() {
        Ok(registry) => {
            zeff_engine::help::find(registry, name).map(|found| found.json(registry, name))
        }
        // The engine did not build its list of functions, which stops every run too.
        Err(errors) => Err(errors
            .iter()
            .map(ToString::to_string)
            .collect::<Vec<_>>()
            .join("; ")),
    };
    match record {
        Ok(record) => format!("{{\"type\": \"helpData\", \"record\": {record}}}"),
        Err(message) => {
            json!({ "type": "helpData", "record": null, "message": message }).to_string()
        }
    }
}

/// A value as the worker's script makes a text of it (`String(value)`).
fn text(value: Option<&Value>) -> String {
    match value {
        None => "undefined".to_string(),
        Some(Value::Null) => "null".to_string(),
        Some(Value::String(text)) => text.clone(),
        Some(Value::Bool(flag)) => flag.to_string(),
        Some(Value::Number(number)) => match (number.as_i64(), number.as_f64()) {
            (Some(whole), _) => whole.to_string(),
            (None, Some(float)) => float.to_string(),
            (None, None) => number.to_string(),
        },
        Some(Value::Array(items)) => items
            .iter()
            .map(|item| match item {
                Value::Null => String::new(),
                other => text(Some(other)),
            })
            .collect::<Vec<_>>()
            .join(","),
        Some(Value::Object(_)) => "[object Object]".to_string(),
    }
}

/// A value as the worker's script makes a number of it (`Number(value) || 0`).
fn number(value: Option<&Value>) -> f64 {
    let found = match value {
        Some(Value::Number(number)) => number.as_f64().unwrap_or(0.0),
        Some(Value::Bool(true)) => 1.0,
        Some(Value::String(text)) => text.trim().parse::<f64>().unwrap_or(0.0),
        _ => 0.0,
    };
    if found.is_nan() { 0.0 } else { found }
}

/// A number as the worker's bindings make an unsigned whole number of 32 bits of it.
fn whole(number: f64) -> u32 {
    if !number.is_finite() {
        return 0;
    }
    // As JavaScript does it: towards zero, then modulo two to the thirty-second.
    let wrapped = number.trunc().rem_euclid(4_294_967_296.0);
    wrapped as u32
}

/// The width a message asks for: a whole number above zero, or the engine's own (0).
fn width(value: Option<&Value>) -> usize {
    match value {
        Some(Value::Number(number)) => match number.as_f64() {
            Some(asked) if asked > 0.0 && asked.fract() == 0.0 => whole(asked) as usize,
            _ => 0,
        },
        _ => 0,
    }
}

/// The form of the theme `screen` a message asks for, or none.
fn screen(value: Option<&Value>) -> Option<String> {
    match value {
        None | Some(Value::Null) => None,
        some => Some(text(some)),
    }
}

/// A JSON object, written out, with one member more at its end.
fn with(object: &str, key: &str, value: &str) -> String {
    let object = object.trim_end();
    let Some(inner) = object.strip_suffix('}') else {
        // No object: the host never answers so. Said as it stands, so that it is seen.
        return object.to_string();
    };
    let comma = if inner.trim_end().ends_with('{') {
        ""
    } else {
        ", "
    };
    format!("{inner}{comma}{}: {value}}}", Value::from(key))
}

/// The texts of a list; what is no text is passed over.
fn texts(list: Option<&Value>) -> Vec<String> {
    list.and_then(Value::as_array)
        .map(|all| {
            all.iter()
                .filter_map(|one| one.as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default()
}

/// Files left, each with the reason, as a list of a message.
fn left_list(left: &[Left]) -> Value {
    left.iter()
        .map(|one| json!({ "path": one.path, "why": one.why, "said": one.said }))
        .collect()
}

/// Which budget stands for a run, as a message of the program's own.
/// What the program is at, said before work that may be long and is no step of a run: a look
/// at the project's folder (`folder`), or the keeping of `files` files a run wrote (`keep`).
/// It is the program's own message, which Zemp Lite's worker does not have; whatever the
/// program says next tells that the work is over.
fn at(what: &str, files: usize) -> String {
    json!({ "type": "at", "what": what, "files": files }).to_string()
}

fn budget_message(stands: Option<&Stands>) -> String {
    match stands {
        Some(stands) => json!({
            "type": "budget",
            "whose": stands.whose,
            "megabytes": stands.megabytes,
            "said": stands.said,
        }),
        None => json!({
            "type": "budget",
            "whose": null,
            "megabytes": null,
            "said": "the project's `zeff.toml` could not be read",
        }),
    }
    .to_string()
}

/// The worker: its project, the last example of Help, and where it answers.
pub struct Served<'a> {
    port: &'a dyn Port,
    /// The memory the device is said to have, in bytes.
    device: Option<u64>,
    /// The machine a report names.
    platform: String,
    /// The folder the program was started on, where it was started on one.
    folder: Option<Folder>,
    project: Option<Host>,
    /// The paths at which the page has put a file into the project, since it was opened.
    given: BTreeSet<String>,
    /// The session of the last example of Help, and the text it ran.
    example: Option<(Host, String)>,
    /// What was last told of the files left out of the folder, and of the budget.
    told_unread: Option<String>,
    told_budget: Option<String>,
    /// Whether the page was last told that the files have changed since the last run.
    told_changed: bool,
}

impl<'a> Served<'a> {
    pub fn new(port: &'a dyn Port, device: Option<u64>, folder: Option<Folder>) -> Served<'a> {
        Served {
            port,
            device,
            platform: format!("{} {}", std::env::consts::ARCH, std::env::consts::OS),
            folder,
            project: None,
            given: BTreeSet::new(),
            example: None,
            told_unread: None,
            told_budget: None,
            told_changed: false,
        }
    }

    /// The worker says it is ready, with the engine's version.
    pub fn ready(&self) {
        say(
            self.port,
            None,
            &json!({ "type": "ready", "version": zemp_worker::engine_version() }).to_string(),
            &[],
        );
    }

    /// Bring the host in step with the folder, where there is one, and tell what was left
    /// out, where that is another list than was last told: also that nothing is left out any
    /// more.
    fn look(&mut self) {
        let (Some(folder), Some(project)) = (self.folder.as_mut(), self.project.as_ref()) else {
            return;
        };
        // A folder on a share that does not answer may hold the program for a long time: the
        // page is told what the program is at before it begins, and shows it if it lasts.
        say(self.port, None, &at("folder", 0), &[]);
        let left = folder.bring(project);
        let unread = json!({ "type": "unread", "files": left_list(&left) }).to_string();
        let news = match &self.told_unread {
            Some(told) => *told != unread,
            None => !left.is_empty(),
        };
        if news {
            say(self.port, None, &unread, &[]);
        }
        self.told_unread = Some(unread);
        self.tell_budget();
    }

    /// Tell which budget stands for a run, where that is another than was last told.
    fn tell_budget(&mut self) {
        let Some(folder) = self.folder.as_ref() else {
            return;
        };
        let budget = budget_message(folder.stands());
        if self.told_budget.as_deref() != Some(budget.as_str()) {
            say(self.port, None, &budget, &[]);
            self.told_budget = Some(budget);
        }
    }

    /// Tell whether the project's files have changed since the last run that was not made
    /// aside, where that is another answer than was last told. A run aside of that run's text
    /// then reads other files than the run did: the page shows none of its figures under the
    /// run's heading, as a filter is refused.
    fn tell_changed(&mut self) {
        let Some(folder) = self.folder.as_ref() else {
            return;
        };
        let changed = folder.changed();
        if self.told_changed != changed {
            say(
                self.port,
                None,
                &json!({ "type": "changed", "changed": changed }).to_string(),
                &[],
            );
            self.told_changed = changed;
        }
    }

    /// One message in: its head, read as JSON, and its body.
    pub fn hear(&mut self, said: &Value, body: &[u8]) {
        let id = said.get("id").map(Value::to_string);
        let port = self.port;
        // An answer carries the `id` of what it answers, where that had one.
        let answer = |reply: &str, bytes: &[u8]| match &id {
            Some(id) => say(port, Some(id), &with(reply, "id", id), bytes),
            None => say(port, None, reply, bytes),
        };
        let refuse = |message: &str| {
            answer(
                &json!({ "type": "error", "message": message }).to_string(),
                &[],
            )
        };
        let echoed = |key: &str| said.get(key).cloned().unwrap_or(Value::Null);
        let kind = said.get("type").and_then(Value::as_str).unwrap_or_default();
        match kind {
            "open" => {
                let name = text(said.get("name"));
                let host = Host::new(&name);
                // `today()`, `now()` and `timer(…)` of the project read the Mac's clock,
                // afresh at each asking (`clock`). An example of Help is given none: it
                // keeps the fixed clock of the engine's own examples.
                host.read_clock_from(crate::clock::read);
                // The memory its runs, its filters and its reports may use: the budget the
                // message names, read as the worker's script reads one (a number above
                // nought), in whole bytes, and so of one byte at the least; else the
                // program's own, where it has one.
                let named = said
                    .get("budget")
                    .and_then(Value::as_f64)
                    .filter(|bytes| *bytes >= 1.0)
                    .map(|bytes| bytes as u64);
                let budget = match self.folder.as_mut() {
                    Some(folder) => {
                        folder.forget();
                        folder.opened_with(named);
                        folder.budget()
                    }
                    None => named,
                };
                host.give_budget(budget);
                // From how long a statement's result is kept in the result cache, where a
                // test says so; the engine's own figure otherwise.
                if let Some(micros) = said
                    .get("keptFrom")
                    .and_then(Value::as_f64)
                    .filter(|micros| *micros >= 0.0)
                {
                    host.keep_results_from(Some(micros as i64));
                }
                self.project = Some(host);
                self.given.clear();
                flags::project_opened(said.get("flag").and_then(Value::as_u64));
                self.told_unread = None;
                self.told_budget = None;
                self.told_changed = false;
                self.look();
                answer(
                    &json!({ "type": "opened", "name": echoed("name") }).to_string(),
                    &[],
                );
                return;
            }
            "engineFiles" => {
                answer(&engine_files(), &[]);
                return;
            }
            "supply" => {
                match supplied(said.get("which"), body) {
                    Some(Ok(name)) => answer(
                        &json!({ "type": "supplied", "which": echoed("which"), "name": name })
                            .to_string(),
                        &[],
                    ),
                    Some(Err(why)) => refuse(&why),
                    None => refuse(&format!(
                        "no such file of the engine: {}",
                        text(said.get("which"))
                    )),
                }
                return;
            }
            "explain" => {
                answer(&zemp_worker::explain(&text(said.get("code"))), &[]);
                return;
            }
            "codes" => {
                answer(&zemp_worker::explained_codes(), &[]);
                return;
            }
            "helpIndex" => {
                answer(&zemp_worker::help_index(), &[]);
                return;
            }
            "helpData" => {
                answer(&help_data(&text(said.get("name"))), &[]);
                return;
            }
            "calls" => {
                // A text alone is read: anything else is none. With the place of a question
                // mark typed inside a call (`ask`), the text is read without the mark.
                let read = said.get("text").and_then(Value::as_str).unwrap_or("");
                match said.get("ask").and_then(Value::as_u64) {
                    Some(at) => answer(&calls::asked(read, at), &[]),
                    None => answer(&calls::calls(read), &[]),
                }
                return;
            }
            // Each index, and a page of either, under a type of its own.
            "methodsIndex" | "languageIndex" => {
                let found = if kind == "methodsIndex" {
                    zemp_worker::methods_index()
                } else {
                    zemp_worker::language_index()
                };
                match serde_json::from_str::<Value>(&found) {
                    Ok(Value::Object(mut index)) => {
                        index.insert("type".to_string(), Value::from(kind));
                        answer(&Value::Object(index).to_string(), &[]);
                    }
                    _ => answer(&found, &[]),
                }
                return;
            }
            "methodPage" | "languagePage" => {
                let name = text(said.get("name"));
                let found = if kind == "methodPage" {
                    zemp_worker::method_page(&name)
                } else {
                    zemp_worker::language_page(&name)
                };
                match serde_json::from_str::<Value>(&found) {
                    Ok(page) if page.get("type").and_then(Value::as_str) != Some("error") => {
                        let page = page.get("page").cloned().unwrap_or(Value::Null);
                        answer(&json!({ "type": kind, "page": page }).to_string(), &[]);
                    }
                    _ => answer(&found, &[]),
                }
                return;
            }
            "statements" => {
                answer(
                    &zemp_worker::statements_json(
                        &text(said.get("script")),
                        &text(said.get("text")),
                    ),
                    &[],
                );
                return;
            }
            "example" => {
                // A session of its own for each: nothing is left from one example to the next.
                let host = Host::examples();
                let ran = text(said.get("text"));
                let limit = match said.get("limit").and_then(Value::as_f64) {
                    Some(limit) if limit.is_finite() && limit > 0.0 => Some(limit as u64),
                    _ => None,
                };
                flags::example_begins(said.get("flag").and_then(Value::as_u64), limit);
                say(
                    port,
                    None,
                    &with(&ranges(EXAMPLES_SCRIPT, &ran), "example", "true"),
                    &[],
                );
                let asked = Asked {
                    device_bytes: self.device,
                    width: width(said.get("width")),
                    only: None,
                    aside: false,
                    record: false,
                    fresh: false,
                };
                let done = host.run(EXAMPLES_SCRIPT, &ran, &asked, flags::cancelled, &|event| {
                    say(port, None, &with(event, "example", "true"), &[]);
                });
                let stopped = flags::example_ends();
                let done: Value = serde_json::from_str(&done).unwrap_or(Value::Null);
                let part = |key: &str| done.get(key).cloned().unwrap_or(Value::Null);
                answer(
                    &json!({
                        "type": "exampleDone",
                        "exit_code": part("exit_code"),
                        "stdout": part("stdout"),
                        "stderr": part("stderr"),
                        "statements": part("statements"),
                        "plots": part("plots"),
                        "stopped": stopped,
                    })
                    .to_string(),
                    &[],
                );
                self.example = Some((host, ran));
                return;
            }
            "examplePlot" => {
                match &self.example {
                    None => refuse("a plot of an example was asked for before an example was run"),
                    Some((host, ran)) => answer(
                        &host.plot_shown(
                            EXAMPLES_SCRIPT,
                            ran,
                            whole(number(said.get("line"))),
                            number(said.get("width")),
                            number(said.get("height")),
                            screen(said.get("screen")).as_deref(),
                        ),
                        &[],
                    ),
                }
                return;
            }
            _ => {}
        }
        let Some((_, what)) = OF_A_PROJECT.iter().find(|(name, _)| *name == kind) else {
            refuse(&format!("no such message: {}", text(said.get("type"))));
            return;
        };
        if self.project.is_none() {
            refuse(&format!("{what} before a project was opened"));
            return;
        }
        let script = text(said.get("script"));
        let ran = text(said.get("text"));
        let aside = said.get("aside") == Some(&Value::Bool(true));
        // A run that is not made aside starts from what the disk has: what an earlier run
        // wrote and nobody kept is let go first.
        if kind == "run"
            && let (Some(folder), Some(project)) = (self.folder.as_mut(), self.project.as_ref())
        {
            folder.run_begins(project, aside);
        }
        // The project's code is run or read as the disk has it now. What only shows the last
        // run again (its rows, its frames, its prints, its plots, a filter of its rows), and
        // what reads a file from the engine (`read`), looks at nothing.
        if matches!(
            kind,
            "run"
                | "check"
                | "dependencies"
                | "language"
                | "help"
                | "vars"
                | "report"
                | "hashed"
                | "importPreview"
                | "runs"
                | "runShown"
                | "runsCompared"
                | "verify"
                | "lastOutput"
                | "standing"
        ) {
            self.look();
        }
        if kind == "run"
            && let Some(folder) = self.folder.as_mut()
        {
            folder.run_looked(&script, aside);
        }
        self.tell_changed();
        let Some(project) = self.project.as_ref() else {
            return;
        };
        match kind {
            "file" => {
                let path = text(said.get("path"));
                let its_manifest = folder::normal(&path).as_deref() == Some(MANIFEST);
                let put = project.add_file(&path, body);
                // Which budget stands is told from the project's own file, as it is when
                // the file is read from the disk.
                if put
                    && its_manifest
                    && let Some(folder) = self.folder.as_mut()
                {
                    folder.manifest(body);
                }
                // What the interface puts in stands until the disk has something else at
                // that path than it has now: a text the reader has typed, which the app has
                // not yet written.
                if put {
                    if let Some(normal) = folder::normal(&path) {
                        self.given.insert(normal);
                    }
                    if let Some(folder) = self.folder.as_mut() {
                        folder.put_by_page(&path);
                    }
                    if its_manifest {
                        self.tell_budget();
                    }
                }
                if put {
                    answer(
                        &json!({ "type": "filed", "path": echoed("path") }).to_string(),
                        &[],
                    );
                } else {
                    refuse(&format!("the path `{path}` is not inside the project"));
                }
            }
            "remove" => {
                let path = text(said.get("path"));
                // From Zeff 0.11.0 the host's store lets a forgotten file go with its bytes;
                // until then it kept them, and the program emptied the file first.
                let was = project.remove(&path);
                // What the disk still has at that path is read again at the next look.
                if let Some(folder) = self.folder.as_mut() {
                    folder.forgotten(&path);
                }
                answer(
                    &json!({ "type": "removed", "path": echoed("path"), "was": was }).to_string(),
                    &[],
                );
            }
            "run" => {
                say(port, None, &ranges(&script, &ran), &[]);
                let only: Option<Vec<u32>> = said
                    .get("only")
                    .and_then(Value::as_array)
                    .map(|lines| lines.iter().map(|line| whole(number(Some(line)))).collect());
                let asked = Asked {
                    device_bytes: self.device,
                    width: width(said.get("width")),
                    only: only.as_deref(),
                    aside,
                    record: said.get("record") == Some(&Value::Bool(true)),
                    fresh: said.get("fresh") == Some(&Value::Bool(true)),
                };
                let done = project.run(&script, &ran, &asked, flags::cancelled, &|event| {
                    say(port, None, event, &[]);
                });
                // What the run wrote is the run's, in the engine's memory, until the page
                // asks for it to be kept.
                if let Some(folder) = self.folder.as_mut() {
                    let written: Vec<String> = serde_json::from_str::<Value>(&done)
                        .map(|done| texts(done.get("written")))
                        .unwrap_or_default();
                    folder.ran(&written);
                }
                answer(&done, &[]);
            }
            "hashed" => {
                // The text run apart, on a copy of what the host holds now, with the hash of
                // each statement's result: what the parity check compares (`hashed`).
                let mut paths = self.given.clone();
                if let Some(folder) = self.folder.as_ref() {
                    paths.extend(folder.paths().map(str::to_string));
                }
                let budget = self.folder.as_ref().and_then(Folder::budget);
                answer(
                    &hashed::hashed(
                        project,
                        paths.iter().map(String::as_str),
                        &script,
                        &ran,
                        budget,
                    ),
                    &[],
                );
            }
            "keep" => {
                let Some(folder) = self.folder.as_mut() else {
                    refuse("files were to be kept, and the program was started on no folder");
                    return;
                };
                let Some(asked) = said.get("paths").and_then(Value::as_array) else {
                    refuse("files were to be kept, and the message names no list of paths");
                    return;
                };
                // What is no text is no path: it is told as not written, and the others are
                // kept.
                let paths: Vec<String> = asked
                    .iter()
                    .filter_map(|path| path.as_str().map(str::to_string))
                    .collect();
                // A keeping may be long, as a look may: the page is told before it begins.
                say(port, None, &at("keep", paths.len()), &[]);
                let (written, mut left) = folder.keep(project, &paths);
                for odd in asked.iter().filter(|path| !path.is_string()) {
                    left.push(Left::new_of(&odd.to_string()));
                }
                answer(
                    &json!({ "type": "kept", "written": written, "unwritten": left_list(&left) })
                        .to_string(),
                    &[],
                );
            }
            "rows" => {
                let sort = said.get("sort").and_then(Value::as_str).unwrap_or_default();
                let search = said
                    .get("search")
                    .and_then(Value::as_str)
                    .unwrap_or_default();
                // A hundred rows where none is asked for (`Number(limit) || 100`).
                let limit = Some(number(said.get("limit")))
                    .filter(|limit| *limit != 0.0)
                    .unwrap_or(100.0);
                let shown = Shown {
                    sort: (!sort.is_empty())
                        .then_some((sort, said.get("desc") == Some(&Value::Bool(true)))),
                    filtered: said.get("filtered") == Some(&Value::Bool(true)),
                    search,
                };
                answer(
                    &project.rows(
                        &text(said.get("name")),
                        whole(number(said.get("offset"))) as usize,
                        whole(limit) as usize,
                        &shown,
                    ),
                    &[],
                );
            }
            "report" => answer(&project.report(&script, &ran, &self.platform), &[]),
            "vars" => answer(&project.vars(&script, &ran), &[]),
            "filter" => {
                let condition = match said.get("condition") {
                    None | Some(Value::Null) => String::new(),
                    some => text(some),
                };
                // The rows are those of the frame the run left, whatever the files have
                // become since, and the flag stops it between two steps.
                answer(
                    &project.filter(&text(said.get("name")), &condition, flags::cancelled),
                    &[],
                );
            }
            "importPreview" => {
                let part = |key: &str| match said.get(key) {
                    None | Some(Value::Null) => String::new(),
                    some => text(some),
                };
                answer(
                    &project.preview(
                        &script,
                        &part("call"),
                        whole(number(said.get("rows")).max(0.0)) as usize,
                        &part("look"),
                        &part("member"),
                    ),
                    &[],
                );
            }
            "runs" => answer(&project.runs(), &[]),
            "runShown" => answer(&project.run_shown(&text(said.get("run"))), &[]),
            "runsCompared" => answer(
                &project.runs_compared(&text(said.get("first")), &text(said.get("second"))),
                &[],
            ),
            "verify" => {
                let authors = texts(said.get("runs"));
                let authors: Vec<&str> = authors.iter().map(String::as_str).collect();
                // The author's record lies in the engine's own folder, which is read for
                // this alone, and forgotten again.
                let record = self
                    .folder
                    .as_ref()
                    .map(|folder| folder.give_record(project, &authors))
                    .unwrap_or_default();
                answer(&project.verify(&text(said.get("shown")), &authors), &[]);
                for path in &record {
                    project.remove(path);
                }
            }
            "lastOutput" => answer(
                &project.last_output(&script, said.get("kept").and_then(Value::as_str)),
                &[],
            ),
            "standing" => answer(
                &project.standing(&script, &ran, self.device, width(said.get("width"))),
                &[],
            ),
            "help" => {
                let name = text(said.get("name"));
                // With the script the name stands in, a function that script defines first.
                let page = match said.get("script").filter(|one| one.is_object()) {
                    Some(own) => {
                        project.help_in(&text(own.get("path")), &text(own.get("text")), &name)
                    }
                    None => project.help(&name),
                };
                answer(&page, &[]);
            }
            "language" => answer(
                &format!(
                    "{{\"type\": \"language\", \"messages\": {}}}",
                    project.language(&text(said.get("body")))
                ),
                &[],
            ),
            "check" => answer(&project.check(&script, &ran), &[]),
            "plotSvg" => {
                let line = whole(number(said.get("line")));
                let (wide, high) = (number(said.get("width")), number(said.get("height")));
                let screen = screen(said.get("screen"));
                let laid = match said.get("view").and_then(Value::as_str) {
                    Some(view) => project.plot_seen(
                        &script,
                        &ran,
                        line,
                        (wide, high),
                        screen.as_deref(),
                        view,
                    ),
                    None => project.plot_shown(&script, &ran, line, wide, high, screen.as_deref()),
                };
                answer(&laid, &[]);
            }
            "plotScene" | "plotWrites" => {
                let line = whole(number(said.get("line")));
                let view = said.get("view").and_then(Value::as_str).unwrap_or("{}");
                let seen = if kind == "plotScene" {
                    project.plot_scene(&script, &ran, line, view)
                } else {
                    project.plot_writes(&script, &ran, line, view)
                };
                answer(&seen, &[]);
            }
            "printedAt" => answer(
                &project.printed_at(&script, &ran, whole(number(said.get("width"))) as usize),
                &[],
            ),
            "dependencies" => answer(&project.dependencies(&script, &ran), &[]),
            "frame" => match project.frame(&text(said.get("name"))) {
                Some(bytes) => answer(
                    &json!({ "type": "frame", "name": echoed("name"), "bytes": true }).to_string(),
                    &bytes,
                ),
                None => refuse(&format!(
                    "no frame called `{}` in the last run",
                    text(said.get("name"))
                )),
            },
            "read" => match project.file(&text(said.get("path"))) {
                Some(bytes) => answer(
                    &json!({ "type": "read", "path": echoed("path"), "bytes": true }).to_string(),
                    &bytes,
                ),
                None => answer(
                    &json!({ "type": "read", "path": echoed("path"), "bytes": null }).to_string(),
                    &[],
                ),
            },
            _ => {}
        }
    }
}

/// The three files of the engine's build, each by the name the build gives it and whether
/// the engine is still without it (`engineFiles`): as the worker's script answers, which
/// reads the help file's count of pages waited for as yes or no. The engine linked here has
/// all three inside, and waits for none.
fn engine_files() -> String {
    use zeff_engine::{data_file, help_file, readers_file};
    // A registry that could not be built waits for no page: no file would give it one.
    let pages = zeff_engine::registry::registry().map_or(0, help_file::waiting);
    json!({
        "type": "engineFiles",
        "help": { "name": help_file::name(), "waiting": pages > 0 },
        "data": { "name": data_file::name(), "waiting": data_file::waiting() },
        "readers": { "name": readers_file::name(), "waiting": readers_file::waiting() },
    })
    .to_string()
}

/// One of the three files given to the engine (`supply`): the name of the file taken, or the
/// engine's own words for why it takes none; `None` where `which` names none of the three.
/// The engine linked here has each inside, so it takes none: bytes that are no such file it
/// refuses as that, and the file of its own build as one it has inside.
fn supplied(which: Option<&Value>, file: &[u8]) -> Option<Result<String, String>> {
    use zeff_engine::{data_file, help_file, readers_file};
    // Written as a chain, and not as the arms of a `match`: the arms of this module are read
    // by `tools/check-engine.mjs` as the names of the messages the program answers.
    let which = which.and_then(Value::as_str)?;
    if which == "help" {
        Some(match zeff_engine::registry::registry() {
            Ok(registry) => help_file::supply(registry, file).map(|_| help_file::name()),
            Err(_) => Err("the engine's functions could not be listed".to_string()),
        })
    } else if which == "data" {
        Some(data_file::supply(file).map(|_| data_file::name()))
    } else if which == "readers" {
        // The readers' file is a WebAssembly file, which a browser starts beside the engine:
        // the engine here has its readers inside, as a test of this module holds, and a
        // program has no way to start one.
        Some(Err(readers_file::Refused::Inside.to_string()))
    } else {
        None
    }
}

/// The statements of a text as the first message of a run: `{type: "ranges", statements}`.
fn ranges(script: &str, text: &str) -> String {
    let statements = serde_json::from_str::<Value>(&zemp_worker::statements_json(script, text))
        .ok()
        .and_then(|read| read.get("statements").cloned())
        .unwrap_or_else(|| json!([]));
    json!({ "type": "ranges", "statements": statements }).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    /// A port that carries less than the program's does, and keeps what it carried.
    struct Small {
        head_most: u64,
        body_most: u64,
        posted: RefCell<Vec<(Value, usize)>>,
    }

    impl Port for Small {
        fn post(&self, head: &str, body: &[u8]) -> Result<(), TooLong> {
            crate::frames::carries(head.len(), body.len(), self.head_most, self.body_most)?;
            self.posted
                .borrow_mut()
                .push((serde_json::from_str(head).unwrap(), body.len()));
            Ok(())
        }
    }

    /// On a thread with the stack the engine's has in the program, and with the program's
    /// flags as they are when it starts: no other test that touches them runs meanwhile.
    fn on_the_engines_stack(work: impl FnOnce() + Send + 'static) {
        let _turn = crate::flags::ONE_AT_A_TIME
            .lock()
            .unwrap_or_else(|held| held.into_inner());
        crate::flags::as_at_the_start();
        crate::flags::begin();
        std::thread::Builder::new()
            .stack_size(zeff_engine::worker::STACK_SIZE)
            .spawn(work)
            .unwrap()
            .join()
            .unwrap();
    }

    #[test]
    fn an_answer_too_long_to_be_carried_becomes_an_error_that_carries_its_id() {
        on_the_engines_stack(|| {
            let port = Small {
                head_most: 3_000,
                body_most: 100,
                posted: RefCell::new(Vec::new()),
            };
            let mut served = Served::new(&port, None, None);
            served.hear(&json!({"type": "open", "name": "demo", "id": 1}), &[]);
            // A head that is too long: the outcome of a run that prints five thousand bytes.
            let long = "for i in 1..50 {\n    print(\"".to_string() + &"x".repeat(99) + "\")\n}\n";
            served.hear(
                &json!({"type": "run", "script": "scripts/main.zeff", "text": long, "id": "two"}),
                &[],
            );
            // A body that is too long: a file of two hundred bytes, asked for.
            served.hear(
                &json!({"type": "file", "path": "data/long.bin", "bytes": true, "id": 3}),
                &[7; 200],
            );
            served.hear(
                &json!({"type": "read", "path": "data/long.bin", "id": 4}),
                &[],
            );
            // And one that is carried, after them: the program goes on.
            served.hear(
                &json!({"type": "run", "script": "scripts/main.zeff", "text": "print(1)\n", "id": 5}),
                &[],
            );
            let posted = port.posted.borrow();
            let answers: Vec<&Value> = posted
                .iter()
                .map(|(head, _)| head)
                .filter(|head| head.get("id").is_some() && head["type"] != "output")
                .filter(|head| head["type"] != "pass" && head["type"] != "statement")
                .collect();
            let of = |id: Value| -> &Value {
                answers
                    .iter()
                    .copied()
                    .find(|head| {
                        head["id"] == id
                            && (head["type"] == "error"
                                || head["type"] == "done"
                                || head["type"] == "read")
                    })
                    .unwrap_or_else(|| panic!("no answer to {id}: {answers:?}"))
            };
            let run = of(json!("two"));
            assert_eq!(run["type"], "error", "{run}");
            let message = run["message"].as_str().unwrap();
            assert!(
                message.starts_with("the head of the answer is ")
                    && message.ends_with(" bytes, more than a frame can carry"),
                "{message}"
            );
            assert_eq!(
                *of(json!(4)),
                json!({"type": "error", "id": 4, "message": "the body of the answer is 200 bytes, more than a frame can carry"})
            );
            let last = of(json!(5));
            assert_eq!(
                (&last["type"], &last["stdout"]),
                (&json!("done"), &json!("1\n"))
            );
        });
    }

    #[test]
    fn keeping_is_refused_before_a_project_is_opened_and_where_there_is_no_folder() {
        on_the_engines_stack(|| {
            let port = Small {
                head_most: 1 << 20,
                body_most: 1 << 20,
                posted: RefCell::new(Vec::new()),
            };
            let mut served = Served::new(&port, None, None);
            served.hear(
                &json!({"type": "keep", "paths": ["output/a.svg"], "id": 1}),
                &[],
            );
            served.hear(&json!({"type": "open", "name": "demo", "id": 2}), &[]);
            served.hear(
                &json!({"type": "keep", "paths": ["output/a.svg"], "id": 3}),
                &[],
            );
            let posted = port.posted.borrow();
            let said: Vec<String> = posted
                .iter()
                .filter(|(head, _)| head["type"] == "error")
                .map(|(head, _)| format!("{}: {}", head["id"], head["message"].as_str().unwrap()))
                .collect();
            assert_eq!(
                said,
                [
                    "1: files were to be kept before a project was opened",
                    "3: files were to be kept, and the program was started on no folder",
                ]
            );
        });
    }

    #[test]
    fn a_help_page_is_given_as_data_in_the_engines_own_record_and_a_name_nothing_has_is_said() {
        on_the_engines_stack(|| {
            let port = Small {
                head_most: 1 << 20,
                body_most: 1 << 20,
                posted: RefCell::new(Vec::new()),
            };
            // Asked with no project open.
            let mut served = Served::new(&port, None, None);
            for (id, name) in [(1, "reg"), (2, "histogram"), (3, "histogram of a frame")] {
                served.hear(&json!({"type": "helpData", "name": name, "id": id}), &[]);
            }
            served.hear(
                &json!({"type": "helpData", "name": "no_such", "id": 4}),
                &[],
            );
            served.hear(&json!({"type": "helpData", "id": 5}), &[]);
            let posted = port.posted.borrow();
            assert_eq!(posted.len(), 5);
            let registry = zeff_engine::registry::registry().unwrap();
            for (at, name, kind) in [
                (0, "reg", "function"),
                (1, "histogram", "functions"),
                (2, "histogram of a frame", "function"),
            ] {
                let head = &posted[at].0;
                assert_eq!(head["type"], "helpData");
                assert_eq!(head["id"], at + 1);
                assert_eq!(head["record"]["type"], "help");
                assert_eq!(head["record"]["format"], zeff_engine::help::FORMAT);
                assert_eq!(head["record"]["name"], name);
                assert_eq!(head["record"]["kind"], kind);
                // The record is the engine's, member for member.
                let found = zeff_engine::help::find(registry, name).unwrap();
                let theirs: Value = serde_json::from_str(&found.json(registry, name)).unwrap();
                assert_eq!(head["record"], theirs);
            }
            // The text that crosses holds the engine's record as the engine wrote it.
            let reg = zeff_engine::help::find(registry, "reg").unwrap();
            assert_eq!(
                help_data("reg"),
                format!(
                    "{{\"type\": \"helpData\", \"record\": {}}}",
                    reg.json(registry, "reg")
                )
            );
            // An argument is there as data: its name, whether it is written with its name,
            // its type, its default, whether other functions share it, and its text.
            let level = posted[0].0["record"]["page"]["arguments"]
                .as_array()
                .unwrap()
                .iter()
                .find(|one| one["name"] == "level")
                .unwrap();
            assert_eq!(level["option"], true);
            assert_eq!(level["type"], "Float");
            assert_eq!(level["default"], "0.95");
            assert_eq!(level["shared"], true);
            assert!(
                level["text"]
                    .as_str()
                    .unwrap()
                    .starts_with("Confidence level")
            );
            // A name nothing has: the engine's sentence, and no record. A message with no
            // name asks for the name the worker's script would make of none.
            for (at, name) in [(3, "no_such"), (4, "undefined")] {
                assert_eq!(
                    posted[at].0,
                    json!({
                        "type": "helpData",
                        "record": null,
                        "message": zeff_engine::help::find(registry, name).unwrap_err(),
                        "id": at + 1,
                    })
                );
                assert!(
                    posted[at].0["message"]
                        .as_str()
                        .unwrap()
                        .starts_with(&format!("no function or package is called `{name}`"))
                );
            }
        });
    }

    #[test]
    fn a_text_is_read_into_its_calls_with_no_project_and_a_message_without_a_text_reads_none() {
        on_the_engines_stack(|| {
            let port = Small {
                head_most: 1 << 20,
                body_most: 1 << 20,
                posted: RefCell::new(Vec::new()),
            };
            let mut served = Served::new(&port, None, None);
            let text = "let m = staff.reg(pay ~ tenure, se: robust)\n";
            served.hear(&json!({"type": "calls", "text": text, "id": 1}), &[]);
            served.hear(&json!({"type": "calls", "id": 2}), &[]);
            served.hear(&json!({"type": "calls", "text": 7, "id": 3}), &[]);
            let posted = port.posted.borrow();
            assert_eq!(posted.len(), 3);
            // What `calls` gives, with the asking's number and nothing else.
            let mut whole: Value = serde_json::from_str(&calls::calls(text)).unwrap();
            whole["id"] = json!(1);
            assert_eq!(posted[0].0, whole);
            assert_eq!(posted[0].0["calls"][0]["name"], "reg");
            assert_eq!(posted[0].0["statements"][0]["binds"]["name"], "m");
            for (at, id) in [(1, 2), (2, 3)] {
                assert_eq!(
                    posted[at].0,
                    json!({"type": "calls", "statements": [], "calls": [], "faults": 0, "id": id})
                );
            }
            drop(posted);
            // With the place of a question mark typed in a call, the text is read without it.
            let typed = "staff.summary(age, ?)\n";
            served.hear(
                &json!({"type": "calls", "text": typed, "ask": 19, "id": 4}),
                &[],
            );
            served.hear(
                &json!({"type": "calls", "text": typed, "ask": "19", "id": 5}),
                &[],
            );
            let posted = port.posted.borrow();
            let mut whole: Value = serde_json::from_str(&calls::asked(typed, 19)).unwrap();
            whole["id"] = json!(4);
            assert_eq!(posted[3].0, whole);
            assert_eq!(posted[3].0["asked"]["text"], "staff.summary(age)\n");
            // A place that is no number asks nothing: the text is read as it is, with its fault.
            assert_eq!(posted[4].0.get("asked"), None);
            assert_eq!(posted[4].0["faults"], 1);
        });
    }

    #[test]
    fn a_text_is_run_with_its_hashes_on_the_files_the_page_put_and_not_before_a_project() {
        on_the_engines_stack(|| {
            let port = Small {
                head_most: 1 << 20,
                body_most: 1 << 20,
                posted: RefCell::new(Vec::new()),
            };
            let text = "let pay = import(\"data/pay.csv\")\npay.mean(wage)\n";
            let asking = |id: u64| json!({"type": "hashed", "script": "scripts/main.zeff", "text": text, "id": id});
            let mut served = Served::new(&port, None, None);
            served.hear(&asking(1), &[]);
            served.hear(&json!({"type": "open", "name": "demo", "id": 2}), &[]);
            // Before the file is there the run fails, and says which file.
            served.hear(&asking(3), &[]);
            served.hear(
                &json!({"type": "file", "path": "data/pay.csv", "id": 4}),
                b"id,wage\n1,12\n2,20\n",
            );
            served.hear(&asking(5), &[]);
            served.hear(&asking(6), &[]);
            let posted = port.posted.borrow();
            let of = |id: u64| {
                &posted
                    .iter()
                    .find(|(head, _)| head["id"] == id)
                    .unwrap_or_else(|| panic!("no answer to {id}"))
                    .0
            };
            assert_eq!(of(1)["type"], "error");
            assert_eq!(
                of(1)["message"],
                "a text was to be run with its hashes before a project was opened"
            );
            assert_eq!(of(3)["type"], "hashed");
            assert_eq!(of(3)["exitCode"], 1, "{}", of(3));
            assert!(
                of(3)["stderr"].as_str().unwrap().contains("data/pay.csv"),
                "{}",
                of(3)
            );
            // With the file the page put, each statement has its hash, and the mean is said.
            let ran = of(5);
            assert_eq!(ran["type"], "hashed");
            assert_eq!(ran["script"], "scripts/main.zeff");
            assert_eq!(ran["exitCode"], 0, "{ran}");
            let statements = ran["statements"].as_array().unwrap();
            assert_eq!(statements.len(), 2);
            assert_eq!(statements[1]["line"], 2);
            assert_eq!(statements[1]["stdout"], "16\n");
            for statement in statements {
                assert_eq!(statement["hash"].as_str().unwrap().len(), 64, "{statement}");
            }
            // Asked again, the same answer but for the asking's number.
            let mut again = of(6).clone();
            again["id"] = json!(5);
            assert_eq!(&again, ran);
        });
    }

    #[test]
    fn the_engine_is_whole_it_waits_for_none_of_its_three_files_and_takes_none() {
        on_the_engines_stack(|| {
            let port = Small {
                head_most: 1 << 20,
                body_most: 1 << 20,
                posted: RefCell::new(Vec::new()),
            };
            // Asked with no project open, as the worker's script answers them.
            let mut served = Served::new(&port, None, None);
            served.hear(&json!({"type": "engineFiles", "id": 1}), &[]);
            for (id, which) in [(2, "help"), (3, "data"), (4, "readers"), (5, "pages")] {
                served.hear(
                    &json!({"type": "supply", "which": which, "id": id}),
                    b"no file of any build",
                );
            }
            served.hear(&json!({"type": "supply", "id": 6}), &[]);
            // The files of this very build, which the engine writes from what it has inside.
            let pages = zeff_engine::help_file::text().unwrap();
            let data = zeff_engine::data_file::bytes().unwrap();
            served.hear(
                &json!({"type": "supply", "which": "help", "id": 7}),
                pages.as_bytes(),
            );
            served.hear(&json!({"type": "supply", "which": "data", "id": 8}), &data);
            let posted = port.posted.borrow();
            let files = &posted[0].0;
            assert_eq!(files["type"], "engineFiles");
            assert_eq!(files["id"], 1);
            // Each is named as the build names it: the engine's version, then a digest of
            // what the file holds.
            let version = zemp_worker::engine_version();
            for (which, begins, ends) in [
                ("help", "zeff-help-", ".txt"),
                ("data", "zeff-data-", ".bin"),
                ("readers", "zeff-readers-", ".wasm"),
            ] {
                let name = files[which]["name"].as_str().unwrap();
                let digest = name
                    .strip_prefix(&format!("{begins}{version}-"))
                    .and_then(|rest| rest.strip_suffix(ends))
                    .unwrap_or_else(|| panic!("{name}"));
                assert_eq!(digest.len(), 16, "{name}");
                assert!(digest.bytes().all(|one| one.is_ascii_hexdigit()), "{name}");
                assert_eq!(files[which]["waiting"], false, "{which}");
            }
            let said: Vec<String> = posted[1..]
                .iter()
                .map(|(head, _)| {
                    assert_eq!(head["type"], "error", "{head}");
                    format!("{}: {}", head["id"], head["message"].as_str().unwrap())
                })
                .collect();
            assert_eq!(
                said,
                [
                    "2: this is not a help file of Zeff",
                    "3: this is not a sample data file of Zeff",
                    "4: this engine has its readers inside and takes no readers' file",
                    "5: no such file of the engine: pages",
                    "6: no such file of the engine: undefined",
                    "7: this engine has its help pages inside and takes no help file",
                    "8: this engine has its sample data inside and takes no sample data file",
                ]
            );
            // What the program says of the readers without asking the engine is true of it.
            assert!(!zeff_engine::readers_file::waiting());
        });
    }

    #[test]
    fn what_the_program_is_at_is_a_message_of_its_own_with_the_work_and_its_files() {
        let folder: Value = serde_json::from_str(&at("folder", 0)).unwrap();
        assert_eq!(
            folder,
            json!({ "type": "at", "what": "folder", "files": 0 })
        );
        let keep: Value = serde_json::from_str(&at("keep", 1234)).unwrap();
        assert_eq!(keep, json!({ "type": "at", "what": "keep", "files": 1234 }));
    }

    #[test]
    fn a_member_is_added_at_the_end_of_an_object_and_the_rest_is_left_as_written() {
        assert_eq!(
            with("{\"type\": \"done\", \"x\": 0.10}", "id", "7"),
            "{\"type\": \"done\", \"x\": 0.10, \"id\": 7}"
        );
        assert_eq!(with("{}", "id", "\"a\""), "{\"id\": \"a\"}");
        assert_eq!(with("{ }\n", "example", "true"), "{ \"example\": true}");
    }

    #[test]
    fn values_are_read_as_the_workers_script_reads_them() {
        let said: Value = serde_json::from_str(
            r#"{"a": "dance", "n": 3, "f": 2.5, "z": null, "t": true, "list": [1, null, "b"], "big": 4294967297}"#,
        )
        .unwrap();
        assert_eq!(text(said.get("a")), "dance");
        assert_eq!(text(said.get("n")), "3");
        assert_eq!(text(said.get("f")), "2.5");
        assert_eq!(text(said.get("z")), "null");
        assert_eq!(text(said.get("none")), "undefined");
        assert_eq!(text(said.get("list")), "1,,b");
        assert_eq!(number(said.get("n")), 3.0);
        assert_eq!(number(said.get("a")), 0.0);
        assert_eq!(number(said.get("none")), 0.0);
        assert_eq!(whole(number(said.get("big"))), 1);
        assert_eq!(whole(-1.0), 4_294_967_295);
        assert_eq!(whole(2.9), 2);
        assert_eq!(width(said.get("n")), 3);
        assert_eq!(width(said.get("f")), 0, "a width is a whole number");
        assert_eq!(width(said.get("a")), 0);
        assert_eq!(screen(said.get("z")), None);
        assert_eq!(screen(said.get("a")).as_deref(), Some("dance"));
    }

    #[test]
    fn a_whole_number_passes_through_as_it_is_and_a_long_decimal_may_move_in_its_last_place() {
        // Where a message of the host is taken apart and put together again, a number is
        // read and written by the JSON library. A whole number is kept as it is, as far as a
        // page can hold one (below 2 to the 53), and so is a short decimal.
        for written in [
            "0",
            "-1",
            "18412",
            "4294967297",
            "9007199254740991",
            "-9007199254740991",
            "0.1",
            "24.5333",
            "2.5e-7",
            "-0.0",
        ] {
            let read: Value = serde_json::from_str(written).unwrap();
            let again = read.to_string();
            let first: f64 = written.parse().unwrap();
            let second: f64 = again.parse().unwrap();
            assert_eq!(
                first.to_bits(),
                second.to_bits(),
                "{written} became {again}"
            );
        }
        // A long decimal is not: the library, with the options the engine takes it with,
        // reads some of them as the neighbouring value. Pinned here as it is, so that the
        // record says no more than holds; the answers that are taken apart hold whole numbers
        // only, which the program's own tests see to.
        let moved = ["1.07156603914658259e-75", "8.15275738908035e-9"]
            .iter()
            .filter(|written| {
                let read: Value = serde_json::from_str(written).unwrap();
                let first: f64 = written.parse().unwrap();
                let second: f64 = read.to_string().parse().unwrap();
                first.to_bits() != second.to_bits()
            })
            .count();
        assert_eq!(moved, 2);
    }
}
