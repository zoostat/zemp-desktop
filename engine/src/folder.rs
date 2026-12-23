//! The project's folder on the disk, brought into the host and written back.
//!
//! Zemp Lite's host keeps a project in memory: in a browser the interface puts every file of
//! the project into it, and writes into the project what a run wrote. In the desktop app the
//! project is a folder on the disk, and a data file never passes through the window: the
//! engine program reads the folder itself. Before a project's code is run or checked, the
//! folder is looked at, and every file that has changed on the disk since it was last read is
//! read again, and every file that is gone is forgotten; after a run, each file the run wrote
//! is written into the folder. The disk is the truth: the host holds a copy of it.
//!
//! What is held, and what is not:
//!
//! - Nothing of the engine's own folder, `.zeff/`, of a `.git` folder, or of the Finder's
//!   `.DS_Store` files.
//! - A link is followed only where it stays inside the folder, and a link to a folder only
//!   once along a path and never back to a folder the path has passed through: the rules of
//!   the app's own reading of a folder.
//! - The folders themselves, also one that holds nothing: the engine writes a file only into
//!   a folder that is there (`output/` alone it makes as needed), and whether one is there
//!   is for the disk to say.
//! - The files are held smallest first, up to a share of the run's memory budget; a file that
//!   does not fit is left out, and the app is told which.
//!
//! Whatever is left out is told with the reason, in a message of the program's own
//! (`unread`); and a file a run wrote that could not be written into the folder, in another
//! (`unwritten`).

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io::{self, Write};
use std::ops::Bound;
use std::os::unix::fs::MetadataExt;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use zemp_worker::Host;

use crate::budget;

/// The engine's own folder inside a project.
const ENGINES_OWN: &str = ".zeff";
/// The project's file.
const MANIFEST: &str = "zeff.toml";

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
}

/// A file found in the folder.
#[derive(Debug)]
struct Found {
    /// Its path from the project's folder, with `/` between its parts.
    path: String,
    at: PathBuf,
    stamp: Stamp,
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
}

/// A number of bytes in words, as the engine prints sizes.
fn size(bytes: u64) -> String {
    zeff_engine::budget::size_text(bytes)
}

/// The project's folder, and what the host holds of it.
#[derive(Debug)]
pub struct Folder {
    /// The folder, by its one true path.
    root: PathBuf,
    /// The budget of a run, in megabytes, where the program sets one.
    megabytes: Option<u64>,
    /// The most the files held may come to, in bytes.
    held_most: u64,
    /// What the host holds from the disk, by path, as it was when read.
    held: BTreeMap<String, Stamp>,
    /// The folders of the disk the host knows of, by path.
    folders: BTreeSet<String>,
}

impl Folder {
    /// The folder at `root`, for a computer of `memory` bytes; where the memory is not known,
    /// the host's own budget stands, and the files held are bounded by it.
    pub fn new(root: &Path, memory: Option<u64>) -> io::Result<Folder> {
        let root = fs::canonicalize(root)?;
        if !root.is_dir() {
            return Err(io::Error::new(
                io::ErrorKind::NotADirectory,
                "it is not a folder",
            ));
        }
        let megabytes = memory.map(budget::megabytes);
        let held_most = budget::held_most(megabytes.unwrap_or(BROWSERS_LARGEST / 1_000_000));
        Ok(Folder {
            root,
            megabytes,
            held_most,
            held: BTreeMap::new(),
            folders: BTreeSet::new(),
        })
    }

    /// The host is a new one and holds nothing of the folder.
    pub fn forget(&mut self) {
        self.held.clear();
        self.folders.clear();
    }

    /// The text of a `zeff.toml` as the host is to hold it: with the budget of the desktop
    /// app, where the project sets none (see `budget`).
    pub fn manifest(&self, bytes: Vec<u8>) -> Vec<u8> {
        let Some(megabytes) = self.megabytes else {
            return bytes;
        };
        match std::str::from_utf8(&bytes)
            .ok()
            .and_then(|text| budget::with_budget(text, megabytes))
        {
            Some(with) => with.into_bytes(),
            None => bytes,
        }
    }

    /// Bring the host in step with the folder: read what is new or has changed, forget what
    /// is gone. What was left out, and why.
    pub fn bring(&mut self, host: &Host) -> Vec<Left> {
        let (mut found, folders, mut left) = self.walk();
        // A folder gone from the disk is gone for the engine, with all the host held in it.
        let gone: Vec<String> = self.folders.difference(&folders).cloned().collect();
        for folder in gone {
            self.folders.remove(&folder);
            host.remove(&folder);
        }
        // Smallest first, up to what may be held; by path among files of one size.
        found.sort_by(|a, b| (a.stamp.bytes, &a.path).cmp(&(b.stamp.bytes, &b.path)));
        let mut total: u64 = 0;
        let mut seen: Vec<&str> = Vec::new();
        for file in &found {
            let fits = total
                .checked_add(file.stamp.bytes)
                .filter(|sum| *sum <= self.held_most);
            let Some(sum) = fits else {
                left.push(Left::new(
                    &file.path,
                    "too-large",
                    format!(
                        "it is {}, and with the smaller files of the project that is more than the {} of them this app holds in memory",
                        size(file.stamp.bytes),
                        size(self.held_most)
                    ),
                ));
                continue;
            };
            if self.held.get(&file.path) == Some(&file.stamp) {
                total = sum;
                seen.push(&file.path);
                continue;
            }
            match fs::read(&file.at) {
                Ok(bytes) => {
                    let bytes = if file.path == MANIFEST {
                        self.manifest(bytes)
                    } else {
                        bytes
                    };
                    if host.add_file(&file.path, &bytes) {
                        self.held.insert(file.path.clone(), file.stamp);
                        total = sum;
                        seen.push(&file.path);
                    } else {
                        left.push(Left::new(
                            &file.path,
                            "bad-name",
                            "its path is not one the engine reads",
                        ));
                    }
                }
                Err(error) => left.push(Left::new(
                    &file.path,
                    "unreadable",
                    format!("it could not be read: {error}"),
                )),
            }
        }
        // What the host holds from the disk and the disk no longer gives.
        let gone: Vec<String> = self
            .held
            .keys()
            .filter(|path| !seen.contains(&path.as_str()))
            .cloned()
            .collect();
        for path in gone {
            self.held.remove(&path);
            if path != MANIFEST {
                host.remove(&path);
            }
        }
        // Without its `zeff.toml` a folder is no project. The host is made with one of its
        // own, and never gives its own up; so where the disk has none, the host is given one
        // that cannot be read, and the engine says so in its own words (Z0709).
        if !self.held.contains_key(MANIFEST) {
            host.add_file(MANIFEST, b"");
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
        left.sort_by(|a, b| a.path.cmp(&b.path));
        left
    }

    /// The host was told by the interface to forget a file, or a folder with all it holds:
    /// what the disk still has there is read again at the next look, since the disk is the
    /// truth.
    pub fn forgotten(&mut self, path: &str) {
        let path = path.trim_matches('/');
        let under = format!("{path}/");
        self.held
            .retain(|held, _| held != path && !held.starts_with(&under));
        self.folders
            .retain(|held| held != path && !held.starts_with(&under));
    }

    /// Every file of the folder that may be held, every folder in it, and what may not be
    /// held and why.
    fn walk(&self) -> (Vec<Found>, BTreeSet<String>, Vec<Left>) {
        let mut found = Vec::new();
        let mut folders = BTreeSet::new();
        let mut left = Vec::new();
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
            let entries = match fs::read_dir(&way.at) {
                Ok(entries) => entries,
                Err(error) => {
                    left.push(Left::new(
                        &way.path,
                        "unreadable",
                        format!("the folder could not be read: {error}"),
                    ));
                    continue;
                }
            };
            for entry in entries {
                let Ok(entry) = entry else { continue };
                let name = entry.file_name();
                let joined = |name: &str| {
                    if way.path.is_empty() {
                        name.to_string()
                    } else {
                        format!("{}/{name}", way.path)
                    }
                };
                let Some(name) = name.to_str() else {
                    left.push(Left::new(
                        &joined(&name.to_string_lossy()),
                        "bad-name",
                        "its name is not text the engine reads",
                    ));
                    continue;
                };
                let path = joined(name);
                if name == ".DS_Store" || name == ".git" || path == ENGINES_OWN || is_beside(name) {
                    continue;
                }
                let at = entry.path();
                let Ok(about) = fs::symlink_metadata(&at) else {
                    continue;
                };
                if !about.file_type().is_symlink() {
                    if about.is_dir() {
                        let mut above = way.above.clone();
                        above.push(fs::canonicalize(&at).unwrap_or_else(|_| at.clone()));
                        folders.insert(path.clone());
                        ways.push(Way {
                            at,
                            path,
                            above,
                            linked: way.linked,
                        });
                    } else if about.is_file() {
                        found.push(Found {
                            path,
                            at,
                            stamp: Stamp::of(&about),
                        });
                    }
                    continue;
                }
                // A link: followed only where it stays inside the folder.
                let (Ok(real), Ok(reached)) = (fs::canonicalize(&at), fs::metadata(&at)) else {
                    left.push(Left::new(
                        &path,
                        "link-to-nothing",
                        "it is a link that leads to nothing",
                    ));
                    continue;
                };
                if !real.starts_with(&self.root) {
                    left.push(Left::new(
                        &path,
                        "link-out",
                        "it is a link that leads out of the project's folder",
                    ));
                } else if reached.is_file() {
                    found.push(Found {
                        path,
                        at,
                        stamp: Stamp::of(&reached),
                    });
                } else if reached.is_dir() {
                    if way.linked {
                        left.push(Left::new(
                            &path,
                            "link-after-link",
                            "it is a link to a folder, reached through another link to a folder",
                        ));
                    } else if way.above.iter().any(|above| above.starts_with(&real)) {
                        left.push(Left::new(
                            &path,
                            "link-back",
                            "it is a link back to a folder it lies in",
                        ));
                    } else {
                        let mut above = way.above.clone();
                        above.push(real);
                        folders.insert(path.clone());
                        ways.push(Way {
                            at,
                            path,
                            above,
                            linked: true,
                        });
                    }
                }
            }
        }
        (found, folders, left)
    }

    /// Write into the folder each file the run wrote, by the paths its outcome names, from
    /// the host's memory. What could not be written, and why; the host forgets each such
    /// file, so that it holds nothing the disk has not.
    pub fn write_back(&mut self, host: &Host, written: &[String]) -> Vec<Left> {
        let _writing = crate::flags::writing();
        let mut left = Vec::new();
        for path in written {
            let Some(bytes) = host.file(path) else {
                continue;
            };
            match self.put(path, &bytes) {
                Ok(stamp) => {
                    self.held.insert(path.clone(), stamp);
                }
                Err(not) => {
                    self.held.remove(path);
                    host.remove(path);
                    left.push(not);
                }
            }
        }
        left
    }

    /// Write one file whole: beside its place first, then named in one step, so that the
    /// folder never holds half of it.
    fn put(&self, path: &str, bytes: &[u8]) -> Result<Stamp, Left> {
        let not = |why: &'static str, said: String| Left::new(path, why, said);
        let failed = |error: io::Error| {
            Left::new(
                path,
                "unwritten",
                format!("it could not be written: {error}"),
            )
        };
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
        let Some((name, folders)) = parts.split_last() else {
            return Err(not("bad-name", "it has no name".to_string()));
        };
        if parts.first() == Some(&ENGINES_OWN) {
            return Err(not(
                "engines-own",
                "the engine's own folder is not written by a run".to_string(),
            ));
        }
        // The folders above it, made where there is none (the engine writes only into a
        // folder that is there, and makes `output/` as needed: so it is `output` that is
        // made); a link is passed only where it leads to a folder inside the project.
        let mut at = self.root.clone();
        for folder in folders {
            let next = at.join(folder);
            match fs::symlink_metadata(&next) {
                Ok(about) if about.is_dir() => at = next,
                Ok(about) if about.file_type().is_symlink() => {
                    match (fs::canonicalize(&next), fs::metadata(&next)) {
                        (Ok(real), Ok(reached))
                            if reached.is_dir() && real.starts_with(&self.root) =>
                        {
                            at = real;
                        }
                        _ => {
                            return Err(not(
                                "link-out",
                                format!(
                                    "`{folder}` on its way is a link that does not lead to a folder of the project"
                                ),
                            ));
                        }
                    }
                }
                Ok(_) => {
                    return Err(not(
                        "in-the-way",
                        format!("`{folder}` on its way is a file, not a folder"),
                    ));
                }
                Err(error) if error.kind() == io::ErrorKind::NotFound => {
                    fs::create_dir(&next).map_err(failed)?;
                    at = next;
                }
                Err(error) => return Err(failed(error)),
            }
        }
        // The place itself: a link to a file inside the project is written through, so that
        // the link stays a link.
        let mut place = at.join(name);
        let mut before = None;
        match fs::symlink_metadata(&place) {
            Ok(about) if about.is_dir() => {
                return Err(not(
                    "in-the-way",
                    "a folder of that name is there".to_string(),
                ));
            }
            Ok(about) if about.file_type().is_symlink() => {
                match (fs::canonicalize(&place), fs::metadata(&place)) {
                    (Ok(real), Ok(reached))
                        if reached.is_file() && real.starts_with(&self.root) =>
                    {
                        before = Some(reached.permissions());
                        place = real;
                    }
                    _ => {
                        return Err(not(
                            "link-out",
                            "a link is there that does not lead to a file of the project"
                                .to_string(),
                        ));
                    }
                }
            }
            Ok(about) => before = Some(about.permissions()),
            Err(error) if error.kind() == io::ErrorKind::NotFound => {}
            Err(error) => return Err(failed(error)),
        }
        let beside = beside(&place);
        let wrote = (|| -> io::Result<()> {
            let mut file = fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&beside)?;
            file.write_all(bytes)?;
            if let Some(permissions) = before {
                file.set_permissions(permissions)?;
            }
            file.sync_all()?;
            drop(file);
            fs::rename(&beside, &place)
        })();
        if let Err(error) = wrote {
            let _ = fs::remove_file(&beside);
            return Err(failed(error));
        }
        fs::metadata(&place)
            .map(|about| Stamp::of(&about))
            .map_err(failed)
    }
}

/// What marks a name as that of a file being written (see [`beside`]).
const BESIDE: &str = ".zemp-engine-";

/// A name beside a file's place that no other writing has: where the file is written before
/// it is given its name.
fn beside(place: &Path) -> PathBuf {
    static COUNT: AtomicU64 = AtomicU64::new(0);
    let name = place
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    place.with_file_name(format!(
        ".{name}{BESIDE}{}-{}",
        std::process::id(),
        COUNT.fetch_add(1, Ordering::SeqCst)
    ))
}

/// Whether a name is one of this program's own: that of a file being written, or left by a
/// writing that was cut off, or the name a folder is made known to the host by
/// ([`FOLDERS_MARK`]). No file of the project.
fn is_beside(name: &str) -> bool {
    name.starts_with('.') && name.contains(BESIDE)
}

/// The name of the file by which a folder that holds nothing is made known to the host (see
/// `Folder::bring`): one of the program's own names, which no file of a project is held by.
const FOLDERS_MARK: &str = ".zemp-engine-folder";

/// The host's own largest budget, a browser's, which stands where the computer's memory is
/// not known: 3.5 GB.
const BROWSERS_LARGEST: u64 = 3_500_000_000;
