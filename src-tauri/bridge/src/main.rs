//! The bridge of the browser tests (release 0.1, step 4a).
//!
//! The page is tested in a browser, where no app stands behind it. This small program stands
//! behind the tests in the app's place. It opens one project as a window of the app does, by
//! the core's own code (the desk, which takes the project's lock), and it answers the page's
//! commands on the project's files by the core's own code too (`zemp_desktop_core::files`).
//! So what a test sees of a folder is what the app does with one. The tests alone start it:
//! it is never part of the app.
//!
//! It is given a project's folder. It says on one line of its output that it is ready,
//! `{"ready": {"label": …, "name": …, "root": …}}`, or why the folder was not opened,
//! `{"refused": {"title": …, "body": …}}`. Then it reads one question to a line of its input,
//! as JSON, `{"id": 1, "command": "files_list", "path": "scripts"}`, a file's bytes travelling
//! as hexadecimal digits under `"hex"`, and answers each on one line: `{"id": 1, "ok": …}`,
//! or `{"id": 1, "refused": {"code": …, "said": …}}` as the app refuses, or
//! `{"id": 1, "error": …}` for a question the app's core does not answer at all. It ends when
//! its input ends, and gives the project up.

use std::io::{self, BufRead, Write};
use std::path::Path;
use std::process::ExitCode;

use serde::Deserialize;
use serde_json::{json, Value};
use zemp_desktop_core::desk::{Arrival, Desk};
use zemp_desktop_core::files;
use zemp_desktop_core::lock::{self, Holder};
use zemp_desktop_core::words::{self, Refusal};

/// What a project's lock names as its holder while the bridge has it.
const PROGRAM: &str = "the bridge of Zemp Desktop's tests";

/// One question, as a line of the input gives it.
#[derive(Debug, Deserialize)]
struct Asked {
    id: u64,
    command: String,
    #[serde(default)]
    path: String,
    #[serde(default)]
    hex: Option<String>,
}

/// What a question comes to.
#[derive(Debug, PartialEq)]
enum Answer {
    /// Done, with what the page is given.
    Ok(Value),
    /// Refused, as the app refuses it.
    Refused(Refusal),
    /// Not a question the app's core answers.
    Error(String),
}

/// The commands on a project's files, as `src-tauri/commands.in` lists them.
const COMMANDS: [&str; 6] = [
    "files_list",
    "files_kind",
    "files_read",
    "files_write",
    "files_make",
    "files_remove",
];

/// Answer one question for the window under `label`, as the app answers its page.
fn answer(desk: &Desk, label: &str, asked: &Asked) -> Answer {
    if !COMMANDS.contains(&asked.command.as_str()) {
        return Answer::Error(format!("the core has no command {}", asked.command));
    }
    let folder = match files::folder_of(desk, label) {
        Ok(folder) => folder,
        Err(refusal) => return Answer::Refused(refusal),
    };
    let path = asked.path.as_str();
    let done = match asked.command.as_str() {
        "files_list" => files::list(&folder, path).map(|entries| json!(entries)),
        "files_kind" => files::kind(&folder, path).map(|kind| json!(kind)),
        "files_read" => {
            files::read(&folder, path).map(|bytes| json!(bytes.map(|bytes| files::hex_of(&bytes))))
        }
        "files_write" => {
            let Some(bytes) = asked.hex.as_deref().and_then(files::bytes_of_hex) else {
                return Answer::Error(
                    "files_write is given a file's bytes as hexadecimal digits".to_string(),
                );
            };
            files::write(&folder, path, &bytes).map(|()| Value::Null)
        }
        "files_make" => files::make(&folder, path).map(|()| Value::Null),
        _ => files::remove(&folder, path).map(|()| Value::Null),
    };
    match done {
        Ok(given) => Answer::Ok(given),
        Err(refusal) => Answer::Refused(refusal),
    }
}

/// The line that answers the question numbered `id`.
fn line(id: u64, answer: &Answer) -> Value {
    match answer {
        Answer::Ok(given) => json!({ "id": id, "ok": given }),
        Answer::Refused(refusal) => json!({ "id": id, "refused": refusal }),
        Answer::Error(why) => json!({ "id": id, "error": why }),
    }
}

/// The line that answers a line of the input.
fn reply(desk: &Desk, label: &str, asked: &str) -> Value {
    match serde_json::from_str::<Asked>(asked) {
        Ok(asked) => line(asked.id, &answer(desk, label, &asked)),
        Err(why) => json!({ "error": format!("not a question: {why}") }),
    }
}

fn say(said: &Value) -> io::Result<()> {
    let mut out = io::stdout().lock();
    writeln!(out, "{said}")?;
    out.flush()
}

fn main() -> ExitCode {
    let mut given = std::env::args_os().skip(1);
    let (Some(folder), None) = (given.next(), given.next()) else {
        eprintln!("usage: bridge <a project's folder>");
        return ExitCode::from(2);
    };
    let mut desk = Desk::default();
    let holder = Holder::this_process(PROGRAM, &lock::now());
    let label = match desk.arrive(Path::new(&folder), &holder) {
        Ok(Arrival::New {
            label,
            name,
            project,
            ..
        }) => {
            let ready = json!({ "ready": { "label": label, "name": name, "root": project.root } });
            if say(&ready).is_err() {
                return ExitCode::FAILURE;
            }
            label
        }
        Ok(Arrival::Forward(label)) => label,
        Err(refused) => {
            let said = words::refused(&refused, false);
            let _ = say(&json!({ "refused": { "title": said.title, "body": said.body } }));
            return ExitCode::FAILURE;
        }
    };
    for asked in io::stdin().lock().lines() {
        let Ok(asked) = asked else { break };
        if asked.trim().is_empty() {
            continue;
        }
        if say(&reply(&desk, &label, &asked)).is_err() {
            break;
        }
    }
    desk.leave_all();
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    /// A project in a temporary place, opened as the bridge opens one.
    fn opened() -> (tempfile::TempDir, PathBuf, Desk, String) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("wages");
        std::fs::create_dir_all(root.join("scripts")).unwrap();
        std::fs::write(root.join("zeff.toml"), "[project]\nname = \"wages\"\n").unwrap();
        std::fs::write(root.join("scripts/main.zeff"), "let a = 1\n").unwrap();
        let mut desk = Desk::default();
        let holder = Holder::this_process(PROGRAM, "2026-12-23 20:10");
        let Ok(Arrival::New { label, .. }) = desk.arrive(&root, &holder) else {
            panic!("a project that is free is opened");
        };
        (dir, root, desk, label)
    }

    #[test]
    fn each_command_on_a_projects_files_is_answered_as_the_app_answers_it() {
        let (_dir, root, desk, label) = opened();
        let ask = |asked: &str| reply(&desk, &label, asked);
        assert_eq!(
            ask(r#"{"id":1,"command":"files_kind","path":"scripts/main.zeff"}"#),
            json!({ "id": 1, "ok": "file" })
        );
        assert_eq!(
            ask(r#"{"id":2,"command":"files_kind","path":"output"}"#),
            json!({ "id": 2, "ok": null })
        );
        assert_eq!(
            ask(r#"{"id":3,"command":"files_read","path":"scripts/main.zeff"}"#),
            json!({ "id": 3, "ok": files::hex_of(b"let a = 1\n") })
        );
        assert_eq!(
            ask(r#"{"id":4,"command":"files_read","path":"scripts/none.zeff"}"#),
            json!({ "id": 4, "ok": null })
        );
        assert_eq!(
            ask(r#"{"id":5,"command":"files_write","path":"output/table.tex","hex":"6162"}"#),
            json!({ "id": 5, "ok": null })
        );
        assert_eq!(std::fs::read(root.join("output/table.tex")).unwrap(), b"ab");
        assert_eq!(
            ask(r#"{"id":6,"command":"files_make","path":"data/raw"}"#),
            json!({ "id": 6, "ok": null })
        );
        assert!(root.join("data/raw").is_dir());
        let listed = ask(r#"{"id":7,"command":"files_list","path":"output"}"#);
        assert_eq!(listed["id"], 7);
        assert_eq!(listed["ok"][0]["name"], "table.tex");
        assert_eq!(listed["ok"][0]["kind"], "file");
        assert_eq!(listed["ok"][0]["size"], 2);
        assert!(listed["ok"][0]["changed"].is_u64());
        // The folder itself, by a question that names no path.
        let top = ask(r#"{"id":8,"command":"files_list"}"#);
        let names: Vec<_> = top["ok"]
            .as_array()
            .unwrap()
            .iter()
            .map(|entry| entry["name"].as_str().unwrap())
            .collect();
        assert_eq!(names, [".zeff", "data", "output", "scripts", "zeff.toml"]);
        assert_eq!(
            ask(r#"{"id":9,"command":"files_remove","path":"output"}"#),
            json!({ "id": 9, "ok": null })
        );
        assert!(!root.join("output").exists());
    }

    #[test]
    fn what_the_app_refuses_is_refused_in_the_apps_words() {
        let (dir, root, desk, label) = opened();
        let ask = |asked: &str| reply(&desk, &label, asked);
        let refused = ask(r#"{"id":1,"command":"files_read","path":"../wages/zeff.toml"}"#);
        assert_eq!(refused["refused"]["code"], "bad-path");
        assert_eq!(
            refused["refused"]["said"],
            "`../wages/zeff.toml` is not a path inside the project's folder."
        );
        let refused = ask(r#"{"id":2,"command":"files_write","path":".zeff/open.lock","hex":""}"#);
        assert_eq!(refused["refused"]["code"], "engines-own");
        // The lock is the bridge's own, as a window's is the app's.
        assert_eq!(
            lock::named(&root).map(|holder| holder.program).as_deref(),
            Some(PROGRAM)
        );
        // The folder moved away: nothing is done at its path.
        std::fs::rename(&root, dir.path().join("moved")).unwrap();
        let refused = ask(r#"{"id":3,"command":"files_list","path":""}"#);
        assert_eq!(
            refused,
            json!({ "id": 3, "refused": { "code": "gone", "said": words::FOLDER_MOVED } })
        );
    }

    #[test]
    fn a_question_the_core_does_not_answer_is_an_error_and_not_an_answer() {
        let (_dir, _root, desk, label) = opened();
        let ask = |asked: &str| reply(&desk, &label, asked);
        assert_eq!(
            ask(r#"{"id":1,"command":"open_folder"}"#),
            json!({ "id": 1, "error": "the core has no command open_folder" })
        );
        assert_eq!(
            ask(r#"{"id":2,"command":"files_write","path":"a.txt"}"#),
            json!({ "id": 2, "error": "files_write is given a file's bytes as hexadecimal digits" })
        );
        assert_eq!(
            ask(r#"{"id":3,"command":"files_write","path":"a.txt","hex":"6"}"#),
            json!({ "id": 3, "error": "files_write is given a file's bytes as hexadecimal digits" })
        );
        assert!(ask("not json")["error"]
            .as_str()
            .unwrap()
            .starts_with("not a question: "));
        // A window that holds no project is refused, as the start window is in the app.
        assert_eq!(
            line(
                4,
                &answer(
                    &desk,
                    "start",
                    &Asked {
                        id: 4,
                        command: "files_list".to_string(),
                        path: String::new(),
                        hex: None
                    }
                )
            ),
            json!({ "id": 4, "refused": { "code": "no-project", "said": words::NO_PROJECT_HERE } })
        );
    }
}
