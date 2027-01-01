//! The lock of an open project (Engine and Project Specification, section 2, "No duplicate
//! opening"; Zemp Specification, section 4).
//!
//! This is the lock the Zeff engine keeps from 0.11.0, and it is the engine's own text, so
//! that the app and the command line keep each other out of a project: the same file, the same
//! lines in it, the same lock of the operating system. Every item below stands as the engine's
//! `lock.rs` writes it at the commit the app carries, comments and all, and
//! `tools/engines-own.mjs` fails the routine where one does not (release 0.1, step 13a). The
//! window's program does not link the engine itself, which is a program of its own
//! (`docs/decisions.md`, 1 January 2027). Beside the engine's items stand a few of the app's
//! own, which that check names one by one: the name the app takes a project under, this app as
//! a holder, whether a folder is still the one held, the time as the lock writes it, and the
//! machine's name asked for once, its programs started through the app's one place for that.
//!
//! A program that holds a project open keeps `.zeff/open.lock`. The file says who holds it:
//! the machine, the program, the process and when it was taken. The operating system's own
//! lock of the file says whether that process is still running, and it ends with the process
//! however the process ends. So a lock left by a program that stopped without closing the
//! project is known for what it is and cleared, and a lock that a synced folder brought from
//! another machine, whose processes this machine cannot see, is reported with its machine, for
//! the reader to clear.
//!
//! The file is emptied, not removed, when the project is closed: an empty file is no lock.

use std::fs::{File, OpenOptions, TryLockError};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

use std::sync::OnceLock;

/// The lock file, in the project's `.zeff/` folder.
pub const LOCK_FILE: &str = "open.lock";

/// The name this app takes a project under.
pub const PROGRAM: &str = "Zemp Desktop";

/// Who holds a project open.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Holder {
    /// The machine's name.
    pub machine: String,
    /// The program, as `zeff repl` or `Zemp Lite`.
    pub program: String,
    /// The process's number on its machine.
    pub process: u32,
    /// When the lock was taken, as `2026-12-15 17:02` in the machine's own time.
    pub since: String,
}

impl Holder {
    /// This process, on this machine, as `program`, since `since`.
    pub fn this_process(program: &str, since: &str) -> Holder {
        Holder {
            machine: machine_name(),
            program: program.to_string(),
            process: std::process::id(),
            since: since.to_string(),
        }
    }

    /// The text of the lock file.
    pub fn text(&self) -> String {
        let quoted = |text: &str| text.replace(['"', '\\', '\n'], "'");
        format!(
            "# This project is open. Zeff empties this file when it is closed.\nmachine = \"{}\"\nprogram = \"{}\"\nprocess = {}\nsince = \"{}\"\n",
            quoted(&self.machine),
            quoted(&self.program),
            self.process,
            quoted(&self.since)
        )
    }

    /// The holder a lock file names, or `None` for an empty file or one that is not a lock.
    pub fn read(text: &str) -> Option<Holder> {
        let mut machine = None;
        let mut program = None;
        let mut process = None;
        let mut since = None;
        for line in text.lines() {
            let Some((key, value)) = line.split_once(" = ") else {
                continue;
            };
            let value = value.trim().trim_matches('"').to_string();
            match key.trim() {
                "machine" => machine = Some(value),
                "program" => program = Some(value),
                "process" => process = value.parse().ok(),
                "since" => since = Some(value),
                _ => {}
            }
        }
        Some(Holder {
            machine: machine?,
            program: program?,
            process: process?,
            since: since?,
        })
    }

    /// The holder in words, without the machine: `zeff repl, process 4121, since 2026-12-15
    /// 17:02`.
    pub fn described(&self) -> String {
        format!(
            "{}, process {}, since {}",
            self.program, self.process, self.since
        )
    }
}

impl Holder {
    /// This app, now.
    pub fn this_app() -> Holder {
        Holder::this_process(PROGRAM, &now())
    }
}

/// Why a project could not be taken, or its lock not cleared.
#[derive(Debug, PartialEq, Eq)]
pub enum Held {
    /// Open now, in a process that is running: on this machine, or on one whose locks this
    /// machine sees. The holder, if its file could be read.
    Open(Option<Holder>),
    /// Taken on another machine, as a synced folder brings it: whether that process still runs
    /// cannot be told from here.
    Elsewhere(Holder),
    /// The lock file could not be made or read; the text says why.
    Unreadable(String),
}

/// A project held open. The lock is given up when this is dropped.
#[derive(Debug)]
pub struct Lock {
    file: File,
    /// A holder whose process had ended without closing the project, whose lock was cleared to
    /// take this one.
    pub cleared: Option<Holder>,
}

impl Lock {
    /// Whether the lock file of the project at `root` is still the very file this lock holds.
    /// While it is, the folder at that path is the one that was opened. Once the folder has
    /// been moved away, or another put where it was, or its lock file removed, it is not: the
    /// app then acts on nothing at that path, since what lies there is not held.
    pub fn is_of(&self, root: &Path) -> bool {
        use std::os::unix::fs::MetadataExt;
        match (self.file.metadata(), std::fs::metadata(path_of(root))) {
            (Ok(held), Ok(there)) => held.dev() == there.dev() && held.ino() == there.ino(),
            _ => false,
        }
    }
}

impl Drop for Lock {
    fn drop(&mut self) {
        let _ = self.file.set_len(0);
        let _ = self.file.unlock();
    }
}

fn path_of(root: &Path) -> PathBuf {
    root.join(".zeff").join(LOCK_FILE)
}

/// Open the lock file and take the operating system's lock of it. `Ok(true)` when it is
/// taken, `Ok(false)` when a running process has it, and `Ok(true)` too on a file system that
/// has no locks, where the file alone tells.
fn open_and_lock(path: &Path) -> Result<(File, bool), Held> {
    let unreadable = |e: std::io::Error| Held::Unreadable(format!("{}: {e}", path.display()));
    if let Some(folder) = path.parent() {
        std::fs::create_dir_all(folder).map_err(unreadable)?;
    }
    let file = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path)
        .map_err(unreadable)?;
    let taken = match file.try_lock() {
        Ok(()) => true,
        Err(TryLockError::WouldBlock) => false,
        Err(TryLockError::Error(_)) => true,
    };
    Ok((file, taken))
}

fn holder_in(file: &mut File) -> Option<Holder> {
    let mut text = String::new();
    file.seek(SeekFrom::Start(0)).ok()?;
    file.read_to_string(&mut text).ok()?;
    Holder::read(&text)
}

/// Take the project at `root` for `holder`, this process. Refused when a running process holds
/// it, or when the lock came from another machine. A lock of this machine whose process has
/// ended is cleared, and given back in `cleared` for the program to say so.
pub fn take(root: &Path, holder: &Holder) -> Result<Lock, Held> {
    let path = path_of(root);
    let (mut file, taken) = open_and_lock(&path)?;
    if !taken {
        // On some systems a locked file cannot be read by another process: then the holder is
        // not known.
        let holder = std::fs::read_to_string(&path)
            .ok()
            .and_then(|text| Holder::read(&text));
        return Err(Held::Open(holder));
    }
    let cleared = match holder_in(&mut file) {
        Some(before) if before.machine != holder.machine => {
            let _ = file.unlock();
            return Err(Held::Elsewhere(before));
        }
        before => before,
    };
    let unreadable = |e: std::io::Error| Held::Unreadable(format!("{}: {e}", path.display()));
    file.set_len(0).map_err(unreadable)?;
    file.seek(SeekFrom::Start(0)).map_err(unreadable)?;
    file.write_all(holder.text().as_bytes())
        .map_err(unreadable)?;
    file.flush().map_err(unreadable)?;
    Ok(Lock { file, cleared })
}

/// Clear the lock of the project at `root`, as `zeff unlock` does: a lock whose process has
/// ended, or one that came from another machine. Refused while a running process holds it.
/// The holder cleared is given back, or `None` when the project was not locked.
pub fn clear(root: &Path) -> Result<Option<Holder>, Held> {
    let path = path_of(root);
    if !path.is_file() {
        return Ok(None);
    }
    let (mut file, taken) = open_and_lock(&path)?;
    if !taken {
        let holder = std::fs::read_to_string(&path)
            .ok()
            .and_then(|text| Holder::read(&text));
        return Err(Held::Open(holder));
    }
    let before = holder_in(&mut file);
    let emptied = file.set_len(0);
    let _ = file.unlock();
    emptied.map_err(|e| Held::Unreadable(format!("{}: {e}", path.display())))?;
    Ok(before)
}

/// The holder the lock file of the project at `root` names, whether or not its process runs:
/// for a message that says who has the project.
pub fn named(root: &Path) -> Option<Holder> {
    std::fs::read_to_string(path_of(root))
        .ok()
        .and_then(|text| Holder::read(&text))
}

/// Now, as the lock writes it: `2026-12-15 17:02`, in the machine's own time.
pub fn now() -> String {
    chrono::Local::now().format("%Y-%m-%d %H:%M").to_string()
}

/// The name of this machine, one that stays when the machine joins another network:
/// `COMPUTERNAME` on Windows, the local name the user gave a Mac in its settings, the host
/// name the system keeps on Linux, and otherwise what `hostname` prints. Only the part before
/// the first dot is kept, since a network may add its own domain (`Mac.lan`, `Mac.local`).
/// It is asked for once: the app takes many locks, and the name does not change under it.
pub fn machine_name() -> String {
    static NAME: OnceLock<String> = OnceLock::new();
    NAME.get_or_init(found_machine_name).clone()
}

fn found_machine_name() -> String {
    let tidy = |name: &str| {
        let name = name.trim();
        name.split('.').next().unwrap_or(name).to_string()
    };
    let printed = |program: &str, arguments: &[&str]| {
        crate::programs::output(std::process::Command::new(program).args(arguments))
            .ok()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
    };
    let mut names: Vec<Option<String>> = vec![std::env::var("COMPUTERNAME").ok()];
    if cfg!(target_os = "macos") {
        names.push(printed("scutil", &["--get", "LocalHostName"]));
    }
    for file in ["/proc/sys/kernel/hostname", "/etc/hostname"] {
        names.push(std::fs::read_to_string(file).ok());
    }
    names.push(printed("hostname", &[]));
    names
        .into_iter()
        .flatten()
        .map(|name| tidy(&name))
        .find(|name| !name.is_empty())
        .unwrap_or_else(|| "an unnamed machine".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn holder(machine: &str, process: u32) -> Holder {
        Holder {
            machine: machine.to_string(),
            program: "zeff repl".to_string(),
            process,
            since: "2026-12-15 17:02".to_string(),
        }
    }

    #[test]
    fn the_holder_reads_back_and_an_empty_or_strange_file_is_no_lock() {
        let h = holder("office-imac", 4121);
        assert_eq!(Holder::read(&h.text()), Some(h.clone()));
        assert_eq!(
            h.described(),
            "zeff repl, process 4121, since 2026-12-15 17:02"
        );
        assert_eq!(Holder::read(""), None);
        assert_eq!(Holder::read("machine = \"a\"\nprocess = many\n"), None);
        let odd = Holder {
            machine: "a \"b\"\nc".to_string(),
            ..h
        };
        assert_eq!(Holder::read(&odd.text()).unwrap().machine, "a 'b''c");
    }

    /// The file is the engine's own, to the character: what the command line of Zeff 0.11.0
    /// writes, this app reads, and the other way round.
    #[test]
    fn the_file_is_written_as_the_engine_writes_it() {
        let h = Holder {
            machine: "office-imac".to_string(),
            program: PROGRAM.to_string(),
            process: 977,
            since: "2026-12-23 14:05".to_string(),
        };
        assert_eq!(
            h.text(),
            "# This project is open. Zeff empties this file when it is closed.\n\
             machine = \"office-imac\"\n\
             program = \"Zemp Desktop\"\n\
             process = 977\n\
             since = \"2026-12-23 14:05\"\n"
        );
        assert_eq!(LOCK_FILE, "open.lock");
    }

    #[test]
    fn a_lock_is_held_while_it_lives_and_given_up_after() {
        let dir = tempfile::tempdir().unwrap();
        let me = Holder::this_process("zeff repl", "2026-12-15 17:02");
        let lock = take(dir.path(), &me).expect("the project is free");
        assert_eq!(lock.cleared, None);
        assert_eq!(named(dir.path()), Some(me.clone()));
        // A second taking, as by another window: the file's lock is the process's own, so a
        // second handle of this process stands for another process.
        assert_eq!(
            take(dir.path(), &me).unwrap_err(),
            Held::Open(Some(me.clone()))
        );
        assert_eq!(clear(dir.path()).unwrap_err(), Held::Open(Some(me.clone())));
        drop(lock);
        assert_eq!(named(dir.path()), None);
        assert_eq!(clear(dir.path()), Ok(None));
        let again = take(dir.path(), &me).expect("free again");
        assert_eq!(again.cleared, None);
    }

    #[test]
    fn a_lock_is_of_its_folder_only_while_the_folder_is_where_it_was() {
        let dir = tempfile::tempdir().unwrap();
        let wages = dir.path().join("wages");
        std::fs::create_dir(&wages).unwrap();
        let me = Holder::this_process(PROGRAM, "2026-12-23 18:40");
        let lock = take(&wages, &me).expect("the project is free");
        assert!(lock.is_of(&wages));
        assert!(!lock.is_of(dir.path()));
        // The folder is moved away: nothing is at its path.
        let moved = dir.path().join("wages-2025");
        std::fs::rename(&wages, &moved).unwrap();
        assert!(!lock.is_of(&wages));
        assert!(lock.is_of(&moved));
        // Another folder is put where it was, with a lock file of its own.
        std::fs::create_dir_all(wages.join(".zeff")).unwrap();
        std::fs::write(wages.join(".zeff").join(LOCK_FILE), me.text()).unwrap();
        assert!(!lock.is_of(&wages));
        // The lock file is removed from under the lock.
        std::fs::remove_file(moved.join(".zeff").join(LOCK_FILE)).unwrap();
        assert!(!lock.is_of(&moved));
    }

    /// The holder is named to a second program, whichever of the two came first.
    #[test]
    fn the_holder_is_named_to_a_second_program() {
        let dir = tempfile::tempdir().unwrap();
        let app = Holder::this_process(PROGRAM, "2026-12-23 14:05");
        let console = Holder::this_process("zeff repl", "2026-12-23 14:09");
        let held = take(dir.path(), &app).expect("the project is free");
        let Held::Open(Some(named_to_console)) = take(dir.path(), &console).unwrap_err() else {
            panic!("the console is told who holds the project");
        };
        assert_eq!(named_to_console.program, "Zemp Desktop");
        assert_eq!(named_to_console.since, "2026-12-23 14:05");
        drop(held);
        let held = take(dir.path(), &console).expect("free once the app has closed it");
        let Held::Open(Some(named_to_app)) = take(dir.path(), &app).unwrap_err() else {
            panic!("the app is told who holds the project");
        };
        assert_eq!(
            named_to_app.described(),
            format!(
                "zeff repl, process {}, since 2026-12-23 14:09",
                std::process::id()
            )
        );
        drop(held);
    }

    #[test]
    fn a_lock_whose_process_ended_is_cleared_and_one_from_elsewhere_is_reported() {
        let dir = tempfile::tempdir().unwrap();
        let me = Holder::this_process("zeff repl", "2026-12-15 17:30");
        std::fs::create_dir(dir.path().join(".zeff")).unwrap();
        let file = dir.path().join(".zeff").join(LOCK_FILE);
        // Left by a process of this machine that ended without closing the project.
        let ended = holder(&me.machine, 4121);
        std::fs::write(&file, ended.text()).unwrap();
        let lock = take(dir.path(), &me).expect("an ended process holds nothing");
        assert_eq!(lock.cleared, Some(ended));
        drop(lock);
        // Brought by a sync from another machine.
        let there = holder("office-imac", 977);
        std::fs::write(&file, there.text()).unwrap();
        assert_eq!(
            take(dir.path(), &me).unwrap_err(),
            Held::Elsewhere(there.clone())
        );
        assert_eq!(named(dir.path()), Some(there.clone()));
        assert_eq!(clear(dir.path()), Ok(Some(there)));
        assert_eq!(named(dir.path()), None);
        assert!(take(dir.path(), &me).is_ok());
    }

    /// A process that ends without closing its project leaves the file as it was, and the
    /// system's lock goes with the process: the next to come clears it and is told whose it was.
    #[test]
    fn a_process_that_ends_with_the_lock_leaves_one_that_is_cleared() {
        let dir = tempfile::tempdir().unwrap();
        let before = Holder::this_process(PROGRAM, "2026-12-23 09:00");
        let lock = take(dir.path(), &before).expect("the project is free");
        // What the end of a process does: the system gives the lock up, and nothing empties
        // the file.
        lock.file.unlock().expect("the system's lock given up");
        std::mem::forget(lock);
        assert_eq!(named(dir.path()), Some(before.clone()));
        let after = Holder::this_process(PROGRAM, "2026-12-23 09:30");
        let lock = take(dir.path(), &after).expect("an ended holder keeps nothing");
        assert_eq!(lock.cleared, Some(before));
        assert_eq!(named(dir.path()), Some(after));
    }

    #[test]
    fn the_lock_file_is_in_the_projects_own_folder_and_made_with_it() {
        let dir = tempfile::tempdir().unwrap();
        assert!(!dir.path().join(".zeff").exists());
        let lock = take(dir.path(), &Holder::this_app()).expect("the project is free");
        assert!(dir.path().join(".zeff").join("open.lock").is_file());
        drop(lock);
        // Emptied, not removed: an empty file is no lock.
        let left = std::fs::read(dir.path().join(".zeff").join("open.lock")).unwrap();
        assert!(left.is_empty());
    }

    #[test]
    fn a_folder_that_cannot_hold_the_file_is_said_so() {
        let dir = tempfile::tempdir().unwrap();
        // `.zeff` is a file here, so no lock file can be made in it.
        std::fs::write(dir.path().join(".zeff"), "not a folder").unwrap();
        let Held::Unreadable(why) = take(dir.path(), &Holder::this_app()).unwrap_err() else {
            panic!("the folder cannot hold a lock");
        };
        assert!(why.contains("open.lock"), "{why}");
    }

    #[test]
    fn the_time_is_written_to_the_minute() {
        let said = now();
        let (day, time) = said.split_once(' ').expect("a day and a time");
        assert_eq!(day.len(), 10, "{said}");
        assert_eq!(time.len(), 5, "{said}");
        assert_eq!(day.matches('-').count(), 2, "{said}");
        assert!(time.contains(':'), "{said}");
    }

    #[test]
    fn the_machine_has_a_name() {
        let name = machine_name();
        assert!(!name.is_empty() && !name.contains('.'), "{name}");
        assert_eq!(machine_name(), name);
    }
}
