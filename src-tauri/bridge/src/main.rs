//! The bridge of the browser tests (release 0.1, steps 4a and 4b).
//!
//! The page is tested in a browser, where no app stands behind it. This small program stands
//! behind the tests in the app's place. It opens one project as a window of the app does, by
//! the core's own code (the desk, which takes the project's lock), and it answers the page's
//! commands on the project's files by the core's own code too (`zemp_desktop_core::files`).
//! What the page gives it of what was typed it keeps and writes as the app does, by the same
//! code again (`zemp_desktop_core::keeping`). So what a test sees of a folder is what the app
//! does with one. The tests alone start it: it is never part of the app.
//!
//! It is given a project's folder. It says on one line of its output that it is ready,
//! `{"ready": {"label": …, "name": …, "root": …}}`, or why the folder was not opened,
//! `{"refused": {"title": …, "body": …}}`. Then it reads one question to a line of its input,
//! as JSON, `{"id": 1, "command": "files_list", "path": "scripts"}`, a file's bytes travelling
//! as hexadecimal digits under `"hex"`, and answers each on one line: `{"id": 1, "ok": …}`,
//! or `{"id": 1, "refused": {"code": …, "said": …}}` as the app refuses, or
//! `{"id": 1, "error": …}` for a question the app's core does not answer at all. One question
//! is answered late, and others meanwhile: `files_kept`, which waits until what was typed is
//! on the disk. It ends when its input ends: it writes what it still keeps, as a window that
//! closes does, and gives the project up.

use std::io::{self, BufRead, Write};
use std::path::Path;
use std::process::ExitCode;
use std::sync::{Mutex, MutexGuard};

use serde::Deserialize;
use serde_json::{json, Value};
use zemp_desktop_core::desk::{Arrival, Desk, NotHeld};
use zemp_desktop_core::files;
use zemp_desktop_core::folder::Folder;
use zemp_desktop_core::keeping::{File, Saver};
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
const COMMANDS: [&str; 8] = [
    "files_list",
    "files_kind",
    "files_read",
    "files_write",
    "files_make",
    "files_remove",
    "files_keep",
    "files_kept",
];

/// The command that is answered late: once what was typed is on the disk.
const KEPT: &str = "files_kept";

/// What stands behind the page: the open project, and what was typed in it that the disk
/// does not yet hold.
#[derive(Default)]
struct Behind {
    desk: Mutex<Desk>,
    saver: Saver,
}

impl Behind {
    fn desk(&self) -> MutexGuard<'_, Desk> {
        self.desk
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// The folder of the project that the window under `label` holds.
    fn folder_of(&self, label: &str) -> Result<Folder, Refusal> {
        files::folder_of(&self.desk(), label)
    }

    /// Write a text that was kept, in the folder its window holds now, as the app does.
    fn write(&self, file: &File, text: &[u8]) -> Result<(), Refusal> {
        let folder = self.folder_of(&file.window)?;
        files::write(&folder, &file.path, text)
    }

    /// Write each kept text when its time comes: the work of a thread of its own.
    fn save(&self) {
        self.saver.run(&|file, text| self.write(file, text));
    }

    /// Write now everything that is kept, as a window that closes has it written.
    fn flush(&self) {
        let _ = self.saver.flush(None, &|file, text| self.write(file, text));
    }
}

/// Answer one question for the window under `label`, as the app answers its page. The
/// answer to `files_kept` comes when what was typed is on the disk, and not before.
fn answer(behind: &Behind, label: &str, asked: &Asked) -> Answer {
    if !COMMANDS.contains(&asked.command.as_str()) {
        return Answer::Error(format!("the core has no command {}", asked.command));
    }
    let path = asked.path.as_str();
    let bytes = || {
        asked
            .hex
            .as_deref()
            .and_then(files::bytes_of_hex)
            .ok_or_else(|| {
                Answer::Error(format!(
                    "{} is given a file's bytes as hexadecimal digits",
                    asked.command
                ))
            })
    };
    // What was typed is kept whatever has become of the folder, as in the app: only a window
    // that holds no project is refused.
    let done = match asked.command.as_str() {
        "files_keep" => {
            let bytes = match bytes() {
                Ok(bytes) => bytes,
                Err(error) => return error,
            };
            if behind.desk().root_of(label).is_none() {
                return Answer::Refused(Refusal::from(NotHeld::NoProject));
            }
            behind.saver.keep(File::of(label, path), bytes);
            Ok(Value::Null)
        }
        KEPT => behind
            .saver
            .kept(&File::of(label, path))
            .map(|()| Value::Null),
        command => {
            let folder = match behind.folder_of(label) {
                Ok(folder) => folder,
                Err(refusal) => return Answer::Refused(refusal),
            };
            match command {
                "files_list" => files::list(&folder, path).map(|entries| json!(entries)),
                "files_kind" => files::kind(&folder, path).map(|kind| json!(kind)),
                "files_read" => files::read(&folder, path)
                    .map(|bytes| json!(bytes.map(|bytes| files::hex_of(&bytes)))),
                "files_write" => {
                    let bytes = match bytes() {
                        Ok(bytes) => bytes,
                        Err(error) => return error,
                    };
                    files::write(&folder, path, &bytes).map(|()| Value::Null)
                }
                "files_make" => files::make(&folder, path).map(|()| Value::Null),
                _ => files::remove(&folder, path).map(|()| Value::Null),
            }
        }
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

/// The question a line of the input asks, or the line that says it asks none.
fn question(asked: &str) -> Result<Asked, Value> {
    serde_json::from_str::<Asked>(asked)
        .map_err(|why| json!({ "error": format!("not a question: {why}") }))
}

/// The line that answers a line of the input.
#[cfg(test)]
fn reply(behind: &Behind, label: &str, asked: &str) -> Value {
    match question(asked) {
        Ok(asked) => line(asked.id, &answer(behind, label, &asked)),
        Err(not_one) => not_one,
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
    let behind = Behind::default();
    let holder = Holder::this_process(PROGRAM, &lock::now());
    let arrival = behind.desk().arrive(Path::new(&folder), &holder);
    let label = match arrival {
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
    let (behind, label) = (&behind, label.as_str());
    std::thread::scope(|threads| {
        threads.spawn(|| behind.save());
        for asked in io::stdin().lock().lines() {
            let Ok(asked) = asked else { break };
            if asked.trim().is_empty() {
                continue;
            }
            let said = match question(&asked) {
                // This one is answered when what was typed is on the disk; the questions
                // after it are not kept waiting for that.
                Ok(asked) if asked.command == KEPT => {
                    threads.spawn(move || {
                        let _ = say(&line(asked.id, &answer(behind, label, &asked)));
                    });
                    continue;
                }
                Ok(asked) => line(asked.id, &answer(behind, label, &asked)),
                Err(not_one) => not_one,
            };
            if say(&said).is_err() {
                break;
            }
        }
        // The input has ended, as a window closes: what is still kept is written first.
        // Whoever still waits for a file is then answered, and the threads end.
        behind.flush();
        behind.saver.stop();
    });
    behind.desk().leave_all();
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    /// A project in a temporary place, opened as the bridge opens one.
    fn opened() -> (tempfile::TempDir, PathBuf, Behind, String) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("wages");
        std::fs::create_dir_all(root.join("scripts")).unwrap();
        std::fs::write(root.join("zeff.toml"), "[project]\nname = \"wages\"\n").unwrap();
        std::fs::write(root.join("scripts/main.zeff"), "let a = 1\n").unwrap();
        let behind = Behind::default();
        let holder = Holder::this_process(PROGRAM, "2026-12-23 20:10");
        let Ok(Arrival::New { label, .. }) = behind.desk().arrive(&root, &holder) else {
            panic!("a project that is free is opened");
        };
        (dir, root, behind, label)
    }

    #[test]
    fn each_command_on_a_projects_files_is_answered_as_the_app_answers_it() {
        let (_dir, root, behind, label) = opened();
        let ask = |asked: &str| reply(&behind, &label, asked);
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
        let (dir, root, behind, label) = opened();
        let ask = |asked: &str| reply(&behind, &label, asked);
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
        let (_dir, _root, behind, label) = opened();
        let ask = |asked: &str| reply(&behind, &label, asked);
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
        assert_eq!(
            ask(r#"{"id":4,"command":"files_keep","path":"a.txt"}"#),
            json!({ "id": 4, "error": "files_keep is given a file's bytes as hexadecimal digits" })
        );
        // A window that holds no project is refused, as the start window is in the app:
        // whether it asks for a file or gives what was typed.
        for (command, hex) in [("files_list", None), ("files_keep", Some(String::new()))] {
            assert_eq!(
                line(
                    5,
                    &answer(
                        &behind,
                        "start",
                        &Asked {
                            id: 5,
                            command: command.to_string(),
                            path: String::new(),
                            hex
                        }
                    )
                ),
                json!({ "id": 5, "refused": { "code": "no-project", "said": words::NO_PROJECT_HERE } })
            );
        }
    }

    #[test]
    fn what_is_typed_is_kept_and_written_when_the_typing_pauses_as_in_the_app() {
        let (_dir, root, behind, label) = opened();
        let ask = |asked: &str| reply(&behind, &label, asked);
        std::thread::scope(|threads| {
            threads.spawn(|| behind.save());
            // Three keys: each is kept at once.
            for (id, hex) in [(1, "6c"), (2, "6c65"), (3, "6c6574")] {
                assert_eq!(
                    ask(&format!(
                        r#"{{"id":{id},"command":"files_keep","path":"scripts/main.zeff","hex":"{hex}"}}"#
                    )),
                    json!({ "id": id, "ok": null })
                );
            }
            // The answer to this one comes when the file is on the disk as the page has it.
            assert_eq!(
                ask(r#"{"id":4,"command":"files_kept","path":"scripts/main.zeff"}"#),
                json!({ "id": 4, "ok": null })
            );
            assert_eq!(
                std::fs::read(root.join("scripts/main.zeff")).unwrap(),
                b"let"
            );
            // A file nothing was typed in is on the disk as it is.
            assert_eq!(
                ask(r#"{"id":5,"command":"files_kept","path":"zeff.toml"}"#),
                json!({ "id": 5, "ok": null })
            );

            // What cannot be written is said in the app's words, and kept.
            assert_eq!(
                ask(r#"{"id":6,"command":"files_keep","path":".zeff/open.lock","hex":"00"}"#),
                json!({ "id": 6, "ok": null })
            );
            let refused = ask(r#"{"id":7,"command":"files_kept","path":".zeff/open.lock"}"#);
            assert_eq!(refused["id"], 7);
            assert_eq!(refused["refused"]["code"], "engines-own");
            behind.saver.stop();
        });
    }

    #[test]
    fn what_is_still_kept_when_the_bridge_ends_is_written_first() {
        let (_dir, root, behind, label) = opened();
        // No thread writes here: nothing is written of its own accord.
        assert_eq!(
            reply(
                &behind,
                &label,
                r#"{"id":1,"command":"files_keep","path":"notes.md","hex":"23204e6f7465730a"}"#
            ),
            json!({ "id": 1, "ok": null })
        );
        assert!(!root.join("notes.md").exists());
        behind.flush();
        assert_eq!(std::fs::read(root.join("notes.md")).unwrap(), b"# Notes\n");
    }
}
