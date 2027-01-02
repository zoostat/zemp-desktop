//! The project's folder on the disk, brought into the host, and what a run wrote kept in it.
//!
//! Zemp Lite's host keeps a project in memory: in a browser the interface puts every file of
//! the project into it, and writes into the project what a run wrote. In the desktop app the
//! project is a folder on the disk, and a data file never passes through the window: the
//! engine program reads the folder itself. Before a project's code is run or checked, the
//! folder is looked at, and every file that has changed on the disk since it was last read is
//! read again, and every file that is gone is forgotten. The disk is the truth: the host
//! holds a copy of it.
//!
//! A run writes into the host's memory, as in a browser, and nothing into the folder. The
//! page then says which of the files the run wrote are to be kept (`keep`), as Lite's
//! interface keeps the files of the runs its reader asked for and of no other; each is
//! written into the folder whole, or not at all. What a run wrote and nobody kept stays in
//! memory, to be read from there, until the next run begins, which starts from what the disk
//! has.
//!
//! What is held, and what is not:
//!
//! - Nothing of the engine's own folder, `.zeff/`, of the app's own, `.zemp/`, of a `.git`
//!   folder, or of the Finder's `.DS_Store` files; no file that the app or this program is in
//!   the middle of writing; and no `._name` that lies beside a `name`, which is where a disk
//!   that keeps no marks of its own has the Mac's marks of that file.
//! - A link is followed only where it stays inside the folder and outside those folders, and
//!   a link to a folder only once along a path and never back to a folder the path has
//!   passed through: the rules of the app's own reading of a folder.
//! - The folders themselves, also one that holds nothing: the engine writes a file only into
//!   a folder that is there (`output/` alone it makes as needed), and whether one is there
//!   is for the disk to say.
//! - The files are held smallest first, up to a share of the run's memory budget; a file that
//!   does not fit is left out, and the app is told which.
//!
//! Whatever is left out is told with the reason, in a message of the program's own
//! (`unread`); and a file that could not be kept, in the answer to `keep`.
//!
//! A file is known to have changed by what the disk says of it (its place, its length, when
//! it was written and when it was changed), which is all that can be asked without reading
//! it. Two things make that less than certain, and each has its rule. A file is read through
//! one opening of it, which must show the file the folder showed and must show it unchanged
//! once it is read; a file that changes under the reading is told, and read at the next
//! look. And a disk's clock is coarse, so a file written twice within one tick of it looks
//! unchanged: a file written a moment ago is "young", and is read again at the next look
//! whatever the disk says of it. A file is young by the disk's own time of it, and also for
//! a while after this program saw it change, by the program's own clock: a share's clock
//! need not agree with the computer's.
//!
//! The folder is the one that was opened. Where its path leads to another folder now, or to
//! none, nothing is read and nothing is written until it is back.

use std::collections::hash_map::DefaultHasher;
use std::collections::{BTreeMap, BTreeSet};
use std::fs::{self, File, OpenOptions};
use std::hash::Hasher;
use std::io::{self, Read, Write};
use std::ops::Bound;
use std::os::unix::fs::{DirEntryExt, MetadataExt, OpenOptionsExt};
use std::path::{Component, Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use unicode_normalization::UnicodeNormalization;
use zemp_worker::Host;

use crate::budget::{self, Own};
use crate::flush;

/// The engine's own folder inside a project.
const ENGINES_OWN: &str = ".zeff";
/// The largest record of a run that is read for a verification, in bytes: many times what
/// the engine writes of a run.
const LARGEST_RECORD: u64 = 64_000_000;
/// The app's own folder inside a project.
const APPS_OWN: &str = ".zemp";
/// A repository's own folder.
const GITS_OWN: &str = ".git";
/// The project's file.
const MANIFEST: &str = "zeff.toml";
/// What ends the name of a file the app is writing (`src-tauri/core/src/folder.rs`).
const APPS_SAVING: &str = ".zemp-saving";
/// What ends the name of a file this program is writing (see [`keeping_name`]).
const KEEPING: &str = ".zemp-keeping";
/// The longest a name may be on a Mac's disk, in bytes.
const LONGEST_NAME: usize = 255;
/// The name of the file by which a folder that holds nothing is made known to the host (see
/// `Folder::bring`): a name of the program's own, which no file of a project is held by.
const FOLDERS_MARK: &str = ".zemp-engine-folder";

/// How long a file stays young after it was written, in seconds: three, where the disk's
/// clock has parts of a second.
const YOUNG: i64 = 3;
/// And where it has none (a share, a memory stick): two minutes, since such a disk may also
/// hand out a file's older bytes for a while after it was written.
const YOUNG_COARSE: i64 = 120;
/// How long a file under a keeping name is taken to be in the middle of its writing, in
/// seconds since it was last written: a window has two engine programs on one folder, and
/// what one is keeping at this moment was not cut off.
const KEEPING_GOES_ON: i64 = 60;
/// The most a project's file may be, in bytes. It is read before the others are counted.
const MANIFEST_MOST: u64 = 1 << 20;

/// How a file is opened so that no link is followed anywhere on its path.
#[cfg(target_os = "macos")]
const NO_LINK_ANYWHERE: i32 = libc::O_NOFOLLOW_ANY;
/// Elsewhere the system has no such word, and the last part alone is guarded.
#[cfg(not(target_os = "macos"))]
const NO_LINK_ANYWHERE: i32 = libc::O_NOFOLLOW;

/// What a file was on the disk when it was read: anything that differs, and it is read again.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Stamp {
    device: u64,
    number: u64,
    bytes: u64,
    modified: (i64, i64),
    changed: (i64, i64),
}

impl Stamp {
    fn of(about: &fs::Metadata) -> Stamp {
        Stamp {
            device: about.dev(),
            number: about.ino(),
            bytes: about.size(),
            modified: (about.mtime(), about.mtime_nsec()),
            changed: (about.ctime(), about.ctime_nsec()),
        }
    }

    /// How long a file of this disk stays young, in seconds.
    fn window(&self) -> i64 {
        if self.modified.1 == 0 && self.changed.1 == 0 {
            YOUNG_COARSE
        } else {
            YOUNG
        }
    }

    /// Whether the disk's own time of the file lies so near `now` (seconds and nanoseconds
    /// since 1970), on either side of it, that the disk may show the file unchanged when it
    /// is written again. A time far ahead of the clock hides nothing: a writing now would
    /// give the file another.
    fn young(&self, now: (i64, i64)) -> bool {
        let window = self.window();
        let latest = self.modified.max(self.changed);
        latest > (now.0 - window, now.1) && latest < (now.0 + window, now.1)
    }
}

/// The time now, as a disk writes one: seconds and nanoseconds since 1970.
fn now() -> (i64, i64) {
    match SystemTime::now().duration_since(UNIX_EPOCH) {
        Ok(since) => (
            i64::try_from(since.as_secs()).unwrap_or(i64::MAX),
            i64::from(since.subsec_nanos()),
        ),
        Err(_) => (0, 0),
    }
}

/// A mark of some bytes, by which the same bytes are known again without being kept twice.
fn mark(bytes: &[u8]) -> u64 {
    let mut hasher = DefaultHasher::new();
    hasher.write(bytes);
    hasher.write_usize(bytes.len());
    hasher.finish()
}

/// A file the host holds from the disk.
#[derive(Debug, Clone, Copy)]
struct Held {
    stamp: Stamp,
    /// Whether it is read again at the next look whatever the disk says of it: it was young
    /// when it was read (see [`Stamp::young`] and `seen`), or it changed under the reading.
    young: bool,
    /// When this program first saw the file as `stamp` has it, by the program's own clock.
    since: (i64, i64),
    /// Whether the program saw it become so: a file new or changed at a look after the
    /// first. Such a file is young for a while after `since`, whatever time the disk gives
    /// it; a share's clock may be minutes away from the computer's.
    seen: bool,
    /// The mark of its bytes as the disk gave them.
    mark: u64,
}

/// A file found in the folder.
#[derive(Debug)]
struct Found {
    /// Its path from the project's folder, with `/` between its parts.
    path: String,
    /// Where it is opened: the file itself, never a link.
    real: PathBuf,
    stamp: Stamp,
    /// Whether it was reached through a link.
    linked: bool,
}

/// A file that was not brought into the host, or not written into the folder, and why.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Left {
    pub path: String,
    /// The kind of reason, by a short name.
    pub why: &'static str,
    /// The reason, in words.
    pub said: String,
}

impl Left {
    fn new(path: &str, why: &'static str, said: impl Into<String>) -> Left {
        Left {
            path: path.to_string(),
            why,
            said: said.into(),
        }
    }

    /// What was asked to be kept and is no path at all, as it was written.
    pub fn new_of(written: &str) -> Left {
        Left::new(written, "bad-name", "it is no path: a path is a text")
    }
}

/// A number of bytes in words, as the engine prints sizes.
fn size(bytes: u64) -> String {
    zeff_engine::budget::size_text(bytes)
}

/// A path as the page writes one, taken apart as Lite's host takes it apart: its parts with
/// `/` between them, a `.` and an empty part left out. `None` for a path that would leave the
/// project, and for one with nothing in it.
pub fn normal(path: &str) -> Option<String> {
    let mut parts: Vec<&str> = Vec::new();
    for part in Path::new(path.trim_start_matches('/')).components() {
        match part {
            Component::Normal(name) => parts.push(name.to_str()?),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => return None,
        }
    }
    (!parts.is_empty()).then(|| parts.join("/"))
}

/// Whether `path` is `folder` or lies in it. The project's folder itself is written ``.
fn within(path: &str, folder: &str) -> bool {
    folder.is_empty()
        || path == folder
        || (path.len() > folder.len()
            && path.starts_with(folder)
            && path.as_bytes()[folder.len()] == b'/')
}

/// Whether a name is that of a file the app is writing: not a file of the project's.
fn apps_saving(name: &str) -> bool {
    name.starts_with('.')
        && (name.ends_with(APPS_SAVING)
            || name[1..].starts_with(&format!("{}-", &APPS_SAVING[1..])))
}

/// Whether a name is that of a file this program is writing, or was when it was cut off.
fn keeping(name: &str) -> bool {
    name.starts_with('.')
        && (name.ends_with(KEEPING) || name[1..].starts_with(&format!("{}-", &KEEPING[1..])))
}

/// What a file is called while it is being written: its own name between a dot and
/// `.zemp-keeping`, or, where that would be longer than a name may be, a name made of the
/// file's own. One file has one such name, so a writing cut short leaves a file that the next
/// writing of the same file replaces.
fn keeping_name(name: &str) -> String {
    if name.len() + 1 + KEEPING.len() <= LONGEST_NAME {
        return format!(".{name}{KEEPING}");
    }
    // FNV-1a, 64 bits: enough to keep two long names in one folder apart.
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in name.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    format!("{KEEPING}-{hash:016x}")
}

/// A name without regard to its capitals, nearly as a Mac's disk compares names: `SS` and
/// `ß`, the two small sigmas and a ligature such as `ﬀ` are each one spelling there, which a
/// plain lower case does not make them.
fn folded(name: &str) -> String {
    name.to_uppercase().to_lowercase()
}

/// A name in one way of writing its accents: a letter with its accent as one character.
fn composed(name: &str) -> String {
    name.nfc().collect()
}

/// Whether a name is one of the three folders that are not the project's, in any spelling a
/// Mac's disk takes for it.
fn is_called(name: &str, folder: &str) -> bool {
    name.eq_ignore_ascii_case(folder) || folded(&composed(name)) == folder
}

/// Whether a path from the project's folder leads into a folder that is not the project's to
/// hold or to write: the engine's own, the app's own, or a repository's. The reason's short
/// name and its words, where it does.
fn not_the_projects(parts: &[&str]) -> Option<(&'static str, &'static str)> {
    let first = parts.first()?;
    if is_called(first, ENGINES_OWN) {
        return Some(("engines-own", "the engine's own folder"));
    }
    if is_called(first, APPS_OWN) {
        return Some(("apps-own", "the app's own folder"));
    }
    if parts.iter().any(|part| is_called(part, GITS_OWN)) {
        return Some(("gits-own", "a `.git` folder"));
    }
    None
}

/// The same of a true path that lies under the project's folder.
fn not_the_projects_at(root: &Path, real: &Path) -> Option<(&'static str, &'static str)> {
    let under = real.strip_prefix(root).ok()?;
    let parts: Vec<&str> = under
        .components()
        .filter_map(|part| part.as_os_str().to_str())
        .collect();
    not_the_projects(&parts)
}

/// Why a file was not read.
enum NotRead {
    /// It changed while it was looked at: it is read at the next look.
    Changing,
    /// The system's own failure.
    Failed(io::Error),
}

/// Read a file whole, through one opening of it: the file the folder showed, as the folder
/// showed it, reached through no link, and unchanged once it is read. Its bytes, and what the
/// opening says of it. `real` is the file's true path, which holds no link unless one has
/// been put there since.
fn read_whole(real: &Path, seen: &Stamp) -> Result<(Vec<u8>, fs::Metadata), NotRead> {
    // Never through a link put anywhere on the path since (a Mac refuses the whole path;
    // the flag is of macOS 11, and the app asks for 12), and never waiting on something that
    // is no file.
    let mut file = match OpenOptions::new()
        .read(true)
        .custom_flags(NO_LINK_ANYWHERE | libc::O_NONBLOCK)
        .open(real)
    {
        Ok(file) => file,
        // A link is there now, where a file or a folder was.
        Err(error) if error.raw_os_error() == Some(libc::ELOOP) => return Err(NotRead::Changing),
        Err(error) => return Err(NotRead::Failed(error)),
    };
    let before = file.metadata().map_err(NotRead::Failed)?;
    // The very file the walk saw, as long and as old as it saw it: one that has grown since
    // was counted too small against what may be held.
    if !before.is_file()
        || before.dev() != seen.device
        || before.ino() != seen.number
        || before.size() != seen.bytes
        || (before.mtime(), before.mtime_nsec()) != seen.modified
    {
        return Err(NotRead::Changing);
    }
    let mut bytes = Vec::new();
    let room = usize::try_from(before.size()).unwrap_or(usize::MAX);
    bytes
        .try_reserve_exact(room.saturating_add(1))
        .map_err(|_| NotRead::Failed(io::Error::from(io::ErrorKind::OutOfMemory)))?;
    file.read_to_end(&mut bytes).map_err(NotRead::Failed)?;
    let after = file.metadata().map_err(NotRead::Failed)?;
    if Stamp::of(&after) != Stamp::of(&before) || bytes.len() as u64 != after.size() {
        return Err(NotRead::Changing);
    }
    Ok((bytes, after))
}

/// What a look at the folder found.
struct Walked {
    found: Vec<Found>,
    folders: BTreeSet<String>,
    left: Vec<Left>,
    /// The folders that could not be listed to their end: what is gone from one of them is
    /// not known.
    unlisted: Vec<String>,
}

/// Which budget stands for a run of the project, as the program tells it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Stands {
    /// Whose it is: `desktop` (this app's: the program's own, or the one given with the
    /// project's opening), `project` (the project's own `memory`), or `browser` (Lite's
    /// host's own, where the memory of the computer is not known and none was given).
    pub whose: &'static str,
    /// The budget in whole megabytes of a million bytes, where it is this app's.
    pub megabytes: Option<u64>,
    /// Why this app's budget does not stand, where it does not.
    pub said: String,
}

/// The project's folder, and what the host holds of it.
#[derive(Debug)]
pub struct Folder {
    /// The folder, by its one true path.
    root: PathBuf,
    /// The folder itself, by the disk's own numbers for it, as it was when it was opened.
    root_is: (u64, u64),
    /// Whether the folder has been looked at since the host was new.
    looked: bool,
    /// The budget of a run, in megabytes, where the program has one of its own.
    megabytes: Option<u64>,
    /// The budget given with the project's opening, in bytes, where one was: it stands in
    /// the place of the program's own.
    given: Option<u64>,
    /// The budget the project sets itself, in bytes, where it does.
    own: Option<u64>,
    /// What the host holds from the disk, by path, as it was when read.
    held: BTreeMap<String, Held>,
    /// What the host holds from the page, by path: what the disk had there when the page put
    /// it. It stands until the disk has something else.
    put: BTreeMap<String, Option<Stamp>>,
    /// What the host holds from a run and nobody has kept yet, by path.
    pending: BTreeSet<String>,
    /// The folders of the disk the host knows of, by path.
    folders: BTreeSet<String>,
    /// Which budget stands, as the project's file last read has it.
    stands: Option<Stands>,
    /// Whether a look has changed what the host holds since the last run that was not made
    /// aside began; the script that run was of is not counted.
    changed: bool,
    /// The script of that run.
    ran: Option<String>,
    /// For the tests: a disk that keeps no time of change, as a memory stick's does not.
    #[cfg(test)]
    no_time_of_change: bool,
    /// For the tests: the time now.
    #[cfg(test)]
    clock: Option<(i64, i64)>,
}

impl Folder {
    /// The folder at `root`, for a computer of `memory` bytes; where the memory is not known,
    /// the host's own budget stands, and the files held are bounded by it.
    pub fn new(root: &Path, memory: Option<u64>) -> io::Result<Folder> {
        let root = fs::canonicalize(root)?;
        let about = fs::metadata(&root)?;
        if !about.is_dir() {
            return Err(io::Error::new(
                io::ErrorKind::NotADirectory,
                "it is not a folder",
            ));
        }
        Ok(Folder {
            root,
            root_is: (about.dev(), about.ino()),
            looked: false,
            megabytes: memory.map(budget::megabytes),
            given: None,
            own: None,
            held: BTreeMap::new(),
            put: BTreeMap::new(),
            pending: BTreeSet::new(),
            folders: BTreeSet::new(),
            stands: None,
            changed: false,
            ran: None,
            #[cfg(test)]
            no_time_of_change: false,
            #[cfg(test)]
            clock: None,
        })
    }

    /// The host is a new one and holds nothing of the folder.
    pub fn forget(&mut self) {
        self.held.clear();
        self.put.clear();
        self.pending.clear();
        self.folders.clear();
        self.given = None;
        self.stands = None;
        self.own = None;
        self.changed = false;
        self.ran = None;
        self.looked = false;
    }

    /// Whether the folder that was opened is still what lies at its path: the same folder by
    /// the disk's own numbers, at the same one true path. A folder moved away, another put in
    /// its place, or a link left where it lay is not the project as it was opened, and nothing
    /// is read from it or written into it: the app's own writer holds the same rule.
    fn stands_where_opened(&self) -> bool {
        fs::canonicalize(&self.root).is_ok_and(|real| real == self.root)
            && fs::symlink_metadata(&self.root)
                .is_ok_and(|about| about.is_dir() && (about.dev(), about.ino()) == self.root_is)
    }

    /// Whether a real folder is one of the two that are not the project's to write into, by
    /// what it is on the disk: whatever its name is spelt like, and whatever led to it.
    fn is_not_the_projects(&self, real: &Path) -> Option<(&'static str, &'static str)> {
        if let Some(named) = not_the_projects_at(&self.root, real) {
            return Some(named);
        }
        let numbers = |path: &Path| {
            fs::metadata(path)
                .ok()
                .map(|about| (about.dev(), about.ino()))
        };
        let mut at = Some(real);
        while let Some(folder) = at {
            if !folder.starts_with(&self.root) || folder == self.root {
                break;
            }
            let this = numbers(folder);
            if this.is_some() && this == numbers(&self.root.join(ENGINES_OWN)) {
                return Some(("engines-own", "the engine's own folder"));
            }
            if this.is_some() && this == numbers(&self.root.join(APPS_OWN)) {
                return Some(("apps-own", "the app's own folder"));
            }
            at = folder.parent();
        }
        None
    }

    fn stamp(&self, about: &fs::Metadata) -> Stamp {
        #[allow(unused_mut)]
        let mut stamp = Stamp::of(about);
        #[cfg(test)]
        if self.no_time_of_change {
            stamp.changed = (0, 0);
        }
        stamp
    }

    fn now(&self) -> (i64, i64) {
        #[cfg(test)]
        if let Some(clock) = self.clock {
            return clock;
        }
        now()
    }

    /// The most the files held may come to, in bytes: a share of the budget that stands for
    /// a run, the project's own where it sets one.
    fn held_most(&self) -> u64 {
        budget::held_most(self.own.or(self.budget()).unwrap_or(BROWSERS_LARGEST))
    }

    /// A project is opened, with the budget its opening gives, where it gives one: it
    /// stands for that project in the place of the program's own.
    pub fn opened_with(&mut self, given: Option<u64>) {
        self.given = given;
    }

    /// The budget the host is to be given, in bytes: the one given with the project's
    /// opening, or the program's own; none where the memory of the computer is not known
    /// and none was given, and the host then reckons as in a browser.
    pub fn budget(&self) -> Option<u64> {
        self.given.or(self.megabytes.map(budget::bytes))
    }

    /// Which budget stands for a run, as the project's file last read has it.
    pub fn stands(&self) -> Option<&Stands> {
        self.stands.as_ref()
    }

    /// The project's file is read, as the host is given it: which budget stands for a run is
    /// told from it. The host holds the file as it is.
    pub fn manifest(&mut self, bytes: &[u8]) {
        self.own = None;
        let ours = self.budget();
        self.stands = match budget::own(bytes) {
            // No project's file: the engine says so, and no run is made.
            Own::NotRead => None,
            Own::Sets(_, size) => {
                self.own = size;
                Some(Stands {
                    whose: "project",
                    megabytes: None,
                    said: String::new(),
                })
            }
            Own::None => Some(match ours {
                Some(bytes) => Stands {
                    whose: "desktop",
                    megabytes: Some(bytes / 1_000_000),
                    said: String::new(),
                },
                None => Stands {
                    whose: "browser",
                    megabytes: None,
                    said: "the memory of this computer is not known".to_string(),
                },
            }),
        };
    }

    /// Whether what the host holds has changed since the last run that was not made aside
    /// began: a question that runs that run's text again would then be answered from other
    /// files than the run's.
    pub fn changed(&self) -> bool {
        self.changed
    }

    /// Note that the host holds something else at `path` than the run saw.
    fn note_change(&mut self, path: &str) {
        if self.ran.as_deref() != Some(path) {
            self.changed = true;
        }
    }

    /// Give the host the record a replication package was opened with, for the package to be
    /// verified: of the engine's own folder, which no look at the project reads, the data
    /// manifest and the record of each run of `runs`, the author's. The paths given are told,
    /// for the host to forget them once it has answered: to a run of the reader's the folder
    /// stays as unread as it was. (The files of a package's data roots are not given: no
    /// window of release 0.1 asks for a package that has them to be verified.)
    pub fn give_record(&self, host: &Host, runs: &[&str]) -> Vec<String> {
        if !self.stands_where_opened() {
            return Vec::new();
        }
        let plain = |run: &&&str| {
            !run.is_empty()
                && run
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
        };
        let records = runs
            .iter()
            .filter(plain)
            .map(|run| format!("{ENGINES_OWN}/runs/{run}/run.json"));
        std::iter::once(format!("{ENGINES_OWN}/data.json"))
            .chain(records)
            .filter(|path| {
                let real = self.root.join(path);
                fs::symlink_metadata(&real)
                    .ok()
                    .filter(|about| about.is_file() && about.size() <= LARGEST_RECORD)
                    .and_then(|about| read_whole(&real, &Stamp::of(&about)).ok())
                    .is_some_and(|(bytes, _)| host.add_file(path, &bytes))
            })
            .collect()
    }

    /// Have the host forget one file. (Until Zeff 0.11.0 the host's store kept the bytes of
    /// a file it was told to forget, and the file was emptied first; now it lets them go.)
    fn drop_file(host: &Host, path: &str) {
        if path != MANIFEST {
            host.remove(path);
        }
    }

    /// Bring the host in step with the folder: forget what is gone, read what is new or has
    /// changed. What was left out, and why.
    pub fn bring(&mut self, host: &Host) -> Vec<Left> {
        let now = self.now();
        if !self.stands_where_opened() {
            // What was read of the project stands; a folder that is another now is not read.
            if !self.held.contains_key(MANIFEST) && !self.put.contains_key(MANIFEST) {
                host.add_file(MANIFEST, b"");
                self.own = None;
                self.stands = None;
            }
            return vec![Left::new(
                "",
                "folder-moved",
                "the project's folder is no longer where it was opened: what was read of it stands, and nothing more is read until it is back",
            )];
        }
        let Walked {
            mut found,
            folders,
            mut left,
            unlisted,
        } = self.walk();
        let unknown = |path: &str| unlisted.iter().any(|folder| within(path, folder));

        // A folder gone from the disk is gone for the engine, with all the host held in it.
        // One that holds what a run wrote and nobody has kept or let go stays for the engine
        // until then: the run's file can still be kept, which makes the folder again.
        let gone: Vec<String> = self
            .folders
            .difference(&folders)
            .filter(|folder| !unknown(folder))
            .filter(|folder| !self.pending.iter().any(|path| within(path, folder)))
            .cloned()
            .collect();
        for folder in gone {
            self.folders.remove(&folder);
            host.remove(&folder);
            let before = self.held.len() + self.put.len();
            self.held.retain(|path, _| !within(path, &folder));
            self.put.retain(|path, _| !within(path, &folder));
            if before != self.held.len() + self.put.len() {
                self.changed = true;
            }
        }

        // The project's file first, since it may set the budget the others are held under;
        // then smallest first, up to what may be held; a file reached through no link before
        // one reached through a link, and by path among those.
        found.sort_by(|a, b| {
            (a.path != MANIFEST, a.stamp.bytes, a.linked, &a.path).cmp(&(
                b.path != MANIFEST,
                b.stamp.bytes,
                b.linked,
                &b.path,
            ))
        });
        let mut total: u64 = 0;
        // Every file the disk gives that may be held, and of those the ones to read.
        let mut fits: BTreeSet<&str> = BTreeSet::new();
        let mut to_read: Vec<&Found> = Vec::new();
        // The project's file is read before the others are counted.
        let mut at = 0;
        if found
            .first()
            .is_some_and(|file| file.path == MANIFEST && file.stamp.bytes > MANIFEST_MOST)
        {
            // No project's file is so large: it is not read, and the engine says that the
            // project's file could not be read.
            at = 1;
            left.push(Left::new(
                MANIFEST,
                "too-large",
                format!(
                    "it is {}, and a project's file of more than {} is not read",
                    size(found[0].stamp.bytes),
                    size(MANIFEST_MOST)
                ),
            ));
            self.put.remove(MANIFEST);
        } else if found.first().is_some_and(|file| file.path == MANIFEST) {
            at = 1;
            let file = &found[0];
            total = file.stamp.bytes;
            fits.insert(&file.path);
            let stands = match self.put.get(MANIFEST) {
                Some(noted) => *noted == Some(file.stamp),
                None => self
                    .held
                    .get(MANIFEST)
                    .is_some_and(|held| held.stamp == file.stamp && !held.young),
            };
            if !stands {
                self.put.remove(MANIFEST);
                self.take(host, file, now, &mut left);
            }
        }
        let most = self.held_most();
        for file in &found[at..] {
            let sum = total
                .checked_add(file.stamp.bytes)
                .filter(|sum| *sum <= most);
            let Some(sum) = sum else {
                left.push(Left::new(
                    &file.path,
                    "too-large",
                    format!(
                        "it is {}, and with the smaller files of the project that is more than the {} of them this app holds in memory",
                        size(file.stamp.bytes),
                        size(most)
                    ),
                ));
                continue;
            };
            total = sum;
            fits.insert(&file.path);
            // What a run wrote there, and nobody has kept or let go yet, stands.
            if self.pending.contains(&file.path) {
                continue;
            }
            // What the page put there stands until the disk has something else.
            if let Some(noted) = self.put.get(&file.path) {
                if *noted == Some(file.stamp) {
                    continue;
                }
                self.put.remove(&file.path);
            }
            let stands = self
                .held
                .get(&file.path)
                .is_some_and(|held| held.stamp == file.stamp && !held.young);
            if !stands {
                to_read.push(file);
            }
        }

        // What the host holds from the disk and the disk no longer gives is forgotten before
        // anything new is read: a folder may lie now where a file lay.
        let gone: Vec<String> = self
            .held
            .keys()
            .filter(|path| !fits.contains(path.as_str()) && !unknown(path))
            .cloned()
            .collect();
        for path in gone {
            self.held.remove(&path);
            Self::drop_file(host, &path);
            self.note_change(&path);
        }
        // And what the page put where the disk had a file, once the disk has none there.
        let gone: Vec<String> = self
            .put
            .iter()
            .filter(|(path, noted)| {
                noted.is_some()
                    && !fits.contains(path.as_str())
                    && !unknown(path)
                    && matches!(
                        fs::symlink_metadata(self.root.join(path)),
                        Err(error) if error.kind() == io::ErrorKind::NotFound
                    )
            })
            .map(|(path, _)| path.clone())
            .collect();
        for path in gone {
            self.put.remove(&path);
            Self::drop_file(host, &path);
            self.note_change(&path);
        }

        for file in to_read {
            self.take(host, file, now, &mut left);
        }

        // Without its `zeff.toml` a folder is no project. The host is made with one of its
        // own, and never gives its own up; so where neither the disk nor the page has one,
        // the host is given one that cannot be read, and says in its own words that the
        // project's file could not be read (Z0709).
        if !self.held.contains_key(MANIFEST) && !self.put.contains_key(MANIFEST) {
            host.add_file(MANIFEST, b"");
            self.own = None;
            self.stands = None;
        }
        // A folder new on the disk is there for the engine. The host knows a folder by a file
        // put into it, and has no other way to be told of one; so where it holds no file
        // under a folder, it is given a file there and told to forget it, which leaves the
        // folder and nothing in it.
        for folder in &folders {
            if self.folders.contains(folder) {
                continue;
            }
            let under = format!("{folder}/");
            let known = self
                .held
                .range::<str, _>((Bound::Included(under.as_str()), Bound::Unbounded))
                .next()
                .is_some_and(|(path, _)| path.starts_with(&under));
            if !known {
                let marker = format!("{under}{FOLDERS_MARK}");
                if !host.add_file(&marker, b"") {
                    continue;
                }
                host.remove(&marker);
            }
            self.folders.insert(folder.clone());
        }
        self.looked = true;
        left.sort_by(|a, b| a.path.cmp(&b.path));
        left
    }

    /// Read one file of the folder and give it to the host. A file that cannot be read is
    /// told, and is not held; one that changes under the reading is told, and what the host
    /// held of it stands until the next look.
    fn take(&mut self, host: &Host, file: &Found, now: (i64, i64), left: &mut Vec<Left>) {
        let (bytes, about) = match read_whole(&file.real, &file.stamp) {
            Ok(read) => read,
            Err(NotRead::Changing) => {
                left.push(Left::new(
                    &file.path,
                    "changing",
                    "it changed while it was read, and is read again at the next look",
                ));
                // What is held of it is not known to be the disk's any more.
                if let Some(held) = self.held.get_mut(&file.path) {
                    held.young = true;
                }
                return;
            }
            Err(NotRead::Failed(error)) => {
                left.push(Left::new(
                    &file.path,
                    "unreadable",
                    format!("it could not be read: {error}"),
                ));
                if self.held.remove(&file.path).is_some() {
                    Self::drop_file(host, &file.path);
                    self.note_change(&file.path);
                }
                return;
            }
        };
        let stamp = self.stamp(&about);
        // Whether the program saw the file become what it is, and when: a file it held
        // otherwise before, or one that came after the first look.
        let (since, seen) = match self.held.get(&file.path) {
            Some(before) if before.stamp == stamp => (before.since, before.seen),
            Some(_) => (now, true),
            None => (now, self.looked),
        };
        let held = Held {
            stamp,
            young: stamp.young(now) || (seen && now < (since.0 + stamp.window(), since.1)),
            since,
            seen,
            mark: mark(&bytes),
        };
        // The same bytes as are held: nothing is given, and nothing has changed.
        if self
            .held
            .get(&file.path)
            .is_some_and(|before| before.mark == held.mark && before.stamp.bytes == stamp.bytes)
        {
            self.held.insert(file.path.clone(), held);
            return;
        }
        if file.path == MANIFEST {
            self.manifest(&bytes);
        }
        if host.add_file(&file.path, &bytes) {
            self.held.insert(file.path.clone(), held);
            self.note_change(&file.path);
        } else {
            left.push(Left::new(
                &file.path,
                "bad-name",
                "its path is not one the engine reads",
            ));
        }
    }

    /// The host was told by the page to forget a file, or a folder with all it holds: what
    /// the disk still has there is read again at the next look, since the disk is the truth.
    pub fn forgotten(&mut self, path: &str) {
        let Some(path) = normal(path) else { return };
        self.held.retain(|held, _| !within(held, &path));
        self.put.retain(|held, _| !within(held, &path));
        self.pending.retain(|held| !within(held, &path));
        self.folders.retain(|held| !within(held, &path));
    }

    /// Every path at which the host holds a file of the project, as this folder knows it:
    /// what was read from the disk, what the page put, and what a run wrote and nobody has
    /// kept yet.
    pub fn paths(&self) -> impl Iterator<Item = &str> {
        self.held
            .keys()
            .chain(self.put.keys())
            .chain(self.pending.iter())
            .map(String::as_str)
    }

    /// The page has put a file into the host at `path`: a text its reader has typed, which
    /// the app has not yet written, or has. It stands until the disk has something else
    /// there than it has now.
    pub fn put_by_page(&mut self, path: &str) {
        let Some(path) = normal(path) else { return };
        let noted = fs::metadata(self.root.join(&path))
            .ok()
            .filter(fs::Metadata::is_file)
            .map(|about| self.stamp(&about));
        self.held.remove(&path);
        self.pending.remove(&path);
        self.note_change(&path);
        self.put.insert(path, noted);
    }

    /// A run is about to begin. One that is not made aside starts from what the disk has:
    /// what an earlier run wrote and nobody kept is forgotten, and read from the disk again
    /// at the look that follows.
    pub fn run_begins(&mut self, host: &Host, aside: bool) {
        if aside {
            return;
        }
        for path in std::mem::take(&mut self.pending) {
            Self::drop_file(host, &path);
        }
    }

    /// The look before a run has been taken, and the run is of `script`: from here on, what
    /// a look changes is a change since this run.
    pub fn run_looked(&mut self, script: &str, aside: bool) {
        if !aside {
            self.changed = false;
            self.ran = normal(script);
        }
    }

    /// A run has ended, and wrote these files into the host. They are the run's, not the
    /// disk's, until they are kept.
    pub fn ran(&mut self, written: &[String]) {
        for path in written {
            let Some(path) = normal(path) else { continue };
            self.held.remove(&path);
            self.put.remove(&path);
            self.pending.insert(path);
        }
    }

    /// Every file of the folder that may be held, every folder in it, and what may not be
    /// held and why.
    fn walk(&self) -> Walked {
        let now = self.now();
        let mut walked = Walked {
            found: Vec::new(),
            folders: BTreeSet::new(),
            left: Vec::new(),
            unlisted: Vec::new(),
        };
        // A folder to read: where it is, its path from the project's folder, the real
        // folders above it on this way, and whether a link to a folder was followed to it.
        struct Way {
            at: PathBuf,
            path: String,
            above: Vec<PathBuf>,
            linked: bool,
        }
        let mut ways = vec![Way {
            at: self.root.clone(),
            path: String::new(),
            above: vec![self.root.clone()],
            linked: false,
        }];
        while let Some(way) = ways.pop() {
            let joined = |name: &str| {
                if way.path.is_empty() {
                    name.to_string()
                } else {
                    format!("{}/{name}", way.path)
                }
            };
            // The folder is listed whole before anything in it is looked at: what a name
            // lies beside is part of what it is.
            let mut names: BTreeSet<String> = BTreeSet::new();
            let mut whole = true;
            match fs::read_dir(&way.at) {
                Ok(entries) => {
                    for entry in entries {
                        match entry {
                            Ok(entry) => match entry.file_name().into_string() {
                                Ok(name) => {
                                    names.insert(name);
                                }
                                Err(name) => walked.left.push(Left::new(
                                    &joined(&name.to_string_lossy()),
                                    "bad-name",
                                    "its name is not text the engine reads",
                                )),
                            },
                            Err(error) => {
                                whole = false;
                                walked.left.push(Left::new(
                                    &way.path,
                                    "unreadable",
                                    format!("the folder could not be read to its end: {error}"),
                                ));
                                break;
                            }
                        }
                    }
                }
                Err(error) => {
                    whole = false;
                    walked.left.push(Left::new(
                        &way.path,
                        "unreadable",
                        format!("the folder could not be read: {error}"),
                    ));
                }
            }
            if !whole {
                walked.unlisted.push(way.path.clone());
            }
            for name in &names {
                let path = joined(name);
                let top = way.path.is_empty();
                if name == ".DS_Store"
                    || name == FOLDERS_MARK
                    || is_called(name, GITS_OWN)
                    || (top && (is_called(name, ENGINES_OWN) || is_called(name, APPS_OWN)))
                    || apps_saving(name)
                    // Where a disk keeps no marks of its own, the Mac keeps a file's marks in
                    // a file beside it: no file of the project.
                    || name
                        .strip_prefix("._")
                        .is_some_and(|rest| names.contains(rest))
                {
                    continue;
                }
                let at = way.at.join(name);
                if keeping(name) {
                    // A file under such a name is told only once it has lain for a while: a
                    // window's other engine program may be keeping it at this moment.
                    let lain = fs::symlink_metadata(&at).is_ok_and(|about| {
                        let written = (about.mtime(), about.mtime_nsec());
                        written <= (now.0 - KEEPING_GOES_ON, now.1)
                    });
                    if lain {
                        walked.left.push(Left::new(
                            &path,
                            "left-half-written",
                            "it was left by a writing of this app that was cut off, and may be deleted",
                        ));
                    }
                    continue;
                }
                let about = match fs::symlink_metadata(&at) {
                    Ok(about) => about,
                    // Gone since the folder was listed.
                    Err(error) if error.kind() == io::ErrorKind::NotFound => continue,
                    Err(error) => {
                        walked.left.push(Left::new(
                            &path,
                            "unreadable",
                            format!("it could not be looked at: {error}"),
                        ));
                        continue;
                    }
                };
                if !about.file_type().is_symlink() {
                    if about.is_dir() {
                        let mut above = way.above.clone();
                        above.push(fs::canonicalize(&at).unwrap_or_else(|_| at.clone()));
                        walked.folders.insert(path.clone());
                        ways.push(Way {
                            at,
                            path,
                            above,
                            linked: way.linked,
                        });
                    } else if about.is_file() {
                        walked.found.push(Found {
                            path,
                            real: at,
                            stamp: self.stamp(&about),
                            linked: way.linked,
                        });
                    } else {
                        walked.left.push(Left::new(
                            &path,
                            "not-a-file",
                            "it is no file: a pipe, a socket or a device",
                        ));
                    }
                    continue;
                }
                // A link: followed only where it stays inside the folder.
                let (real, reached) = match (fs::canonicalize(&at), fs::metadata(&at)) {
                    (Ok(real), Ok(reached)) => (real, reached),
                    (Err(error), _) | (_, Err(error)) => {
                        if error.kind() == io::ErrorKind::NotFound {
                            walked.left.push(Left::new(
                                &path,
                                "link-to-nothing",
                                "it is a link that leads to nothing",
                            ));
                        } else {
                            walked.left.push(Left::new(
                                &path,
                                "unreadable",
                                format!("it is a link that could not be followed: {error}"),
                            ));
                        }
                        continue;
                    }
                };
                if !real.starts_with(&self.root) {
                    walked.left.push(Left::new(
                        &path,
                        "link-out",
                        "it is a link that leads out of the project's folder",
                    ));
                } else if let Some((why, whose)) = self.is_not_the_projects(&real) {
                    walked.left.push(Left::new(
                        &path,
                        why,
                        format!("it is a link into {whose}, which is not held"),
                    ));
                } else if reached.is_file() {
                    walked.found.push(Found {
                        path,
                        real,
                        stamp: self.stamp(&reached),
                        linked: true,
                    });
                } else if reached.is_dir() {
                    if way.linked {
                        walked.left.push(Left::new(
                            &path,
                            "link-after-link",
                            "it is a link to a folder, reached through another link to a folder",
                        ));
                    } else if way.above.iter().any(|above| above.starts_with(&real)) {
                        walked.left.push(Left::new(
                            &path,
                            "link-back",
                            "it is a link back to a folder it lies in",
                        ));
                    } else {
                        // Walked by its true path, so that a file found in it is opened by
                        // a path that holds no link.
                        let mut above = way.above.clone();
                        above.push(real.clone());
                        walked.folders.insert(path.clone());
                        ways.push(Way {
                            at: real,
                            path,
                            above,
                            linked: true,
                        });
                    }
                } else {
                    walked.left.push(Left::new(
                        &path,
                        "not-a-file",
                        "it is a link to what is no file: a pipe, a socket or a device",
                    ));
                }
            }
        }
        walked
    }

    /// Keep in the folder the files of `paths` that a run wrote and nobody has kept or let go
    /// yet, from the host's memory, each whole or not at all. Which were written; and which
    /// were not, and why. A file that could not be written stays in the host's memory, to be
    /// kept at another asking, until the next run begins. Nothing else the host holds is ever
    /// written: not a file read from the disk, not a text the page put in, not a file that was
    /// kept already.
    pub fn keep(&mut self, host: &Host, paths: &[String]) -> (Vec<String>, Vec<Left>) {
        let mut written = Vec::new();
        let mut left = Vec::new();
        let stands = self.stands_where_opened();
        for asked in paths {
            let Some(path) = normal(asked) else {
                let leaves = Path::new(asked.trim_start_matches('/'))
                    .components()
                    .any(|part| matches!(part, Component::ParentDir));
                left.push(if leaves {
                    Left::new(
                        asked,
                        "link-out",
                        "its path leads out of the project's folder",
                    )
                } else {
                    Left::new(asked, "bad-name", "it has no name")
                });
                continue;
            };
            // What the path is called first: a path that is never written is told as such,
            // whatever the host holds there.
            if let Err(refused) = named(&path) {
                left.push(refused);
                continue;
            }
            if !self.pending.contains(&path) {
                left.push(Left::new(
                    &path,
                    "nothing-to-keep",
                    "no run wrote a file of that path that is still to be kept",
                ));
                continue;
            }
            let Some(bytes) = host.file(&path) else {
                left.push(Left::new(
                    &path,
                    "nothing-to-keep",
                    "the engine holds no file of that path",
                ));
                continue;
            };
            if !stands {
                left.push(Left::new(
                    &path,
                    "folder-moved",
                    "the project's folder is no longer where it was opened, so nothing is written",
                ));
                continue;
            }
            match self.write_whole(&path, &bytes) {
                Ok(stamp) => {
                    self.pending.remove(&path);
                    self.put.remove(&path);
                    match stamp {
                        Some(stamp) => {
                            self.held.insert(
                                path.clone(),
                                Held {
                                    stamp,
                                    // Written this moment: read again at the next look.
                                    young: true,
                                    since: self.now(),
                                    seen: true,
                                    mark: mark(&bytes),
                                },
                            );
                        }
                        // Written, and something else lies there already: the next look
                        // reads it.
                        None => {
                            self.held.remove(&path);
                        }
                    }
                    written.push(path);
                }
                Err(not) => left.push(not),
            }
        }
        (written, left)
    }

    /// Write one file whole: beside its place first, then named in one step, so that the
    /// folder never holds half of it. What the disk says of the file once it is written, or
    /// `None` where something else lay at its place a moment later.
    fn write_whole(&self, path: &str, bytes: &[u8]) -> Result<Option<Stamp>, Left> {
        self.write_with(
            path,
            &Steps {
                fill: &|file| file.write_all(bytes),
                safe: &flush::safe,
                still: &|| true,
                name: &name_it,
            },
        )
    }

    /// The same, by steps that a test may take the place of.
    fn write_with(&self, path: &str, steps: &Steps) -> Result<Option<Stamp>, Left> {
        let not = |why: &'static str, said: String| Left::new(path, why, said);
        let failed = |error: io::Error| {
            Left::new(
                path,
                "unwritten",
                format!("it could not be written: {error}"),
            )
        };
        let parts = named(path)?;
        let Some((name, folders)) = parts.split_last() else {
            return Err(not("bad-name", "it has no name".to_string()));
        };
        // The folders above it, made where there is none (the engine writes only into a
        // folder that is there, and makes `output/` as needed: so it is `output` that is
        // made). A link is passed only where the look would follow it: to a folder inside
        // the project, once along the path, and never back to a folder the path lies in.
        // Every folder stepped into is held to the project by its one true path, and is not
        // the engine's or the app's own by what it is on the disk.
        let mut made: Vec<PathBuf> = Vec::new();
        let unmake = |made: &[PathBuf]| {
            for folder in made.iter().rev() {
                let _ = fs::remove_dir(folder);
            }
        };
        let mut at = self.root.clone();
        let mut above: Vec<PathBuf> = vec![self.root.clone()];
        let mut linked = false;
        for folder in folders {
            let next = at.join(folder);
            let on_way = |(why, said): (&'static str, String)| {
                not(why, format!("`{folder}` on its way: {said}"))
            };
            let stepped: Result<PathBuf, Left> = match fs::symlink_metadata(&next) {
                Ok(about) if about.is_dir() => fs::canonicalize(&next).map_err(failed),
                Ok(about) if about.file_type().is_symlink() => match self.followed(&next) {
                    Err(refused) => Err(on_way(refused)),
                    Ok((_, reached)) if !reached.is_dir() => Err(on_way((
                        "in-the-way",
                        "a link is there that leads to a file, not to a folder".to_string(),
                    ))),
                    Ok(_) if linked => Err(on_way((
                        "link-after-link",
                        "a link to a folder is there, after another link to a folder".to_string(),
                    ))),
                    Ok((real, _)) if above.iter().any(|above| above.starts_with(&real)) => {
                        Err(on_way((
                            "link-back",
                            "a link is there that leads back to a folder it lies in".to_string(),
                        )))
                    }
                    Ok((real, _)) => {
                        linked = true;
                        Ok(real)
                    }
                },
                Ok(_) => Err(not(
                    "in-the-way",
                    format!("`{folder}` on its way is a file, not a folder"),
                )),
                Err(error) if error.kind() == io::ErrorKind::NotFound => {
                    match fs::create_dir(&next) {
                        Ok(()) => {
                            made.push(next.clone());
                            fs::canonicalize(&next).map_err(failed)
                        }
                        Err(error) => Err(failed(error)),
                    }
                }
                Err(error) => Err(failed(error)),
            };
            let stepped = stepped.and_then(|real| {
                if !real.starts_with(&self.root) {
                    Err(not(
                        "link-out",
                        format!("`{folder}` on its way leads out of the project's folder"),
                    ))
                } else if let Some((why, whose)) = self.is_not_the_projects(&real) {
                    Err(not(why, format!("{whose} is not written by a run")))
                } else {
                    Ok(real)
                }
            });
            match stepped {
                Ok(next) => {
                    above.push(next.clone());
                    at = next;
                }
                Err(refused) => {
                    unmake(&made);
                    return Err(refused);
                }
            }
        }
        let done = self.write_in(&at, name, path, steps);
        if done.is_err() {
            unmake(&made);
        }
        done
    }

    /// Where a link inside the project leads, and what lies there; or why it is not
    /// followed, by the reason's short name and its words.
    fn followed(&self, link: &Path) -> Result<(PathBuf, fs::Metadata), (&'static str, String)> {
        let (real, reached) = match (fs::canonicalize(link), fs::metadata(link)) {
            (Ok(real), Ok(reached)) => (real, reached),
            (Err(error), _) | (_, Err(error)) => {
                return Err(if error.kind() == io::ErrorKind::NotFound {
                    (
                        "link-to-nothing",
                        "a link is there that leads to nothing".to_string(),
                    )
                } else {
                    (
                        "unwritten",
                        format!("a link is there that could not be followed: {error}"),
                    )
                });
            }
        };
        if !real.starts_with(&self.root) {
            return Err((
                "link-out",
                "a link is there that leads out of the project's folder".to_string(),
            ));
        }
        if let Some((why, whose)) = self.is_not_the_projects(&real) {
            return Err((why, format!("a link is there that leads into {whose}")));
        }
        Ok((real, reached))
    }

    /// Write the file called `name` in the folder `at`, which is a real folder of the
    /// project; `path` is its path as it was asked for.
    fn write_in(
        &self,
        at: &Path,
        name: &str,
        path: &str,
        steps: &Steps,
    ) -> Result<Option<Stamp>, Left> {
        let not = |why: &'static str, said: String| Left::new(path, why, said);
        let failed = |error: io::Error| {
            Left::new(
                path,
                "unwritten",
                format!("it could not be written: {error}"),
            )
        };
        // A Mac's disk takes a name spelt with other capitals for the same name. What lies
        // there under such a spelling is the reader's own, and is not replaced by the run's.
        let spelt_as_asked = |there: &fs::Metadata| match other_spelling(at, name, there) {
            Ok(None) => Ok(()),
            Ok(Some(other)) if other.is_empty() => Err(not(
                "other-spelling",
                "a file is there whose name the folder spells otherwise, and it is not replaced"
                    .to_string(),
            )),
            Ok(Some(other)) => Err(not(
                "other-spelling",
                format!(
                    "a file is there whose name is spelt with other capitals, `{other}`, and it is not replaced"
                ),
            )),
            Err(error) => Err(not(
                "unwritten",
                format!(
                    "a file is there, and its folder could not be listed to see how its name is spelt: {error}"
                ),
            )),
        };
        // The place itself: a link to a file inside the project is written through, so that
        // the link stays a link.
        let place = at.join(name);
        let (target, before) = match fs::symlink_metadata(&place) {
            Ok(about) if about.is_dir() => {
                return Err(not(
                    "in-the-way",
                    "a folder of that name is there".to_string(),
                ));
            }
            Ok(about) if about.file_type().is_symlink() => {
                spelt_as_asked(&about)?;
                let (real, reached) = self
                    .followed(&place)
                    .map_err(|(why, said)| not(why, said))?;
                if reached.is_dir() {
                    return Err(not(
                        "link-to-folder",
                        "a link is there that leads to a folder".to_string(),
                    ));
                }
                if !reached.is_file() {
                    return Err(not(
                        "not-a-file",
                        "a link is there that leads to what is no file".to_string(),
                    ));
                }
                (real, Some(reached))
            }
            Ok(about) if about.is_file() => {
                spelt_as_asked(&about)?;
                (place, Some(about))
            }
            Ok(_) => {
                return Err(not(
                    "not-a-file",
                    "something that is no file is there: a pipe, a socket or a device".to_string(),
                ));
            }
            Err(error) if error.kind() == io::ErrorKind::NotFound => (place, None),
            Err(error) => return Err(failed(error)),
        };
        if before.is_some() {
            // Whether the file may be written is asked of the system, which knows the file's
            // marks, its owner and its lock in the Finder. Moving a new file into its place
            // would otherwise replace a file that may not be written.
            match OpenOptions::new()
                .write(true)
                .custom_flags(libc::O_NONBLOCK)
                .open(&target)
            {
                Ok(_) => {}
                Err(error) if error.kind() == io::ErrorKind::NotFound => {}
                Err(error) if error.kind() == io::ErrorKind::PermissionDenied => {
                    return Err(not(
                        "read-only",
                        "the file that is there may not be written".to_string(),
                    ));
                }
                Err(error) => return Err(failed(error)),
            }
        }
        let (Some(folder), Some(called)) = (
            target.parent(),
            target.file_name().and_then(|name| name.to_str()),
        ) else {
            return Err(not("bad-name", "it has no name".to_string()));
        };
        let beside = folder.join(keeping_name(called));
        let wrote = (|| -> io::Result<Result<Written, Left>> {
            // Whatever lies there from a writing cut short is removed, and the file is made
            // anew and never opened: a link left under that name is not written through.
            match fs::remove_file(&beside) {
                Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
                _ => {}
            }
            let mut file = OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&beside)?;
            // Its rights before its bytes: nobody reads it who may not read the file.
            if let Some(before) = &before {
                file.set_permissions(before.permissions())?;
            }
            (steps.fill)(&mut file)?;
            if let Some(before) = &before {
                keep_made(&file, before);
            }
            // Made safe on its disk: by the full flush, or where the disk cannot do that,
            // by the plain one (`flush`). A disk that can do neither is told as such.
            if let Err(error) = (steps.safe)(&file) {
                return Ok(Err(if flush::not_supported(&error) {
                    not(
                        "no-safe-writing",
                        format!(
                            "this disk cannot be told to keep a file safely, so nothing is written to it: {error}"
                        ),
                    )
                } else {
                    failed(error)
                }));
            }
            // All of the new file is on the disk, and the old one is as it was. The folder
            // it was made in must still be the folder it was to be made in, and a folder of
            // the project.
            if fs::canonicalize(folder).ok().as_deref() != Some(folder)
                || !folder.starts_with(&self.root)
                || !(steps.still)()
            {
                return Ok(Err(not(
                    "link-out",
                    "the folder it was written in was moved while it was written".to_string(),
                )));
            }
            // The file is named while it is still held open, so that what the disk says of
            // it afterwards is asked of the very file that was written. Some disks will not
            // name a file that is held open (a WebDAV share says "resource busy" of one held
            // for writing, and goes on saying so until it is closed). There the file is let
            // go, all of it being on the disk, and named once more; it is then known again
            // by the numbers the disk had for it a moment before. Whatever the second naming
            // says is the answer.
            match (steps.name)(&beside, &target) {
                Ok(()) => Ok(Ok(Written::Held(file))),
                Err(_) => {
                    let about = file.metadata()?;
                    drop(file);
                    (steps.name)(&beside, &target)?;
                    Ok(Ok(Written::LetGo(about.dev(), about.ino())))
                }
            }
        })();
        let written = match wrote {
            Ok(Ok(written)) => written,
            Ok(Err(refused)) => {
                let _ = fs::remove_file(&beside);
                return Err(refused);
            }
            Err(error) => {
                let _ = fs::remove_file(&beside);
                return Err(failed(error));
            }
        };
        // The folder's own record of the file, put on the disk too where the system does so.
        if let Ok(folder) = File::open(folder) {
            let _ = folder.sync_all();
        }
        // What the disk says of the file, asked of the very file that was written; held only
        // where that file is what lies at the place.
        let mine = match &written {
            Written::Held(file) => file.metadata().ok().map(|about| (about.dev(), about.ino())),
            Written::LetGo(dev, ino) => Some((*dev, *ino)),
        };
        let (Some(mine), Ok(there)) = (mine, fs::metadata(&target)) else {
            return Ok(None);
        };
        if mine == (there.dev(), there.ino()) {
            Ok(Some(self.stamp(&there)))
        } else {
            Ok(None)
        }
    }
}

/// The steps of a writing that a test may take the place of.
struct Steps<'a> {
    /// Put the bytes into the new file.
    fill: &'a dyn Fn(&mut File) -> io::Result<()>,
    /// Have the disk keep the new file safe.
    safe: &'a dyn Fn(&File) -> io::Result<()>,
    /// The last word before the new file is given its name.
    still: &'a dyn Fn() -> bool,
    /// Give the file written beside its place the name of the place.
    name: &'a dyn Fn(&Path, &Path) -> io::Result<()>,
}

/// A file that was written and named: still held open, or, where the disk would not name it
/// so, let go and known by the disk's two numbers for it.
enum Written {
    Held(File),
    LetGo(u64, u64),
}

/// The naming as the system does it: in one step, over whatever file lies at the place.
fn name_it(from: &Path, to: &Path) -> io::Result<()> {
    fs::rename(from, to)
}

/// The parts of a path that a run's file may be kept under; or why a file of that path is
/// never written, by what it is called alone.
fn named(path: &str) -> Result<Vec<&str>, Left> {
    let not = |why: &'static str, said: String| Left::new(path, why, said);
    let mut parts: Vec<&str> = Vec::new();
    for part in Path::new(path).components() {
        match part {
            Component::Normal(name) => match name.to_str() {
                Some(name) => parts.push(name),
                None => return Err(not("bad-name", "its name is not text".to_string())),
            },
            _ => {
                return Err(not(
                    "link-out",
                    "its path leads out of the project's folder".to_string(),
                ));
            }
        }
    }
    if parts.is_empty() {
        return Err(not("bad-name", "it has no name".to_string()));
    }
    if let Some((why, whose)) = not_the_projects(&parts) {
        return Err(not(why, format!("{whose} is not written by a run")));
    }
    if parts.iter().any(|part| apps_saving(part) || keeping(part)) {
        return Err(not(
            "apps-own",
            "a name the app keeps for a file being written is not written by a run".to_string(),
        ));
    }
    Ok(parts)
}

/// How the folder `at` spells the name of what lies at `name` (`there` is what the disk says
/// of it, of a link itself and not of where it leads), where that is not how it is spelt
/// here. A Mac's disk takes many spellings for one name; to a reader, a name in other
/// capitals is another name. The two ways an accent is written are one name to a reader too,
/// and are not told apart. The entry is found by the disk's own number for the file; where a
/// disk's numbers do not say, by the spellings a Mac's disk takes for one. An empty spelling:
/// something lies there, and the folder shows no entry for it.
fn other_spelling(at: &Path, name: &str, there: &fs::Metadata) -> io::Result<Option<String>> {
    let mut the_file: Vec<String> = Vec::new();
    let mut alike: Vec<String> = Vec::new();
    let plain = folded(&composed(name));
    for entry in fs::read_dir(at)? {
        let entry = entry?;
        let Ok(found) = entry.file_name().into_string() else {
            continue;
        };
        if found == name {
            return Ok(None);
        }
        if entry.ino() == there.ino() {
            the_file.push(found);
        } else if folded(&composed(&found)) == plain {
            alike.push(found);
        }
    }
    // Of the names the file has in this folder (it may have several), those a Mac's disk
    // would take for the name asked for.
    let near: Vec<String> = the_file
        .iter()
        .filter(|found| folded(&composed(found)) == plain)
        .cloned()
        .collect();
    let spelt = if !near.is_empty() {
        near
    } else if !the_file.is_empty() {
        the_file
    } else {
        alike
    };
    if spelt.iter().any(|found| composed(found) == composed(name)) {
        return Ok(None);
    }
    Ok(Some(spelt.into_iter().next().unwrap_or_default()))
}

/// Keep the day a file was made on, where the system has one: a file written anew in the
/// place of another is, to its reader, the same file.
#[cfg(target_os = "macos")]
fn keep_made(file: &File, before: &fs::Metadata) {
    use std::os::macos::fs::FileTimesExt;
    if let Ok(made) = before.created() {
        let _ = file.set_times(fs::FileTimes::new().set_created(made));
    }
}
#[cfg(not(target_os = "macos"))]
fn keep_made(_file: &File, _before: &fs::Metadata) {}

/// The host's own largest budget, a browser's, which stands where the computer's memory is
/// not known: 3.5 GB.
const BROWSERS_LARGEST: u64 = 3_500_000_000;

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};
    use std::time::Duration;

    const MANIFEST_TEXT: &str =
        "[project]\nname = \"wages\"\nzeff = \"0.11.0\"\nedition = \"preview\"\n";

    /// A project's folder of its own in the system's temporary folder, removed when dropped.
    struct OnDisk(PathBuf);

    impl OnDisk {
        fn new() -> OnDisk {
            static MADE: AtomicU32 = AtomicU32::new(0);
            let at = std::env::temp_dir().join(format!(
                "zemp-engine-folder-test-{}-{}",
                std::process::id(),
                MADE.fetch_add(1, Ordering::SeqCst)
            ));
            fs::create_dir_all(at.join("data")).unwrap();
            fs::write(at.join(MANIFEST), MANIFEST_TEXT).unwrap();
            OnDisk(at)
        }

        fn at(&self, path: &str) -> PathBuf {
            self.0.join(path)
        }

        /// Write a file, and set the time it is said to have been written at.
        fn write(&self, path: &str, bytes: &[u8], written: (i64, u32)) {
            fs::write(self.at(path), bytes).unwrap();
            let file = File::options().write(true).open(self.at(path)).unwrap();
            let seconds = u64::try_from(written.0).unwrap();
            file.set_modified(UNIX_EPOCH + Duration::new(seconds, written.1))
                .unwrap();
        }
    }

    impl Drop for OnDisk {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn held_text(host: &Host, path: &str) -> Option<String> {
        host.file(path)
            .map(|bytes| String::from_utf8(bytes).unwrap())
    }

    #[test]
    fn a_file_is_young_for_three_seconds_and_for_two_minutes_where_the_disk_keeps_whole_seconds() {
        let stamp = |modified: (i64, i64), changed: (i64, i64)| Stamp {
            device: 1,
            number: 2,
            bytes: 3,
            modified,
            changed,
        };
        let now = (1_000, 500);
        // A disk whose clock has parts of a second.
        assert!(stamp((998, 7), (998, 7)).young(now));
        assert!(stamp((997, 501), (990, 1)).young(now));
        assert!(!stamp((997, 500), (990, 1)).young(now));
        assert!(!stamp((900, 7), (900, 7)).young(now));
        // The later of the two times counts.
        assert!(stamp((900, 7), (999, 7)).young(now));
        // A time a little ahead of the clock is young; one far ahead is not, since a writing
        // now would give the file another time.
        assert!(stamp((1_002, 7), (900, 7)).young(now));
        assert!(stamp((1_003, 499), (900, 7)).young(now));
        assert!(!stamp((1_003, 500), (900, 7)).young(now));
        assert!(!stamp((2_000, 7), (900, 7)).young(now));
        assert!(stamp((1_119, 0), (0, 0)).young(now));
        assert!(!stamp((1_121, 0), (0, 0)).young(now));
        // A disk that keeps whole seconds only.
        assert!(stamp((900, 0), (0, 0)).young(now));
        assert!(stamp((881, 0), (0, 0)).young(now));
        assert!(!stamp((880, 0), (0, 0)).young(now));
        assert!(!stamp((100, 0), (0, 0)).young(now));
    }

    #[test]
    fn a_file_written_again_within_its_second_is_read_again_while_it_is_young() {
        // A disk that keeps no time of change and whole seconds only, as a memory stick's
        // does: a file written twice within one second, with as many bytes, looks the same.
        let disk = OnDisk::new();
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        folder.no_time_of_change = true;
        let host = Host::new("wages");
        disk.write("data/pay.csv", b"id\n1\n", (1_000_000, 0));
        folder.clock = Some((1_000_001, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n1\n"));
        // Written again a moment later: the same length, the same second, the same file.
        disk.write("data/pay.csv", b"id\n2\n", (1_000_000, 0));
        folder.clock = Some((1_000_002, 0));
        folder.run_looked("scripts/main.zeff", false);
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n2\n"));
        assert!(folder.changed(), "the file changed since the run");
        // Read again with the bytes it had: that is no change.
        folder.run_looked("scripts/main.zeff", false);
        assert!(folder.bring(&host).is_empty());
        assert!(!folder.changed());
        // Two minutes on it is young no more, and is taken as the disk shows it. Changed then
        // in the same way, it is not seen: the limit of such a disk, which this test pins.
        folder.clock = Some((1_000_200, 0));
        assert!(folder.bring(&host).is_empty());
        disk.write("data/pay.csv", b"id\n3\n", (1_000_000, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n2\n"));
        // A Mac's own disk keeps the time of change, which no program can set back: there
        // the same writing is seen at once.
        folder.no_time_of_change = false;
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n3\n"));
    }

    #[test]
    fn what_the_page_puts_in_stands_until_the_disk_has_something_else() {
        let disk = OnDisk::new();
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        disk.write("data/pay.csv", b"id\n1\n", (1_000_000, 0));
        assert!(folder.bring(&host).is_empty());
        // The disk changes, and before anything looks the page puts its own text in.
        disk.write("data/pay.csv", b"id\n1\n2\n", (1_000_050, 0));
        assert!(host.add_file("data/pay.csv", b"typed"));
        folder.put_by_page("data/pay.csv");
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("typed"));
        // The disk changes after it: the disk's file is read.
        disk.write("data/pay.csv", b"id\n1\n2\n3\n", (1_000_100, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(
            held_text(&host, "data/pay.csv").as_deref(),
            Some("id\n1\n2\n3\n")
        );
        // A file the page puts where the disk has none stands while the disk has none.
        assert!(host.add_file("data/new.csv", b"new"));
        folder.put_by_page("data/new.csv");
        assert!(folder.bring(&host).is_empty());
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/new.csv").as_deref(), Some("new"));
    }

    #[test]
    fn what_a_run_wrote_is_kept_only_when_asked_and_let_go_when_the_next_run_begins() {
        let disk = OnDisk::new();
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        assert!(folder.bring(&host).is_empty());
        // As a run writes: into the host, and the program is told the paths.
        assert!(host.add_file("output/a.svg", b"<svg a/>"));
        assert!(host.add_file("output/b.svg", b"<svg b/>"));
        folder.ran(&["output/a.svg".to_string(), "output/b.svg".to_string()]);
        // A look between leaves them in the host, and nothing is on the disk.
        assert!(folder.bring(&host).is_empty());
        assert_eq!(
            held_text(&host, "output/a.svg").as_deref(),
            Some("<svg a/>")
        );
        assert!(!disk.at("output").exists());
        // One is kept: whole, in a folder made for it, with nothing beside it.
        let (written, unwritten) = folder.keep(&host, &["output/a.svg".to_string()]);
        assert_eq!(written, ["output/a.svg"]);
        assert!(unwritten.is_empty(), "{unwritten:?}");
        assert_eq!(fs::read(disk.at("output/a.svg")).unwrap(), b"<svg a/>");
        let names: Vec<_> = fs::read_dir(disk.at("output"))
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(names, ["a.svg"]);
        // The next run begins: the one not kept is let go, the one kept is the disk's file.
        folder.run_begins(&host, false);
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "output/b.svg"), None);
        assert_eq!(
            held_text(&host, "output/a.svg").as_deref(),
            Some("<svg a/>")
        );
        // A run made aside lets nothing go.
        assert!(host.add_file("output/c.svg", b"<svg c/>"));
        folder.ran(&["output/c.svg".to_string()]);
        folder.run_begins(&host, true);
        assert!(folder.bring(&host).is_empty());
        assert_eq!(
            held_text(&host, "output/c.svg").as_deref(),
            Some("<svg c/>")
        );
    }

    #[test]
    fn the_names_of_what_is_being_written_are_the_apps_and_this_programs_own() {
        assert!(apps_saving(".main.zeff.zemp-saving"));
        assert!(apps_saving(".zemp-saving-00000000deadbeef"));
        // The rule is the app's own (`src-tauri/core/src/folder.rs`), word for word.
        assert!(!apps_saving("main.zeff.zemp-saving"), "no dot before it");
        assert!(!apps_saving("notes.zemp-saving"));
        assert!(!apps_saving(".zemp-savings"));
        assert_eq!(keeping_name("figure.svg"), ".figure.svg.zemp-keeping");
        assert!(keeping(&keeping_name("figure.svg")));
        // A name too long to carry the mark is known by a number made of it.
        let long = "n".repeat(250);
        let name = keeping_name(&long);
        assert!(name.len() <= LONGEST_NAME, "{name}");
        assert!(
            name.starts_with(".zemp-keeping-") && keeping(&name),
            "{name}"
        );
        assert_ne!(name, keeping_name(&"m".repeat(250)));
        assert!(!keeping("figure.svg") && !keeping("figure.svg.zemp-keeping"));
    }

    #[test]
    fn a_path_is_made_plain_as_the_host_makes_it_and_one_that_leaves_is_none() {
        assert_eq!(normal("./data//pay.csv").as_deref(), Some("data/pay.csv"));
        assert_eq!(normal("data/./pay.csv").as_deref(), Some("data/pay.csv"));
        assert_eq!(normal("data/../pay.csv"), None);
        assert_eq!(normal("../pay.csv"), None);
        assert!(within("data/pay.csv", "data"));
        assert!(!within("data-old/pay.csv", "data"));
        assert!(within("data", "data"));
        assert_eq!(
            not_the_projects(&[".ZEFF", "cache"]).map(|(why, _)| why),
            Some("engines-own")
        );
        assert_eq!(
            not_the_projects(&["output", ".Git", "config"]).map(|(why, _)| why),
            Some("gits-own")
        );
        assert_eq!(
            not_the_projects(&[".zemp", "views.json"]).map(|(why, _)| why),
            Some("apps-own")
        );
        // In every spelling a Mac's disk takes for theirs: a ligature for two letters, too.
        for (parts, why) in [
            ([".ze\u{fb00}", "cache"], "engines-own"),
            ([".ZE\u{fb00}", "cache"], "engines-own"),
            ([".ZEMP", "views.json"], "apps-own"),
            (["data", ".GIT"], "gits-own"),
        ] {
            assert_eq!(not_the_projects(&parts).map(|(why, _)| why), Some(why));
        }
        assert!(is_called(".ze\u{fb00}", ENGINES_OWN) && !is_called(".zeffs", ENGINES_OWN));
        assert_eq!(folded("Ma\u{df}.svg"), folded("MASS.svg"));
        assert_eq!(
            folded("\u{39f}\u{394}\u{39f}\u{3a3}"),
            folded("\u{3bf}\u{3b4}\u{3bf}\u{3c2}")
        );
        assert_eq!(composed("e\u{301}"), "\u{e9}");
        assert_eq!(not_the_projects(&["data", ".zemp", "kept.txt"]), None);
        assert_eq!(not_the_projects(&["data", ".zeff"]), None);
    }

    fn whys(left: &[Left]) -> Vec<(&str, &str)> {
        left.iter()
            .map(|one| (one.path.as_str(), one.why))
            .collect()
    }

    fn names_in(folder: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        names
    }

    fn paths(of: &[&str]) -> Vec<String> {
        of.iter().map(|path| path.to_string()).collect()
    }

    /// A folder opened and looked at once, with what a run would have written put into the
    /// host and told to the program.
    fn after_a_run(disk: &OnDisk, wrote: &[(&str, &[u8])]) -> (Folder, Host) {
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        assert!(folder.bring(&host).is_empty());
        let mut written = Vec::new();
        for (path, bytes) in wrote {
            assert!(host.add_file(path, bytes), "{path}");
            written.push(path.to_string());
        }
        folder.ran(&written);
        (folder, host)
    }

    #[test]
    fn a_file_seen_to_change_is_read_again_for_a_while_whatever_time_the_disk_gives_it() {
        // A share whose clock is ten minutes behind the computer's, and keeps whole seconds:
        // by its own times no file of it is ever young.
        let disk = OnDisk::new();
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        folder.no_time_of_change = true;
        let host = Host::new("wages");
        disk.write("data/pay.csv", b"id\n1\n", (1_999_400, 0));
        folder.clock = Some((2_000_000, 0));
        assert!(folder.bring(&host).is_empty());
        // Changed after the project was opened: the program sees it change, and from then
        // reads it at every look for two minutes of its own clock.
        disk.write("data/pay.csv", b"id\n2\n", (1_999_410, 0));
        folder.clock = Some((2_000_010, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n2\n"));
        // Written again within the share's second, as long as before: the disk shows nothing.
        disk.write("data/pay.csv", b"id\n3\n", (1_999_410, 0));
        folder.clock = Some((2_000_020, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n3\n"));
        // And again near the end of the two minutes, which are counted from where the
        // change was first seen and not from the last reading.
        disk.write("data/pay.csv", b"id\n4\n", (1_999_410, 0));
        folder.clock = Some((2_000_129, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n4\n"));
        // Past them it is taken as the disk shows it.
        folder.clock = Some((2_000_131, 0));
        assert!(folder.bring(&host).is_empty());
        disk.write("data/pay.csv", b"id\n5\n", (1_999_410, 0));
        folder.clock = Some((2_000_140, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n4\n"));
        // A file that comes after the first look is seen to come.
        disk.write("data/new.csv", b"a\n1\n", (1_999_500, 0));
        folder.clock = Some((2_000_200, 0));
        assert!(folder.bring(&host).is_empty());
        disk.write("data/new.csv", b"a\n2\n", (1_999_500, 0));
        folder.clock = Some((2_000_210, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/new.csv").as_deref(), Some("a\n2\n"));
    }

    #[test]
    fn a_file_there_at_the_first_look_is_young_by_the_disks_time_alone() {
        // The limit that is left, pinned: a share whose clock is far behind, and a file of it
        // written twice within one of its seconds just before the project was opened.
        let disk = OnDisk::new();
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        folder.no_time_of_change = true;
        let host = Host::new("wages");
        disk.write("data/pay.csv", b"id\n1\n", (1_999_400, 0));
        folder.clock = Some((2_000_000, 0));
        assert!(folder.bring(&host).is_empty());
        disk.write("data/pay.csv", b"id\n2\n", (1_999_400, 0));
        folder.clock = Some((2_000_001, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n1\n"));
        // A file dated far ahead of the clock is not read at every look for as long as it is
        // ahead: it is read once, and again when the disk shows it changed.
        disk.write("data/ahead.csv", b"a\n1\n", (2_900_000, 0));
        folder.forget();
        let host = Host::new("wages");
        assert!(folder.bring(&host).is_empty());
        disk.write("data/ahead.csv", b"a\n2\n", (2_900_000, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(
            held_text(&host, "data/ahead.csv").as_deref(),
            Some("a\n1\n")
        );
        disk.write("data/ahead.csv", b"a\n3\n", (2_900_001, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(
            held_text(&host, "data/ahead.csv").as_deref(),
            Some("a\n3\n")
        );
    }

    #[test]
    fn nothing_is_kept_but_what_a_run_wrote_and_nobody_has_kept_or_let_go() {
        let disk = OnDisk::new();
        disk.write("data/pay.csv", b"id\n1\n", (1_000_000, 0));
        let (mut folder, host) = after_a_run(&disk, &[("output/a.svg", b"<svg a/>")]);
        // A file read from the disk, changed there since: the reader's newer file stands.
        fs::write(disk.at("data/pay.csv"), b"the reader's newer rows").unwrap();
        // A text the page put in, and the project's own file as the host holds it.
        assert!(host.add_file("scripts/typed.zeff", b"print(1)\n"));
        folder.put_by_page("scripts/typed.zeff");
        let (written, left) = folder.keep(
            &host,
            &paths(&[
                "data/pay.csv",
                "scripts/typed.zeff",
                MANIFEST,
                "nowhere.svg",
            ]),
        );
        assert!(written.is_empty());
        assert_eq!(
            whys(&left),
            [
                ("data/pay.csv", "nothing-to-keep"),
                ("scripts/typed.zeff", "nothing-to-keep"),
                (MANIFEST, "nothing-to-keep"),
                ("nowhere.svg", "nothing-to-keep"),
            ]
        );
        assert_eq!(
            left[0].said,
            "no run wrote a file of that path that is still to be kept"
        );
        assert_eq!(
            fs::read(disk.at("data/pay.csv")).unwrap(),
            b"the reader's newer rows"
        );
        assert!(!disk.at("scripts").exists());
        assert_eq!(
            fs::read(disk.at(MANIFEST)).unwrap(),
            MANIFEST_TEXT.as_bytes()
        );
        // The run's file is kept once. Kept, it is the reader's: changed by the reader, it is
        // not written over at a second asking.
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg"]));
        assert_eq!(written, ["output/a.svg"]);
        assert!(left.is_empty(), "{left:?}");
        fs::write(disk.at("output/a.svg"), b"edited by the reader").unwrap();
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg"]));
        assert!(written.is_empty());
        assert_eq!(whys(&left), [("output/a.svg", "nothing-to-keep")]);
        assert_eq!(
            fs::read(disk.at("output/a.svg")).unwrap(),
            b"edited by the reader"
        );
        // A file a run wrote is not kept once the next run has begun.
        assert!(host.add_file("output/b.svg", b"<svg b/>"));
        folder.ran(&paths(&["output/b.svg"]));
        folder.run_begins(&host, false);
        let (written, left) = folder.keep(&host, &paths(&["output/b.svg"]));
        assert!(written.is_empty());
        assert_eq!(whys(&left), [("output/b.svg", "nothing-to-keep")]);
        assert_eq!(names_in(&disk.at("output")), ["a.svg"]);
    }

    #[test]
    fn a_run_s_file_that_could_not_be_kept_can_be_kept_at_another_asking() {
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        fs::create_dir(disk.at("output/a.svg")).unwrap();
        let (mut folder, host) = after_a_run(&disk, &[("output/a.svg", b"<svg a/>")]);
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg"]));
        assert!(written.is_empty());
        assert_eq!(whys(&left), [("output/a.svg", "in-the-way")]);
        fs::remove_dir(disk.at("output/a.svg")).unwrap();
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg"]));
        assert_eq!(written, ["output/a.svg"]);
        assert!(left.is_empty(), "{left:?}");
        assert_eq!(fs::read(disk.at("output/a.svg")).unwrap(), b"<svg a/>");
    }

    #[test]
    fn a_path_that_is_never_written_is_told_by_what_it_is_called() {
        let disk = OnDisk::new();
        fs::create_dir_all(disk.at(".zeff/cache")).unwrap();
        fs::create_dir(disk.at(".zemp")).unwrap();
        fs::create_dir(disk.at(".git")).unwrap();
        fs::create_dir(disk.at("output")).unwrap();
        std::os::unix::fs::symlink(disk.at(".git"), disk.at("output/hooks")).unwrap();
        std::os::unix::fs::symlink(disk.at(".zeff"), disk.at("output/engine")).unwrap();
        std::os::unix::fs::symlink("..", disk.at("data/up")).unwrap();
        let wrote: [(&str, &[u8]); 12] = [
            (".zeff/cache/kept.bin", b"x"),
            (".ZEFF/session.zeff", b"x"),
            // Spelt with a ligature, which a Mac's disk takes for the two letters.
            (".ze\u{fb00}/cache/kept.bin", b"x"),
            (".zemp/views.json", b"x"),
            (".Zemp/views.json", b"x"),
            (".git/hooks/pre-commit", b"x"),
            ("output/.GIT/config", b"x"),
            ("output/.figure.svg.zemp-saving", b"x"),
            ("output/.figure.svg.zemp-keeping", b"x"),
            // Through a link: into a repository, into the engine's own folder, and back to
            // the project's folder and from there into the engine's own.
            ("output/hooks/pre-commit", b"x"),
            ("output/engine/kept.bin", b"x"),
            ("data/up/.zeff/kept.bin", b"x"),
        ];
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        // The look tells the links that are not followed.
        assert_eq!(
            whys(&folder.bring(&host)),
            [
                ("data/up", "link-back"),
                ("output/engine", "engines-own"),
                ("output/hooks", "gits-own")
            ]
        );
        let mut asked = Vec::new();
        for (path, bytes) in wrote {
            // The host itself refuses some of these; the program is told all of them.
            host.add_file(path, bytes);
            asked.push(path.to_string());
        }
        folder.ran(&asked);
        asked.extend(paths(&["../outside.txt", "", ".", "/"]));
        let (written, left) = folder.keep(&host, &asked);
        assert!(written.is_empty(), "{written:?}");
        let told = whys(&left);
        let expected = [
            (".zeff/cache/kept.bin", "engines-own"),
            (".ZEFF/session.zeff", "engines-own"),
            (".ze\u{fb00}/cache/kept.bin", "engines-own"),
            (".zemp/views.json", "apps-own"),
            (".Zemp/views.json", "apps-own"),
            (".git/hooks/pre-commit", "gits-own"),
            ("output/.GIT/config", "gits-own"),
            ("output/.figure.svg.zemp-saving", "apps-own"),
            ("output/.figure.svg.zemp-keeping", "apps-own"),
        ];
        assert_eq!(&told[..9], &expected[..]);
        // What the host would not hold was never there to be kept; what it held is refused
        // for where the link leads.
        for (path, why) in &told[9..12] {
            let through = match *path {
                "output/hooks/pre-commit" => "gits-own",
                "output/engine/kept.bin" => "engines-own",
                _ => "link-back",
            };
            assert!(
                *why == through || *why == "nothing-to-keep",
                "{path}: {why}"
            );
        }
        assert_eq!(
            &told[12..],
            [
                ("../outside.txt", "link-out"),
                ("", "bad-name"),
                (".", "bad-name"),
                ("/", "bad-name"),
            ]
        );
        assert_eq!(names_in(&disk.at(".zeff/cache")), Vec::<String>::new());
        assert_eq!(names_in(&disk.at(".zeff")), ["cache"]);
        assert_eq!(names_in(&disk.at(".zemp")), Vec::<String>::new());
        assert_eq!(names_in(&disk.at(".git")), Vec::<String>::new());
        assert_eq!(names_in(&disk.at("output")), ["engine", "hooks"]);
    }

    #[test]
    fn a_folder_on_the_way_is_held_to_the_project_whatever_led_to_it() {
        // The writer itself, asked for paths the host need not hold: a link to a repository,
        // to the engine's own folder, back to the project's folder, and one link after another.
        let disk = OnDisk::new();
        fs::create_dir_all(disk.at(".zeff/cache")).unwrap();
        fs::create_dir(disk.at(".git")).unwrap();
        fs::create_dir_all(disk.at("output/deep")).unwrap();
        fs::create_dir(disk.at("figures")).unwrap();
        std::os::unix::fs::symlink(disk.at(".git"), disk.at("output/hooks")).unwrap();
        std::os::unix::fs::symlink(disk.at(".zeff"), disk.at("output/engine")).unwrap();
        std::os::unix::fs::symlink("..", disk.at("data/up")).unwrap();
        std::os::unix::fs::symlink(disk.at("figures"), disk.at("output/figs")).unwrap();
        std::os::unix::fs::symlink(disk.at("output/deep"), disk.at("figures/deep")).unwrap();
        let folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let why = |path: &str| {
            folder
                .write_whole(path, b"x")
                .map(|_| ())
                .map_err(|left| left.why)
        };
        assert_eq!(why("output/hooks/pre-commit"), Err("gits-own"));
        assert_eq!(why("output/engine/kept.bin"), Err("engines-own"));
        assert_eq!(why("output/engine/cache/kept.bin"), Err("engines-own"));
        assert_eq!(why("data/up/.zeff/kept.bin"), Err("link-back"));
        assert_eq!(why("data/up/top.svg"), Err("link-back"));
        assert_eq!(why("output/figs/deep/a.svg"), Err("link-after-link"));
        // One link to a folder inside the project is passed, as a look passes it.
        assert_eq!(why("output/figs/a.svg"), Ok(()));
        assert_eq!(names_in(&disk.at("figures")), ["a.svg", "deep"]);
        assert_eq!(names_in(&disk.at(".zeff")), ["cache"]);
        assert_eq!(names_in(&disk.at(".zeff/cache")), Vec::<String>::new());
        assert_eq!(names_in(&disk.at(".git")), Vec::<String>::new());
        assert_eq!(names_in(&disk.at("output/deep")), Vec::<String>::new());
        assert_eq!(
            names_in(&disk.0),
            [".git", ".zeff", "data", "figures", "output", MANIFEST]
        );
    }

    #[test]
    fn a_folder_that_is_no_longer_where_it_was_opened_is_not_read_and_not_written() {
        let disk = OnDisk::new();
        disk.write("data/pay.csv", b"id\n1\n", (1_000_000, 0));
        let (mut folder, host) = after_a_run(
            &disk,
            &[("top.svg", b"<svg t/>"), ("output/a.svg", b"<svg a/>")],
        );
        let both = paths(&["top.svg", "output/a.svg"]);
        // Moved away, and another folder put where it lay.
        let away = disk.0.with_extension("away");
        fs::rename(&disk.0, &away).unwrap();
        fs::create_dir(&disk.0).unwrap();
        fs::write(disk.at("data.csv"), b"another project's").unwrap();
        let (written, left) = folder.keep(&host, &both);
        assert!(written.is_empty());
        assert_eq!(
            whys(&left),
            [
                ("top.svg", "folder-moved"),
                ("output/a.svg", "folder-moved")
            ]
        );
        assert_eq!(names_in(&disk.0), ["data.csv"]);
        let left = folder.bring(&host);
        assert_eq!(whys(&left), [("", "folder-moved")]);
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n1\n"));
        assert_eq!(held_text(&host, "data.csv"), None);
        // A link left where it lay, to the folder itself where it lies now: the same.
        fs::remove_file(disk.at("data.csv")).unwrap();
        fs::remove_dir(&disk.0).unwrap();
        std::os::unix::fs::symlink(&away, &disk.0).unwrap();
        let (written, left) = folder.keep(&host, &both);
        assert!(written.is_empty());
        assert_eq!(left.len(), 2);
        assert_eq!(whys(&folder.bring(&host)), [("", "folder-moved")]);
        assert_eq!(names_in(&away), ["data", MANIFEST]);
        // Nothing there at all.
        fs::remove_file(&disk.0).unwrap();
        assert_eq!(whys(&folder.bring(&host)), [("", "folder-moved")]);
        assert_eq!(folder.keep(&host, &both).0, Vec::<String>::new());
        // Back where it was, it is the project again, and the run's files are kept.
        fs::rename(&away, &disk.0).unwrap();
        assert!(folder.bring(&host).is_empty());
        let (written, left) = folder.keep(&host, &both);
        assert_eq!(written, both);
        assert!(left.is_empty(), "{left:?}");
        assert_eq!(names_in(&disk.0), ["data", "output", "top.svg", MANIFEST]);
    }

    #[test]
    fn a_name_the_disk_takes_for_another_s_is_not_written_over() {
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        fs::create_dir(disk.at("figures")).unwrap();
        fs::write(disk.at("figures/real.svg"), b"the reader's own").unwrap();
        // Each pair: the name the reader's file has, and the name a run wrote under. Where
        // the disk takes the two for one name, the reader's file is not replaced.
        let pairs = [
            ("Figure.svg", "figure.svg"),
            ("Ma\u{df}.svg", "MASS.svg"),
            (
                "\u{39f}\u{394}\u{39f}\u{3a3}.svg",
                "\u{3bf}\u{3b4}\u{3bf}\u{3c2}.svg",
            ),
            // A capital with its accent as one character, and a small letter with the accent
            // as a character of its own.
            ("\u{c9}t\u{e9}.svg", "e\u{301}te\u{301}.svg"),
        ];
        let mut folds = 0;
        for (theirs, ours) in pairs {
            fs::write(disk.at("output").join(theirs), b"the reader's own").unwrap();
            let one_name = disk.at("output").join(ours).exists();
            let path = format!("output/{ours}");
            let (mut folder, host) = after_a_run(&disk, &[(&path, b"a run's")]);
            let (written, left) = folder.keep(&host, std::slice::from_ref(&path));
            if one_name {
                folds += 1;
                assert!(written.is_empty(), "{theirs} and {ours}");
                assert_eq!(whys(&left), [(path.as_str(), "other-spelling")]);
                assert_eq!(
                    left[0].said,
                    format!(
                        "a file is there whose name is spelt with other capitals, `{theirs}`, and it is not replaced"
                    )
                );
                assert_eq!(names_in(&disk.at("output")), [theirs]);
            } else {
                assert_eq!(written, [path.as_str()], "{theirs} and {ours}");
            }
            assert_eq!(
                fs::read(disk.at("output").join(theirs)).unwrap(),
                b"the reader's own"
            );
            fs::remove_dir_all(disk.at("output")).unwrap();
            fs::create_dir(disk.at("output")).unwrap();
        }
        // A Mac's own disk, as it is made unless asked otherwise, takes each pair for one.
        if disk.at("DATA").exists() {
            assert_eq!(folds, pairs.len());
        }
        // The two ways an accent is written are one name to a reader: the file is written,
        // and keeps the name the folder has for it.
        let theirs = "\u{e9}t\u{e9}.svg";
        let ours = "output/e\u{301}te\u{301}.svg";
        fs::write(disk.at("output").join(theirs), b"an older figure").unwrap();
        if disk.at(ours).exists() {
            let (mut folder, host) = after_a_run(&disk, &[(ours, b"a run's")]);
            let (written, left) = folder.keep(&host, &paths(&[ours]));
            assert_eq!(written, [ours], "{left:?}");
            assert_eq!(
                fs::read(disk.at("output").join(theirs)).unwrap(),
                b"a run's"
            );
            assert_eq!(names_in(&disk.at("output")).len(), 1);
        }
        // A link under a name spelt with other capitals is not written through.
        fs::remove_dir_all(disk.at("output")).unwrap();
        fs::create_dir(disk.at("output")).unwrap();
        std::os::unix::fs::symlink(disk.at("figures/real.svg"), disk.at("output/Linked.svg"))
            .unwrap();
        if disk.at("output/linked.svg").exists() {
            let (mut folder, host) = after_a_run(&disk, &[("output/linked.svg", b"a run's")]);
            let (written, left) = folder.keep(&host, &paths(&["output/linked.svg"]));
            assert!(written.is_empty());
            assert_eq!(whys(&left), [("output/linked.svg", "other-spelling")]);
            assert_eq!(
                fs::read(disk.at("figures/real.svg")).unwrap(),
                b"the reader's own"
            );
        }
        // Spelt as the link is, it is written through, and the link stays a link.
        let (mut folder, host) = after_a_run(&disk, &[("output/Linked.svg", b"a run's")]);
        let (written, left) = folder.keep(&host, &paths(&["output/Linked.svg"]));
        assert_eq!(written, ["output/Linked.svg"], "{left:?}");
        assert_eq!(fs::read(disk.at("figures/real.svg")).unwrap(), b"a run's");
        assert!(
            fs::symlink_metadata(disk.at("output/Linked.svg"))
                .unwrap()
                .file_type()
                .is_symlink()
        );
    }

    #[test]
    fn where_the_folder_cannot_be_listed_a_file_that_is_there_is_not_replaced() {
        use std::os::unix::fs::PermissionsExt;
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        fs::write(disk.at("output/a.svg"), b"an older figure").unwrap();
        let (mut folder, host) = after_a_run(
            &disk,
            &[
                ("output/a.svg", b"<svg a/>"),
                ("output/new.svg", b"<svg n/>"),
            ],
        );
        // May be written into and passed through, and not listed.
        fs::set_permissions(disk.at("output"), fs::Permissions::from_mode(0o300)).unwrap();
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg", "output/new.svg"]));
        fs::set_permissions(disk.at("output"), fs::Permissions::from_mode(0o755)).unwrap();
        // How the name of the file there is spelt cannot be seen, so it is left; a file that
        // is not there yet has no other spelling.
        assert_eq!(written, ["output/new.svg"]);
        assert_eq!(whys(&left), [("output/a.svg", "unwritten")]);
        assert!(left[0].said.starts_with(
            "a file is there, and its folder could not be listed to see how its name is spelt: "
        ));
        assert_eq!(
            fs::read(disk.at("output/a.svg")).unwrap(),
            b"an older figure"
        );
        assert_eq!(names_in(&disk.at("output")), ["a.svg", "new.svg"]);
    }

    /// The careful writer by its steps: what `fill`, `safe` and `still` see when each is
    /// called, and what is left where one of them fails.
    #[test]
    fn a_file_is_written_beside_its_place_made_safe_and_only_then_given_its_name() {
        use std::cell::RefCell;
        use std::os::unix::fs::PermissionsExt;
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        fs::write(disk.at("output/a.svg"), b"an older figure").unwrap();
        fs::set_permissions(disk.at("output/a.svg"), fs::Permissions::from_mode(0o640)).unwrap();
        let folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let beside = disk.at("output").join(keeping_name("a.svg"));
        let older = || fs::read(disk.at("output/a.svg")).unwrap();
        let steps: RefCell<Vec<&str>> = RefCell::new(Vec::new());
        let done = folder.write_with(
            "output/a.svg",
            &Steps {
                fill: &|file| {
                    steps.borrow_mut().push("fill");
                    // Beside its place, empty, with the rights of the file it will replace
                    // before its first byte; and the older file as it was.
                    let about = fs::metadata(&beside)?;
                    assert_eq!(about.len(), 0);
                    assert_eq!(about.permissions().mode() & 0o7777, 0o640);
                    assert_eq!(older(), b"an older figure");
                    file.write_all(b"<svg new/>")
                },
                safe: &|file| {
                    steps.borrow_mut().push("safe");
                    // All of it is in the file beside, which has not been named yet.
                    assert_eq!(fs::read(&beside)?, b"<svg new/>");
                    assert_eq!(older(), b"an older figure");
                    file.sync_all()
                },
                still: &|| {
                    steps.borrow_mut().push("still");
                    assert_eq!(older(), b"an older figure");
                    true
                },
                name: &|from, to| {
                    steps.borrow_mut().push("name");
                    // From beside the place to the place, each by the folder's one true
                    // path, and the older file there until now.
                    let output = fs::canonicalize(disk.at("output"))?;
                    assert_eq!(from, output.join(keeping_name("a.svg")));
                    assert_eq!(to, output.join("a.svg"));
                    assert_eq!(older(), b"an older figure");
                    name_it(from, to)
                },
            },
        );
        assert!(matches!(done, Ok(Some(_))), "{done:?}");
        assert_eq!(*steps.borrow(), ["fill", "safe", "still", "name"]);
        assert_eq!(older(), b"<svg new/>");
        assert_eq!(
            fs::metadata(disk.at("output/a.svg"))
                .unwrap()
                .permissions()
                .mode()
                & 0o7777,
            0o640
        );
        assert_eq!(names_in(&disk.at("output")), ["a.svg"]);

        // A writing cut short, at each step: the older file is as it was, with nothing beside.
        let failing = |fill: &dyn Fn(&mut File) -> io::Result<()>,
                       safe: &dyn Fn(&File) -> io::Result<()>,
                       still: &dyn Fn() -> bool| {
            let done = folder.write_with(
                "output/a.svg",
                &Steps {
                    fill,
                    safe,
                    still,
                    name: &name_it,
                },
            );
            assert_eq!(older(), b"<svg new/>");
            assert_eq!(names_in(&disk.at("output")), ["a.svg"]);
            done.map(|_| ()).map_err(|left| (left.why, left.said))
        };
        let whole = |file: &mut File| file.write_all(b"<svg newer/>");
        let safe = |file: &File| file.sync_all();
        let half = |file: &mut File| {
            file.write_all(b"<svg ne")?;
            Err(io::Error::from_raw_os_error(libc::ENOSPC))
        };
        let (why, said) = failing(&half, &safe, &|| true).unwrap_err();
        assert_eq!(why, "unwritten");
        assert!(said.starts_with("it could not be written: "), "{said}");
        // A disk that refuses the full flush as a thing it cannot do (a WebDAV share says
        // "inappropriate ioctl for device") is asked for the plain one, and the file is
        // kept whole.
        let plainly = std::cell::Cell::new(0);
        let named = std::cell::Cell::new(0);
        let done = folder.write_with(
            "output/a.svg",
            &Steps {
                fill: &|file| file.write_all(b"<svg on a share/>"),
                safe: &|file| {
                    // All of it is in the file beside, and the older file is as it was.
                    assert_eq!(older(), b"<svg new/>");
                    flush::safe_by(
                        file,
                        |_| Err(io::Error::from_raw_os_error(libc::ENOTTY)),
                        |file| {
                            plainly.set(plainly.get() + 1);
                            flush::plain(file)
                        },
                    )
                },
                still: &|| true,
                // Such a share will not name a file that is still held open either, and
                // says "resource busy": the file is let go and named once more.
                name: &|from, to| {
                    named.set(named.get() + 1);
                    if named.get() == 1 {
                        return Err(io::Error::from_raw_os_error(libc::EBUSY));
                    }
                    name_it(from, to)
                },
            },
        );
        // It is kept, and held as the file the folder has: the program knows it again by
        // the disk's numbers for it.
        assert!(matches!(done, Ok(Some(_))), "{done:?}");
        assert_eq!(plainly.get(), 1);
        assert_eq!(named.get(), 2);
        assert_eq!(older(), b"<svg on a share/>");
        assert_eq!(names_in(&disk.at("output")), ["a.svg"]);
        assert!(folder.write_whole("output/a.svg", b"<svg new/>").is_ok());
        // A naming refused both times refuses the file, with the words of the second; the
        // older file is as it was, with nothing beside it.
        let twice = std::cell::Cell::new(0);
        let done = folder.write_with(
            "output/a.svg",
            &Steps {
                fill: &|file| file.write_all(b"<svg never/>"),
                safe: &safe,
                still: &|| true,
                name: &|_, _| {
                    twice.set(twice.get() + 1);
                    Err(io::Error::from_raw_os_error(if twice.get() == 1 {
                        libc::EBUSY
                    } else {
                        libc::EACCES
                    }))
                },
            },
        );
        let left = done.unwrap_err();
        assert_eq!(twice.get(), 2);
        assert_eq!(left.why, "unwritten");
        assert!(left.said.contains("Permission denied"), "{}", left.said);
        assert_eq!(older(), b"<svg new/>");
        assert_eq!(names_in(&disk.at("output")), ["a.svg"]);
        // Where the plain flush fails there, the file is refused with the plain flush's word.
        let plain_fails = |file: &File| {
            flush::safe_by(
                file,
                |_| Err(io::Error::from_raw_os_error(libc::ENOTTY)),
                |_| Err(io::Error::from_raw_os_error(libc::EIO)),
            )
        };
        let (why, said) = failing(&whole, &plain_fails, &|| true).unwrap_err();
        assert_eq!(why, "unwritten");
        assert!(said.contains("Input/output error"), "{said}");
        // A disk that cannot be told to keep a file safely by either flush, by each word it
        // says so in; and a failure that says something else.
        for code in [
            libc::ENOTTY,
            libc::ENOTSUP,
            libc::EOPNOTSUPP,
            libc::EINVAL,
            libc::ENODEV,
        ] {
            let refuses = |_: &File| Err(io::Error::from_raw_os_error(code));
            let (why, said) = failing(&whole, &refuses, &|| true).unwrap_err();
            assert_eq!(why, "no-safe-writing", "{code}");
            assert!(
                said.starts_with(
                    "this disk cannot be told to keep a file safely, so nothing is written to it: "
                ),
                "{said}"
            );
        }
        for code in [libc::EACCES, libc::ENOSPC, libc::EIO] {
            let fails = |_: &File| Err(io::Error::from_raw_os_error(code));
            assert_eq!(
                failing(&whole, &fails, &|| true).unwrap_err().0,
                "unwritten",
                "{code}"
            );
        }
        // The last word before the naming.
        assert_eq!(failing(&whole, &safe, &|| false).unwrap_err().0, "link-out");
        // A leftover under the name beside it, even a link, is taken away and never written
        // through.
        fs::write(disk.at("figure-elsewhere.svg"), b"not to be touched").unwrap();
        std::os::unix::fs::symlink(disk.at("figure-elsewhere.svg"), &beside).unwrap();
        assert!(folder.write_whole("output/a.svg", b"<svg last/>").is_ok());
        assert_eq!(older(), b"<svg last/>");
        assert_eq!(
            fs::read(disk.at("figure-elsewhere.svg")).unwrap(),
            b"not to be touched"
        );
        assert_eq!(names_in(&disk.at("output")), ["a.svg"]);
    }

    #[test]
    fn a_folder_moved_under_the_writing_gets_no_file_and_neither_does_what_took_its_place() {
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        fs::create_dir(disk.at("other")).unwrap();
        fs::write(disk.at("output/a.svg"), b"an older figure").unwrap();
        let folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let done = folder.write_with(
            "output/a.svg",
            &Steps {
                // While the bytes are written, the folder is moved and a link to another
                // folder of the project is put where it lay.
                fill: &|file| {
                    fs::rename(disk.at("output"), disk.at("moved"))?;
                    std::os::unix::fs::symlink(disk.at("other"), disk.at("output"))?;
                    file.write_all(b"<svg new/>")
                },
                safe: &|file| file.sync_all(),
                still: &|| true,
                name: &name_it,
            },
        );
        assert_eq!(done.map(|_| ()).map_err(|left| left.why), Err("link-out"));
        assert_eq!(names_in(&disk.at("other")), Vec::<String>::new());
        assert_eq!(
            fs::read(disk.at("moved/a.svg")).unwrap(),
            b"an older figure"
        );
        // What is left, pinned: the file beside it lies in the folder that was moved, where a
        // look tells it as left half written once it has lain for a minute.
        assert_eq!(
            names_in(&disk.at("moved")),
            [keeping_name("a.svg"), "a.svg".to_string()]
        );
    }

    #[test]
    fn a_file_that_may_not_be_replaced_is_left_as_it_is_with_nothing_beside_it() {
        // The naming itself fails: the file may be written, and may not be deleted, which a
        // file put in its place would do. (A rule of the Mac's own, set and taken away again
        // by its `chmod`.)
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        fs::write(disk.at("output/a.svg"), b"an older figure").unwrap();
        let ruled = |how: &[&str]| {
            std::process::Command::new("/bin/chmod")
                .args(how)
                .arg(disk.at("output"))
                .status()
                .is_ok_and(|status| status.success())
        };
        if !ruled(&["+a", "everyone deny delete_child"]) {
            return;
        }
        let (mut folder, host) = after_a_run(&disk, &[("output/a.svg", b"<svg a/>")]);
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg"]));
        let names = names_in(&disk.at("output"));
        assert!(ruled(&["-N"]));
        assert!(written.is_empty());
        assert_eq!(whys(&left), [("output/a.svg", "unwritten")]);
        assert_eq!(
            fs::read(disk.at("output/a.svg")).unwrap(),
            b"an older figure"
        );
        // The file beside it could not be deleted either, under that rule: it is left, and
        // is told at a later look. Without the rule the next keeping takes it away.
        assert!(names.len() <= 2, "{names:?}");
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg"]));
        assert_eq!(written, ["output/a.svg"], "{left:?}");
        assert_eq!(names_in(&disk.at("output")), ["a.svg"]);
    }

    #[test]
    fn a_file_is_read_only_as_the_look_saw_it_and_through_no_link() {
        let disk = OnDisk::new();
        let root = fs::canonicalize(&disk.0).unwrap();
        fs::create_dir(disk.at("elsewhere")).unwrap();
        fs::write(disk.at("elsewhere/pay.csv"), b"another file").unwrap();
        let fresh = |bytes: &[u8]| {
            let _ = fs::remove_dir_all(root.join("data"));
            let _ = fs::remove_file(root.join("data"));
            fs::create_dir(root.join("data")).unwrap();
            fs::write(root.join("data/pay.csv"), bytes).unwrap();
            Stamp::of(&fs::metadata(root.join("data/pay.csv")).unwrap())
        };
        let read = |seen: &Stamp| match read_whole(&root.join("data/pay.csv"), seen) {
            Ok((bytes, _)) => Ok(bytes),
            Err(NotRead::Changing) => Err("changing"),
            Err(NotRead::Failed(_)) => Err("failed"),
        };
        let seen = fresh(b"id\n1\n");
        assert_eq!(read(&seen), Ok(b"id\n1\n".to_vec()));
        // Since the look: a link put in its place, to a file of the project and to one
        // outside it.
        fs::remove_file(root.join("data/pay.csv")).unwrap();
        std::os::unix::fs::symlink(root.join("elsewhere/pay.csv"), root.join("data/pay.csv"))
            .unwrap();
        assert_eq!(read(&seen), Err("changing"));
        // Another file in its place, as long and as old.
        let seen = fresh(b"id\n1\n");
        fs::remove_file(root.join("data/pay.csv")).unwrap();
        fs::write(root.join("data/pay.csv"), b"id\n9\n").unwrap();
        let other = Stamp::of(&fs::metadata(root.join("data/pay.csv")).unwrap());
        if other.number != seen.number {
            assert_eq!(read(&seen), Err("changing"));
        }
        // The same file, longer now: it was counted as it was.
        let seen = fresh(b"id\n1\n");
        fs::write(root.join("data/pay.csv"), b"id\n1\n2\n3\n").unwrap();
        assert_eq!(read(&seen), Err("changing"));
        // A folder in its place; and a pipe, which is not waited on.
        let seen = fresh(b"id\n1\n");
        fs::remove_file(root.join("data/pay.csv")).unwrap();
        fs::create_dir(root.join("data/pay.csv")).unwrap();
        assert_eq!(read(&seen), Err("changing"));
        let seen = fresh(b"id\n1\n");
        fs::remove_file(root.join("data/pay.csv")).unwrap();
        let piped = std::process::Command::new("/usr/bin/mkfifo")
            .arg(root.join("data/pay.csv"))
            .status()
            .is_ok_and(|status| status.success());
        if piped {
            assert_eq!(read(&seen), Err("changing"));
        }
        // The folder it lies in swapped for a link to another folder, which holds a file of
        // the same name: no link anywhere on the path is followed.
        let seen = fresh(b"id\n1\n");
        fs::rename(root.join("data"), root.join("data-moved")).unwrap();
        std::os::unix::fs::symlink(root.join("elsewhere"), root.join("data")).unwrap();
        assert_eq!(read(&seen), Err("changing"));
        // And for a link to where the folder itself lies now: the very file the look saw, as
        // long and as old, and still not read through a link. (Only a Mac can be asked that
        // of a whole path.)
        fs::remove_file(root.join("data")).unwrap();
        std::os::unix::fs::symlink(root.join("data-moved"), root.join("data")).unwrap();
        if cfg!(target_os = "macos") {
            assert_eq!(read(&seen), Err("changing"));
        }
        fs::remove_file(root.join("data")).unwrap();
        fs::rename(root.join("data-moved"), root.join("data")).unwrap();
        assert_eq!(read(&seen), Ok(b"id\n1\n".to_vec()));
    }

    #[test]
    fn a_file_being_kept_this_moment_is_passed_by_and_one_left_behind_is_told() {
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        let name = keeping_name("figure.svg");
        fs::write(disk.at("output").join(&name), b"half a figure").unwrap();
        disk.write(&format!("output/{name}"), b"half a figure", (1_000_000, 0));
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        // Written thirty seconds ago: another program of the window may be at it.
        folder.clock = Some((1_000_030, 0));
        assert!(folder.bring(&host).is_empty());
        assert_eq!(host.file(&format!("output/{name}")), None);
        // A minute after its last writing it was left behind, and is told; never held.
        folder.clock = Some((1_000_060, 0));
        let left = folder.bring(&host);
        assert_eq!(
            whys(&left),
            [(format!("output/{name}").as_str(), "left-half-written")]
        );
        assert_eq!(host.file(&format!("output/{name}")), None);
    }

    #[test]
    fn a_projects_file_too_large_to_be_one_is_not_read() {
        let disk = OnDisk::new();
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        assert!(folder.bring(&host).is_empty());
        assert!(held_text(&host, MANIFEST).is_some_and(|text| text.starts_with(MANIFEST_TEXT)));
        let large = vec![b'#'; usize::try_from(MANIFEST_MOST).unwrap() + 1];
        fs::write(disk.at(MANIFEST), &large).unwrap();
        let left = folder.bring(&host);
        assert_eq!(whys(&left), [(MANIFEST, "too-large")]);
        assert_eq!(
            left[0].said,
            "it is 1.0 MB, and a project's file of more than 1.0 MB is not read"
        );
        // The engine is given a project's file it cannot read, and says so in its own words.
        assert_eq!(held_text(&host, MANIFEST).as_deref(), Some(""));
        // At the size itself it is read.
        fs::write(disk.at(MANIFEST), &large[1..]).unwrap();
        assert!(folder.bring(&host).is_empty());
        assert_eq!(
            host.file(MANIFEST).map(|bytes| bytes.len()),
            Some(large.len() - 1)
        );
    }

    #[test]
    fn what_a_run_wrote_stays_to_be_kept_when_its_folder_is_taken_from_the_disk() {
        let disk = OnDisk::new();
        fs::create_dir(disk.at("output")).unwrap();
        fs::write(disk.at("output/older.svg"), b"an older figure").unwrap();
        let (mut folder, host) = after_a_run(&disk, &[("output/a.svg", b"<svg a/>")]);
        fs::remove_dir_all(disk.at("output")).unwrap();
        assert!(folder.bring(&host).is_empty());
        // The disk's own file of that folder is gone for the engine; the run's is not.
        assert_eq!(held_text(&host, "output/older.svg"), None);
        assert_eq!(
            held_text(&host, "output/a.svg").as_deref(),
            Some("<svg a/>")
        );
        let (written, left) = folder.keep(&host, &paths(&["output/a.svg"]));
        assert_eq!(written, ["output/a.svg"], "{left:?}");
        assert_eq!(names_in(&disk.at("output")), ["a.svg"]);
        // Let go at the next run with its folder gone again, the folder is gone for the
        // engine too.
        assert!(host.add_file("output/b.svg", b"<svg b/>"));
        folder.ran(&paths(&["output/b.svg"]));
        fs::remove_dir_all(disk.at("output")).unwrap();
        assert!(folder.bring(&host).is_empty());
        folder.run_begins(&host, false);
        assert!(folder.bring(&host).is_empty());
        assert_eq!(held_text(&host, "output/b.svg"), None);
        assert_eq!(held_text(&host, "output/a.svg"), None);
    }

    #[test]
    fn what_is_not_the_projects_is_not_held_and_a_folder_that_cannot_be_listed_keeps_what_was_held()
    {
        use std::os::unix::fs::PermissionsExt;
        let disk = OnDisk::new();
        disk.write("data/pay.csv", b"id\n1\n", (1_000_000, 0));
        for folder in [".ZEFF/cache", ".Zemp", "data/.GIT", ".git"] {
            fs::create_dir_all(disk.at(folder)).unwrap();
            fs::write(disk.at(folder).join("kept.bin"), b"not the project's").unwrap();
        }
        fs::write(disk.at("data/.DS_Store"), b"the Finder's").unwrap();
        fs::write(disk.at("data/.pay.csv.zemp-saving"), b"half a save").unwrap();
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        assert!(folder.bring(&host).is_empty());
        for path in [
            ".ZEFF/cache/kept.bin",
            ".zeff/cache/kept.bin",
            ".Zemp/kept.bin",
            ".git/kept.bin",
            "data/.GIT/kept.bin",
            "data/.DS_Store",
            "data/.pay.csv.zemp-saving",
        ] {
            assert_eq!(host.file(path), None, "{path}");
        }
        // The folder may not be listed any more: what was read of it stands, and it is told.
        fs::set_permissions(disk.at("data"), fs::Permissions::from_mode(0o000)).unwrap();
        let left = folder.bring(&host);
        fs::set_permissions(disk.at("data"), fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(whys(&left), [("data", "unreadable")]);
        assert_eq!(held_text(&host, "data/pay.csv").as_deref(), Some("id\n1\n"));
        // Listed again and the file gone, it is gone for the engine.
        fs::remove_file(disk.at("data/pay.csv")).unwrap();
        assert!(folder.bring(&host).is_empty());
        assert_eq!(host.file("data/pay.csv"), None);
    }

    #[test]
    fn of_two_files_as_large_the_one_reached_through_no_link_is_held_first() {
        let disk = OnDisk::new();
        fs::create_dir(disk.at("kept")).unwrap();
        fs::write(disk.at("kept/b.bin"), vec![1u8; 100_000]).unwrap();
        fs::write(disk.at("data/z.bin"), vec![2u8; 100_000]).unwrap();
        std::os::unix::fs::symlink(disk.at("kept/b.bin"), disk.at("data/a.bin")).unwrap();
        // A computer of four mebibytes: its budget is one megabyte, and a quarter of that is
        // held of the project's files. Two of the three ways to these bytes fit; the one that
        // does not is the link, though its path sorts first.
        let mut folder = Folder::new(&disk.0, Some(4 << 20)).unwrap();
        let host = Host::new("wages");
        let left = folder.bring(&host);
        assert_eq!(folder.held_most(), 250_000);
        assert_eq!(whys(&left), [("data/a.bin", "too-large")]);
        assert_eq!(
            host.file("data/z.bin").map(|bytes| bytes.len()),
            Some(100_000)
        );
        assert_eq!(
            host.file("kept/b.bin").map(|bytes| bytes.len()),
            Some(100_000)
        );
    }

    #[test]
    fn the_budget_that_stands_is_the_projects_own_then_the_one_named_then_the_programs() {
        const PLAIN: &[u8] =
            b"[project]\nname = \"wages\"\nzeff = \"0.11.0\"\nedition = \"preview\"\n";
        const OWN: &[u8] =
            b"[project]\nname = \"wages\"\nzeff = \"0.11.0\"\nedition = \"preview\"\nmemory = \"64MB\"\n";
        let disk = OnDisk::new();
        let told = |folder: &Folder| {
            folder
                .stands()
                .map(|stands| (stands.whose, stands.megabytes, stands.said.clone()))
        };
        // The program's own: three eighths of sixteen gibibytes, and a quarter of it held.
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        assert_eq!(folder.budget(), Some(6_442_000_000));
        folder.manifest(PLAIN);
        assert_eq!(told(&folder), Some(("desktop", Some(6_442), String::new())));
        assert_eq!(folder.held_most(), 1_610_500_000);
        // One named with the project's opening stands in its place, to the byte for the
        // host, and in whole megabytes as it is told.
        folder.opened_with(Some(2_500_000));
        assert_eq!(folder.budget(), Some(2_500_000));
        folder.manifest(PLAIN);
        assert_eq!(told(&folder), Some(("desktop", Some(2), String::new())));
        assert_eq!(folder.held_most(), 625_000);
        // The project's own comes before both; the host is given the same as before, and
        // judges by the project's.
        folder.manifest(OWN);
        assert_eq!(folder.budget(), Some(2_500_000));
        assert_eq!(told(&folder), Some(("project", None, String::new())));
        assert_eq!(folder.held_most(), 16_000_000);
        // A file that is no project's: nothing stands, and the files are held as before it.
        folder.manifest(b"not a project's file");
        assert_eq!(told(&folder), None);
        assert_eq!(folder.held_most(), 625_000);
        // Opened again with none named: the program's own.
        folder.opened_with(None);
        folder.manifest(PLAIN);
        assert_eq!(told(&folder), Some(("desktop", Some(6_442), String::new())));
        // Where the computer's memory is not known and none is named, the host is given
        // none, and reckons as in a browser; one named stands there too.
        let mut unknown = Folder::new(&disk.0, None).unwrap();
        assert_eq!(unknown.budget(), None);
        unknown.manifest(PLAIN);
        assert_eq!(
            told(&unknown),
            Some((
                "browser",
                None,
                "the memory of this computer is not known".to_string()
            ))
        );
        assert_eq!(unknown.held_most(), BROWSERS_LARGEST / 4);
        unknown.opened_with(Some(8_000_000));
        unknown.manifest(PLAIN);
        assert_eq!(told(&unknown), Some(("desktop", Some(8), String::new())));
        assert_eq!(unknown.held_most(), 2_000_000);
    }

    #[test]
    fn a_folder_of_ten_thousand_files_is_looked_at_in_good_time() {
        let disk = OnDisk::new();
        for folder in 0..100 {
            fs::create_dir(disk.at(&format!("data/f{folder:03}"))).unwrap();
            for file in 0..100 {
                fs::write(
                    disk.at(&format!("data/f{folder:03}/{file:03}.csv")),
                    b"id\n1\n",
                )
                .unwrap();
            }
        }
        let mut folder = Folder::new(&disk.0, Some(16 << 30)).unwrap();
        let host = Host::new("wages");
        let began = std::time::Instant::now();
        assert!(folder.bring(&host).is_empty());
        let first = began.elapsed();
        assert_eq!(
            held_text(&host, "data/f099/099.csv").as_deref(),
            Some("id\n1\n")
        );
        // A look that finds nothing changed reads no file again; the files are young for
        // three seconds after their writing, so the clock is put past that.
        let later = folder.now();
        folder.clock = Some((later.0 + 10, later.1));
        assert!(folder.bring(&host).is_empty());
        let began = std::time::Instant::now();
        assert!(folder.bring(&host).is_empty());
        let again = began.elapsed();
        // A generous bound: a Mac of this decade takes a fraction of a second for each.
        assert!(first < Duration::from_secs(60), "{first:?}");
        assert!(again < Duration::from_secs(30), "{again:?}");
    }
}
