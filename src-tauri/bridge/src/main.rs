//! The bridge of the browser tests (release 0.1, steps 4a to 4d).
//!
//! The page is tested in a browser, where no app stands behind it. This small program stands
//! behind the tests in the app's place. It opens one project as a window of the app does, by
//! the core's own code (the desk, which takes the project's lock), and it answers the page's
//! commands on the project's files by the core's own code too (`zemp_desktop_core::files`).
//! What the page gives it of what was typed it keeps and writes as the app does, by the same
//! code again (`zemp_desktop_core::keeping`): over what the window last saw of a file and
//! over nothing else, so that a file a test changes on the disk, as another program would, is
//! not written over. So what a test sees of a folder is what the app does with one. The tests
//! alone start it: it is never part of the app.
//!
//! Or it stands behind the start window, `bridge --start <place> [--home <folder>]`, where no
//! project is open: it makes a new project as the app does, by the core's own code
//! (`zemp_desktop_core::making`), in the usual place it was given or in one the test chose as
//! a reader chooses one in the system's dialog. It says `{"ready": {"place": {"folder": …,
//! "shown": …}}}`, and answers `new_project`, whose `"path"` is the place and whose `"name"`
//! the project's, and `choose_place`, whose `"path"` is the place chosen. And it opens a zip
//! as the app does (`zemp_desktop_core::zipped`): `choose_zip`, whose `"path"` is the file
//! chosen, answered with the file as it crosses to the page, in hexadecimal digits;
//! `zip_begin`, whose `"path"` is the place; `zip_file` and `zip_folder`, each with its path
//! in the project; and `zip_finish`, whose `"name"` is what the zip is called.
//!
//! It is given a project's folder. It says on one line of its output that it is ready,
//! `{"ready": {"label": …, "name": …, "root": …}}`, or why the folder was not opened,
//! `{"refused": {"title": …, "body": …}}`. Then it reads one question to a line of its input,
//! as JSON, `{"id": 1, "command": "files_list", "path": "scripts"}`, a file's bytes travelling
//! as hexadecimal digits under `"hex"`, and, with a text to be kept, what it was typed over
//! under `"over"`, in the very words the app's page sends beside the text
//! (`zemp_desktop_core::files::OVER_HEADER`). It answers each on one line: `{"id": 1, "ok": …}`,
//! or `{"id": 1, "refused": {"code": …, "said": …}}` as the app refuses, or
//! `{"id": 1, "error": …}` for a question the app's core does not answer at all. One question
//! is answered late, and others meanwhile: `files_kept`, which waits until what was typed is
//! on the disk. It ends when its input ends: it writes what it still keeps, as a window that
//! closes does, and gives the project up.
//!
//! It keeps the window's engine programs too, by the core's own code again
//! (`zemp_desktop_core::engine`): the program lies beside the bridge, as it lies beside the
//! app. `engine_start`, with `"which"` of the window's two programs, answers the number the
//! program is spoken to under; `engine_send` takes `"number"`, the `"piece"` and its bytes
//! under `"hex"`; `engine_take`, answered late, gives what the program wrote as
//! `{"bytes": …}` in hexadecimal digits, or `{"ended": …}` with what it said as it went; and
//! `engine_end` ends one. All end with the bridge.
//!
//! A test may name another program to be started in the engine program's place, by its whole
//! path in `ZEMP_DESKTOP_BRIDGE_ENGINE` of the bridge's environment: one that starts the
//! engine program with a word more, such as the clock a test sets (`tests/bridge.ts`). The
//! app has no such way, and its core is given none: the bridge alone reads the name.

use std::io::{self, BufRead, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::{Mutex, MutexGuard};

use serde::Deserialize;
use serde_json::{json, Value};
use zemp_desktop_core::desk::{Arrival, Desk, NotHeld, START};
use zemp_desktop_core::engine::{self, Engines, Taken, Which};
use zemp_desktop_core::files;
use zemp_desktop_core::folder::Folder;
use zemp_desktop_core::keeping::{Disk, File, Saver};
use zemp_desktop_core::lock::{self, Holder};
use zemp_desktop_core::making::{self, Place, Places};
use zemp_desktop_core::words::{self, Refusal};
use zemp_desktop_core::zipped::{self, NotUnpacked, Unpacking};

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
    /// With a text to be kept: what it was typed over, as the page says it beside the text.
    #[serde(default)]
    over: Option<String>,
    /// What a new project is to be called; or, with `zip_finish`, what the zip is called.
    #[serde(default)]
    name: Option<String>,
    /// With `engine_start`: which of the window's two engine programs.
    #[serde(default)]
    which: Option<String>,
    /// With the other commands on an engine program: the number it was started under; and,
    /// with bytes for it, which piece they are.
    #[serde(default)]
    number: Option<u64>,
    #[serde(default)]
    piece: Option<u64>,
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
const COMMANDS: [&str; 9] = [
    "files_list",
    "files_kind",
    "files_read",
    "files_write",
    "files_make",
    "files_remove",
    "files_keep",
    "files_kept",
    "files_forget",
];

/// The commands of the start window by which a project is made, or a zip opened as one, as
/// `src-tauri/commands.in` lists them.
const STARTING: [&str; 8] = [
    "choose_place",
    "new_project",
    "choose_zip",
    "example_zip",
    "zip_begin",
    "zip_file",
    "zip_folder",
    "zip_finish",
];

/// The command that is answered late: once what was typed is on the disk.
const KEPT: &str = "files_kept";

/// The commands on a window's engine programs, as `src-tauri/commands.in` lists them.
const ENGINE: [&str; 4] = ["engine_start", "engine_send", "engine_take", "engine_end"];

/// The other command that is answered late: once the program has written something, or ended.
const TAKE: &str = "engine_take";

/// What the start window has behind it: where a new project is made unless another place is
/// chosen, the reader's own folder, from which a place is shown, and the places chosen.
struct Starting {
    usual: PathBuf,
    home: Option<PathBuf>,
    places: Mutex<Places>,
    /// The folder being made from a zip, between the first of its files and the last.
    unpacking: Mutex<Option<Unpacking>>,
}

impl Starting {
    fn new(usual: PathBuf, home: Option<PathBuf>) -> Starting {
        Starting {
            usual,
            home,
            places: Mutex::new(Places::default()),
            unpacking: Mutex::new(None),
        }
    }

    fn unpacking(&self) -> MutexGuard<'_, Option<Unpacking>> {
        self.unpacking
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// Take a file or a folder of a zip into the folder being made, as the app does: where
    /// it is refused the folder is given up, and what was built is taken away.
    fn take(&self, work: impl FnOnce(&mut Unpacking) -> Result<(), NotUnpacked>) -> Answer {
        let mut held = self.unpacking();
        let Some(mut unpacking) = held.take() else {
            return Answer::Refused(words::nothing_unpacking());
        };
        match work(&mut unpacking) {
            Ok(()) => {
                *held = Some(unpacking);
                Answer::Ok(Value::Null)
            }
            Err(why) => Answer::Refused(words::not_unpacked(&why, self.home.as_deref())),
        }
    }

    /// Answer a command by which a zip is opened, as the app answers its start window. The
    /// choice of the file is the test's, as it is the reader's in the system's dialog: the
    /// file a question names is the file chosen.
    fn zip(&self, asked: &Asked) -> Answer {
        let home = self.home.as_deref();
        match asked.command.as_str() {
            // An example project is one of the app's own files: here the test says where the
            // build wrote them.
            "example_zip" => {
                let name = asked.name.as_deref().unwrap_or_default();
                let chosen = zipped::example_file(name)
                    .and_then(|file| zipped::read(&Path::new(&asked.path).join(file)).ok());
                match chosen {
                    Some(chosen) => Answer::Ok(json!(files::hex_of(&zipped::framed(&chosen)))),
                    None => Answer::Refused(words::example_not_there(name)),
                }
            }
            "choose_zip" => match zipped::read(Path::new(&asked.path)) {
                Ok(chosen) => Answer::Ok(json!(files::hex_of(&zipped::framed(&chosen)))),
                Err(why) => Answer::Refused(words::zip_not_read(&why, home)),
            },
            "zip_begin" => {
                let place = PathBuf::from(&asked.path);
                if !self.places().known(Some(&self.usual), &place) {
                    return Answer::Refused(words::place_not_chosen());
                }
                let mut held = self.unpacking();
                // A folder begun before and never finished is given up first.
                held.take();
                match Unpacking::begin(&place) {
                    Ok(begun) => {
                        *held = Some(begun);
                        Answer::Ok(Value::Null)
                    }
                    Err(why) => Answer::Refused(words::not_unpacked(&why, home)),
                }
            }
            "zip_file" => {
                let Some(bytes) = asked.hex.as_deref().and_then(files::bytes_of_hex) else {
                    return Answer::Error(
                        "zip_file is given a file's bytes as hexadecimal digits".to_string(),
                    );
                };
                self.take(|unpacking| unpacking.file(&asked.path, &bytes))
            }
            "zip_folder" => self.take(|unpacking| unpacking.folder(&asked.path)),
            _ => {
                let Some(zip) = asked.name.as_deref() else {
                    return Answer::Error("zip_finish is given what the zip is called".to_string());
                };
                let Some(unpacking) = self.unpacking().take() else {
                    return Answer::Refused(words::nothing_unpacking());
                };
                match unpacking.finish(zip) {
                    Ok(folder) => Answer::Ok(json!({ "folder": folder })),
                    Err(why) => Answer::Refused(words::not_unpacked(&why, home)),
                }
            }
        }
    }

    fn places(&self) -> MutexGuard<'_, Places> {
        self.places
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn place(&self, folder: &Path) -> Place {
        Place::of(folder, self.home.as_deref())
    }

    /// Answer a command by which a project is made, as the app answers its start window. The
    /// choice of a place is the test's, as it is the reader's in the system's dialog: the
    /// place a question names is the place chosen.
    fn answer(&self, asked: &Asked) -> Answer {
        if asked.command.contains("zip") {
            return self.zip(asked);
        }
        let place = PathBuf::from(&asked.path);
        if asked.command == "choose_place" {
            self.places().chose(&place);
            return Answer::Ok(json!(self.place(&place)));
        }
        let Some(name) = asked.name.as_deref() else {
            return Answer::Error("new_project is given the project's name".to_string());
        };
        if !self.places().known(Some(&self.usual), &place) {
            return Answer::Refused(words::place_not_chosen());
        }
        match making::new_project(&place, name) {
            Ok(folder) => Answer::Ok(json!({ "folder": folder })),
            Err(why) => Answer::Refused(words::not_made(&why, self.home.as_deref())),
        }
    }
}

/// What stands behind the page: the open project, and what was typed in it that the disk
/// does not yet hold; or, behind the start window, what a new project is made with.
struct Behind {
    desk: Mutex<Desk>,
    saver: Saver,
    starting: Option<Starting>,
    /// The engine programs of the window, kept as the app keeps them.
    engines: Engines,
}

/// Where a test names the program to be started in the engine program's place.
const ENGINE_NAMED: &str = "ZEMP_DESKTOP_BRIDGE_ENGINE";

/// The program the bridge starts as the engine: the one a test names, by a whole path, or
/// the one that lies beside the bridge, as it lies beside the app.
fn engine_started(named: Option<std::ffi::OsString>, own: Option<PathBuf>) -> PathBuf {
    match named.map(PathBuf::from) {
        Some(named) if named.is_absolute() => named,
        _ => match own {
            Some(own) => engine::beside(&own),
            None => PathBuf::from(engine::PROGRAM),
        },
    }
}

impl Default for Behind {
    fn default() -> Behind {
        Behind::with_engine(engine_started(
            std::env::var_os(ENGINE_NAMED),
            std::env::current_exe().ok(),
        ))
    }
}

impl Behind {
    /// The bridge with the engine program at a place of its own.
    fn with_engine(program: PathBuf) -> Behind {
        Behind {
            desk: Mutex::default(),
            saver: Saver::default(),
            starting: None,
            engines: Engines::new(program),
        }
    }

    fn desk(&self) -> MutexGuard<'_, Desk> {
        self.desk
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// The folder of the project that the window under `label` holds.
    fn folder_of(&self, label: &str) -> Result<Folder, Refusal> {
        files::folder_of(&self.desk(), label)
    }

    /// Write a text that was kept, in the folder its window holds now, as the app does: over
    /// what the window last saw of the file, and over nothing else.
    fn write(&self, file: &File, over: &Disk, text: &[u8]) -> Result<(), Refusal> {
        let folder = self.folder_of(&file.window)?;
        files::write_over(&folder, &file.path, over, text)
    }

    /// Write each kept text when its time comes: the work of a thread of its own.
    fn save(&self) {
        self.saver
            .run(&|file, over, text| self.write(file, over, text));
    }

    /// Write now everything that is kept, as a window that closes has it written.
    fn flush(&self) {
        let _ = self
            .saver
            .flush(None, &|file, over, text| self.write(file, over, text));
    }
}

/// Answer one question for the window under `label`, as the app answers its page. The
/// answer to `files_kept` comes when what was typed is on the disk, and not before.
fn answer(behind: &Behind, label: &str, asked: &Asked) -> Answer {
    if STARTING.contains(&asked.command.as_str()) {
        // A project is made from the start window, and from no other.
        return match &behind.starting {
            Some(starting) if label == START => starting.answer(asked),
            _ => Answer::Refused(words::not_the_start_window()),
        };
    }
    if ENGINE.contains(&asked.command.as_str()) {
        return match engine_answer(behind, label, asked) {
            Ok(given) => Answer::Ok(given),
            Err(refusal) => Answer::Refused(refusal),
        };
    }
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
            // What the text was typed over travels with it, as in the app.
            let Some((over, text)) = files::kept_of(asked.over.as_deref(), bytes) else {
                return Answer::Refused(words::ill_asked("what it was typed over"));
            };
            if behind.desk().root_of(label).is_none() {
                return Answer::Refused(Refusal::from(NotHeld::NoProject));
            }
            behind
                .saver
                .keep(File::of(label, path), text, over)
                .map(|()| Value::Null)
                .map_err(Refusal::from)
        }
        "files_forget" => {
            behind.saver.let_go(&File::of(label, path));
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

/// Answer a command on the window's engine programs, as the app answers its page
/// (`src-tauri/src/commands.rs`): by the core's own keeping of them. The answer to
/// `engine_take` comes when the program has written something, or has ended.
fn engine_answer(behind: &Behind, label: &str, asked: &Asked) -> Result<Value, Refusal> {
    let numbered = |number: Option<u64>| {
        number.ok_or_else(|| words::engine_ill_spoken("bytes were sent without their number"))
    };
    match asked.command.as_str() {
        "engine_start" => {
            let which = asked
                .which
                .as_deref()
                .and_then(Which::named)
                .ok_or_else(|| {
                    words::engine_ill_spoken("it named neither of a window's two programs")
                })?;
            // The desk is let go before the program is started.
            let root = behind
                .desk()
                .held_root(label)
                .map(Path::to_path_buf)
                .map_err(Refusal::from)?;
            behind
                .engines
                .start(label, which, &root)
                .map(|number| json!(number))
        }
        "engine_send" => {
            let number = numbered(asked.number)?;
            let piece = numbered(asked.piece)?;
            let bytes = asked
                .hex
                .as_deref()
                .and_then(files::bytes_of_hex)
                .ok_or_else(|| words::engine_ill_spoken("what was sent was no bytes"))?;
            behind
                .engines
                .send(label, number, piece, bytes)
                .map(|()| Value::Null)
        }
        TAKE => Ok(match behind.engines.take(label, numbered(asked.number)?)? {
            Taken::Bytes(bytes) => json!({ "bytes": files::hex_of(&bytes) }),
            Taken::Ended(said) => json!({ "ended": said }),
        }),
        _ => behind
            .engines
            .end(label, numbered(asked.number)?)
            .map(|()| Value::Null),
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

/// How the bridge is asked for.
const USAGE: &str =
    "usage: bridge <a project's folder>\n       bridge --start <a place for projects> [--home <the reader's own folder>]";

/// What the bridge is started on.
#[derive(Debug, PartialEq)]
enum Given {
    /// A project's folder, opened as a window of the app opens one.
    Project(PathBuf),
    /// The start window: the usual place of new projects, and the reader's own folder.
    Start {
        place: PathBuf,
        home: Option<PathBuf>,
    },
}

/// What the words the bridge was started with ask for; nothing, where they ask for neither.
fn given(words: &[String]) -> Option<Given> {
    match words {
        [folder] if !folder.starts_with("--") => Some(Given::Project(PathBuf::from(folder))),
        [start, place] if start == "--start" => Some(Given::Start {
            place: PathBuf::from(place),
            home: None,
        }),
        [start, place, at, home] if start == "--start" && at == "--home" => Some(Given::Start {
            place: PathBuf::from(place),
            home: Some(PathBuf::from(home)),
        }),
        _ => None,
    }
}

fn main() -> ExitCode {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let Some(given) = given(&words) else {
        eprintln!("{USAGE}");
        return ExitCode::from(2);
    };
    let (behind, label) = match given {
        Given::Start { place, home } => {
            let starting = Starting::new(place, home);
            let ready = json!({ "ready": { "place": starting.place(&starting.usual) } });
            if say(&ready).is_err() {
                return ExitCode::FAILURE;
            }
            let behind = Behind {
                starting: Some(starting),
                ..Behind::default()
            };
            (behind, START.to_string())
        }
        Given::Project(folder) => {
            let behind = Behind::default();
            let holder = Holder::this_process(PROGRAM, &lock::now());
            let arrival = behind.desk().arrive(&folder, &holder);
            let label = match arrival {
                Ok(Arrival::New {
                    label,
                    name,
                    project,
                    ..
                }) => {
                    let ready =
                        json!({ "ready": { "label": label, "name": name, "root": project.root } });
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
            (behind, label)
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
                // These are answered late, one when what was typed is on the disk and the
                // other when an engine program has written something; the questions after
                // them are not kept waiting for that.
                Ok(asked) if asked.command == KEPT || asked.command == TAKE => {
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
        // The engine programs go with it, and whoever waits for one is answered.
        behind.engines.end_all();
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

    /// The engine program, as `npm run build:engine` leaves it.
    fn engine_program() -> PathBuf {
        let program = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../engine/target/release")
            .join(engine::PROGRAM);
        assert!(
            program.is_file(),
            "the engine program is not built: run `npm run build:engine` first"
        );
        program
    }

    /// One frame for the engine program: a message with no bytes of its own.
    fn frame(message: &Value) -> Vec<u8> {
        let head = message.to_string().into_bytes();
        let mut frame = (head.len() as u32).to_le_bytes().to_vec();
        frame.extend_from_slice(&0u32.to_le_bytes());
        frame.extend_from_slice(&head);
        frame
    }

    /// The heads of the whole frames in what a program wrote.
    fn heads(mut bytes: &[u8]) -> Vec<Value> {
        let mut heads = vec![];
        while bytes.len() >= 8 {
            let head = u32::from_le_bytes(bytes[0..4].try_into().unwrap()) as usize;
            let body = u32::from_le_bytes(bytes[4..8].try_into().unwrap()) as usize;
            if bytes.len() < 8 + head + body {
                break;
            }
            heads.push(serde_json::from_slice(&bytes[8..8 + head]).unwrap());
            bytes = &bytes[8 + head + body..];
        }
        heads
    }

    #[test]
    fn the_engine_is_the_program_beside_the_bridge_unless_a_test_names_another_by_its_whole_path() {
        let own = Some(PathBuf::from("/built/release/zemp-desktop-bridge"));
        let beside = engine::beside(Path::new("/built/release/zemp-desktop-bridge"));
        assert_eq!(engine_started(None, own.clone()), beside);
        assert_eq!(
            engine_started(Some("/tmp/with a clock/engine".into()), own.clone()),
            PathBuf::from("/tmp/with a clock/engine")
        );
        // A name that is no whole path names nothing: the folder the bridge was started in
        // has no say in which program is the engine.
        assert_eq!(engine_started(Some("engine".into()), own.clone()), beside);
        assert_eq!(engine_started(Some("".into()), own), beside);
        assert_eq!(engine_started(None, None), PathBuf::from(engine::PROGRAM));
    }

    #[test]
    fn the_windows_engine_programs_are_kept_as_the_app_keeps_them() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("wages");
        std::fs::create_dir_all(root.join("scripts")).unwrap();
        std::fs::write(root.join("zeff.toml"), "[project]\nname = \"wages\"\n").unwrap();
        let behind = Behind::with_engine(engine_program());
        let holder = Holder::this_process(PROGRAM, "2026-12-24 10:10");
        let Ok(Arrival::New { label, .. }) = behind.desk().arrive(&root, &holder) else {
            panic!("a project that is free is opened");
        };
        let ask = |asked: Value| reply(&behind, &label, &asked.to_string());
        // Neither of the two, and no program at all.
        let neither = ask(json!({ "id": 1, "command": "engine_start", "which": "both" }));
        assert_eq!(neither["refused"]["code"], "ill-asked");
        let none = ask(json!({ "id": 2, "command": "engine_take", "number": 7 }));
        assert_eq!(none["refused"]["code"], "no-engine-here");
        let unnumbered = ask(json!({ "id": 3, "command": "engine_send", "hex": "00" }));
        assert_eq!(unnumbered["refused"]["code"], "ill-asked");
        // One is started, and says that it is ready.
        let started = ask(json!({ "id": 4, "command": "engine_start", "which": "runs" }));
        let number = started["ok"].as_u64().expect("the program's number");
        let mut written = vec![];
        let take = |id: u64| ask(json!({ "id": id, "command": "engine_take", "number": number }));
        while heads(&written).is_empty() {
            let taken = take(5);
            let hex = taken["ok"]["bytes"].as_str().expect("bytes of the program");
            written.extend(files::bytes_of_hex(hex).unwrap());
        }
        assert_eq!(heads(&written)[0]["type"], "ready");
        // A question sent in two pieces, the second first, is read whole and answered.
        let asked = frame(&json!({ "type": "open", "id": 1, "name": "wages", "flag": 1 }));
        let (first, second) = asked.split_at(5);
        let send = |piece: u64, bytes: &[u8]| {
            ask(json!({
                "id": 6, "command": "engine_send", "number": number, "piece": piece,
                "hex": files::hex_of(bytes),
            }))
        };
        assert_eq!(send(1, second), json!({ "id": 6, "ok": null }));
        assert_eq!(send(0, first), json!({ "id": 6, "ok": null }));
        let mut answered = vec![];
        while !heads(&answered).iter().any(|head| head["id"] == 1) {
            let taken = take(7);
            let hex = taken["ok"]["bytes"].as_str().expect("bytes of the program");
            answered.extend(files::bytes_of_hex(hex).unwrap());
        }
        // Ended, it has gone, and says so once all it wrote is taken.
        let pids = behind.engines.started();
        assert_eq!(pids.len(), 1);
        assert_eq!(
            ask(json!({ "id": 8, "command": "engine_end", "number": number })),
            json!({ "id": 8, "ok": null })
        );
        let mut last = take(9);
        while last["ok"]["bytes"].is_string() {
            last = take(9);
        }
        assert!(last["ok"]["ended"].is_string() || last["refused"]["code"] == "no-engine-here");
        assert_eq!(behind.engines.end_all(), 0);
        // The folder moved away: no program is started on it.
        std::fs::rename(&root, dir.path().join("moved")).unwrap();
        let moved = ask(json!({ "id": 10, "command": "engine_start", "which": "checks" }));
        assert_eq!(moved["refused"]["code"], "gone");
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
                            hex,
                            over: None,
                            name: None,
                            which: None,
                            number: None,
                            piece: None,
                        }
                    )
                ),
                json!({ "id": 5, "refused": { "code": "no-project", "said": words::NO_PROJECT_HERE } })
            );
        }
    }

    /// The start window with nothing open, as the bridge stands behind it: the usual place
    /// of new projects is `Documents/Zeff` in a reader's own folder, which is a temporary one.
    fn starting() -> (tempfile::TempDir, PathBuf, PathBuf, Behind) {
        let dir = tempfile::tempdir().unwrap();
        let home = dir.path().canonicalize().unwrap();
        let usual = home.join("Documents").join("Zeff");
        let behind = Behind {
            starting: Some(Starting::new(usual.clone(), Some(home.clone()))),
            ..Behind::default()
        };
        (dir, home, usual, behind)
    }

    /// The question that asks for a project called `name` in `place`.
    fn new_project(id: u64, place: &Path, name: &str) -> String {
        json!({ "id": id, "command": "new_project", "path": place, "name": name }).to_string()
    }

    #[test]
    fn a_project_is_made_from_the_start_window_as_the_app_makes_one() {
        let (_dir, _home, usual, behind) = starting();
        let ask = |asked: &str| reply(&behind, START, asked);
        // The usual place is made with the project where it is not there yet.
        assert!(!usual.exists());
        let made = usual.join("wages-panel");
        assert_eq!(
            ask(&new_project(1, &usual, "wages-panel")),
            json!({ "id": 1, "ok": { "folder": made } })
        );
        assert_eq!(
            std::fs::read_to_string(made.join("zeff.toml")).unwrap(),
            making::manifest_text("wages-panel")
        );
        assert_eq!(
            std::fs::read_to_string(made.join(making::MAIN_SCRIPT_AT)).unwrap(),
            making::MAIN_SCRIPT
        );
        assert!(made.join(making::DATA).is_dir());
        // No lock is left in it: nothing has opened it yet.
        assert!(!made.join(".zeff").exists());

        // Asked again, it is refused in the app's words, and the folder is as it was.
        let again = ask(&new_project(2, &usual, "wages-panel"));
        assert_eq!(again["refused"]["code"], "exists");
        assert_eq!(
            again["refused"]["said"],
            "`~/Documents/Zeff/wages-panel` is there already, and a folder that is there is not changed. Choose another name, or another place."
        );
        // A name that is not written as one is, with the name that would do.
        let bad = ask(&new_project(3, &usual, "Wages panel"));
        assert_eq!(bad["refused"]["code"], "bad-name");
        assert_eq!(
            bad["refused"]["said"],
            "`Wages panel` is not written as a project's name is: in lowercase letters and digits, with `_` or `-` between words. `wages_panel` would do."
        );
        assert_eq!(
            ask(&new_project(4, &usual, ""))["refused"]["code"],
            "no-name"
        );
        // Never inside another project.
        let inside = ask(
            &json!({ "id": 5, "command": "choose_place", "path": made.join("data") }).to_string(),
        );
        assert_eq!(
            inside,
            json!({ "id": 5, "ok": {
                "folder": made.join("data"),
                "shown": "~/Documents/Zeff/wages-panel/data",
            } })
        );
        let refused = ask(&new_project(6, &made.join("data"), "inner"));
        assert_eq!(refused["refused"]["code"], "inside-project");
        assert_eq!(
            refused["refused"]["said"],
            "`~/Documents/Zeff/wages-panel/data` lies in another project, whose file is `~/Documents/Zeff/wages-panel/zeff.toml`. A project inside another is read as part of it, so none is made there. Choose a place outside `~/Documents/Zeff/wages-panel`."
        );
        assert!(!made.join("data").join("inner").exists());
        let names: Vec<_> = std::fs::read_dir(&usual)
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(names, ["wages-panel"]);
    }

    #[test]
    fn a_project_is_made_only_in_the_usual_place_or_one_that_was_chosen() {
        let (_dir, home, usual, behind) = starting();
        let ask = |asked: &str| reply(&behind, START, asked);
        // A place the page was never given: nothing is made there, and the app says that the
        // fault is its own.
        let refused = ask(&new_project(1, &home, "wages"));
        assert_eq!(
            refused,
            json!({ "id": 1, "refused": words::place_not_chosen() })
        );
        assert!(!home.join("wages").exists());
        // Chosen, as a reader chooses it in the system's dialog, it is a place for a project.
        let elsewhere = home.join("Desktop");
        assert_eq!(
            ask(&json!({ "id": 2, "command": "choose_place", "path": elsewhere }).to_string()),
            json!({ "id": 2, "ok": { "folder": elsewhere, "shown": "~/Desktop" } })
        );
        assert_eq!(
            ask(&new_project(3, &elsewhere, "wages")),
            json!({ "id": 3, "ok": { "folder": elsewhere.join("wages") } })
        );
        assert!(!usual.exists());
        // Without a name, the question is not one the page asks.
        assert_eq!(
            ask(&json!({ "id": 4, "command": "new_project", "path": usual }).to_string()),
            json!({ "id": 4, "error": "new_project is given the project's name" })
        );
        // The start window holds no project: a question on files is refused as in the app.
        assert_eq!(
            ask(r#"{"id":5,"command":"files_list","path":""}"#),
            json!({ "id": 5, "refused": { "code": "no-project", "said": words::NO_PROJECT_HERE } })
        );
    }

    #[test]
    fn a_zip_is_opened_from_the_start_window_as_the_app_opens_one() {
        let (_dir, home, usual, behind) = starting();
        let ask = |asked: &str| reply(&behind, START, asked);
        let toml = "[project]\nname = \"wages\"\n";
        let hex = |bytes: &[u8]| files::hex_of(bytes);

        // The file the test chose crosses as the app gives it: its name and the most a zip
        // may hold, and then its bytes as they are. The bridge does not ask what it holds.
        let zip = home.join("Downloads").join("Wages panel.zip");
        std::fs::create_dir_all(zip.parent().unwrap()).unwrap();
        std::fs::write(&zip, [80, 75, 5, 6]).unwrap();
        let chosen = ask(&json!({ "id": 1, "command": "choose_zip", "path": zip }).to_string());
        let framed = files::bytes_of_hex(chosen["ok"].as_str().unwrap()).unwrap();
        let head = u32::from_le_bytes(framed[..4].try_into().unwrap()) as usize;
        let said: Value = serde_json::from_slice(&framed[4..4 + head]).unwrap();
        assert_eq!(said["name"], "Wages panel.zip");
        assert_eq!(said["limits"], json!(zipped::LIMITS));
        assert_eq!(&framed[4 + head..], [80, 75, 5, 6]);
        let gone = ask(
            &json!({ "id": 2, "command": "choose_zip", "path": home.join("gone.zip") }).to_string(),
        );
        assert_eq!(gone["refused"]["code"], "zip-gone");
        assert_eq!(
            gone["refused"]["said"],
            "`~/gone.zip` is no longer there, so it was not opened."
        );

        // A file before anything was begun is the app's fault, and is said so.
        let early = json!({ "id": 3, "command": "zip_file", "path": "zeff.toml", "hex": hex(toml.as_bytes()) });
        assert_eq!(
            ask(&early.to_string()),
            json!({ "id": 3, "refused": words::nothing_unpacking() })
        );

        // What the page proved is given file by file, and the folder is named when it is whole.
        let begin = json!({ "id": 4, "command": "zip_begin", "path": usual }).to_string();
        assert_eq!(ask(&begin), json!({ "id": 4, "ok": null }));
        for (id, path, bytes) in [
            (5, "zeff.toml", toml.as_bytes()),
            (6, "scripts/main.zeff", b"let a = 1\n".as_slice()),
            (7, "data/every.bin", &[0, 255, 13, 10]),
        ] {
            let file = json!({ "id": id, "command": "zip_file", "path": path, "hex": hex(bytes) });
            assert_eq!(ask(&file.to_string()), json!({ "id": id, "ok": null }));
        }
        assert_eq!(
            ask(r#"{"id":8,"command":"zip_folder","path":"output"}"#),
            json!({ "id": 8, "ok": null })
        );
        assert!(!usual.join("wages").exists());
        let finish = |id: u64| {
            json!({ "id": id, "command": "zip_finish", "name": "Wages panel.zip" }).to_string()
        };
        let made = usual.join("wages");
        assert_eq!(
            ask(&finish(9)),
            json!({ "id": 9, "ok": { "folder": made } })
        );
        assert_eq!(
            std::fs::read_to_string(made.join("zeff.toml")).unwrap(),
            toml
        );
        assert_eq!(
            std::fs::read(made.join("data/every.bin")).unwrap(),
            [0, 255, 13, 10]
        );
        assert!(made.join("output").is_dir());
        // Finished, nothing is being made: a second finish is the app's fault.
        assert_eq!(
            ask(&finish(10)),
            json!({ "id": 10, "refused": words::nothing_unpacking() })
        );
        assert_eq!(
            ask(r#"{"id":11,"command":"zip_finish"}"#),
            json!({ "id": 11, "error": "zip_finish is given what the zip is called" })
        );

        // Opened again, the folder is given a number, and the first is as it was.
        assert_eq!(ask(&begin)["ok"], Value::Null);
        let file = json!({ "id": 12, "command": "zip_file", "path": "zeff.toml", "hex": hex(toml.as_bytes()) });
        assert_eq!(ask(&file.to_string())["ok"], Value::Null);
        assert_eq!(
            ask(&finish(13)),
            json!({ "id": 13, "ok": { "folder": usual.join("wages 2") } })
        );
        assert!(made.join("scripts/main.zeff").is_file());

        // A file that would be written outside the folder is refused, the folder is given
        // up, and nothing of it is left.
        assert_eq!(ask(&begin)["ok"], Value::Null);
        assert_eq!(ask(&file.to_string())["ok"], Value::Null);
        let outside =
            json!({ "id": 14, "command": "zip_file", "path": "../outside.txt", "hex": "78" });
        let refused = ask(&outside.to_string());
        assert_eq!(refused["refused"]["code"], "bad-path");
        assert_eq!(
            refused["refused"]["said"],
            "Nothing was made from the zip: it holds `../outside.txt`, which is not a path inside the project's folder."
        );
        assert_eq!(
            ask(&finish(15)),
            json!({ "id": 15, "refused": words::nothing_unpacking() })
        );
        let mut left: Vec<String> = std::fs::read_dir(&usual)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        left.sort();
        assert_eq!(left, ["wages", "wages 2"]);
        assert!(!usual.parent().unwrap().join("outside.txt").exists());
        assert_eq!(
            ask(r#"{"id":16,"command":"zip_file","path":"a.txt"}"#),
            json!({ "id": 16, "error": "zip_file is given a file's bytes as hexadecimal digits" })
        );
    }

    #[test]
    fn a_zip_is_made_a_folder_only_in_the_usual_place_or_one_that_was_chosen() {
        let (_dir, home, usual, behind) = starting();
        let ask = |asked: &str| reply(&behind, START, asked);
        let begin = |id: u64, place: &Path| {
            json!({ "id": id, "command": "zip_begin", "path": place }).to_string()
        };
        assert_eq!(
            ask(&begin(1, &home)),
            json!({ "id": 1, "refused": words::place_not_chosen() })
        );
        let elsewhere = home.join("Elsewhere");
        ask(&json!({ "id": 2, "command": "choose_place", "path": elsewhere }).to_string());
        assert_eq!(ask(&begin(3, &elsewhere)), json!({ "id": 3, "ok": null }));
        assert_eq!(ask(&begin(4, &usual)), json!({ "id": 4, "ok": null }));
        // The folder begun in the first place was given up when the second was begun.
        assert_eq!(std::fs::read_dir(&elsewhere).unwrap().count(), 0);
        // A window of a project opens no zip.
        let (_dir, root, behind, label) = opened();
        let refused = reply(&behind, &label, &begin(5, root.parent().unwrap()));
        assert_eq!(
            refused,
            json!({ "id": 5, "refused": words::not_the_start_window() })
        );
    }

    #[test]
    fn a_window_of_a_project_makes_none() {
        let (_dir, root, behind, label) = opened();
        let place = root.parent().unwrap();
        let refused = reply(&behind, &label, &new_project(1, place, "second"));
        assert_eq!(
            refused,
            json!({ "id": 1, "refused": words::not_the_start_window() })
        );
        assert!(!place.join("second").exists());
        // Nor does the bridge started on a project let its start window make one.
        let refused = reply(&behind, START, &new_project(2, place, "second"));
        assert_eq!(refused["refused"]["code"], "ill-asked");
        assert!(!place.join("second").exists());
    }

    #[test]
    fn the_bridge_is_started_on_a_project_or_behind_the_start_window() {
        let words =
            |given: &[&str]| -> Vec<String> { given.iter().map(|w| w.to_string()).collect() };
        assert_eq!(
            given(&words(&["/tmp/wages"])),
            Some(Given::Project(PathBuf::from("/tmp/wages")))
        );
        assert_eq!(
            given(&words(&["--start", "/tmp/Zeff"])),
            Some(Given::Start {
                place: PathBuf::from("/tmp/Zeff"),
                home: None
            })
        );
        assert_eq!(
            given(&words(&["--start", "/tmp/h/Zeff", "--home", "/tmp/h"])),
            Some(Given::Start {
                place: PathBuf::from("/tmp/h/Zeff"),
                home: Some(PathBuf::from("/tmp/h"))
            })
        );
        for wrong in [
            &[][..],
            &["--start"],
            &["--home", "/tmp/h"],
            &["/tmp/a", "/tmp/b"],
            &["--start", "/tmp/Zeff", "--home"],
            &["--start", "/tmp/Zeff", "/tmp/h", "--home"],
        ] {
            assert_eq!(given(&words(wrong)), None, "{wrong:?}");
        }
    }

    #[test]
    fn what_is_typed_is_kept_and_written_when_the_typing_pauses_as_in_the_app() {
        let (_dir, root, behind, label) = opened();
        let ask = |asked: &str| reply(&behind, &label, asked);
        std::thread::scope(|threads| {
            threads.spawn(|| behind.save());
            // Three keys: each is kept at once. The first says what the file held when the
            // window read it, which travels before the text; the others say nothing of it.
            let as_read = files::hex_of(b"let a = 1\n");
            for (id, hex, over) in [
                (1, format!("{as_read}6c"), r#","over":"10""#),
                (2, "6c65".to_string(), ""),
                (3, "6c6574".to_string(), ""),
            ] {
                assert_eq!(
                    ask(&format!(
                        r#"{{"id":{id},"command":"files_keep","path":"scripts/main.zeff","hex":"{hex}"{over}}}"#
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
                ask(
                    r#"{"id":6,"command":"files_keep","path":".zeff/open.lock","hex":"00","over":"nothing"}"#
                ),
                json!({ "id": 6, "ok": null })
            );
            let refused = ask(r#"{"id":7,"command":"files_kept","path":".zeff/open.lock"}"#);
            assert_eq!(refused["id"], 7);
            assert_eq!(refused["refused"]["code"], "engines-own");
            behind.saver.stop();
        });
    }

    #[test]
    fn what_is_typed_is_not_written_over_another_programs_change_as_in_the_app() {
        let (_dir, root, behind, label) = opened();
        let ask = |asked: &str| reply(&behind, &label, asked);
        let script = root.join("scripts/main.zeff");
        let keep = |id: u64, over: &str, text: &str| {
            let (hex, over) = match over {
                "" => (files::hex_of(text.as_bytes()), String::new()),
                "nothing" => (
                    files::hex_of(text.as_bytes()),
                    r#","over":"nothing""#.to_string(),
                ),
                held => (
                    files::hex_of(format!("{held}{text}").as_bytes()),
                    format!(r#","over":"{}""#, held.len()),
                ),
            };
            ask(&format!(
                r#"{{"id":{id},"command":"files_keep","path":"scripts/main.zeff","hex":"{hex}"{over}}}"#
            ))
        };
        let kept = |id: u64| {
            ask(&format!(
                r#"{{"id":{id},"command":"files_kept","path":"scripts/main.zeff"}}"#
            ))
        };
        std::thread::scope(|threads| {
            threads.spawn(|| behind.save());
            // A text of a file the bridge was never told of is not kept: the page is at
            // fault, and is told so in the app's words.
            assert_eq!(
                keep(1, "", "let a = 2\n"),
                json!({ "id": 1, "refused": Refusal::from(zemp_desktop_core::keeping::NotTold) })
            );
            // Nor one whose message does not hold what it says it was typed over.
            assert_eq!(
                ask(
                    r#"{"id":2,"command":"files_keep","path":"scripts/main.zeff","hex":"6c","over":"2"}"#
                ),
                json!({ "id": 2, "refused": words::ill_asked("what it was typed over") })
            );

            // Typed over what the window read, it is written.
            assert_eq!(
                keep(3, "let a = 1\n", "let a = 2\n"),
                json!({ "id": 3, "ok": null })
            );
            assert_eq!(kept(4), json!({ "id": 4, "ok": null }));
            assert_eq!(std::fs::read_to_string(&script).unwrap(), "let a = 2\n");

            // Another program changes the file, and more is typed before the window has seen
            // it: nothing is written, and the app's own words say why.
            std::fs::write(&script, "let a = 2\n// from elsewhere\n").unwrap();
            assert_eq!(keep(5, "", "let a = 23\n"), json!({ "id": 5, "ok": null }));
            assert_eq!(
                kept(6),
                json!({ "id": 6, "refused": words::changed_outside("scripts/main.zeff") })
            );
            assert_eq!(
                std::fs::read_to_string(&script).unwrap(),
                "let a = 2\n// from elsewhere\n"
            );

            // The reader takes the file as the disk has it: the text is forgotten, nothing
            // of it waits, and the window must say what it read with its next text.
            assert_eq!(
                ask(r#"{"id":7,"command":"files_forget","path":"scripts/main.zeff"}"#),
                json!({ "id": 7, "ok": null })
            );
            assert_eq!(kept(8), json!({ "id": 8, "ok": null }));
            assert_eq!(keep(9, "", "more\n")["refused"]["code"], "ill-asked");
            // Or keeps what was typed: the window says what the file holds now, and the
            // text is written over it.
            assert_eq!(
                keep(10, "let a = 2\n// from elsewhere\n", "let a = 23\n"),
                json!({ "id": 10, "ok": null })
            );
            assert_eq!(kept(11), json!({ "id": 11, "ok": null }));
            assert_eq!(std::fs::read_to_string(&script).unwrap(), "let a = 23\n");

            // The file is taken away: it is not written again, unless the window says that it
            // knows no file is there.
            std::fs::remove_file(&script).unwrap();
            assert_eq!(
                keep(12, "", "let a = 234\n"),
                json!({ "id": 12, "ok": null })
            );
            assert_eq!(
                kept(13),
                json!({ "id": 13, "refused": words::removed_outside("scripts/main.zeff") })
            );
            assert!(!script.exists());
            assert_eq!(
                keep(14, "nothing", "let a = 234\n"),
                json!({ "id": 14, "ok": null })
            );
            assert_eq!(kept(15), json!({ "id": 15, "ok": null }));
            assert_eq!(std::fs::read_to_string(&script).unwrap(), "let a = 234\n");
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
                r#"{"id":1,"command":"files_keep","path":"notes.md","hex":"23204e6f7465730a","over":"nothing"}"#
            ),
            json!({ "id": 1, "ok": null })
        );
        assert!(!root.join("notes.md").exists());
        behind.flush();
        assert_eq!(std::fs::read(root.join("notes.md")).unwrap(), b"# Notes\n");
    }
}
