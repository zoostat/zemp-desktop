//! What the engine asks before each step of a run: whether to stop.
//!
//! In a browser the interface and the worker share four bytes of memory, the cancel flag: the
//! interface writes 1 into it and the engine, which reads no message while it computes, reads
//! the flag before each step (`lite/worker/js/host.mjs`). Two programs share no memory. Here
//! the app sends the flag's value as a frame of its own whenever it changes, the thread that
//! reads the frames keeps it, and the engine, on a thread of its own, reads it before each
//! step as it reads the shared memory in a browser.
//!
//! In a browser each project that is opened brings a flag of its own, and each example of
//! Help another; and the worker reads the flag of the project that is open, or of the example
//! that is running. So that it is the same here, a value is sent with the number of what it
//! belongs to, the project or the example; and the page writes that number into the `open`
//! and the `example` message itself, so that the two sides never count apart. A value may
//! arrive before its project is opened, since the frames are read while the engine computes,
//! and it is kept until then; and a value of a project that is open no more, or of an example
//! that has ended, is the value of nothing. A message that carries no number is counted as
//! the next; and a number that is not above the last is another page's, which counts anew:
//! what was kept of the page before is then nothing.
//!
//! An example has also a time by which it must end, as in the worker's script.

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, AtomicU8, AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};
use std::time::Instant;

/// The values the app has sent, by the number of what each belongs to.
#[derive(Debug, Default)]
struct Sent {
    /// Of the projects: the one that is open, and those not yet opened.
    runs: BTreeMap<u64, bool>,
    /// Of the examples: the one that is running, and those not yet begun.
    examples: BTreeMap<u64, bool>,
}

static SENT: Mutex<Sent> = Mutex::new(Sent {
    runs: BTreeMap::new(),
    examples: BTreeMap::new(),
});
/// How many projects have been opened: the number of the one that is open.
static PROJECT: AtomicU64 = AtomicU64::new(0);
/// How many examples have begun: the number of the one that is running, while one is.
static EXAMPLE: AtomicU64 = AtomicU64::new(0);
/// Whether an example is running.
static GOING: AtomicBool = AtomicBool::new(false);
/// The time the example must end by, in milliseconds since the program started.
static UNTIL: AtomicU64 = AtomicU64::new(u64::MAX);
/// Why the example was stopped: not stopped, asked to stop, or beyond its time.
static STOPPED: AtomicU8 = AtomicU8::new(NOT);
const NOT: u8 = 0;
const ASKED: u8 = 1;
const SLOW: u8 = 2;
/// Whether the app has closed its end of the frames: its window has gone, and a run is not
/// to go on for nobody.
static ENDING: AtomicBool = AtomicBool::new(false);

fn sent() -> MutexGuard<'static, Sent> {
    SENT.lock().unwrap_or_else(PoisonError::into_inner)
}

fn started() -> Instant {
    static STARTED: OnceLock<Instant> = OnceLock::new();
    *STARTED.get_or_init(Instant::now)
}

fn now() -> u64 {
    u64::try_from(started().elapsed().as_millis()).unwrap_or(u64::MAX)
}

/// The program has started: the clock of the examples runs from here.
pub fn begin() {
    let _ = started();
}

/// The app sends a flag's value: `of` is `run` or `example`, and `number` is that of the
/// project or of the example it belongs to. Whether there is such a flag.
pub fn set(of: &str, number: u64, value: bool) -> bool {
    let mut sent = sent();
    match of {
        // A value of what is over is kept for nothing.
        "run" if number >= PROJECT.load(Ordering::SeqCst) => sent.runs.insert(number, value),
        "example" if number >= EXAMPLE.load(Ordering::SeqCst) => {
            sent.examples.insert(number, value)
        }
        "run" | "example" => None,
        _ => return false,
    };
    true
}

/// What is now the number of the project, or of the example: the one its message carries,
/// or the next. The values kept for those before it are dropped; and all of them, where the
/// number is not above the last, since then another page speaks.
fn numbered(count: &AtomicU64, kept: &mut BTreeMap<u64, bool>, number: Option<u64>) {
    let before = count.load(Ordering::SeqCst);
    let number = number.unwrap_or(before.saturating_add(1));
    if number > before {
        kept.retain(|of, _| *of >= number);
    } else {
        kept.clear();
    }
    count.store(number, Ordering::SeqCst);
}

/// A project is opened, under the number its message carries, or the next: the flags of
/// those before it are nothing.
pub fn project_opened(number: Option<u64>) {
    let mut sent = sent();
    numbered(&PROJECT, &mut sent.runs, number);
}

/// An example begins, under the number its message carries, or the next, to end within
/// `limit` milliseconds where one is given.
pub fn example_begins(number: Option<u64>, limit: Option<u64>) {
    let mut sent = sent();
    numbered(&EXAMPLE, &mut sent.examples, number);
    UNTIL.store(
        limit.map_or(u64::MAX, |limit| now().saturating_add(limit)),
        Ordering::SeqCst,
    );
    STOPPED.store(NOT, Ordering::SeqCst);
    GOING.store(true, Ordering::SeqCst);
}

/// The example has ended: why it was stopped, `asked` or `slow`, where it was.
pub fn example_ends() -> Option<&'static str> {
    GOING.store(false, Ordering::SeqCst);
    match STOPPED.load(Ordering::SeqCst) {
        ASKED => Some("asked"),
        SLOW => Some("slow"),
        _ => None,
    }
}

/// The app has closed its end: whatever runs is to stop before its next step.
pub fn ending() {
    ENDING.store(true, Ordering::SeqCst);
}

/// Whether the app has closed its end.
pub fn is_ending() -> bool {
    ENDING.load(Ordering::SeqCst)
}

/// What the engine asks before each step: whether to stop there.
pub fn cancelled() -> bool {
    if ENDING.load(Ordering::SeqCst) {
        return true;
    }
    if !GOING.load(Ordering::SeqCst) {
        return sent().runs.get(&PROJECT.load(Ordering::SeqCst)) == Some(&true);
    }
    // The first reason found is the one kept, as in the worker's script.
    if sent().examples.get(&EXAMPLE.load(Ordering::SeqCst)) == Some(&true) {
        let _ = STOPPED.compare_exchange(NOT, ASKED, Ordering::SeqCst, Ordering::SeqCst);
    } else if now() > UNTIL.load(Ordering::SeqCst) {
        let _ = STOPPED.compare_exchange(NOT, SLOW, Ordering::SeqCst, Ordering::SeqCst);
    }
    STOPPED.load(Ordering::SeqCst) != NOT
}

/// For the tests: the flags are the program's own, one set for all of it, so the tests that
/// raise them and the tests that run a script take turns.
#[cfg(test)]
pub static ONE_AT_A_TIME: std::sync::Mutex<()> = std::sync::Mutex::new(());

/// For the tests: the flags as they are when the program starts. A test that holds
/// [`ONE_AT_A_TIME`] begins with it, since the test before left them as it ended.
#[cfg(test)]
pub fn as_at_the_start() {
    let mut sent = sent();
    sent.runs.clear();
    sent.examples.clear();
    PROJECT.store(0, Ordering::SeqCst);
    EXAMPLE.store(0, Ordering::SeqCst);
    GOING.store(false, Ordering::SeqCst);
    UNTIL.store(u64::MAX, Ordering::SeqCst);
    STOPPED.store(NOT, Ordering::SeqCst);
    ENDING.store(false, Ordering::SeqCst);
}

#[cfg(test)]
mod tests {
    use super::*;

    // The flags are the program's own, one of each: so one test walks through them all, in
    // the order a program lives through.
    #[test]
    fn the_flags_say_when_to_stop_and_only_the_one_that_is_meant() {
        let _turn = ONE_AT_A_TIME
            .lock()
            .unwrap_or_else(|held| held.into_inner());
        as_at_the_start();
        begin();
        // No project open: nothing to stop, and a flag of no kind is none.
        assert!(!cancelled());
        assert!(!set("everything", 1, true));

        // A value that comes before its project is opened waits for it.
        assert!(set("run", 1, true));
        assert!(!cancelled());
        project_opened(None);
        assert!(cancelled());
        assert!(set("run", 1, false));
        assert!(!cancelled());

        // The flag of the next project is not that of this one, and this one's is nothing
        // once the next is open.
        assert!(set("run", 2, true));
        assert!(!cancelled());
        assert!(set("run", 1, true));
        assert!(cancelled());
        project_opened(None);
        assert!(cancelled(), "the second project's own flag stands at 1");
        assert!(set("run", 2, false));
        assert!(
            set("run", 1, true),
            "a flag of a project gone is taken, for nothing"
        );
        assert!(!cancelled());
        assert_eq!(sent().runs.keys().copied().collect::<Vec<_>>(), [2]);

        // A project opened with no flag is never stopped: nothing is sent for it.
        project_opened(None);
        assert!(!cancelled());

        // An example has a flag of its own; the run's flag does not stop it, nor its flag a run.
        assert!(set("run", 3, true));
        assert!(set("example", 2, true));
        example_begins(None, None);
        assert!(
            !cancelled(),
            "the run's flag, and the next example's, stop no example"
        );
        assert!(set("example", 1, true));
        assert!(cancelled());
        // The first reason found is the one kept.
        assert!(set("example", 1, false));
        assert!(cancelled());
        assert_eq!(example_ends(), Some("asked"));
        assert!(
            cancelled(),
            "the run's flag stands at 1 once the example has ended"
        );
        assert!(set("run", 3, false));
        assert!(!cancelled());

        // The second example was asked to stop before it began.
        example_begins(None, Some(60_000));
        assert!(cancelled());
        assert_eq!(example_ends(), Some("asked"));

        // An example beyond its time is stopped, and says so; one within it is not.
        example_begins(None, Some(60_000));
        assert!(!cancelled());
        assert_eq!(example_ends(), None);
        example_begins(None, Some(1));
        std::thread::sleep(std::time::Duration::from_millis(20));
        assert!(cancelled());
        assert_eq!(example_ends(), Some("slow"));
        assert!(!cancelled());
        assert!(sent().examples.is_empty());

        // An example's time is counted from where it begins, not from where the program did.
        // The program is older by now than the time this example is given: counted from
        // the program's start, it would be over before it began.
        std::thread::sleep(std::time::Duration::from_millis(60));
        example_begins(None, Some(50));
        assert!(
            !cancelled(),
            "fifty thousandths of a second from now, not from the start"
        );
        assert_eq!(example_ends(), None);

        // The page writes the number into the message, and it is taken from there.
        assert!(set("run", 9, true));
        project_opened(Some(9));
        assert!(cancelled(), "the ninth project's own flag");
        assert!(set("run", 9, false));
        assert!(set("example", 7, true));
        example_begins(Some(7), None);
        assert!(cancelled());
        assert_eq!(example_ends(), Some("asked"));

        // A number that is not above the last is another page's, which counts anew: nothing
        // the page before it sent is kept, not even under the same number.
        assert!(set("run", 2, true));
        assert!(set("run", 9, true));
        project_opened(Some(2));
        assert!(!cancelled(), "the page before had a project 2, stopped");
        assert!(sent().runs.is_empty());
        assert!(set("run", 2, true));
        assert!(cancelled());
        assert!(set("run", 2, false));
        assert!(set("example", 1, true));
        example_begins(Some(1), None);
        assert!(!cancelled(), "the page before had an example 1, stopped");
        assert_eq!(example_ends(), None);

        // The app has closed its end: everything stops, and nothing starts it again.
        assert!(!is_ending());
        ending();
        assert!(is_ending());
        assert!(cancelled());
        project_opened(None);
        assert!(cancelled());
    }
}
