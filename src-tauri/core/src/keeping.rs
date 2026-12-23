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
    /// Counts what the window gave, so that a write of an older text is told from the latest.
    turn: u64,
    /// When the oldest text not yet taken to be written was given, and when the latest;
    /// nothing, where the text held has been taken.
    waits: Option<(Instant, Instant)>,
    /// A write of this file is under way.
    writing: bool,
    /// Why the text held could not be written, where it could not.
    refused: Option<Refusal>,
}

/// A text taken to be written. It is given back, with what came of the writing, to `wrote`.
#[derive(Debug, Clone)]
pub struct Job {
    pub file: File,
    pub text: Arc<[u8]>,
    turn: u64,
}

/// What the windows have given and the disk does not yet hold, and when each is written.
pub struct Keeper {
    held: BTreeMap<File, Held>,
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
            pause,
            limit,
        }
    }

    /// Keep the text a file is now to hold, given at `now`. It takes the place of any text
    /// kept for the file before, and of a refusal: text given anew is tried anew.
    pub fn keep(&mut self, file: File, text: Vec<u8>, now: Instant) {
        let text: Arc<[u8]> = Arc::from(text);
        match self.held.get_mut(&file) {
            Some(held) => {
                held.text = text;
                held.turn += 1;
                held.refused = None;
                held.waits = Some((held.waits.map_or(now, |(first, _)| first), now));
            }
            None => {
                self.held.insert(
                    file,
                    Held {
                        text,
                        turn: 0,
                        waits: Some((now, now)),
                        writing: false,
                        refused: None,
                    },
                );
            }
        }
    }

    /// When a file falls due: a pause after its last text was given, and no later than the
    /// limit after the first. A file that is being written falls due when that is done.
    fn due_of(&self, held: &Held) -> Option<Instant> {
        if held.writing {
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
            .filter(|(file, held)| !held.writing && wanted(self, file, held))
            .map(|(file, _)| file.clone())
            .collect();
        let mut jobs = Vec::with_capacity(files.len());
        for file in files {
            if let Some(held) = self.held.get_mut(&file) {
                held.writing = true;
                held.waits = None;
                jobs.push(Job {
                    file,
                    text: Arc::clone(&held.text),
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
    /// the older text is not said of it.
    pub fn wrote(&mut self, job: &Job, outcome: Result<(), Refusal>) {
        let Some(held) = self.held.get_mut(&job.file) else {
            // Its window has gone meanwhile.
            return;
        };
        held.writing = false;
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
            Some(held) if held.writing || held.waits.is_some() => State::Waiting,
            Some(held) => match &held.refused {
                Some(refusal) => State::Refused(refusal.clone()),
                None => State::Saved,
            },
        }
    }

    /// Whether a file of the window is being written now; of any window, where none is named.
    pub fn writing(&self, window: Option<&str>) -> bool {
        self.held
            .iter()
            .any(|(file, held)| held.writing && window.is_none_or(|window| file.window == window))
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
    }
}

/// What writes a file: given the file and the text it is to hold, it says what came of it.
pub type Write<'a> = &'a (dyn Fn(&File, &[u8]) -> Result<(), Refusal> + Sync);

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
            let outcome = write(&job.file, &job.text);
            self.keeper().wrote(job, outcome);
            self.changed.notify_all();
        }
    }

    /// Keep the text a file is now to hold. It is written when its time comes.
    pub fn keep(&self, file: File, text: Vec<u8>) {
        self.keeper().keep(file, text, Instant::now());
        self.changed.notify_all();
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
        keeper.keep(script(), b"l".to_vec(), began);
        assert_eq!(keeper.state(&script()), State::Waiting);
        assert_eq!(keeper.due(), Some(began + PAUSE));
        assert!(keeper.take_due(began + PAUSE - MS).is_empty());

        // A key before the pause is over: the pause begins again from it.
        keeper.keep(script(), b"le".to_vec(), began + 200 * MS);
        keeper.keep(script(), b"let".to_vec(), began + 250 * MS);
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
            keeper.keep(script(), vec![b'a'; key as usize + 1], now);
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
        keeper.keep(script(), b"first".to_vec(), began);
        let first = keeper.take_due(began + PAUSE);
        assert_eq!(texts(&first), [("scripts/main.zeff", "first")]);

        // The disk is slow: more is typed, and its time comes, before the first is written.
        keeper.keep(script(), b"second".to_vec(), began + PAUSE + MS);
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
        keeper.keep(script(), b"let a = 1\n".to_vec(), began);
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
        keeper.keep(script(), b"let a = 12\n".to_vec(), later);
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
        keeper.keep(script(), b"older".to_vec(), began);
        let older = keeper.take_due(began + PAUSE);
        keeper.keep(script(), b"newer".to_vec(), began + PAUSE + MS);

        // The older text was refused; the newer has not been tried, and is not called refused.
        keeper.wrote(&older[0], Err(read_only()));
        assert_eq!(keeper.state(&script()), State::Waiting);
        assert!(keeper.refused(None).is_empty());

        // Nor is the newer called saved because the older was written.
        let mut keeper = Keeper::default();
        keeper.keep(script(), b"older".to_vec(), began);
        let older = keeper.take_due(began + PAUSE);
        keeper.keep(script(), b"newer".to_vec(), began + PAUSE + MS);
        keeper.wrote(&older[0], Ok(()));
        assert_eq!(keeper.state(&script()), State::Waiting);
        let newer = keeper.take_due(began + PAUSE + MS + PAUSE);
        assert_eq!(texts(&newer), [("scripts/main.zeff", "newer")]);
    }

    #[test]
    fn a_window_that_closes_has_all_it_gave_written_at_once_and_no_other_windows() {
        let mut keeper = Keeper::default();
        let began = Instant::now();
        keeper.keep(script(), b"let a = 1\n".to_vec(), began);
        keeper.keep(
            File::of("project-1", "notes.md"),
            b"# Notes\n".to_vec(),
            began,
        );
        keeper.keep(
            File::of("project-2", "notes.md"),
            b"# Others\n".to_vec(),
            began,
        );
        // A file of the window that was refused earlier.
        let refused = File::of("project-1", "zeff.toml");
        keeper.keep(refused.clone(), b"[project]\n".to_vec(), began);
        let jobs = keeper.take_due(began + PAUSE);
        for job in &jobs {
            if job.file == refused {
                keeper.wrote(job, Err(read_only()));
            } else {
                keeper.wrote(job, Ok(()));
            }
        }
        keeper.keep(script(), b"let a = 2\n".to_vec(), began + LIMIT);
        keeper.keep(
            File::of("project-2", "notes.md"),
            b"# More\n".to_vec(),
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
        keeper.keep(script(), b"let a = 1\n".to_vec(), began);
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
        keeper.keep(script(), b"let a = 1\n".to_vec(), began);
        keeper.keep(
            File::of("project-2", "notes.md"),
            b"# Others\n".to_vec(),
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

    /// What a saver wrote, in order, and what it is to refuse.
    #[derive(Default)]
    struct Disk {
        written: Mutex<Vec<(String, String)>>,
        refusing: AtomicBool,
        slow: Mutex<Duration>,
    }

    impl Disk {
        fn write(&self, file: &File, text: &[u8]) -> Result<(), Refusal> {
            let slow = *self.slow.lock().unwrap();
            thread::sleep(slow);
            if self.refusing.load(Ordering::SeqCst) {
                return Err(read_only());
            }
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
        let disk = Disk::default();
        thread::scope(|threads| {
            threads.spawn(|| saver.run(&|file, text| disk.write(file, text)));
            saver.keep(script(), b"l".to_vec());
            saver.keep(script(), b"le".to_vec());
            saver.keep(script(), b"let".to_vec());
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
            saver.keep(script(), b"let a".to_vec());
            assert_eq!(saver.kept(&script()), Err(read_only()));
            assert_eq!(saver.kept(&script()), Err(read_only()));
            disk.refusing.store(false, Ordering::SeqCst);
            saver.keep(script(), b"let a = 1".to_vec());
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
    fn a_flush_writes_at_once_what_waits_and_gives_back_what_cannot_be_written() {
        // A pause far longer than the test: nothing is written of its own accord.
        let saver = Saver::paced(LIMIT * 600, LIMIT * 600);
        let disk = Disk::default();
        let write = |file: &File, text: &[u8]| disk.write(file, text);
        saver.keep(script(), b"let a = 1\n".to_vec());
        saver.keep(File::of("project-1", "notes.md"), b"# Notes\n".to_vec());
        saver.keep(File::of("project-2", "notes.md"), b"# Others\n".to_vec());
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
        saver.keep(script(), b"let a = 2\n".to_vec());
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
        saver.keep(script(), b"let a = 3\n".to_vec());
        saver.forget("project-1");
        assert_eq!(saver.kept(&script()), Ok(()));
        assert!(saver.flush(None, &write).is_empty());
        assert_eq!(disk.written().len(), 4);
    }

    #[test]
    fn a_window_that_goes_has_what_still_waits_written_and_what_was_refused_left() {
        let saver = Saver::paced(LIMIT * 600, LIMIT * 600);
        let disk = Disk::default();
        let write = |file: &File, text: &[u8]| disk.write(file, text);
        // One file could not be written when the window was asked to close, and its reader
        // was asked about it.
        disk.refusing.store(true, Ordering::SeqCst);
        saver.keep(script(), b"let a = 1\n".to_vec());
        assert_eq!(
            saver.flush(Some("project-1"), &write),
            [(script(), read_only())]
        );
        disk.refusing.store(false, Ordering::SeqCst);
        // A key pressed in another file as the window went.
        saver.keep(File::of("project-1", "notes.md"), b"# Notes\n".to_vec());
        saver.keep(File::of("project-2", "notes.md"), b"# Others\n".to_vec());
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
        let disk = Disk::default();
        *disk.slow.lock().unwrap() = 150 * MS;
        thread::scope(|threads| {
            threads.spawn(|| saver.run(&|file, text| disk.write(file, text)));
            saver.keep(script(), b"first".to_vec());
            // The saver's own thread begins to write the first text, slowly.
            while !saver.keeper().writing(None) {
                thread::sleep(MS);
            }
            saver.keep(script(), b"second".to_vec());
            // The window closes now: when the flush returns, the file is as the window had it.
            assert!(saver
                .flush(Some("project-1"), &|file, text| disk.write(file, text))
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
