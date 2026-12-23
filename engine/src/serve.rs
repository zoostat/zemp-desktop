//! The messages of Zemp Lite's worker, answered one for one.
//!
//! This is `lite/worker/js/host.mjs` again, in Rust: the worker's script carries the messages
//! between the interface and the host in a browser, and this carries the same messages
//! between the app and the same host here. Each message in is a frame whose head is the
//! message and whose body is the bytes it carries; each message out likewise. What the host
//! answers is passed on as the host wrote it, character for character; where the worker's
//! script takes an answer apart and puts it together again (the two indexes, a page, the
//! outcome of an example), so does this, and every number in it stays the same number.
//!
//! Four things differ from the worker's script, and no other:
//!
//! - Bytes travel in a frame's body. A message that carries bytes in a browser (`file` in;
//!   `frame` and `read` out) says `"bytes": true` in its head here, and `"bytes": null` where
//!   the worker's has `null`.
//! - The cancel flag is no shared memory. `open` and `example` carry no flag here, and a
//!   flag's value comes in frames of its own, with the number of the project or the example
//!   it belongs to (see `flags`).
//! - Where the program was started on a folder, a project is that folder: it is read from the
//!   disk when the project is opened and looked at again before the project's code is run or
//!   checked, and what a run wrote is written into it (see `folder`). The program then says
//!   two things the worker never says: `unread`, the files it did not bring in, and
//!   `unwritten`, the files a run wrote that it could not write into the folder.
//! - The report of a failure names this machine, as `zeff report-bug` names it.

use serde_json::{Value, json};
use zemp_worker::{Asked, EXAMPLES_SCRIPT, Host, Shown};

use crate::flags;
use crate::folder::{Folder, Left};

/// Where the answers go.
pub trait Port {
    /// One message out: its head, and the bytes it carries.
    fn post(&self, head: &str, body: &[u8]);
}

/// The messages that need a project, each with what the worker says of one that came before a
/// project was opened.
const OF_A_PROJECT: [(&str, &str); 15] = [
    ("file", "a file was sent"),
    ("remove", "a file was to be forgotten"),
    ("run", "a run was asked for"),
    ("frame", "a frame was asked for"),
    ("read", "a file was asked for"),
    ("check", "a check was asked for"),
    ("printedAt", "the prints were asked for at another width"),
    ("plotSvg", "a plot was asked for at a size"),
    ("dependencies", "the dependencies were asked for"),
    ("language", "the language server was asked"),
    ("help", "a help page was asked for"),
    ("rows", "rows of a frame were asked for"),
    ("filter", "a filter was asked for"),
    ("vars", "the bindings were asked for"),
    ("report", "a report was asked for"),
];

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

/// The files left, as a message of the program's own.
fn left_message(kind: &str, left: &[Left]) -> String {
    json!({
        "type": kind,
        "files": left
            .iter()
            .map(|one| json!({ "path": one.path, "why": one.why, "said": one.said }))
            .collect::<Vec<_>>(),
    })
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
    /// The session of the last example of Help, and the text it ran.
    example: Option<(Host, String)>,
}

impl<'a> Served<'a> {
    pub fn new(port: &'a dyn Port, device: Option<u64>, folder: Option<Folder>) -> Served<'a> {
        Served {
            port,
            device,
            platform: format!("{} {}", std::env::consts::ARCH, std::env::consts::OS),
            folder,
            project: None,
            example: None,
        }
    }

    /// The worker says it is ready, with the engine's version.
    pub fn ready(&self) {
        self.port.post(
            &json!({ "type": "ready", "version": zemp_worker::engine_version() }).to_string(),
            &[],
        );
    }

    /// Bring the host in step with the folder, where there is one, and tell what was left.
    fn look(&mut self) {
        if let (Some(folder), Some(project)) = (self.folder.as_mut(), self.project.as_ref()) {
            let left = folder.bring(project);
            if !left.is_empty() {
                self.port.post(&left_message("unread", &left), &[]);
            }
        }
    }

    /// One message in: its head, read as JSON, and its body.
    pub fn hear(&mut self, said: &Value, body: &[u8]) {
        let id = said.get("id").map(Value::to_string);
        let port = self.port;
        // An answer carries the `id` of what it answers, where that had one.
        let answer = |reply: &str, bytes: &[u8]| match &id {
            Some(id) => port.post(&with(reply, "id", id), bytes),
            None => port.post(reply, bytes),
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
                self.project = Some(Host::new(&name));
                flags::project_opened();
                if let Some(folder) = self.folder.as_mut() {
                    folder.forget();
                }
                self.look();
                answer(
                    &json!({ "type": "opened", "name": echoed("name") }).to_string(),
                    &[],
                );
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
                flags::example_begins(limit);
                port.post(
                    &with(&ranges(EXAMPLES_SCRIPT, &ran), "example", "true"),
                    &[],
                );
                let asked = Asked {
                    device_bytes: self.device,
                    width: width(said.get("width")),
                    only: None,
                    aside: false,
                };
                let done = host.run(EXAMPLES_SCRIPT, &ran, &asked, flags::cancelled, &|event| {
                    port.post(&with(event, "example", "true"), &[]);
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
        // The project's code is run or read as the disk has it now. What only shows the last
        // run again (its rows, its frames, its prints, its plots, a filter of its rows) looks
        // at nothing: it is of that run.
        if matches!(
            kind,
            "run" | "check" | "dependencies" | "language" | "help" | "vars" | "report"
        ) {
            self.look();
        }
        let Some(project) = self.project.as_ref() else {
            return;
        };
        let script = text(said.get("script"));
        let ran = text(said.get("text"));
        match kind {
            "file" => {
                let path = text(said.get("path"));
                let put = match self.folder.as_mut() {
                    // The project's own file is held with the budget of the desktop app, as
                    // it is when read from the disk.
                    Some(folder) if path.trim_start_matches('/') == "zeff.toml" => {
                        project.add_file(&path, &folder.manifest(body.to_vec()))
                    }
                    _ => project.add_file(&path, body),
                };
                // What the interface puts in stands until the disk has another at that path:
                // a text the reader has typed and the app has not yet written.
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
                port.post(&ranges(&script, &ran), &[]);
                let only: Option<Vec<u32>> = said
                    .get("only")
                    .and_then(Value::as_array)
                    .map(|lines| lines.iter().map(|line| whole(number(Some(line)))).collect());
                let asked = Asked {
                    device_bytes: self.device,
                    width: width(said.get("width")),
                    only: only.as_deref(),
                    aside: said.get("aside") == Some(&Value::Bool(true)),
                };
                let done = project.run(&script, &ran, &asked, flags::cancelled, &|event| {
                    port.post(event, &[]);
                });
                if let Some(folder) = self.folder.as_mut() {
                    let written: Vec<String> = serde_json::from_str::<Value>(&done)
                        .ok()
                        .and_then(|done| {
                            done.get("written").and_then(Value::as_array).map(|paths| {
                                paths
                                    .iter()
                                    .filter_map(|path| path.as_str().map(str::to_string))
                                    .collect()
                            })
                        })
                        .unwrap_or_default();
                    let left = folder.write_back(project, &written);
                    if !left.is_empty() {
                        port.post(&left_message("unwritten", &left), &[]);
                    }
                }
                answer(&done, &[]);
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
                answer(&project.filter(&text(said.get("name")), &condition), &[]);
            }
            "help" => answer(&project.help(&text(said.get("name"))), &[]),
            "language" => answer(
                &format!(
                    "{{\"type\": \"language\", \"messages\": {}}}",
                    project.language(&text(said.get("body")))
                ),
                &[],
            ),
            "check" => answer(&project.check(&script, &ran), &[]),
            "plotSvg" => answer(
                &project.plot_shown(
                    &script,
                    &ran,
                    whole(number(said.get("line"))),
                    number(said.get("width")),
                    number(said.get("height")),
                    screen(said.get("screen")).as_deref(),
                ),
                &[],
            ),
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
    fn a_number_read_and_written_again_is_the_same_number() {
        // Where a message of the host is taken apart and put together again, a number is
        // read and written by the JSON library; what the page then reads is the same number,
        // to the last bit.
        for written in [
            "0.1",
            "24.5333",
            "2.5e-7",
            "1e300",
            "-0.0",
            "18412",
            "9007199254740993",
            "0.30000000000000004",
            "5e-324",
            "1.7976931348623157e308",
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
    }
}
