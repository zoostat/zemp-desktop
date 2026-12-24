//! The Zeff engine as Zemp Desktop's engine program (Zemp Specification, section 3: "the
//! engine runs in its own worker, so the interface never freezes"; Engine and Project
//! Specification, section 8.3, points 3 and 7).
//!
//! The engine is Zemp Lite's host (`lite/worker`), which a browser runs as WebAssembly in a
//! worker, linked here natively and unchanged; and this program answers the messages of
//! Lite's worker, one for one, as frames on its standard input and output (`frames`,
//! `serve`). The app starts one for each window's runs and one for its editor's checks, as
//! Lite starts two workers, and ends them with the window.
//!
//! Two threads. The first reads the frames, and keeps the cancel flag as the app sends it;
//! the second, with the stack of `zeff run`, holds the host and answers the messages in
//! order: an engine that is computing reads no message, as in a browser, and is stopped
//! through the flag.
//!
//! The program runs in an environment of its own. What the app, a terminal or a test was
//! started with is not the engine's to read: a setting meant for another program must not
//! change what a run computes or how much memory it is counted to use. So the program starts
//! itself once more, in the same process, with an environment that holds two things and no
//! other: the mark that it has done so, and `MallocLargeCache=0`, which tells the Mac's
//! allocator to give back a large block when it is freed. A program that lives as long as a
//! window would otherwise keep, of every run, the memory that run let go.

mod budget;
mod flags;
mod folder;
mod frames;
mod serve;

use std::cell::{Cell, RefCell};
use std::io::{self, BufReader, BufWriter, Write};
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};
use std::sync::mpsc;
use std::thread;

use serde_json::Value;

use crate::folder::Folder;
use crate::frames::TooLong;
use crate::serve::{Port, Served};

const USAGE: &str = "usage: zemp-engine [--folder <the project's folder>] [--device-bytes <bytes>]
       zemp-engine --version";

/// What the program was started with.
#[derive(Debug, Default, PartialEq, Eq)]
struct Started {
    /// The project's folder, where the program is to read one from the disk.
    folder: Option<PathBuf>,
    /// The memory the device is to be taken to have; the computer's own, where none is given
    /// and the program was started on a folder.
    device: Option<u64>,
    version: bool,
}

fn started(words: &[String]) -> Result<Started, String> {
    let mut started = Started::default();
    let mut words = words.iter();
    while let Some(word) = words.next() {
        match word.as_str() {
            "--version" => started.version = true,
            "--folder" => {
                let folder = words.next().ok_or("`--folder` names no folder")?;
                started.folder = Some(PathBuf::from(folder));
            }
            "--device-bytes" => {
                let bytes = words.next().ok_or("`--device-bytes` gives no number")?;
                started.device = Some(
                    bytes
                        .parse::<u64>()
                        .map_err(|_| format!("`{bytes}` is no number of bytes"))?,
                );
            }
            other => return Err(format!("`{other}` is not understood")),
        }
    }
    Ok(started)
}

/// The mark, in the program's environment, that the environment is its own.
const OWN_ENVIRONMENT: (&str, &str) = ("ZEMP_ENGINE_ENVIRONMENT", "own");
/// What the Mac's allocator is told: to give a large block back when it is freed.
const ALLOCATOR: (&str, &str) = ("MallocLargeCache", "0");

/// The program started again, with the same words, in an environment of its own.
fn in_its_own_environment(program: &Path, words: &[String]) -> Command {
    let mut command = Command::new(program);
    command
        .args(words)
        .env_clear()
        .env(ALLOCATOR.0, ALLOCATOR.1)
        .env(OWN_ENVIRONMENT.0, OWN_ENVIRONMENT.1);
    command
}

/// Whether the program runs in an environment of its own already.
fn has_its_own_environment() -> bool {
    std::env::var_os(OWN_ENVIRONMENT.0).is_some_and(|mark| mark == OWN_ENVIRONMENT.1)
}

/// The program's standard output, as where the answers go. Once a frame cannot be written
/// nobody reads them: no more is written, and whatever runs is told to stop.
struct Out {
    to: RefCell<BufWriter<io::Stdout>>,
    gone: Cell<bool>,
}

impl Port for Out {
    fn post(&self, head: &str, body: &[u8]) -> Result<(), TooLong> {
        // What no frame can carry is not sent, and whoever asked is told so in its place.
        frames::carries(
            head.len(),
            body.len(),
            u64::from(frames::HEAD_MOST),
            frames::BODY_MOST,
        )?;
        if self.gone.get() {
            return Ok(());
        }
        let mut to = self.to.borrow_mut();
        if frames::write(&mut *to, head, body)
            .and_then(|()| to.flush())
            .is_err()
        {
            self.gone.set(true);
            flags::ending();
        }
        Ok(())
    }
}

/// Ends the program at once where the engine's thread fails: the thread that reads the
/// frames would otherwise wait on, and the app would hear nothing more.
struct EndsTheProgram;

impl Drop for EndsTheProgram {
    fn drop(&mut self) {
        if thread::panicking() {
            eprintln!("zemp-engine: the engine's thread failed, and the program ends");
            std::process::exit(101);
        }
    }
}

/// Start the engine's thread, with the stack of `zeff run`: a script nested as deep as the
/// engine reads one needs more than a thread is given otherwise.
fn engine_thread<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> io::Result<thread::JoinHandle<T>> {
    thread::Builder::new()
        .name("engine".to_string())
        .stack_size(zeff_engine::worker::STACK_SIZE)
        .spawn(move || {
            let _ends = EndsTheProgram;
            work()
        })
}

fn main() -> ExitCode {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let started = match started(&words) {
        Ok(started) => started,
        Err(said) => {
            eprintln!("zemp-engine: {said}\n{USAGE}");
            return ExitCode::from(2);
        }
    };
    if started.version {
        println!(
            "zemp-engine {}, Zeff {}",
            env!("CARGO_PKG_VERSION"),
            zemp_worker::engine_version()
        );
        return ExitCode::SUCCESS;
    }
    if !has_its_own_environment() {
        // In the same process: the app that started the program holds the very program
        // that goes on. This returns only where it could not be done.
        let failed = match std::env::current_exe() {
            Ok(program) => in_its_own_environment(&program, &words).exec(),
            Err(error) => error,
        };
        eprintln!(
            "zemp-engine: the program could not be started in an environment of its own, and goes on in the one it was given: {failed}"
        );
    }
    flags::begin();
    let (device, folder) = match &started.folder {
        None => (started.device.filter(|bytes| *bytes > 0), None),
        Some(root) => {
            // No memory given, or none that is a memory: the computer's own.
            let device = started
                .device
                .filter(|bytes| *bytes > 0)
                .or_else(budget::of_this_computer);
            if device.is_none() {
                eprintln!(
                    "zemp-engine: the memory of this computer could not be learnt, and a run has the budget of a browser's window"
                );
            }
            match Folder::new(root, device) {
                Ok(folder) => (device, Some(folder)),
                Err(error) => {
                    eprintln!(
                        "zemp-engine: the folder `{}` cannot be read: {error}",
                        root.display()
                    );
                    return ExitCode::from(2);
                }
            }
        }
    };
    let (send, receive) = mpsc::channel::<(Value, Vec<u8>)>();
    let serving = engine_thread(move || {
        let out = Out {
            to: RefCell::new(BufWriter::new(io::stdout())),
            gone: Cell::new(false),
        };
        let mut served = Served::new(&out, device, folder);
        served.ready();
        for (said, body) in receive {
            // Once the app has closed its end nothing more is begun: a question that was
            // waiting is of a window that has gone. Only what a run wrote, and the page
            // asked to be kept, is still written.
            if flags::is_ending() && said.get("type").and_then(Value::as_str) != Some("keep") {
                continue;
            }
            served.hear(&said, &body);
            if out.gone.get() {
                break;
            }
        }
        if out.gone.get() {
            // Nobody reads the answers, though the app's end is open: the thread that reads
            // the frames would wait on, so the program ends here.
            eprintln!("zemp-engine: the answers could not be written, and the program ends");
            std::process::exit(2);
        }
    });
    let serving = match serving {
        Ok(serving) => serving,
        Err(error) => {
            eprintln!("zemp-engine: the engine's thread could not be started: {error}");
            return ExitCode::from(2);
        }
    };
    let mut from = BufReader::new(io::stdin().lock());
    let mut broken = None;
    loop {
        match frames::read(&mut from) {
            Ok(Some(frame)) => match serde_json::from_str::<Value>(&frame.head) {
                Ok(said) if said.is_object() => {
                    // The flag is kept here, at once: the engine may be computing.
                    if said.get("type").and_then(Value::as_str) == Some("flag") {
                        let of = said.get("of").and_then(Value::as_str).unwrap_or_default();
                        let value = said.get("value").and_then(Value::as_f64) == Some(1.0);
                        let Some(number) = said.get("number").and_then(Value::as_u64) else {
                            broken = Some(format!(
                                "a flag of `{of}` was sent without the number of what it belongs to"
                            ));
                            break;
                        };
                        if !flags::set(of, number, value) {
                            broken = Some(format!("a flag of `{of}` was sent, and there is none"));
                            break;
                        }
                        continue;
                    }
                    if send.send((said, frame.body)).is_err() {
                        // The engine's thread has ended, which it does only by failing.
                        break;
                    }
                }
                _ => {
                    broken = Some("a frame's head is not a JSON object".to_string());
                    break;
                }
            },
            // The app has closed its end. The message in hand is still answered, and a run
            // is stopped before its next step, since its window has gone.
            Ok(None) => break,
            Err(error) => {
                broken = Some(error.to_string());
                break;
            }
        }
    }
    flags::ending();
    drop(send);
    // Nothing is left half written: the engine's thread is waited for.
    let failed = serving.join().is_err();
    match broken {
        Some(said) => {
            eprintln!("zemp-engine: {said}");
            ExitCode::from(2)
        }
        None if failed => ExitCode::from(101),
        None => ExitCode::SUCCESS,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn words(given: &[&str]) -> Vec<String> {
        given.iter().map(|word| word.to_string()).collect()
    }

    #[test]
    fn the_program_is_started_on_a_folder_or_on_none() {
        assert_eq!(started(&[]), Ok(Started::default()));
        assert_eq!(
            started(&words(&[
                "--folder",
                "/a b/wages",
                "--device-bytes",
                "4000000"
            ])),
            Ok(Started {
                folder: Some(PathBuf::from("/a b/wages")),
                device: Some(4_000_000),
                version: false,
            })
        );
        assert!(started(&words(&["--version"])).unwrap().version);
    }

    #[test]
    fn the_engines_thread_has_the_stack_of_zeff_run() {
        // Sixteen megabytes of stack in use at once, which no thread is given otherwise (a
        // thread of a test has two, the first thread of a program eight).
        fn deep(left: u32) -> u64 {
            let mut room = [0u8; 16 * 1024];
            room[usize::try_from(left).unwrap_or(0) % room.len()] = 1;
            let room = std::hint::black_box(room);
            if left == 0 {
                u64::from(room[0])
            } else {
                deep(left - 1) + u64::from(room[usize::try_from(left).unwrap_or(0) % room.len()])
            }
        }
        let reached = engine_thread(|| deep(1_000))
            .expect("the thread starts")
            .join()
            .expect("the thread ends");
        assert_eq!(reached, 1_001);
    }

    #[test]
    fn the_program_starts_itself_in_an_environment_that_holds_two_things() {
        let words = words(&["--folder", "/a b/wages"]);
        let command = in_its_own_environment(Path::new("/x/zemp-engine"), &words);
        assert_eq!(command.get_program(), "/x/zemp-engine");
        assert_eq!(
            command.get_args().collect::<Vec<_>>(),
            ["--folder", "/a b/wages"]
        );
        let set: Vec<(String, Option<String>)> = command
            .get_envs()
            .map(|(key, value)| {
                (
                    key.to_string_lossy().into_owned(),
                    value.map(|value| value.to_string_lossy().into_owned()),
                )
            })
            .collect();
        assert_eq!(
            set,
            [
                ("MallocLargeCache".to_string(), Some("0".to_string())),
                (
                    "ZEMP_ENGINE_ENVIRONMENT".to_string(),
                    Some("own".to_string())
                ),
            ]
        );
    }

    #[test]
    fn words_it_does_not_understand_are_refused() {
        assert_eq!(
            started(&words(&["--folder"])),
            Err("`--folder` names no folder".to_string())
        );
        assert_eq!(
            started(&words(&["--device-bytes", "much"])),
            Err("`much` is no number of bytes".to_string())
        );
        assert_eq!(
            started(&words(&["--fast"])),
            Err("`--fast` is not understood".to_string())
        );
    }
}
