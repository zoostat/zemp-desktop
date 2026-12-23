//! What is typed in a window, kept until it is on the disk (release 0.1, step 4b).
//!
//! A window gives the core the text of a file as it is typed. The core keeps the latest and
//! writes it a moment after the typing pauses (`PAUSE`) and, however the typing goes on, no
//! later than `LIMIT` after it was given: so a file is not written at every key, and no key
//! waits long. A file is written whole, and one write of it at a time: text that arrives
//! while its file is being written is written after. What cannot be written is kept, with the
//! reason, and is tried again when more is typed and when its window closes. So what was
//! typed is lost only where the reader, told that it could not be written, chooses so.
//!
//! A text is written only over what its window last saw of the file (release 0.1, step 4d).
//! The window says what the file held when it read it; after that the core knows what it
//! wrote itself. Each text taken to be written goes with what its file is known to hold
//! (`Disk`), and whoever writes it looks at the file first: where another program has changed
//! the file, or taken it away, the text is not written and is kept, and the reader is asked
//! which of the two is to stay.
//!
//! `Keeper` decides and touches nothing: it is told the time, and gives back what is to be
//! written. `Saver` holds one between the threads of a program and does the waiting. The app
//! and the bridge of the browser tests both save through here.

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use crate::words::Refusal;

/// How long after the last key a file is written.
pub const PAUSE: Duration = Duration::from_millis(300);

/// The longest that what was typed waits to be written, however the typing goes on.
pub const LIMIT: Duration = Duration::from_secs(2);

/// A file of an open project: the window that holds the project, by its label, and the
/// file's path from the project's folder.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct File {
    pub window: String,
    pub path: String,
}

impl File {
    pub fn of(window: &str, path: &str) -> File {
        File {
            window: window.to_string(),
            path: path.to_string(),
        }
    }
}

/// What a file holds on the disk, as far as its window knows: what the window read of it,
/// or what the core has written of it for that window since.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Disk {
    /// No file is there.
    Nothing,
    /// A file that holds these bytes.
    Holds(Arc<[u8]>),
}

impl Disk {
    /// A file that holds `bytes`.
    pub fn holds(bytes: &[u8]) -> Disk {
        Disk::Holds(Arc::from(bytes))
    }
}

/// A text was given for a file, and the core was never told what the file held when its
/// window read it: nothing is kept, since nothing could be written without that.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct NotTold;

/// How a file stands.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum State {
    /// What its window gave last is on the disk.
    Saved,
    /// What its window gave last is on its way to the disk.
    Waiting,
    /// What its window gave last could not be written, and is kept.
    Refused(Refusal),
}

/// The text kept for one file.
struct Held {
    /// What the file is to hold: the latest its window gave.
    text: Arc<[u8]>,
    /// Which text this is, of all the keeper was ever given: no two have the same number.
    /// By it a write of an older text is told from a write of the latest, and so is a write
    /// of a text that was given up before another was given for the same file.
    turn: u64,
    /// When the oldest text not yet taken to be written was given, and when the latest;
    /// nothing, where the text held has been taken.
    waits: Option<(Instant, Instant)>,
    /// The text of this file that is being written now, by its number; none, where no write
    /// of what is held here is under way.
    taken: Option<u64>,
    /// Why the text held could not be written, where it could not.
    refused: Option<Refusal>,
}

/// A text taken to be written. It is given back, with what came of the writing, to `wrote`.
#[derive(Debug, Clone)]
pub struct Job {
    pub file: File,
    pub text: Arc<[u8]>,
    /// What the file is known to hold: the text is written over that, and over nothing else.
    pub over: Disk,
    turn: u64,
}

/// What the windows have given and the disk does not yet hold, and when each is written.
pub struct Keeper {
    held: BTreeMap<File, Held>,
    /// What each file holds on the disk, as far as its window knows.
    known: BTreeMap<File, Disk>,
    /// How many texts were given, of every file: each is numbered by it.
    turns: u64,
    pause: Duration,
    limit: Duration,
}

impl Default for Keeper {
    fn default() -> Keeper {
        Keeper::paced(PAUSE, LIMIT)
    }
}

impl Keeper {
    /// A keeper that writes `pause` after the last key and no later than `limit` after the
    /// first. The app's is `Keeper::default()`; a test names shorter times.
    pub fn paced(pause: Duration, limit: Duration) -> Keeper {
        Keeper {
            held: BTreeMap::new(),
            known: BTreeMap::new(),
            turns: 0,
            pause,
            limit,
        }
    }

    /// Keep the text a file is now to hold, given at `now`. It takes the place of any text
    /// kept for the file before, and of a refusal: text given anew is tried anew.
    ///
    /// `over` is what the file held when its window read it, where the window says so: the
    /// first text of a file says it, and so does the first after the window has read the
    /// file anew. A text that does not say it was typed over what the core already knows the
    /// file to hold. Where the core knows nothing of the file, the text is not kept.
    pub fn keep(
        &mut self,
        file: File,
        text: Vec<u8>,
        over: Option<Disk>,
        now: Instant,
    ) -> Result<(), NotTold> {
        match over {
            Some(over) => {
                self.known.insert(file.clone(), over);
            }
            None if !self.known.contains_key(&file) => return Err(NotTold),
            None => {}
        }
        let text: Arc<[u8]> = Arc::from(text);
        self.turns += 1;
        let turn = self.turns;
        match self.held.get_mut(&file) {
            Some(held) => {
                held.text = text;
                held.turn = turn;
                held.refused = None;
                held.waits = Some((held.waits.map_or(now, |(first, _)| first), now));
            }
            None => {
                self.held.insert(
                    file,
                    Held {
                        text,
                        turn,
                        waits: Some((now, now)),
                        taken: None,
                        refused: None,
                    },
                );
            }
        }
        Ok(())
    }

    /// When a file falls due: a pause after its last text was given, and no later than the
    /// limit after the first. A file that is being written falls due when that is done.
    fn due_of(&self, held: &Held) -> Option<Instant> {
        if held.taken.is_some() {
            return None;
        }
        held.waits
            .map(|(first, last)| (last + self.pause).min(first + self.limit))
    }

    /// When the next file falls due, if any waits its time.
    pub fn due(&self) -> Option<Instant> {
        self.held
            .values()
            .filter_map(|held| self.due_of(held))
            .min()
    }

    fn take(&mut self, wanted: impl Fn(&Keeper, &File, &Held) -> bool) -> Vec<Job> {
        let files: Vec<File> = self
            .held
            .iter()
            .filter(|(file, held)| held.taken.is_none() && wanted(self, file, held))
            .map(|(file, _)| file.clone())
            .collect();
        let mut jobs = Vec::with_capacity(files.len());
        for file in files {
            // A text is kept only for a file the core was told of (`keep`). Were one ever
            // kept without, it would be written where no file is and over nothing else.
            let over = self.known.get(&file).cloned().unwrap_or(Disk::Nothing);
            if let Some(held) = self.held.get_mut(&file) {
                held.taken = Some(held.turn);
                held.waits = None;
                jobs.push(Job {
                    file,
                    text: Arc::clone(&held.text),
                    over,
                    turn: held.turn,
                });
            }
        }
        jobs
    }

    /// Take the files that have fallen due at `now`, each to be written.
    pub fn take_due(&mut self, now: Instant) -> Vec<Job> {
        self.take(|keeper, _, held| keeper.due_of(held).is_some_and(|due| due <= now))
    }

    /// Take every file of a window that the disk does not yet hold, to be written now, whether
    /// or not its time has come; of every window, where none is named. With `again`, also what
    /// was refused, to be tried once more.
    pub fn take_all(&mut self, window: Option<&str>, again: bool) -> Vec<Job> {
        self.take(|_, file, held| {
            window.is_none_or(|window| file.window == window)
                && (held.waits.is_some() || (again && held.refused.is_some()))
        })
    }

    /// What came of writing a text that was taken. Written, the file is kept no longer,
    /// unless newer text has come for it meanwhile: that waits its own time, and what came of
    /// the older text is not said of it. And written, the file is known to hold that text:
    /// the next is written over it.
    pub fn wrote(&mut self, job: &Job, outcome: Result<(), Refusal>) {
        // A file whose window has gone, or whose text the reader gave up, is known no longer,
        // and a write of it that was under way does not make it known again. Where the file
        // is known, it holds this text now, whatever its window said of it meanwhile.
        if outcome.is_ok() {
            if let Some(known) = self.known.get_mut(&job.file) {
                *known = Disk::Holds(Arc::clone(&job.text));
            }
        }
        let Some(held) = self.held.get_mut(&job.file) else {
            // Its window has gone meanwhile, or its text was given up.
            return;
        };
        if held.taken != Some(job.turn) {
            // The text was given up while it was being written, and another has been given
            // for the file since. What came of the writing is said of nothing: the text held
            // now waits its own time.
            return;
        }
        held.taken = None;
        if held.turn != job.turn {
            return;
        }
        match outcome {
            Ok(()) => {
                self.held.remove(&job.file);
            }
            Err(refusal) => held.refused = Some(refusal),
        }
    }

    /// How a file stands.
    pub fn state(&self, file: &File) -> State {
        match self.held.get(file) {
            None => State::Saved,
            Some(held) if held.taken.is_some() || held.waits.is_some() => State::Waiting,
            Some(held) => match &held.refused {
                Some(refusal) => State::Refused(refusal.clone()),
                None => State::Saved,
            },
        }
    }

    /// Whether a file of the window is being written now; of any window, where none is named.
    pub fn writing(&self, window: Option<&str>) -> bool {
        self.held.iter().any(|(file, held)| {
            held.taken.is_some() && window.is_none_or(|window| file.window == window)
        })
    }

    /// The files of a window that could not be written, each with the reason; of every
    /// window, where none is named.
    pub fn refused(&self, window: Option<&str>) -> Vec<(File, Refusal)> {
        self.held
            .iter()
            .filter(|(file, _)| window.is_none_or(|window| file.window == window))
            .filter_map(|(file, held)| Some((file.clone(), held.refused.clone()?)))
            .collect()
    }

    /// Forget what a window gave: the window has gone.
    pub fn forget(&mut self, window: &str) {
        self.held.retain(|file, _| file.window != window);
        self.known.retain(|file, _| file.window != window);
    }

    /// Let go of what was kept for one file: its reader took the file as the disk has it, in
    /// place of what was typed. What the file holds is known no longer either: the window
    /// reads it anew, and says what it read with the next text.
    pub fn let_go(&mut self, file: &File) {
        self.held.remove(file);
        self.known.remove(file);
    }
}

/// What writes a file: given the file, what it is known to hold, and the text it is to hold,
/// it says what came of it. It writes the text over what the file is known to hold and over
/// nothing else (`files::write_over`).
pub type Write<'a> = &'a (dyn Fn(&File, &Disk, &[u8]) -> Result<(), Refusal> + Sync);

/// A keeper between the threads of a program: one gives it what is typed, one writes each
/// file when its time comes (`run`), and any may wait for a file to be on the disk (`kept`)
/// or have a window's files written at once (`flush`).
#[derive(Default)]
pub struct Saver {
    keeper: Mutex<Keeper>,
    /// Told whenever something is kept or written, to whoever waits.
    changed: Condvar,
    stopped: AtomicBool,
}

impl Saver {
    /// A saver that keeps the times given, for a test.
    pub fn paced(pause: Duration, limit: Duration) -> Saver {
        Saver {
            keeper: Mutex::new(Keeper::paced(pause, limit)),
            changed: Condvar::new(),
            stopped: AtomicBool::new(false),
        }
    }

    fn keeper(&self) -> MutexGuard<'_, Keeper> {
        self.keeper
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn wait<'a>(&self, keeper: MutexGuard<'a, Keeper>) -> MutexGuard<'a, Keeper> {
        self.changed
            .wait(keeper)
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// Write the texts taken, and say what came of each.
    fn write_all(&self, jobs: &[Job], write: Write<'_>) {
        for job in jobs {
            let outcome = write(&job.file, &job.over, &job.text);
            self.keeper().wrote(job, outcome);
            self.changed.notify_all();
        }
    }

    /// Keep the text a file is now to hold, and with it, where the window says so, what the
    /// file held when the window read it (`Keeper::keep`). It is written when its time comes.
    pub fn keep(&self, file: File, text: Vec<u8>, over: Option<Disk>) -> Result<(), NotTold> {
        let kept = self.keeper().keep(file, text, over, Instant::now());
        self.changed.notify_all();
        kept
    }

    /// Wait until what was kept for a file is on the disk, or could not be written: then the
    /// reason is given, and the text is kept still.
    pub fn kept(&self, file: &File) -> Result<(), Refusal> {
        let mut keeper = self.keeper();
        loop {
            match keeper.state(file) {
                State::Saved => return Ok(()),
                State::Refused(refusal) => return Err(refusal),
                State::Waiting => keeper = self.wait(keeper),
            }
        }
    }

    /// Write each file when its time comes, until `stop`. This is the work of a thread of its
    /// own.
    pub fn run(&self, write: Write<'_>) {
        loop {
            let jobs = {
                let mut keeper = self.keeper();
                loop {
                    if self.stopped.load(Ordering::SeqCst) {
                        return;
                    }
                    let now = Instant::now();
                    let jobs = keeper.take_due(now);
                    if !jobs.is_empty() {
                        break jobs;
                    }
                    keeper = match keeper.due() {
                        Some(due) => {
                            self.changed
                                .wait_timeout(keeper, due.saturating_duration_since(now))
                                .unwrap_or_else(|poisoned| poisoned.into_inner())
                                .0
                        }
                        None => self.wait(keeper),
                    };
                }
            };
            self.write_all(&jobs, write);
        }
    }

    /// End `run`.
    pub fn stop(&self) {
        // The flag is set with the keeper held, so that `run` is either before its look at
        // the flag or already waiting to be told.
        let keeper = self.keeper();
        self.stopped.store(true, Ordering::SeqCst);
        drop(keeper);
        self.changed.notify_all();
    }

    /// Write now everything of a window that the disk does not yet hold, and try once more
    /// what was refused; of every window, where none is named. It returns when nothing of the
    /// window waits or is being written, with the files that could not be written, each with
    /// the reason. A window that closes, and the app when it quits, come through here.
    pub fn flush(&self, window: Option<&str>, write: Write<'_>) -> Vec<(File, Refusal)> {
        self.write_now(window, true, write)
    }

    /// Write now what a window gave that still waits, and leave what was refused as it is.
    /// The window is going: its files were written when it was asked to close, and its
    /// reader was asked about any that could not be. What reached the core after that, a
    /// key pressed as the window went, is written through here, and what was refused is not
    /// tried again behind the reader's back. It returns when nothing of the window waits or
    /// is being written.
    pub fn finish(&self, window: &str, write: Write<'_>) {
        self.write_now(Some(window), false, write);
    }

    /// Write at once what waits; with `again`, try once more what was refused.
    fn write_now(
        &self,
        window: Option<&str>,
        mut again: bool,
        write: Write<'_>,
    ) -> Vec<(File, Refusal)> {
        let mut keeper = self.keeper();
        loop {
            let jobs = keeper.take_all(window, again);
            // What was refused is tried once: a file that cannot be written is not tried
            // for ever.
            again = false;
            if jobs.is_empty() {
                if !keeper.writing(window) {
                    return keeper.refused(window);
                }
                // Another thread is writing a file of the window: when it is done there may
                // be newer text of that file to write.
                keeper = self.wait(keeper);
                continue;
            }
            drop(keeper);
            self.write_all(&jobs, write);
            keeper = self.keeper();
        }
    }

    /// Forget what a window gave: the window has gone.
    pub fn forget(&self, window: &str) {
        self.keeper().forget(window);
        self.changed.notify_all();
    }

    /// Let go of what was kept for one file (`Keeper::let_go`). Whoever waits for the file
    /// is answered: nothing of it is on its way any more.
    pub fn let_go(&self, file: &File) {
        self.keeper().let_go(file);
        self.changed.notify_all();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::thread;

    const MS: Duration = Duration::from_millis(1);

    fn script() -> File {
        File::of("project-1", "scripts/main.zeff")
    }

    fn read_only() -> Refusal {
        Refusal {
            code: "read-only",
            said: "`scripts/main.zeff` is marked read only on this computer.".to_string(),
        }
    }

    /// What a file held when its window read it, in these tests.
    fn as_read() -> Disk {
        Disk::holds(b"as read\n")
    }

    /// Give a keeper a text as a window gives one: the first text of a file says what the
    /// file held when the window read it, and the texts after it do not.
    fn give(keeper: &mut Keeper, file: File, text: &[u8], now: Instant) {
        let over = (!keeper.known.contains_key(&file)).then(as_read);
        keeper
            .keep(file, text.to_vec(), over, now)
            .expect("the core was told what the file held");
    }

    /// The same, of a saver.
    fn hand(saver: &Saver, file: File, text: &[u8]) {
        let over = (!saver.keeper().known.contains_key(&file)).then(as_read);
        saver
            .keep(file, text.to_vec(), over)
            .expect("the core was told what the file held");
    }

    fn texts(jobs: &[Job]) -> Vec<(&str, &str)> {
        jobs.iter()
            .map(|job| {
                (
                    job.file.path.as_str(),
                    std::str::from_utf8(&job.text).unwrap(),
                )
            })
            .collect()
    }

    #[test]
    fn what_is_typed_is_written_a_moment_after_the_last_key() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"l", began);
        assert_eq!(keeper.state(&script()), State::Waiting);
        assert_eq!(keeper.due(), Some(began + PAUSE));
        assert!(keeper.take_due(began + PAUSE - MS).is_empty());

        // A key before the pause is over: the pause begins again from it.
        give(&mut keeper, script(), b"le", began + 200 * MS);
        give(&mut keeper, script(), b"let", began + 250 * MS);
        assert_eq!(keeper.due(), Some(began + 250 * MS + PAUSE));
        assert!(keeper.take_due(began + 250 * MS + PAUSE - MS).is_empty());

        // The pause over, the latest text alone is written, once.
        let jobs = keeper.take_due(began + 250 * MS + PAUSE);
        assert_eq!(texts(&jobs), [("scripts/main.zeff", "let")]);
        assert_eq!(keeper.due(), None);
        assert!(keeper.take_due(began + LIMIT * 10).is_empty());
        assert_eq!(keeper.state(&script()), State::Waiting);
        keeper.wrote(&jobs[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Saved);
        assert_eq!(keeper.due(), None);
    }

    #[test]
    fn typing_that_does_not_pause_is_written_within_the_limit() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        // A key every tenth of a second, for three seconds: no pause is ever long enough.
        let mut written = Vec::new();
        for key in 0..30u32 {
            let now = began + 100 * MS * key;
            for job in keeper.take_due(now) {
                written.push((now - began, job.text.len()));
                keeper.wrote(&job, Ok(()));
            }
            give(&mut keeper, script(), &vec![b'a'; key as usize + 1], now);
            let due = keeper.due().expect("what was typed waits its time");
            assert!(due <= now + PAUSE);
        }
        // The first twenty keys were on the disk two seconds after the first was typed; the
        // rest wait from the key after that.
        assert_eq!(written, [(LIMIT, 20)]);
        assert_eq!(keeper.due(), Some(began + 2900 * MS + PAUSE));
    }

    #[test]
    fn text_given_while_its_file_is_written_is_written_after_and_never_at_once() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"first", began);
        let first = keeper.take_due(began + PAUSE);
        assert_eq!(texts(&first), [("scripts/main.zeff", "first")]);

        // The disk is slow: more is typed, and its time comes, before the first is written.
        give(&mut keeper, script(), b"second", began + PAUSE + MS);
        assert_eq!(keeper.due(), None);
        assert!(keeper.take_due(began + LIMIT * 2).is_empty());
        assert!(keeper.writing(Some("project-1")));

        // The first written, the file is not yet as its window has it.
        keeper.wrote(&first[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Waiting);
        assert!(!keeper.writing(None));
        let second = keeper.take_due(began + LIMIT * 2);
        assert_eq!(texts(&second), [("scripts/main.zeff", "second")]);
        keeper.wrote(&second[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Saved);
    }

    #[test]
    fn a_refusal_is_kept_with_the_text_and_tried_again_with_the_next_key() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"let a = 1\n", began);
        let jobs = keeper.take_due(began + PAUSE);
        keeper.wrote(&jobs[0], Err(read_only()));
        assert_eq!(keeper.state(&script()), State::Refused(read_only()));
        assert_eq!(keeper.refused(Some("project-1")), [(script(), read_only())]);
        assert!(keeper.refused(Some("project-2")).is_empty());

        // A file that cannot be written is not tried over and over of its own accord.
        assert_eq!(keeper.due(), None);
        assert!(keeper.take_due(began + LIMIT * 100).is_empty());

        // The next key tries again, with the text as it then is.
        let later = began + LIMIT * 100;
        give(&mut keeper, script(), b"let a = 12\n", later);
        assert_eq!(keeper.state(&script()), State::Waiting);
        assert!(keeper.refused(None).is_empty());
        let jobs = keeper.take_due(later + PAUSE);
        assert_eq!(texts(&jobs), [("scripts/main.zeff", "let a = 12\n")]);
        keeper.wrote(&jobs[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Saved);
    }

    #[test]
    fn what_came_of_an_older_text_is_not_said_of_a_newer() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"older", began);
        let older = keeper.take_due(began + PAUSE);
        give(&mut keeper, script(), b"newer", began + PAUSE + MS);

        // The older text was refused; the newer has not been tried, and is not called refused.
        keeper.wrote(&older[0], Err(read_only()));
        assert_eq!(keeper.state(&script()), State::Waiting);
        assert!(keeper.refused(None).is_empty());

        // Nor is the newer called saved because the older was written.
        let mut keeper = Keeper::default();
        give(&mut keeper, script(), b"older", began);
        let older = keeper.take_due(began + PAUSE);
        give(&mut keeper, script(), b"newer", began + PAUSE + MS);
        keeper.wrote(&older[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Waiting);
        let newer = keeper.take_due(began + PAUSE + MS + PAUSE);
        assert_eq!(texts(&newer), [("scripts/main.zeff", "newer")]);
    }

    #[test]
    fn a_window_that_closes_has_all_it_gave_written_at_once_and_no_other_windows() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"let a = 1\n", began);
        give(
            &mut keeper,
            File::of("project-1", "notes.md"),
            b"# Notes\n",
            began,
        );
        give(
            &mut keeper,
            File::of("project-2", "notes.md"),
            b"# Others\n",
            began,
        );
        // A file of the window that was refused earlier.
        let refused = File::of("project-1", "zeff.toml");
        give(&mut keeper, refused.clone(), b"[project]\n", began);
        let jobs = keeper.take_due(began + PAUSE);
        for job in &jobs {
            if job.file == refused {
                keeper.wrote(job, Err(read_only()));
            } else {
                keeper.wrote(job, Ok(()));
            }
        }
        give(&mut keeper, script(), b"let a = 2\n", began + LIMIT);
        give(
            &mut keeper,
            File::of("project-2", "notes.md"),
            b"# More\n",
            began + LIMIT,
        );

        // No time has passed since the last key. What waits is taken all the same, and with it
        // what was refused, to be tried once more.
        let jobs = keeper.take_all(Some("project-1"), true);
        assert_eq!(
            texts(&jobs),
            [
                ("scripts/main.zeff", "let a = 2\n"),
                ("zeff.toml", "[project]\n")
            ]
        );
        // Taken, they are not taken twice.
        assert!(keeper.take_all(Some("project-1"), true).is_empty());
        for job in &jobs {
            keeper.wrote(job, Ok(()));
        }
        assert!(keeper.refused(None).is_empty());
        assert_eq!(keeper.state(&script()), State::Saved);
        // The other window's file still waits its time.
        assert_eq!(
            keeper.state(&File::of("project-2", "notes.md")),
            State::Waiting
        );
        assert_eq!(
            texts(&keeper.take_all(None, false)),
            [("notes.md", "# More\n")]
        );
    }

    #[test]
    fn what_was_refused_is_not_taken_again_unless_it_is_to_be_tried() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"let a = 1\n", began);
        let jobs = keeper.take_due(began + PAUSE);
        keeper.wrote(&jobs[0], Err(read_only()));
        assert!(keeper.take_all(Some("project-1"), false).is_empty());
        let jobs = keeper.take_all(Some("project-1"), true);
        assert_eq!(texts(&jobs), [("scripts/main.zeff", "let a = 1\n")]);
        // While it is tried it is on its way, and refused again it is said to be so.
        assert_eq!(keeper.state(&script()), State::Waiting);
        keeper.wrote(&jobs[0], Err(read_only()));
        assert_eq!(keeper.state(&script()), State::Refused(read_only()));
    }

    #[test]
    fn what_a_window_gave_is_forgotten_with_the_window() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"let a = 1\n", began);
        give(
            &mut keeper,
            File::of("project-2", "notes.md"),
            b"# Others\n",
            began,
        );
        let jobs = keeper.take_due(began + PAUSE);
        keeper.forget("project-1");
        assert_eq!(keeper.state(&script()), State::Saved);
        // What comes of a write that was under way when the window went is no longer kept.
        for job in &jobs {
            keeper.wrote(job, Err(read_only()));
        }
        assert!(keeper.refused(Some("project-1")).is_empty());
        assert_eq!(
            keeper.refused(None),
            [(File::of("project-2", "notes.md"), read_only())]
        );
    }

    /// What each text taken was to be written over.
    fn overs(jobs: &[Job]) -> Vec<Disk> {
        jobs.iter().map(|job| job.over.clone()).collect()
    }

    #[test]
    fn a_text_is_written_over_what_its_window_read_and_the_next_over_what_was_written() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        // The first text of a file says what the file held when its window read it.
        keeper
            .keep(script(), b"first".to_vec(), Some(as_read()), began)
            .unwrap();
        let first = keeper.take_due(began + PAUSE);
        assert_eq!(overs(&first), [as_read()]);

        // Written, the file is known to hold that text, and the next is written over it:
        // the window does not say again what it read long ago.
        keeper.wrote(&first[0], Ok(()));
        keeper
            .keep(script(), b"second".to_vec(), None, began + LIMIT)
            .unwrap();
        let second = keeper.take_due(began + LIMIT + PAUSE);
        assert_eq!(overs(&second), [Disk::holds(b"first")]);

        // Refused, the file is known to hold what it held: the text is tried over the same.
        keeper.wrote(&second[0], Err(read_only()));
        let again = keeper.take_all(Some("project-1"), true);
        assert_eq!(texts(&again), [("scripts/main.zeff", "second")]);
        assert_eq!(overs(&again), [Disk::holds(b"first")]);
        keeper.wrote(&again[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Saved);

        // What the file is known to hold outlasts the text: it is known when more is typed
        // long after the last was saved.
        keeper
            .keep(script(), b"third".to_vec(), None, began + LIMIT * 100)
            .unwrap();
        let third = keeper.take_due(began + LIMIT * 100 + PAUSE);
        assert_eq!(overs(&third), [Disk::holds(b"second")]);
    }

    #[test]
    fn text_given_while_an_older_is_written_is_written_over_the_older() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"first", began);
        let first = keeper.take_due(began + PAUSE);
        give(&mut keeper, script(), b"second", began + PAUSE + MS);
        // The first is on the disk by the time the second is taken: that is what the second
        // is written over, and not what the window read before either.
        keeper.wrote(&first[0], Ok(()));
        let second = keeper.take_due(began + LIMIT * 2);
        assert_eq!(texts(&second), [("scripts/main.zeff", "second")]);
        assert_eq!(overs(&second), [Disk::holds(b"first")]);
    }

    #[test]
    fn a_window_that_read_its_file_anew_says_so_and_its_text_is_written_over_that() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"first", began);
        let first = keeper.take_due(began + PAUSE);
        keeper.wrote(&first[0], Ok(()));

        // Another program changed the file; the window showed it anew, and what is typed
        // now is typed over that. A file that was not there is said as plainly.
        let changed = Disk::holds(b"changed elsewhere\n");
        keeper
            .keep(
                script(),
                b"second".to_vec(),
                Some(changed.clone()),
                began + LIMIT,
            )
            .unwrap();
        let second = keeper.take_due(began + LIMIT + PAUSE);
        assert_eq!(overs(&second), [changed]);
        keeper.wrote(&second[0], Err(read_only()));
        keeper
            .keep(
                script(),
                b"third".to_vec(),
                Some(Disk::Nothing),
                began + LIMIT * 2,
            )
            .unwrap();
        let third = keeper.take_due(began + LIMIT * 2 + PAUSE);
        assert_eq!(overs(&third), [Disk::Nothing]);

        // One window's file is not another's: each knows its own.
        let other = File::of("project-2", "scripts/main.zeff");
        keeper
            .keep(
                other.clone(),
                b"theirs".to_vec(),
                Some(as_read()),
                began + LIMIT * 2,
            )
            .unwrap();
        let theirs = keeper.take_all(Some("project-2"), false);
        assert_eq!(overs(&theirs), [as_read()]);
    }

    #[test]
    fn a_text_is_not_kept_for_a_file_the_core_was_never_told_of() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        assert_eq!(
            keeper.keep(script(), b"let a = 1\n".to_vec(), None, began),
            Err(NotTold)
        );
        // Nothing is kept, nothing waits, and nothing is ever written.
        assert_eq!(keeper.state(&script()), State::Saved);
        assert_eq!(keeper.due(), None);
        assert!(keeper.take_all(None, true).is_empty());

        // Told of one file, the core is not thereby told of another, nor of the same path in
        // another window.
        give(&mut keeper, script(), b"let a = 1\n", began);
        assert_eq!(
            keeper.keep(
                File::of("project-1", "notes.md"),
                b"# Notes\n".to_vec(),
                None,
                began
            ),
            Err(NotTold)
        );
        assert_eq!(
            keeper.keep(
                File::of("project-2", "scripts/main.zeff"),
                b"let a = 1\n".to_vec(),
                None,
                began
            ),
            Err(NotTold)
        );
    }

    #[test]
    fn a_text_its_reader_gave_up_is_let_go_and_its_file_is_known_no_longer() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        let notes = File::of("project-1", "notes.md");
        give(&mut keeper, script(), b"mine", began);
        give(&mut keeper, notes.clone(), b"# Notes\n", began);
        let jobs = keeper.take_due(began + PAUSE);
        for job in &jobs {
            keeper.wrote(job, Err(read_only()));
        }
        assert_eq!(keeper.refused(None).len(), 2);

        // The reader takes the script as the disk has it: what was typed in it is kept no
        // longer, and is not tried when the window closes. The other file is as it was.
        keeper.let_go(&script());
        assert_eq!(keeper.state(&script()), State::Saved);
        assert_eq!(keeper.refused(None), [(notes.clone(), read_only())]);
        assert_eq!(
            texts(&keeper.take_all(Some("project-1"), true)),
            [("notes.md", "# Notes\n")]
        );

        // The window reads the file anew, and must say what it read with the next text.
        assert_eq!(
            keeper.keep(script(), b"more".to_vec(), None, began + LIMIT),
            Err(NotTold)
        );
        keeper
            .keep(
                script(),
                b"more".to_vec(),
                Some(Disk::holds(b"theirs")),
                began + LIMIT,
            )
            .unwrap();

        // A text let go while it was being written: what comes of the writing is said of
        // nothing, and does not make the file known again.
        let under_way = keeper.take_all(Some("project-1"), false);
        assert_eq!(texts(&under_way), [("scripts/main.zeff", "more")]);
        keeper.let_go(&script());
        keeper.wrote(&under_way[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Saved);
        assert_eq!(
            keeper.keep(script(), b"later".to_vec(), None, began + LIMIT * 2),
            Err(NotTold)
        );
    }

    #[test]
    fn a_write_of_a_text_given_up_is_not_taken_for_a_write_of_the_next() {
        for outcome in [Ok(()), Err(read_only())] {
            let mut keeper = Keeper::default();
            let began = Instant::now();
            give(&mut keeper, script(), b"given up", began);
            let under_way = keeper.take_due(began + PAUSE);
            assert_eq!(texts(&under_way), [("scripts/main.zeff", "given up")]);

            // The reader gives the text up while it is being written, the window reads the
            // file anew, and a key is typed: all before the writing is done.
            keeper.let_go(&script());
            keeper
                .keep(
                    script(),
                    b"the next".to_vec(),
                    Some(Disk::holds(b"theirs")),
                    began + PAUSE,
                )
                .unwrap();
            assert!(!keeper.writing(None));

            // What came of the older writing is not said of the text held now: it is
            // neither taken for written nor refused, and waits its own time.
            let written = outcome.is_ok();
            keeper.wrote(&under_way[0], outcome);
            assert_eq!(keeper.state(&script()), State::Waiting);
            assert!(keeper.refused(None).is_empty());
            let jobs = keeper.take_due(began + PAUSE * 2);
            assert_eq!(texts(&jobs), [("scripts/main.zeff", "the next")]);
            // Where the older text was written after all, the file holds it now, and the
            // next is written over it; otherwise over what the window read.
            let over: &[u8] = if written { b"given up" } else { b"theirs" };
            assert_eq!(overs(&jobs), [Disk::holds(over)]);

            // Nor does it end a write of the next text that is under way.
            assert!(keeper.writing(None));
            keeper.wrote(&under_way[0], Ok(()));
            assert!(keeper.writing(None));
            assert_eq!(keeper.state(&script()), State::Waiting);
            keeper.wrote(&jobs[0], Ok(()));
            assert_eq!(keeper.state(&script()), State::Saved);
            assert!(!keeper.writing(None));
        }
    }

    #[test]
    fn what_a_windows_files_held_is_forgotten_with_the_window() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        give(&mut keeper, script(), b"let a = 1\n", began);
        let jobs = keeper.take_due(began + PAUSE);
        keeper.forget("project-1");
        // A write that was under way when the window went does not bring the file back.
        keeper.wrote(&jobs[0], Ok(()));
        // A new window of the same label knows nothing of what the old one read.
        assert_eq!(
            keeper.keep(script(), b"let a = 2\n".to_vec(), None, began + LIMIT),
            Err(NotTold)
        );
    }

    /// What a saver wrote, in order, and what it is to refuse.
    #[derive(Default)]
    struct Wrote {
        written: Mutex<Vec<(String, String)>>,
        /// What each text written was written over.
        overs: Mutex<Vec<Disk>>,
        refusing: AtomicBool,
        slow: Mutex<Duration>,
    }

    impl Wrote {
        fn write(&self, file: &File, over: &Disk, text: &[u8]) -> Result<(), Refusal> {
            let slow = *self.slow.lock().unwrap();
            thread::sleep(slow);
            if self.refusing.load(Ordering::SeqCst) {
                return Err(read_only());
            }
            self.overs.lock().unwrap().push(over.clone());
            self.written
                .lock()
                .unwrap()
                .push((file.path.clone(), String::from_utf8(text.to_vec()).unwrap()));
            Ok(())
        }

        fn written(&self) -> Vec<(String, String)> {
            self.written.lock().unwrap().clone()
        }
    }

    fn one(path: &str, text: &str) -> (String, String) {
        (path.to_string(), text.to_string())
    }

    #[test]
    fn the_saver_writes_the_latest_text_once_the_typing_pauses_and_says_when() {
        let saver = Saver::paced(40 * MS, 4000 * MS);
        let disk = Wrote::default();
        thread::scope(|threads| {
            threads.spawn(|| saver.run(&|file, over, text| disk.write(file, over, text)));
            hand(&saver, script(), b"l");
            hand(&saver, script(), b"le");
            hand(&saver, script(), b"let");
            assert_eq!(saver.kept(&script()), Ok(()));
            // The keeper's own tests hold that the latest text alone is written; here, where
            // real time passes, that the last thing written is the latest.
            assert_eq!(
                disk.written().last(),
                Some(&one("scripts/main.zeff", "let"))
            );

            // A file nothing was given for is on the disk as it is: there is nothing to wait for.
            assert_eq!(saver.kept(&File::of("project-1", "notes.md")), Ok(()));

            // What cannot be written is said to whoever waits, and the text is kept.
            disk.refusing.store(true, Ordering::SeqCst);
            hand(&saver, script(), b"let a");
            assert_eq!(saver.kept(&script()), Err(read_only()));
            assert_eq!(saver.kept(&script()), Err(read_only()));
            disk.refusing.store(false, Ordering::SeqCst);
            hand(&saver, script(), b"let a = 1");
            assert_eq!(saver.kept(&script()), Ok(()));
            assert_eq!(
                disk.written().last(),
                Some(&one("scripts/main.zeff", "let a = 1"))
            );
            assert!(!disk.written().contains(&one("scripts/main.zeff", "let a")));
            saver.stop();
        });
    }

    #[test]
    fn the_saver_writes_each_text_over_what_its_file_is_known_to_hold() {
        let saver = Saver::paced(LIMIT * 600, LIMIT * 600);
        let disk = Wrote::default();
        let write = |file: &File, over: &Disk, text: &[u8]| disk.write(file, over, text);
        // Nothing is kept for a file the core was never told of.
        assert_eq!(saver.keep(script(), b"first".to_vec(), None), Err(NotTold));
        assert_eq!(saver.kept(&script()), Ok(()));
        assert!(saver.flush(None, &write).is_empty());
        assert!(disk.written().is_empty());

        saver
            .keep(script(), b"first".to_vec(), Some(as_read()))
            .unwrap();
        assert!(saver.flush(None, &write).is_empty());
        saver.keep(script(), b"second".to_vec(), None).unwrap();
        assert!(saver.flush(None, &write).is_empty());
        saver
            .keep(script(), b"third".to_vec(), Some(Disk::Nothing))
            .unwrap();
        assert!(saver.flush(None, &write).is_empty());
        assert_eq!(
            *disk.overs.lock().unwrap(),
            [as_read(), Disk::holds(b"first"), Disk::Nothing]
        );

        // A text its reader gave up is written by nothing: not when its time comes, and not
        // when its window closes. Whoever waited for it is answered.
        disk.refusing.store(true, Ordering::SeqCst);
        saver.keep(script(), b"fourth".to_vec(), None).unwrap();
        assert_eq!(
            saver.flush(Some("project-1"), &write),
            [(script(), read_only())]
        );
        disk.refusing.store(false, Ordering::SeqCst);
        saver.let_go(&script());
        assert_eq!(saver.kept(&script()), Ok(()));
        assert!(saver.flush(None, &write).is_empty());
        assert_eq!(disk.written().len(), 3);
        assert_eq!(saver.keep(script(), b"fifth".to_vec(), None), Err(NotTold));
    }

    #[test]
    fn a_flush_writes_at_once_what_waits_and_gives_back_what_cannot_be_written() {
        // A pause far longer than the test: nothing is written of its own accord.
        let saver = Saver::paced(LIMIT * 600, LIMIT * 600);
        let disk = Wrote::default();
        let write = |file: &File, over: &Disk, text: &[u8]| disk.write(file, over, text);
        hand(&saver, script(), b"let a = 1\n");
        hand(&saver, File::of("project-1", "notes.md"), b"# Notes\n");
        hand(&saver, File::of("project-2", "notes.md"), b"# Others\n");
        assert!(saver.flush(Some("project-1"), &write).is_empty());
        assert_eq!(
            disk.written(),
            [
                one("notes.md", "# Notes\n"),
                one("scripts/main.zeff", "let a = 1\n")
            ]
        );
        assert_eq!(saver.kept(&script()), Ok(()));

        // What cannot be written is given back, and kept; flushed again it is tried again,
        // and once only each time.
        disk.refusing.store(true, Ordering::SeqCst);
        hand(&saver, script(), b"let a = 2\n");
        assert_eq!(
            saver.flush(Some("project-1"), &write),
            [(script(), read_only())]
        );
        assert_eq!(
            saver.flush(Some("project-1"), &write),
            [(script(), read_only())]
        );
        disk.refusing.store(false, Ordering::SeqCst);
        assert!(saver.flush(None, &write).is_empty());
        assert_eq!(
            disk.written()[2..],
            [
                one("scripts/main.zeff", "let a = 2\n"),
                one("notes.md", "# Others\n")
            ]
        );

        // A window that has gone is waited for by nobody.
        hand(&saver, script(), b"let a = 3\n");
        saver.forget("project-1");
        assert_eq!(saver.kept(&script()), Ok(()));
        assert!(saver.flush(None, &write).is_empty());
        assert_eq!(disk.written().len(), 4);
    }

    #[test]
    fn a_window_that_goes_has_what_still_waits_written_and_what_was_refused_left() {
        let saver = Saver::paced(LIMIT * 600, LIMIT * 600);
        let disk = Wrote::default();
        let write = |file: &File, over: &Disk, text: &[u8]| disk.write(file, over, text);
        // One file could not be written when the window was asked to close, and its reader
        // was asked about it.
        disk.refusing.store(true, Ordering::SeqCst);
        hand(&saver, script(), b"let a = 1\n");
        assert_eq!(
            saver.flush(Some("project-1"), &write),
            [(script(), read_only())]
        );
        disk.refusing.store(false, Ordering::SeqCst);
        // A key pressed in another file as the window went.
        hand(&saver, File::of("project-1", "notes.md"), b"# Notes\n");
        hand(&saver, File::of("project-2", "notes.md"), b"# Others\n");
        saver.finish("project-1", &write);
        // That file is written. The one refused is not tried again, though it could now be
        // written: the reader was told it would not be. Another window's file waits its time.
        assert_eq!(disk.written(), [one("notes.md", "# Notes\n")]);
        assert_eq!(
            saver.keeper().refused(Some("project-1")),
            [(script(), read_only())]
        );
        assert_eq!(
            saver.keeper().state(&File::of("project-2", "notes.md")),
            State::Waiting
        );
        // Nothing of the window waits: to finish it again writes nothing.
        saver.finish("project-1", &write);
        assert_eq!(disk.written().len(), 1);
    }

    #[test]
    fn a_flush_waits_for_a_write_under_way_and_writes_what_came_meanwhile() {
        let saver = Saver::paced(20 * MS, 4000 * MS);
        let disk = Wrote::default();
        *disk.slow.lock().unwrap() = 150 * MS;
        thread::scope(|threads| {
            threads.spawn(|| saver.run(&|file, over, text| disk.write(file, over, text)));
            hand(&saver, script(), b"first");
            // The saver's own thread begins to write the first text, slowly.
            while !saver.keeper().writing(None) {
                thread::sleep(MS);
            }
            hand(&saver, script(), b"second");
            // The window closes now: when the flush returns, the file is as the window had it.
            assert!(saver
                .flush(Some("project-1"), &|file, over, text| disk
                    .write(file, over, text))
                .is_empty());
            assert_eq!(
                disk.written(),
                [
                    one("scripts/main.zeff", "first"),
                    one("scripts/main.zeff", "second")
                ]
            );
            saver.stop();
        });
    }
}
