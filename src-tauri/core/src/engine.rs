//! The engine programs of the windows (release 0.1, step 5b; Zemp Specification, section 3,
//! Engine and Engine worker).
//!
//! The engine is a program of its own, `zemp-engine` (`engine/`). A window has two: one for
//! its runs and one for its editor's checks, as Zemp Lite has two workers, so that typing
//! never waits on a run. This is the keeping of them, with no window in it, so that the app
//! and the bridge of the browser tests keep them by the same code:
//!
//! - A program is started on the project's folder and given the computer's memory. It reads
//!   the folder itself: no file of the project crosses to a window on its way to the engine.
//! - What the page sends reaches the program's input whole, and in the order the page sent
//!   it. The page numbers its pieces, since two commands of one turn may reach the core in
//!   either order; a piece that comes before its turn waits for the one before it.
//! - What the program writes waits here until the page takes it, in order, and no more of it
//!   than a bound: a program that writes faster than its page reads is left to wait.
//! - A program is ended by closing its input, which lets it finish a keeping in hand and go
//!   of itself; one that has not gone after a short time is ended by the system. None is
//!   left behind: a window's programs end with the window, and all of them with the app.

use std::collections::{BTreeMap, VecDeque};
use std::io::{self, Read, Write};
use std::os::unix::process::ExitStatusExt;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStderr, ChildStdin, ChildStdout, Command, ExitStatus, Stdio};
use std::sync::{mpsc, Arc, Condvar, Mutex, MutexGuard, OnceLock};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use crate::programs;
use crate::words::{self, Refusal};

/// What the engine program is called. It lies beside the program that starts it.
pub const PROGRAM: &str = "zemp-engine";

/// Where the engine program lies, for a program that itself lies at `own`: beside it.
pub fn beside(own: &Path) -> PathBuf {
    own.with_file_name(PROGRAM)
}

/// How long a program whose input was closed is given to go of itself.
pub const GRACE: Duration = Duration::from_secs(2);

/// Beside the bytes for a program: which program they are for, by the number it was started
/// under, and which piece they are, counted from 0 (`src/engine/piped.ts`).
pub const ENGINE_HEADER: &str = "zemp-engine";
pub const PIECE_HEADER: &str = "zemp-piece";

/// The most that waits here for a page to take, in bytes, before the program is left to wait.
const HELD_MOST: usize = 8 << 20;

/// The most pieces that may wait for a piece before them, and the most bytes they may be.
const EARLY_MOST: usize = 256;
const EARLY_BYTES_MOST: usize = 64 << 20;

/// How much of what a program says on its standard error is kept, to say how it ended.
const SAID_MOST: usize = 2048;

/// Which of a window's two programs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Which {
    /// The one that runs the reader's scripts.
    Runs,
    /// The one that answers the editor's checks, which a run never holds up.
    Checks,
}

impl Which {
    /// The program a page names.
    pub fn named(name: &str) -> Option<Which> {
        match name {
            "runs" => Some(Which::Runs),
            "checks" => Some(Which::Checks),
            _ => None,
        }
    }

    /// As a page names it.
    pub fn name(self) -> &'static str {
        match self {
            Which::Runs => "runs",
            Which::Checks => "checks",
        }
    }
}

/// What a page is given when it asks for what a program wrote.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Taken {
    /// What the program wrote since the page last took, in order.
    Bytes(Vec<u8>),
    /// The program has ended, and everything it wrote was taken: what it said as it went, or
    /// nothing where it was asked to go.
    Ended(String),
}

/// The memory this computer has installed, in bytes, as the system says it; nothing where it
/// cannot be learnt, and the engine program then asks for itself.
pub fn memory_of_this_computer() -> Option<u64> {
    let said =
        programs::output(Command::new("/usr/sbin/sysctl").args(["-n", "hw.memsize"])).ok()?;
    if !said.status.success() {
        return None;
    }
    memory_said(&String::from_utf8_lossy(&said.stdout))
}

/// The number of bytes in what the system said of its memory.
fn memory_said(said: &str) -> Option<u64> {
    said.trim().parse::<u64>().ok().filter(|bytes| *bytes > 0)
}

/// How a program is started on a project's folder: the command, without its input and
/// output, which are set here.
pub type Starter = Box<dyn Fn(&Path) -> Command + Send + Sync>;

/// The engine program at `program`, started on a folder and given the computer's memory,
/// which is learnt once, when the first program is started.
pub fn the_program(program: PathBuf) -> Starter {
    let device: OnceLock<Option<u64>> = OnceLock::new();
    Box::new(move |folder| {
        started_on(
            &program,
            folder,
            *device.get_or_init(memory_of_this_computer),
        )
    })
}

/// The command that starts the engine program on a folder, for a computer of `device` bytes.
fn started_on(program: &Path, folder: &Path, device: Option<u64>) -> Command {
    let mut command = Command::new(program);
    command.arg("--folder").arg(folder);
    if let Some(bytes) = device {
        command.arg("--device-bytes").arg(bytes.to_string());
    }
    command
}

/// The word by which the engine program is asked to prove itself.
pub const PROVE: &str = "--selftest";

/// What the engine program said when it was asked to prove itself: the engine's own identity
/// cases, run inside the very program a window is given, each held to the result the engine
/// published with its release (Engine and Project Specification, section 8.3, point 3,
/// "Proof"; #443, rule 7).
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct Proof {
    /// How the program ended: with 0 where every case matches the published result; with
    /// nothing where the system ended it.
    pub code: Option<i32>,
    /// What it printed: the sentence of `zeff selftest`, and under it the cases that differ.
    pub said: String,
    /// What it said beside that, on its standard error.
    pub told: String,
}

/// Ask the engine program at `program` to prove itself, and wait for it: it runs every case,
/// which takes some seconds. An error where the program could not be started at all.
pub fn proof(program: &Path) -> Result<Proof, String> {
    let ran = programs::output(Command::new(program).arg(PROVE)).map_err(|error| {
        format!(
            "the engine program {} could not be started: {error}",
            program.display()
        )
    })?;
    let text = |bytes: &[u8]| String::from_utf8_lossy(bytes).trim_end().to_string();
    Ok(Proof {
        code: ran.status.code(),
        said: text(&ran.stdout),
        told: text(&ran.stderr),
    })
}

fn lock<T>(held: &Mutex<T>) -> MutexGuard<'_, T> {
    held.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// What is on its way to a program.
struct Input {
    /// The number of the piece that is written next.
    next: u64,
    /// Pieces that came before their turn, by their numbers, and how many bytes they are.
    early: BTreeMap<u64, Vec<u8>>,
    early_bytes: usize,
    /// To the thread that writes to the program; nothing once its input is closed.
    to: Option<mpsc::Sender<Vec<u8>>>,
}

impl Input {
    /// Close the program's input: what was sent is written first, and what waited for a
    /// piece that never came is dropped.
    fn close(&mut self) {
        self.to = None;
        self.early.clear();
        self.early_bytes = 0;
    }

    /// Give a piece to the thread that writes. Bytes for a program that has gone are dropped.
    fn write(&mut self, piece: Vec<u8>) {
        if let Some(to) = &self.to {
            if to.send(piece).is_err() {
                self.to = None;
            }
        }
    }
}

/// What a program has written and its page has not yet taken.
#[derive(Default)]
struct Output {
    pieces: VecDeque<Vec<u8>>,
    held: usize,
    /// Nobody takes what the program writes any more: it is read and dropped.
    unheard: bool,
    /// How the program ended, once it has.
    ended: Option<String>,
}

/// One engine program.
struct Program {
    /// The window it belongs to, and which of the window's two it is.
    label: String,
    which: Which,
    input: Mutex<Input>,
    output: Mutex<Output>,
    /// Told when the program has written, when its page has taken, and when it has ended.
    turned: Condvar,
    child: Mutex<Child>,
}

impl Program {
    /// The program wrote: it is kept for the page. Where as much waits as may, the program
    /// is left to wait until the page has taken some.
    fn wrote(&self, bytes: &[u8]) {
        let mut output = lock(&self.output);
        while output.held >= HELD_MOST && !output.unheard {
            output = self
                .turned
                .wait(output)
                .unwrap_or_else(|poisoned| poisoned.into_inner());
        }
        if output.unheard {
            return;
        }
        output.held += bytes.len();
        output.pieces.push_back(bytes.to_vec());
        self.turned.notify_all();
    }

    /// Wait for the program to have gone, as the system knows it: at once where it has, and
    /// for `grace` where it has not. One that is still there then is ended by the system.
    fn reap(&self, grace: Duration) -> Option<ExitStatus> {
        let until = Instant::now() + grace;
        loop {
            {
                let mut child = lock(&self.child);
                match child.try_wait() {
                    Ok(Some(status)) => return Some(status),
                    Ok(None) if Instant::now() < until => {}
                    _ => {
                        let _ = child.kill();
                        return child.wait().ok();
                    }
                }
            }
            thread::sleep(Duration::from_millis(5));
        }
    }

    /// Whether the program has gone.
    fn gone(&self) -> bool {
        lock(&self.output).ended.is_some()
    }
}

/// Write to a program what its page sends, in the order given. When nothing more can come,
/// or the program takes no more, its input is closed.
fn write_on(mut input: ChildStdin, pieces: mpsc::Receiver<Vec<u8>>) {
    for piece in pieces {
        if input.write_all(&piece).is_err() {
            break;
        }
    }
}

/// The last of what a program says on its standard error, read to its end.
fn last_said(mut from: ChildStderr) -> String {
    let mut kept: Vec<u8> = Vec::new();
    let mut piece = [0u8; 1024];
    loop {
        match from.read(&mut piece) {
            Ok(0) => break,
            Ok(read) => {
                kept.extend_from_slice(&piece[..read]);
                if kept.len() > SAID_MOST {
                    let over = kept.len() - SAID_MOST;
                    kept.drain(..over);
                }
            }
            Err(why) if why.kind() == io::ErrorKind::Interrupted => {}
            Err(_) => break,
        }
    }
    String::from_utf8_lossy(&kept).trim().to_string()
}

/// How a program ended, in words that follow "the engine program ended": what it said as it
/// went or, where it said nothing, how the system says it went; nothing where it went as
/// asked.
fn ended_said(status: Option<ExitStatus>, said: &str) -> String {
    if !said.is_empty() {
        return said.to_string();
    }
    match status {
        Some(status) if status.success() => String::new(),
        Some(status) => match (status.code(), status.signal()) {
            (Some(code), _) => format!("it gave the exit code {code}"),
            (None, Some(signal)) => format!("the system ended it (signal {signal})"),
            (None, None) => "the system does not say how".to_string(),
        },
        None => "the system does not say how".to_string(),
    }
}

/// Mind a program for as long as it lives: read what it writes, and when it writes no more,
/// wait for it to have gone and note how it went.
fn mind(program: &Program, mut from: ChildStdout, said: JoinHandle<String>, grace: Duration) {
    let mut piece = vec![0u8; 64 << 10];
    loop {
        match from.read(&mut piece) {
            Ok(0) => break,
            Ok(read) => program.wrote(&piece[..read]),
            Err(why) if why.kind() == io::ErrorKind::Interrupted => {}
            Err(_) => break,
        }
    }
    // It writes no more: it is going, or has gone. It is waited for, so that the system
    // keeps nothing of it; one that lingers is ended.
    let status = program.reap(grace);
    let said = said.join().unwrap_or_default();
    lock(&program.input).close();
    lock(&program.output).ended = Some(ended_said(status, &said));
    program.turned.notify_all();
}

/// What is held of the programs.
#[derive(Default)]
struct Held {
    /// The number the last program was started under.
    last: u64,
    /// The programs a page may speak to, by their numbers.
    running: BTreeMap<u64, Arc<Program>>,
    /// The programs asked to go that had not gone when last looked.
    ending: Vec<Arc<Program>>,
    /// The system's own number of every program started, for a check that none is left.
    started: Vec<u32>,
}

/// The engine programs of the app's windows.
pub struct Engines {
    starter: Starter,
    grace: Duration,
    held: Mutex<Held>,
}

impl Engines {
    /// The engine program at `program`, each started on its window's folder.
    pub fn new(program: PathBuf) -> Engines {
        Engines::with(the_program(program), GRACE)
    }

    /// Programs started as `starter` says, each given `grace` to go when its input closes.
    pub fn with(starter: Starter, grace: Duration) -> Engines {
        Engines {
            starter,
            grace,
            held: Mutex::new(Held::default()),
        }
    }

    fn held(&self) -> MutexGuard<'_, Held> {
        lock(&self.held)
    }

    /// Start one of a window's two programs on the window's project, and give the number
    /// its page speaks to it under. The one the window had for that task goes: a page that
    /// is loaded anew has new programs.
    pub fn start(&self, label: &str, which: Which, folder: &Path) -> Result<u64, Refusal> {
        self.end_where(|program| program.label == label && program.which == which);
        let mut command = (self.starter)(folder);
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        // Started one at a time with every other program of the app's: a window starts its
        // two in one breath, and neither may be handed a pipe of the other's (`programs`).
        let mut child = programs::start(&mut command)
            .map_err(|why| words::engine_not_started(&why.to_string()))?;
        let pipes = (child.stdin.take(), child.stdout.take(), child.stderr.take());
        let (Some(stdin), Some(stdout), Some(stderr)) = pipes else {
            let _ = child.kill();
            let _ = child.wait();
            return Err(words::engine_not_started(
                "its input and output could not be reached",
            ));
        };
        let pid = child.id();
        let (to, from) = mpsc::channel::<Vec<u8>>();
        let program = Arc::new(Program {
            label: label.to_string(),
            which,
            input: Mutex::new(Input {
                next: 0,
                early: BTreeMap::new(),
                early_bytes: 0,
                to: Some(to),
            }),
            output: Mutex::new(Output::default()),
            turned: Condvar::new(),
            child: Mutex::new(child),
        });
        let (minded, grace) = (program.clone(), self.grace);
        let threads = thread::Builder::new()
            .name("engine input".to_string())
            .spawn(move || write_on(stdin, from))
            .and_then(|_| {
                thread::Builder::new()
                    .name("engine said".to_string())
                    .spawn(move || last_said(stderr))
            })
            .and_then(|said| {
                thread::Builder::new()
                    .name("engine output".to_string())
                    .spawn(move || mind(&minded, stdout, said, grace))
            });
        if let Err(why) = threads {
            // Nothing minds it: it is ended here, and whatever thread was started ends with it.
            lock(&program.input).close();
            let _ = program.reap(Duration::ZERO);
            return Err(words::engine_not_started(&why.to_string()));
        }
        let mut held = self.held();
        held.last += 1;
        let number = held.last;
        held.running.insert(number, program);
        held.started.push(pid);
        Ok(number)
    }

    /// The program a window speaks to under `number`: its own, and no other window's.
    fn of(&self, label: &str, number: u64) -> Result<Arc<Program>, Refusal> {
        match self.held().running.get(&number) {
            Some(program) if program.label == label => Ok(program.clone()),
            _ => Err(words::engine_not_there()),
        }
    }

    /// Bytes for a program's input, the piece numbered `piece` of what its page sends,
    /// counted from 0. They are written whole, after every piece before them. Bytes for a
    /// program that has gone are dropped.
    pub fn send(
        &self,
        label: &str,
        number: u64,
        piece: u64,
        bytes: Vec<u8>,
    ) -> Result<(), Refusal> {
        let program = self.of(label, number)?;
        let mut input = lock(&program.input);
        if piece < input.next || input.early.contains_key(&piece) {
            return Err(words::engine_ill_spoken("a piece was sent twice"));
        }
        if piece > input.next {
            if input.early.len() >= EARLY_MOST
                || input.early_bytes.saturating_add(bytes.len()) > EARLY_BYTES_MOST
            {
                return Err(words::engine_ill_spoken(
                    "too much was sent after a piece that never came",
                ));
            }
            input.early_bytes += bytes.len();
            input.early.insert(piece, bytes);
            return Ok(());
        }
        input.write(bytes);
        input.next += 1;
        loop {
            let next = input.next;
            let Some(waited) = input.early.remove(&next) else {
                break;
            };
            input.early_bytes -= waited.len();
            input.write(waited);
            input.next += 1;
        }
        Ok(())
    }

    /// What a program has written since its page last took, waited for: bytes as soon as
    /// there are any, or that the program has ended, once everything it wrote was taken.
    pub fn take(&self, label: &str, number: u64) -> Result<Taken, Refusal> {
        let program = self.of(label, number)?;
        let mut output = lock(&program.output);
        loop {
            if output.unheard {
                return Ok(Taken::Ended(String::new()));
            }
            if output.held > 0 {
                let mut bytes = Vec::with_capacity(output.held);
                for piece in output.pieces.drain(..) {
                    bytes.extend_from_slice(&piece);
                }
                output.held = 0;
                program.turned.notify_all();
                return Ok(Taken::Bytes(bytes));
            }
            if let Some(said) = &output.ended {
                return Ok(Taken::Ended(said.clone()));
            }
            output = program
                .turned
                .wait(output)
                .unwrap_or_else(|poisoned| poisoned.into_inner());
        }
    }

    /// End a program a window speaks to under `number`. One that has gone already, or was
    /// ended before, is no fault.
    pub fn end(&self, label: &str, number: u64) -> Result<(), Refusal> {
        let ended = {
            let mut held = self.held();
            match held.running.get(&number) {
                Some(program) if program.label != label => return Err(words::engine_not_there()),
                Some(_) => held.running.remove(&number),
                None => None,
            }
        };
        if let Some(program) = ended {
            self.let_go(program);
        }
        Ok(())
    }

    /// End a window's programs: its window is going, or its page is being loaded anew.
    pub fn end_of(&self, label: &str) {
        self.end_where(|program| program.label == label);
    }

    /// End every program, and wait until each has gone: the app is going. How many had not
    /// gone a moment after their time was up, which is none.
    pub fn end_all(&self) -> usize {
        self.end_where(|_| true);
        let until = Instant::now() + self.grace + Duration::from_secs(2);
        let ending = std::mem::take(&mut self.held().ending);
        let mut left = 0;
        for program in ending {
            let mut output = lock(&program.output);
            while output.ended.is_none() {
                let wait = until.saturating_duration_since(Instant::now());
                if wait.is_zero() {
                    break;
                }
                output = program
                    .turned
                    .wait_timeout(output, wait)
                    .unwrap_or_else(|poisoned| poisoned.into_inner())
                    .0;
            }
            if output.ended.is_none() {
                left += 1;
            }
        }
        left
    }

    /// The system's own number of every program started since the app began.
    pub fn started(&self) -> Vec<u32> {
        self.held().started.clone()
    }

    /// The system's own number of the program a window has now for a task; none where it has
    /// none. A check of the app by itself ends a program by it, as the system ends one.
    pub fn running_of(&self, label: &str, which: Which) -> Option<u32> {
        self.held()
            .running
            .values()
            .find(|program| program.label == label && program.which == which)
            .map(|program| lock(&program.child).id())
    }

    fn end_where(&self, which: impl Fn(&Program) -> bool) {
        let ended: Vec<Arc<Program>> = {
            let mut held = self.held();
            let numbers: Vec<u64> = held
                .running
                .iter()
                .filter(|(_, program)| which(program))
                .map(|(number, _)| *number)
                .collect();
            numbers
                .iter()
                .filter_map(|number| held.running.remove(number))
                .collect()
        };
        for program in ended {
            self.let_go(program);
        }
    }

    /// Ask a program to go: its input is closed, which lets it finish a keeping in hand and
    /// end of itself, and nothing it writes from now on is kept. One that has not gone when
    /// its time is up is ended by the system.
    fn let_go(&self, program: Arc<Program>) {
        lock(&program.input).close();
        {
            let mut output = lock(&program.output);
            output.unheard = true;
            output.pieces.clear();
            output.held = 0;
        }
        program.turned.notify_all();
        let (minded, grace) = (program.clone(), self.grace);
        let timed = thread::Builder::new()
            .name("engine ending".to_string())
            .spawn(move || {
                let until = Instant::now() + grace;
                let mut output = lock(&minded.output);
                while output.ended.is_none() {
                    let wait = until.saturating_duration_since(Instant::now());
                    if wait.is_zero() {
                        break;
                    }
                    output = minded
                        .turned
                        .wait_timeout(output, wait)
                        .unwrap_or_else(|poisoned| poisoned.into_inner())
                        .0;
                }
                let gone = output.ended.is_some();
                drop(output);
                if !gone {
                    let _ = lock(&minded.child).kill();
                }
            });
        if timed.is_err() {
            // No thread to wait in: it is ended at once.
            let _ = lock(&program.child).kill();
        }
        let mut held = self.held();
        held.ending.retain(|one| !one.gone());
        held.ending.push(program);
    }
}

impl Drop for Engines {
    /// Whoever kept the programs is going: so are they.
    fn drop(&mut self) {
        self.end_all();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const WINDOW: &str = "project-1";

    /// Programs started by a line of the shell's, each given `grace` to go.
    fn shell(line: &'static str, grace: Duration) -> Engines {
        Engines::with(
            Box::new(move |_| {
                let mut command = Command::new("/bin/sh");
                command.args(["-c", line]);
                command
            }),
            grace,
        )
    }

    /// A program that writes what it is sent, and goes when its input closes.
    fn echo() -> Engines {
        shell("exec /bin/cat", Duration::from_secs(30))
    }

    /// Whether the system still knows a program of this number.
    fn there(pid: u32) -> bool {
        programs::status(
            Command::new("/bin/kill")
                .args(["-0", &pid.to_string()])
                .stderr(Stdio::null()),
        )
        .is_ok_and(|status| status.success())
    }

    /// Wait, for at most `limit`, until none of the programs is there.
    fn all_gone(pids: &[u32], limit: Duration) -> bool {
        let until = Instant::now() + limit;
        loop {
            if pids.iter().all(|pid| !there(*pid)) {
                return true;
            }
            if Instant::now() >= until {
                return false;
            }
            thread::sleep(Duration::from_millis(10));
        }
    }

    /// Take from a program until `most` bytes have come, or it has ended.
    fn taken(
        engines: &Engines,
        label: &str,
        number: u64,
        most: usize,
    ) -> (Vec<u8>, Option<String>) {
        let mut all = Vec::new();
        while all.len() < most {
            match engines.take(label, number).unwrap() {
                Taken::Bytes(bytes) => all.extend_from_slice(&bytes),
                Taken::Ended(said) => return (all, Some(said)),
            }
        }
        (all, None)
    }

    fn folder() -> tempfile::TempDir {
        tempfile::tempdir().unwrap()
    }

    #[test]
    fn a_program_is_started_spoken_to_and_ended_with_none_left_behind() {
        let (engines, project) = (echo(), folder());
        let number = engines.start(WINDOW, Which::Runs, project.path()).unwrap();
        let pids = engines.started();
        assert_eq!(pids.len(), 1);
        assert!(there(pids[0]));

        engines.send(WINDOW, number, 0, b"one\n".to_vec()).unwrap();
        assert_eq!(
            taken(&engines, WINDOW, number, 4),
            (b"one\n".to_vec(), None)
        );
        engines.send(WINDOW, number, 1, b"two\n".to_vec()).unwrap();
        assert_eq!(
            taken(&engines, WINDOW, number, 4),
            (b"two\n".to_vec(), None)
        );

        // Ended by closing its input: it goes of itself, well before its time is up, and the
        // system keeps nothing of it.
        let before = Instant::now();
        engines.end(WINDOW, number).unwrap();
        assert!(all_gone(&pids, Duration::from_secs(10)));
        assert!(before.elapsed() < Duration::from_secs(10));
        // It is spoken to no more, and ending it a second time is no fault.
        assert_eq!(
            engines.take(WINDOW, number).unwrap_err().code,
            "no-engine-here"
        );
        assert_eq!(
            engines.send(WINDOW, number, 2, vec![1]).unwrap_err().code,
            "no-engine-here"
        );
        assert_eq!(engines.end(WINDOW, number), Ok(()));
        assert_eq!(engines.end_all(), 0);
    }

    #[test]
    fn pieces_sent_in_one_turn_reach_the_program_in_their_order_whichever_comes_first() {
        let (engines, project) = (echo(), folder());
        let number = engines.start(WINDOW, Which::Runs, project.path()).unwrap();
        // The third piece reaches the core first, then the second, then the first.
        engines.send(WINDOW, number, 2, b"c".to_vec()).unwrap();
        engines.send(WINDOW, number, 1, b"b".to_vec()).unwrap();
        engines.send(WINDOW, number, 0, b"a".to_vec()).unwrap();
        engines.send(WINDOW, number, 3, b"d".to_vec()).unwrap();
        assert_eq!(taken(&engines, WINDOW, number, 4), (b"abcd".to_vec(), None));
        // A piece is taken once: a second of its number is refused, written or waiting.
        assert_eq!(
            engines
                .send(WINDOW, number, 3, b"d".to_vec())
                .unwrap_err()
                .code,
            "ill-asked"
        );
        engines.send(WINDOW, number, 9, b"j".to_vec()).unwrap();
        assert_eq!(
            engines
                .send(WINDOW, number, 9, b"j".to_vec())
                .unwrap_err()
                .code,
            "ill-asked"
        );
        // And what waits for a piece that never comes is bounded.
        for piece in 10..(9 + EARLY_MOST as u64) {
            engines.send(WINDOW, number, piece, vec![0]).unwrap();
        }
        assert_eq!(
            engines
                .send(WINDOW, number, 9 + EARLY_MOST as u64, vec![0])
                .unwrap_err()
                .code,
            "ill-asked"
        );
    }

    #[test]
    fn a_program_that_cannot_be_started_is_said_so() {
        let project = folder();
        let missing = Engines::new(project.path().join("nowhere").join(PROGRAM));
        let refused = missing
            .start(WINDOW, Which::Runs, project.path())
            .unwrap_err();
        assert_eq!(refused.code, "no-engine");
        assert!(
            refused
                .said
                .starts_with("Zemp Desktop could not start the Zeff engine: ")
                && refused.said.contains("No such file or directory"),
            "{}",
            refused.said
        );
        assert_eq!(missing.started(), Vec::<u32>::new());
    }

    #[test]
    fn a_program_that_ends_of_itself_is_told_with_what_it_said_after_all_it_wrote() {
        let project = folder();
        // What it wrote is given first, and then how it ended: in its own words,
        let said = shell(
            "printf 'written'; echo 'zemp-engine: the folder cannot be read' >&2; exit 2",
            GRACE,
        );
        let number = said.start(WINDOW, Which::Runs, project.path()).unwrap();
        assert_eq!(
            taken(&said, WINDOW, number, 100),
            (
                b"written".to_vec(),
                Some("zemp-engine: the folder cannot be read".to_string())
            )
        );
        // and again whenever it is asked;
        assert_eq!(
            said.take(WINDOW, number),
            Ok(Taken::Ended(
                "zemp-engine: the folder cannot be read".to_string()
            ))
        );
        // The same where the page asks only once the program has gone: what it wrote comes
        // first, and then how it went.
        let late = shell("printf 'written'; exit 2", GRACE);
        let number = late.start(WINDOW, Which::Runs, project.path()).unwrap();
        assert!(all_gone(&late.started(), Duration::from_secs(10)));
        thread::sleep(Duration::from_millis(300));
        assert_eq!(
            taken(&late, WINDOW, number, 100),
            (
                b"written".to_vec(),
                Some("it gave the exit code 2".to_string())
            )
        );
        // or, where it said nothing, as the system says it went.
        for (line, how) in [
            ("exit 3", "it gave the exit code 3"),
            ("kill -9 $$", "the system ended it (signal 9)"),
            ("exit 0", ""),
        ] {
            let silent = shell(line, GRACE);
            let number = silent.start(WINDOW, Which::Checks, project.path()).unwrap();
            assert_eq!(
                taken(&silent, WINDOW, number, 1),
                (vec![], Some(how.to_string())),
                "{line}"
            );
            assert!(all_gone(&silent.started(), Duration::from_secs(10)));
        }
        // Only the last of a long complaint is kept.
        let long = shell(
            "i=0; while [ $i -lt 400 ]; do echo 'a line of a long complaint' >&2; i=$((i+1)); done; echo 'the last line' >&2; exit 1",
            GRACE,
        );
        let number = long.start(WINDOW, Which::Runs, project.path()).unwrap();
        let (_, ended) = taken(&long, WINDOW, number, 1);
        let ended = ended.unwrap();
        assert!(
            ended.len() <= SAID_MOST && ended.ends_with("the last line"),
            "{ended}"
        );
    }

    #[test]
    fn a_program_the_system_ends_is_told_of_though_the_windows_other_one_lives() {
        // A window starts its two programs in one breath, and the system ends the one for
        // its runs: the page is told so at once, the other living on. Where the second was
        // handed a pipe of the first, the page was never told (about one start in a hundred,
        // before programs were started one at a time: of this many rounds, all but never
        // none).
        let (engines, project) = (Arc::new(echo()), folder());
        let (tell, told) = mpsc::channel();
        for round in 0..600 {
            let both = Arc::new(std::sync::Barrier::new(2));
            let start = |which: Which| {
                let (engines, both, at) =
                    (engines.clone(), both.clone(), project.path().to_owned());
                thread::spawn(move || {
                    both.wait();
                    engines.start(WINDOW, which, &at).unwrap()
                })
            };
            let (runs, checks) = (start(Which::Runs), start(Which::Checks));
            let (runs, checks) = (runs.join().unwrap(), checks.join().unwrap());
            let doomed = engines.running_of(WINDOW, Which::Runs).unwrap();
            let ended =
                programs::status(Command::new("/bin/kill").args(["-KILL", &doomed.to_string()]));
            assert!(ended.unwrap().success());
            let (asking, tell) = (engines.clone(), tell.clone());
            thread::spawn(move || {
                let _ = tell.send(asking.take(WINDOW, runs));
            });
            match told.recv_timeout(Duration::from_secs(5)) {
                Ok(Ok(Taken::Ended(said))) => {
                    assert_eq!(said, "the system ended it (signal 9)");
                }
                other => {
                    panic!("round {round}: the page was not told that its program ended: {other:?}")
                }
            }
            // The other one is there still, and answers.
            engines
                .send(WINDOW, checks, 0, b"still here".to_vec())
                .unwrap();
            assert_eq!(taken(&engines, WINDOW, checks, 10).0, b"still here");
            engines.end(WINDOW, runs).unwrap();
            engines.end(WINDOW, checks).unwrap();
        }
        assert_eq!(engines.end_all(), 0);
        assert!(all_gone(&engines.started(), Duration::from_secs(5)));
    }

    #[test]
    fn a_program_that_does_not_go_when_its_input_closes_is_ended_after_a_short_time() {
        let project = folder();
        // It reads nothing, so it never learns that its input has closed.
        let deaf = shell("exec /bin/sleep 600", Duration::from_millis(200));
        let number = deaf.start(WINDOW, Which::Runs, project.path()).unwrap();
        let pids = deaf.started();
        thread::sleep(Duration::from_millis(50));
        assert!(there(pids[0]));
        deaf.end(WINDOW, number).unwrap();
        // It is given its time,
        thread::sleep(Duration::from_millis(60));
        assert!(there(pids[0]));
        // and then it is ended.
        assert!(all_gone(&pids, Duration::from_secs(10)));
        assert_eq!(deaf.end_all(), 0);
    }

    #[test]
    fn a_window_speaks_to_its_own_programs_and_to_no_other_windows() {
        let (engines, project) = (echo(), folder());
        let mine = engines.start(WINDOW, Which::Runs, project.path()).unwrap();
        let theirs = engines
            .start("project-2", Which::Runs, project.path())
            .unwrap();
        assert_ne!(mine, theirs);
        for refused in [
            engines.send(WINDOW, theirs, 0, vec![1]).unwrap_err(),
            engines.take(WINDOW, theirs).unwrap_err(),
            engines.end(WINDOW, theirs).unwrap_err(),
            engines.take(WINDOW, 99).unwrap_err(),
        ] {
            assert_eq!(refused.code, "no-engine-here");
        }
        // The other window's program heard nothing of it, and is still there.
        engines.send("project-2", theirs, 0, b"x".to_vec()).unwrap();
        assert_eq!(
            taken(&engines, "project-2", theirs, 1),
            (b"x".to_vec(), None)
        );
    }

    #[test]
    fn a_page_loaded_anew_has_new_programs_and_a_window_that_goes_takes_its_own_with_it() {
        let (engines, project) = (echo(), folder());
        let runs = engines.start(WINDOW, Which::Runs, project.path()).unwrap();
        let checks = engines
            .start(WINDOW, Which::Checks, project.path())
            .unwrap();
        let other = engines
            .start("project-2", Which::Runs, project.path())
            .unwrap();
        let first = engines.started();
        assert_eq!(first.len(), 3);
        // Each is known by its window and its task.
        assert_eq!(engines.running_of(WINDOW, Which::Runs), Some(first[0]));
        assert_eq!(engines.running_of(WINDOW, Which::Checks), Some(first[1]));
        assert_eq!(engines.running_of("project-2", Which::Runs), Some(first[2]));
        assert_eq!(engines.running_of("project-2", Which::Checks), None);

        // The page asks for its runs' program again, as a page loaded anew does: it is given
        // another, and the older goes. Whoever still waited on the older is told it ended.
        let waiting = {
            let project = project.path().to_path_buf();
            thread::scope(|scope| {
                let waited = scope.spawn(|| engines.take(WINDOW, runs));
                thread::sleep(Duration::from_millis(50));
                let again = engines.start(WINDOW, Which::Runs, &project).unwrap();
                (waited.join().unwrap(), again)
            })
        };
        let (waited, again) = waiting;
        assert!(
            waited == Ok(Taken::Ended(String::new()))
                || waited
                    .as_ref()
                    .is_err_and(|refused| refused.code == "no-engine-here"),
            "{waited:?}"
        );
        assert_ne!(again, runs);
        assert!(all_gone(&first[..1], Duration::from_secs(10)));
        assert_eq!(
            engines.running_of(WINDOW, Which::Runs),
            engines.started().last().copied()
        );
        assert!(there(first[1]) && there(first[2]));

        // The window goes: its two programs go with it, and the other window's stays.
        engines.end_of(WINDOW);
        let now = engines.started();
        assert_eq!(now.len(), 4);
        assert!(all_gone(&[now[1], now[3]], Duration::from_secs(10)));
        assert!(there(now[2]));
        assert_eq!(engines.running_of(WINDOW, Which::Runs), None);
        assert_eq!(engines.running_of(WINDOW, Which::Checks), None);
        assert_eq!(engines.running_of("project-2", Which::Runs), Some(now[2]));
        assert_eq!(
            engines.take(WINDOW, checks).unwrap_err().code,
            "no-engine-here"
        );
        engines.send("project-2", other, 0, b"y".to_vec()).unwrap();
        assert_eq!(
            taken(&engines, "project-2", other, 1),
            (b"y".to_vec(), None)
        );

        // The app goes: every program goes with it.
        assert_eq!(engines.end_all(), 0);
        assert!(all_gone(&now, Duration::from_secs(10)));
    }

    #[test]
    fn what_a_program_writes_waits_for_its_page_in_order_and_within_a_bound() {
        let project = folder();
        // Some fourteen megabytes of numbers, one to a line, and then whatever it is sent.
        let engines = shell("/usr/bin/seq -f %.0f 1 2000000; exec /bin/cat", GRACE);
        let number = engines.start(WINDOW, Which::Runs, project.path()).unwrap();
        // Nobody takes: no more waits than the bound, and a piece. The program is waited for
        // until that much waits, however busy the computer is, and is then given time to
        // write more, which must not come to wait as well.
        let held = || lock(&engines.of(WINDOW, number).unwrap().output).held;
        let began = std::time::Instant::now();
        while held() < HELD_MOST && began.elapsed() < Duration::from_secs(60) {
            thread::sleep(Duration::from_millis(20));
        }
        thread::sleep(Duration::from_millis(400));
        let waiting = held();
        assert!(
            (HELD_MOST..=HELD_MOST + (64 << 10)).contains(&waiting),
            "{waiting} bytes wait"
        );
        // Taken, it is all there, in order.
        let expected: usize = (1..=2_000_000u32).map(|n| n.to_string().len() + 1).sum();
        let (all, ended) = taken(&engines, WINDOW, number, expected);
        assert_eq!((all.len(), ended), (expected, None));
        let mut next = 1u32;
        for line in all
            .split(|byte| *byte == b'\n')
            .filter(|line| !line.is_empty())
        {
            assert_eq!(line, next.to_string().as_bytes());
            next += 1;
        }
        assert_eq!(next, 2_000_001);
        // And it still hears.
        engines
            .send(WINDOW, number, 0, b"heard\n".to_vec())
            .unwrap();
        assert_eq!(
            taken(&engines, WINDOW, number, 6),
            (b"heard\n".to_vec(), None)
        );
    }

    #[test]
    fn a_program_ended_while_its_page_does_not_take_goes_all_the_same() {
        let project = folder();
        // It writes without end, and nobody takes.
        let engines = shell("exec /usr/bin/yes", Duration::from_millis(200));
        let number = engines.start(WINDOW, Which::Runs, project.path()).unwrap();
        thread::sleep(Duration::from_millis(200));
        engines.end(WINDOW, number).unwrap();
        assert!(all_gone(&engines.started(), Duration::from_secs(10)));
        assert_eq!(engines.end_all(), 0);
    }

    #[test]
    fn the_program_lies_beside_the_app_and_is_given_the_folder_and_the_memory() {
        assert_eq!(
            beside(Path::new(
                "/Applications/Zemp Desktop.app/Contents/MacOS/zemp-desktop"
            )),
            Path::new("/Applications/Zemp Desktop.app/Contents/MacOS/zemp-engine")
        );
        let words = |command: Command| -> Vec<String> {
            std::iter::once(command.get_program())
                .chain(command.get_args())
                .map(|word| word.to_string_lossy().into_owned())
                .collect()
        };
        assert_eq!(
            words(started_on(
                Path::new("/app/zemp-engine"),
                Path::new("/a b/wages"),
                Some(17_179_869_184)
            )),
            [
                "/app/zemp-engine",
                "--folder",
                "/a b/wages",
                "--device-bytes",
                "17179869184"
            ]
        );
        // Where the memory could not be learnt the program is left to ask for itself.
        assert_eq!(
            words(started_on(
                Path::new("/app/zemp-engine"),
                Path::new("/w"),
                None
            )),
            ["/app/zemp-engine", "--folder", "/w"]
        );
        assert_eq!(memory_said("17179869184\n"), Some(17_179_869_184));
        assert_eq!(memory_said("0\n"), None);
        assert_eq!(memory_said("sysctl: unknown oid\n"), None);
        // This computer says how much it has: a gigabyte at the least.
        assert!(memory_of_this_computer().is_some_and(|bytes| bytes >= 1 << 30));
        assert_eq!(Which::named("runs"), Some(Which::Runs));
        assert_eq!(Which::named("checks"), Some(Which::Checks));
        assert_eq!(Which::named("Runs"), None);
        assert_eq!(
            (Which::Runs.name(), Which::Checks.name()),
            ("runs", "checks")
        );
    }

    #[test]
    fn the_engine_program_is_asked_to_prove_itself_and_what_it_said_is_brought_back() {
        // A program in the engine program's place, which is asked by the one word and says
        // what the engine program says of a build that differs.
        let place = folder();
        let program = place.path().join(PROGRAM);
        std::fs::write(
            &program,
            "#!/bin/sh\nif [ \"$#\" != 1 ] || [ \"$1\" != --selftest ]; then exit 64; fi\nread -r nothing && exit 65\necho 'not conformant: 1 of 765 cases differ'\necho '  sum/uniform: published 01, this build 02'\necho 'zemp-engine: said beside' >&2\nexit 1\n",
        )
        .unwrap();
        std::fs::set_permissions(
            &program,
            std::os::unix::fs::PermissionsExt::from_mode(0o755),
        )
        .unwrap();
        assert_eq!(
            proof(&program),
            Ok(Proof {
                code: Some(1),
                said: "not conformant: 1 of 765 cases differ\n  sum/uniform: published 01, this build 02"
                    .to_string(),
                told: "zemp-engine: said beside".to_string(),
            })
        );
        // As the page is given it: the three by their names.
        assert_eq!(
            serde_json::to_value(Proof {
                code: Some(0),
                said: "conformant".to_string(),
                told: String::new(),
            })
            .unwrap(),
            serde_json::json!({ "code": 0, "said": "conformant", "told": "" })
        );
        // A program that is not there is said so, and by its place.
        let missing = place.path().join("nowhere").join(PROGRAM);
        let said = proof(&missing).unwrap_err();
        assert!(
            said.starts_with(&format!(
                "the engine program {} could not be started: ",
                missing.display()
            )),
            "{said}"
        );
    }

    /// The engine program as `npm run build:engine` leaves it.
    fn built() -> PathBuf {
        let program = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../engine/target/release")
            .join(PROGRAM);
        assert!(
            program.is_file(),
            "the engine program is not built: run `npm run build:engine` first"
        );
        program
    }

    /// The first frame in what a program wrote: its head, as JSON.
    fn first_frame(bytes: &[u8]) -> Option<serde_json::Value> {
        let head = u32::from_le_bytes(bytes.get(0..4)?.try_into().ok()?) as usize;
        serde_json::from_slice(bytes.get(8..8 + head)?).ok()
    }

    #[test]
    fn the_engine_program_itself_is_started_on_a_project_and_says_that_it_is_ready() {
        let project = folder();
        std::fs::write(
            project.path().join("zeff.toml"),
            "[project]\nname = \"wages\"\nzeff = \"0.10.0\"\nedition = \"preview\"\n",
        )
        .unwrap();
        let engines = Engines::new(built());
        let number = engines.start(WINDOW, Which::Runs, project.path()).unwrap();
        let mut all = Vec::new();
        let ready = loop {
            match engines.take(WINDOW, number).unwrap() {
                Taken::Bytes(bytes) => all.extend_from_slice(&bytes),
                Taken::Ended(said) => panic!("the engine program ended: {said}"),
            }
            if let Some(ready) = first_frame(&all) {
                break ready;
            }
        };
        assert_eq!(ready["type"], "ready");
        assert_eq!(ready["version"], "0.10.0");
        // Its input closed, it goes of itself: long before its time is up.
        let before = Instant::now();
        assert_eq!(engines.end_all(), 0);
        assert!(before.elapsed() < GRACE, "{:?}", before.elapsed());
        assert!(all_gone(&engines.started(), Duration::from_secs(10)));
    }
}
