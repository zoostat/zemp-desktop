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

mod budget;
mod flags;
mod folder;
mod frames;
mod serve;

use std::cell::{Cell, RefCell};
use std::io::{self, BufReader, BufWriter, Write};
use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::mpsc;
use std::thread;

use serde_json::Value;

use crate::folder::Folder;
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

/// The program's standard output, as where the answers go. Once a frame cannot be written
/// nobody reads them: no more is written, and whatever runs is told to stop.
struct Out {
    to: RefCell<BufWriter<io::Stdout>>,
    gone: Cell<bool>,
}

impl Port for Out {
    fn post(&self, head: &str, body: &[u8]) {
        if self.gone.get() {
            return;
        }
        let mut to = self.to.borrow_mut();
        if frames::write(&mut *to, head, body)
            .and_then(|()| to.flush())
            .is_err()
        {
            self.gone.set(true);
            flags::ending();
        }
    }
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
    flags::begin();
    let (device, folder) = match &started.folder {
        None => (started.device.filter(|bytes| *bytes > 0), None),
        Some(root) => {
            let device = started.device.or_else(budget::of_this_computer);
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
    let serving = thread::Builder::new()
        .name("engine".to_string())
        .stack_size(zeff_engine::worker::STACK_SIZE)
        .spawn(move || {
            let out = Out {
                to: RefCell::new(BufWriter::new(io::stdout())),
                gone: Cell::new(false),
            };
            let mut served = Served::new(&out, device, folder);
            served.ready();
            for (said, body) in receive {
                served.hear(&said, &body);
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
            // The app has closed its end. What it asked before is still answered; but a run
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
    let failed = serving.join().is_err();
    // Nothing is left half written: the engine's thread has ended.
    let _writing = flags::writing();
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
