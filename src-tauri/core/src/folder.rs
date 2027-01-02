//! A project's folder, as much of one as a window is given (Zemp Specification, sections 4
//! and 13; Engine and Project Specification, section 2).
//!
//! These are Zemp Lite's six actions on a folder (`lite/src/project/folder.ts`: list, kind,
//! read, write, make, remove), over the real folder on disk, and each is held inside it:
//!
//! - A path is written from the folder, with `/` between its parts, and no part is empty,
//!   `.` or `..`. So no path, as written, leaves the folder.
//! - A link is followed only where it stays inside: one that leads out of the folder is not
//!   followed, whatever asks, as the engine itself refuses a script's path that leaves the
//!   project through a link.
//! - A link to a folder is followed once along a path, and never back to a folder the path
//!   has passed through, so that links cannot lead a reader of the whole folder round for
//!   ever, or to the same files over and over.
//! - Nothing of the engine's own folder, `.zeff/`, is changed: it holds the project's lock.
//!
//! A file is written whole or not at all: beside its place first, and moved into its place
//! only when all of it is on the disk.
//!
//! What this does not hold against: a program that changes the folder between the moment a
//! path is looked at and the moment it is acted on. Such a program runs as the reader and
//! can write wherever the reader can, so it gains nothing by it; what is held is every path
//! a page may ask for, and every link that lies in a project as it was given to the reader.

use std::ffi::{OsStr, OsString};
use std::fs::{self, File, Metadata, OpenOptions};
use std::io::{self, Write};
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::Serialize;

use crate::flush;

/// The engine's own folder in a project: its lock, its records of runs and its caches.
pub const ENGINES_OWN: &str = ".zeff";

/// The most a window is given of one file at once, in bytes. A window shows scripts, tables,
/// figures and papers; a data file of any size is the engine's to read, from the disk itself.
pub const LARGEST_READ: u64 = 250_000_000;

/// What a file is called while it is being written, before it takes its place.
const SAVING: &str = ".zemp-saving";

/// The longest name a folder of a Mac keeps, in bytes.
const LONGEST_NAME: usize = 255;

/// What lies at a path.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    File,
    Folder,
}

/// One thing in a folder, as Zemp Lite's `Entry` has it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Entry {
    pub name: String,
    pub kind: Kind,
    /// Its bytes; 0 for a folder, and for a link that is not followed.
    pub size: u64,
    /// When a file was last written, in milliseconds since the start of 1970.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub changed: Option<u64>,
}

/// What a file was found to hold when it was looked at before being written (`Folder::look`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Looked {
    /// No file is there.
    Nothing,
    /// A file is there, of a length that was not asked about: it was not read.
    Other,
    /// A file of a length that was asked about, and its bytes.
    Holds(Vec<u8>),
}

/// What was being done when an action was refused.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Deed {
    List,
    Read,
    Write,
    Make,
    Remove,
}

/// Why an action was not carried out. Each names the path as it was written.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Refused {
    /// Not a path inside the folder: an empty part, `.`, `..`, a `\` or a null character.
    BadPath(String),
    /// The project's folder is no longer where it was when the project was opened.
    Gone,
    /// A link that leads out of the folder, and where it leads.
    LinkOut { path: String, to: PathBuf },
    /// A link that leads to nothing.
    LinkToNothing { path: String },
    /// A link back to a folder the path has passed through, or to one above such a folder.
    LinkBack { path: String },
    /// A link to a folder, reached through another link to a folder.
    LinkAfterLink { path: String },
    /// A file lies where a folder is needed.
    FileInTheWay { path: String },
    /// A folder lies where a file is to be written.
    FolderInTheWay { path: String },
    /// The file is marked read only on this computer.
    ReadOnly { path: String },
    /// Not an ordinary file: a pipe, a socket or a device.
    NotOrdinary { path: String },
    /// Larger than a window is given at once; its size in bytes.
    TooLarge { path: String, size: u64 },
    /// In the engine's own folder, which is not changed from a window.
    EnginesOwn { path: String },
    /// Under a name the app keeps for a file while it is being written.
    AppsOwn { path: String },
    /// Something lies at the path already, where a file was to be put that is not there yet
    /// (`put`).
    Taken { path: String },
    /// The system refused; its own words are given.
    Io {
        deed: Deed,
        path: String,
        why: String,
    },
}

impl Refused {
    /// A short name for the kind of refusal, for the page to tell one from another.
    pub fn code(&self) -> &'static str {
        match self {
            Refused::BadPath(_) => "bad-path",
            Refused::Gone => "gone",
            Refused::LinkOut { .. } => "link-out",
            Refused::LinkToNothing { .. } => "link-to-nothing",
            Refused::LinkBack { .. } => "link-back",
            Refused::LinkAfterLink { .. } => "link-after-link",
            Refused::FileInTheWay { .. } => "file-in-the-way",
            Refused::FolderInTheWay { .. } => "folder-in-the-way",
            Refused::ReadOnly { .. } => "read-only",
            Refused::NotOrdinary { .. } => "not-ordinary",
            Refused::TooLarge { .. } => "too-large",
            Refused::EnginesOwn { .. } => "engines-own",
            Refused::AppsOwn { .. } => "apps-own",
            Refused::Taken { .. } => "taken",
            Refused::Io { .. } => "system",
        }
    }
}

/// The parts of a path; none for the folder itself. This is Zemp Lite's own rule (`parts` of
/// its `folder.ts`), and a null character, which no name holds, is refused with the rest.
fn parts(path: &str) -> Result<Vec<&str>, Refused> {
    if path.is_empty() {
        return Ok(Vec::new());
    }
    let found: Vec<&str> = path.split('/').collect();
    for part in &found {
        if part.is_empty()
            || *part == "."
            || *part == ".."
            || part.contains('\\')
            || part.contains('\0')
        {
            return Err(Refused::BadPath(path.to_string()));
        }
    }
    Ok(found)
}

/// A path's first parts, as they were written: the path up to and counting the part at `at`.
fn written(parts: &[&str], at: usize) -> String {
    parts[..=at].join("/")
}

/// Whether the system's refusal means that nothing is there.
fn nothing(error: &io::Error) -> bool {
    matches!(
        error.kind(),
        io::ErrorKind::NotFound | io::ErrorKind::NotADirectory
    )
}

fn io_refused(deed: Deed, path: &str, error: &io::Error) -> Refused {
    Refused::Io {
        deed,
        path: path.to_string(),
        why: error.to_string(),
    }
}

/// When a file was last written, in milliseconds since the start of 1970.
fn changed(about: &Metadata) -> Option<u64> {
    let since = about.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    u64::try_from(since.as_millis()).ok()
}

/// A file or a folder by what it is on its disk, whatever name it is reached by.
fn itself(about: &Metadata) -> (u64, u64) {
    (about.dev(), about.ino())
}

/// Whether what lies at a path, a link not followed, is the thing given.
fn is(at: &Path, thing: (u64, u64)) -> bool {
    fs::symlink_metadata(at).is_ok_and(|about| itself(&about) == thing)
}

/// Remove folders that were made for a write that then failed, the deepest first. Each is
/// removed only if it is empty, so nothing that was there is lost.
fn unmake(made: &[PathBuf]) {
    for folder in made.iter().rev() {
        let _ = fs::remove_dir(folder);
    }
}

/// Keep when a file was first made: a file written again is the same file to its reader, and
/// the Finder's "Created" stays as it was.
#[cfg(target_os = "macos")]
fn keep_made(file: &File, before: &Metadata) {
    use std::os::macos::fs::FileTimesExt;
    if let Ok(made) = before.created() {
        let _ = file.set_times(fs::FileTimes::new().set_created(made));
    }
}

#[cfg(not(target_os = "macos"))]
fn keep_made(_file: &File, _before: &Metadata) {}

/// Whether a name is that of the engine's own folder. A Mac's disk does not tell capitals
/// apart, so neither does this.
fn engines_own(name: &OsStr) -> bool {
    name.to_str()
        .is_some_and(|name| name.eq_ignore_ascii_case(ENGINES_OWN))
}

/// Whether a path is that of a file a replication package brings in the engine's own folder:
/// the data manifest, the record of a run, or a file of a data root. Zemp Lite's own rule
/// (`broughtByPackage` of its `package.ts`): nothing else of that folder is taken from a zip,
/// since a cache or a lock planted in one would be believed by the next run.
pub fn of_a_record(path: &str) -> bool {
    let Some(rest) = path.strip_prefix(".zeff/") else {
        return false;
    };
    let plain = |run: &str| {
        !run.is_empty()
            && run
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
    };
    rest == "data.json"
        || rest.strip_prefix("roots/").is_some_and(|of| !of.is_empty())
        || rest
            .strip_prefix("runs/")
            .and_then(|run| run.strip_suffix("/run.json"))
            .is_some_and(plain)
}

/// What a file is called while it is being written: its own name between a dot and
/// `.zemp-saving`, or, where that would be longer than a name may be, a name made of the
/// file's own. One file has one such name, so a save cut short by a crash leaves a file that
/// the next save of the same file replaces.
fn saving_name(name: &OsStr) -> OsString {
    let bytes = name.as_encoded_bytes();
    if bytes.len() + 1 + SAVING.len() <= LONGEST_NAME {
        let mut made = OsString::from(".");
        made.push(name);
        made.push(SAVING);
        return made;
    }
    // FNV-1a, 64 bits: enough to keep two long names in one folder apart.
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    OsString::from(format!("{SAVING}-{hash:016x}"))
}

/// Whether a name is that of a file being written: not a file of the project's.
fn saving(name: &str) -> bool {
    name.starts_with('.')
        && (name.ends_with(SAVING) || name[1..].starts_with(&format!("{}-", &SAVING[1..])))
}

/// How far a path has been followed.
#[derive(Debug, Clone)]
struct Way {
    /// The real place reached, every link on the way followed.
    real: PathBuf,
    /// The folders passed on the way there, each by its real place, the folder itself first.
    passed: Vec<PathBuf>,
    /// Whether a link to a folder was followed on the way.
    linked: bool,
}

impl Way {
    /// The way on, into a folder that lies at `real`.
    fn entering(&self, real: PathBuf) -> Way {
        let mut passed = self.passed.clone();
        passed.push(real.clone());
        Way {
            real,
            passed,
            linked: self.linked,
        }
    }
}

/// What lies at a part of a path.
#[derive(Debug)]
enum Found {
    /// Nothing.
    Nothing,
    /// A folder, the part's own or one that a link leads to: the way goes on into it.
    Folder(Way),
    /// Something that is no folder, at its real place: a file, or what a link to one inside
    /// the project's folder leads to.
    File { real: PathBuf, about: Metadata },
    /// A link that is not followed, and why.
    Unfollowed(Refused),
}

/// A project's folder.
#[derive(Debug, Clone)]
pub struct Folder {
    root: PathBuf,
}

impl Folder {
    /// The folder at `root`, its one true path as it was when the project was opened. Refused
    /// when no folder is there now, or when the path now leads elsewhere.
    pub fn at(root: &Path) -> Result<Folder, Refused> {
        match fs::canonicalize(root) {
            Ok(real) if real == root && real.is_dir() => Ok(Folder { root: real }),
            _ => Err(Refused::Gone),
        }
    }

    /// Where the folder lies.
    pub fn root(&self) -> &Path {
        &self.root
    }

    fn start(&self) -> Way {
        Way {
            real: self.root.clone(),
            passed: vec![self.root.clone()],
            linked: false,
        }
    }

    /// What lies at `part` of the folder reached by `way`. `path` is the path as written, up
    /// to and counting this part.
    fn find(&self, way: &Way, part: &str, path: &str, deed: Deed) -> Result<Found, Refused> {
        let at = way.real.join(part);
        let about = match fs::symlink_metadata(&at) {
            Ok(about) => about,
            Err(error) if nothing(&error) => return Ok(Found::Nothing),
            Err(error) => return Err(io_refused(deed, path, &error)),
        };
        if !about.file_type().is_symlink() {
            return Ok(if about.is_dir() {
                Found::Folder(way.entering(at))
            } else {
                Found::File { real: at, about }
            });
        }
        let unfollowed = |why: Refused| Ok(Found::Unfollowed(why));
        let path = path.to_string();
        let real = match fs::canonicalize(&at) {
            Ok(real) => real,
            Err(error) if nothing(&error) => return unfollowed(Refused::LinkToNothing { path }),
            // A link that leads to itself, or round through others: the system's own words.
            Err(error) => return unfollowed(io_refused(deed, &path, &error)),
        };
        if !real.starts_with(&self.root) {
            return unfollowed(Refused::LinkOut { path, to: real });
        }
        let about = match fs::metadata(&real) {
            Ok(about) => about,
            Err(error) if nothing(&error) => return unfollowed(Refused::LinkToNothing { path }),
            Err(error) => return Err(io_refused(deed, &path, &error)),
        };
        if !about.is_dir() {
            return Ok(Found::File { real, about });
        }
        if way.passed.iter().any(|passed| passed.starts_with(&real)) {
            return unfollowed(Refused::LinkBack { path });
        }
        if way.linked {
            return unfollowed(Refused::LinkAfterLink { path });
        }
        let mut on = way.entering(real);
        on.linked = true;
        Ok(Found::Folder(on))
    }

    /// The folder the parts lead to, or `None` where they lead to none: a part that is not
    /// there, a file on the way, or a link that is not followed.
    fn folder(&self, parts: &[&str], deed: Deed) -> Result<Option<Way>, Refused> {
        let mut way = self.start();
        for (at, part) in parts.iter().enumerate() {
            match self.find(&way, part, &written(parts, at), deed)? {
                Found::Folder(on) => way = on,
                _ => return Ok(None),
            }
        }
        Ok(Some(way))
    }

    /// The folder the parts lead to, each part that is not there made, with the folders that
    /// were made. Refused where a file is on the way, or a link that is not followed; what was
    /// made on the way to a refusal is unmade.
    fn folder_made(&self, parts: &[&str], deed: Deed) -> Result<(Way, Vec<PathBuf>), Refused> {
        let mut way = self.start();
        let mut made = Vec::new();
        for (at, part) in parts.iter().enumerate() {
            let path = written(parts, at);
            let on = match self.find(&way, part, &path, deed) {
                Ok(Found::Folder(on)) => Ok(on),
                Ok(Found::Nothing) => {
                    let real = way.real.join(part);
                    self.not_the_engines(&real, &path, deed)
                        .and_then(|()| {
                            fs::create_dir(&real).map_err(|error| io_refused(deed, &path, &error))
                        })
                        .map(|()| {
                            made.push(real.clone());
                            way.entering(real)
                        })
                }
                Ok(Found::File { .. }) => Err(Refused::FileInTheWay { path }),
                Ok(Found::Unfollowed(why)) | Err(why) => Err(why),
            };
            match on {
                Ok(on) => way = on,
                Err(why) => {
                    unmake(&made);
                    return Err(why);
                }
            }
        }
        Ok((way, made))
    }

    /// Refuse a change in the engine's own folder: by the path's first part as it was
    /// written.
    fn not_the_engines_as_written(parts: &[&str], path: &str) -> Result<(), Refused> {
        match parts.first() {
            Some(first) if engines_own(OsStr::new(first)) => Err(Refused::EnginesOwn {
                path: path.to_string(),
            }),
            _ => Ok(()),
        }
    }

    /// Refuse a change in the engine's own folder, by where the path really lies. The folder
    /// is known by its name and by what it is on the disk: a link inside the project may lead
    /// into it, and a disk may take two spellings of a name for one. A removal is refused
    /// too where the engine's folder lies in what would be removed.
    fn not_the_engines(&self, real: &Path, path: &str, deed: Deed) -> Result<(), Refused> {
        let refused = || {
            Err(Refused::EnginesOwn {
                path: path.to_string(),
            })
        };
        let first = real
            .strip_prefix(&self.root)
            .ok()
            .and_then(|under| under.components().next());
        if first.is_some_and(|first| engines_own(first.as_os_str())) {
            return refused();
        }
        let own_at = self.root.join(ENGINES_OWN);
        let Ok(own) = fs::metadata(&own_at) else {
            return Ok(());
        };
        let own = itself(&own);
        if self.up_from(real).any(|at| is(at, own)) {
            return refused();
        }
        if deed == Deed::Remove {
            if let (Ok(lies), Ok(removed)) = (fs::canonicalize(&own_at), fs::symlink_metadata(real))
            {
                let removed = itself(&removed);
                if self.up_from(&lies).any(|at| is(at, removed)) {
                    return refused();
                }
            }
        }
        Ok(())
    }

    /// A place inside the folder and each folder above it, as far as the project's folder,
    /// which is not counted.
    fn up_from<'a>(&'a self, real: &'a Path) -> impl Iterator<Item = &'a Path> {
        real.ancestors()
            .take_while(move |at| *at != self.root && at.starts_with(&self.root))
    }

    /// Refuse to write under a name the app keeps for a file while it is being written: such
    /// a file is not listed, and the next save of the file beside it removes it.
    fn not_the_apps_own(parts: &[&str], path: &str) -> Result<(), Refused> {
        if parts.iter().any(|part| saving(part)) {
            Err(Refused::AppsOwn {
                path: path.to_string(),
            })
        } else {
            Ok(())
        }
    }

    /// What the folder at `path` holds, by name; nothing where there is no such folder. `""`
    /// is the project's folder itself. A link that is not followed is listed as a file of no
    /// size: reading it says why it is not followed.
    pub fn list(&self, path: &str) -> Result<Vec<Entry>, Refused> {
        let parts = parts(path)?;
        let Some(way) = self.folder(&parts, Deed::List)? else {
            return Ok(Vec::new());
        };
        let held = match fs::read_dir(&way.real) {
            Ok(held) => held,
            Err(error) if nothing(&error) => return Ok(Vec::new()),
            Err(error) => return Err(io_refused(Deed::List, path, &error)),
        };
        let mut entries = Vec::new();
        for entry in held {
            let entry = entry.map_err(|error| io_refused(Deed::List, path, &error))?;
            // A name that is not text cannot be asked for by the page, so it is not listed.
            let Ok(name) = entry.file_name().into_string() else {
                continue;
            };
            if saving(&name) {
                continue;
            }
            // A name with a backslash in it is no path of a project, by Zemp Lite's own rule.
            // It is listed, as something that is there and is not gone into; reading it says
            // why.
            if name.contains('\\') {
                entries.push(Entry {
                    name,
                    kind: Kind::File,
                    size: 0,
                    changed: None,
                });
                continue;
            }
            let inside = if path.is_empty() {
                name.clone()
            } else {
                format!("{path}/{name}")
            };
            let (kind, size, changed) = match self.find(&way, &name, &inside, Deed::List)? {
                // Gone since the folder was read.
                Found::Nothing => continue,
                Found::Folder(_) => (Kind::Folder, 0, None),
                Found::File { about, .. } => (Kind::File, about.len(), changed(&about)),
                Found::Unfollowed(_) => (Kind::File, 0, None),
            };
            entries.push(Entry {
                name,
                kind,
                size,
                changed,
            });
        }
        // By name, as a page orders two texts: by their UTF-16 units.
        entries.sort_by(|a, b| a.name.encode_utf16().cmp(b.name.encode_utf16()));
        Ok(entries)
    }

    /// What is at `path`: a file, a folder, or nothing. A link that is not followed is a
    /// file: something is there, and it is not a folder to go into.
    pub fn kind(&self, path: &str) -> Result<Option<Kind>, Refused> {
        let parts = parts(path)?;
        let Some((last, above)) = parts.split_last() else {
            return Ok(Some(Kind::Folder));
        };
        let Some(way) = self.folder(above, Deed::List)? else {
            return Ok(None);
        };
        Ok(match self.find(&way, last, path, Deed::List)? {
            Found::Nothing => None,
            Found::Folder(_) => Some(Kind::Folder),
            Found::File { .. } | Found::Unfollowed(_) => Some(Kind::File),
        })
    }

    /// The bytes of the file at `path`, or `None` where there is no file. Refused for a link
    /// that is not followed, and for a file larger than a window is given at once.
    pub fn read(&self, path: &str) -> Result<Option<Vec<u8>>, Refused> {
        let parts = parts(path)?;
        let Some((last, above)) = parts.split_last() else {
            return Ok(None);
        };
        let Some(way) = self.folder(above, Deed::Read)? else {
            return Ok(None);
        };
        match self.find(&way, last, path, Deed::Read)? {
            Found::Nothing | Found::Folder(_) => Ok(None),
            Found::Unfollowed(why) => Err(why),
            Found::File { real, about } => {
                let path = path.to_string();
                if !about.is_file() {
                    return Err(Refused::NotOrdinary { path });
                }
                if about.len() > LARGEST_READ {
                    return Err(Refused::TooLarge {
                        path,
                        size: about.len(),
                    });
                }
                match fs::read(&real) {
                    Ok(bytes) => Ok(Some(bytes)),
                    Err(error) if nothing(&error) => Ok(None),
                    Err(error) => Err(io_refused(Deed::Read, &path, &error)),
                }
            }
        }
    }

    /// The parts of a path at which a file may be written, by what the path itself says: a
    /// path of the folder that names a file, not in the engine's own folder as it is
    /// written, and not under a name the app keeps for a file while it is being written.
    fn written_at(path: &str) -> Result<Vec<&str>, Refused> {
        let parts = parts(path)?;
        if parts.is_empty() {
            return Err(Refused::BadPath(path.to_string()));
        }
        Self::not_the_engines_as_written(&parts, path)?;
        Self::not_the_apps_own(&parts, path)?;
        Ok(parts)
    }

    /// Whether a file may be written at `path` at all, by what the path itself says
    /// (`written_at`): what `write` refuses before it touches anything. Whoever looks at a
    /// file before writing it asks this first, so that a path that is never written is said
    /// to be so, whatever lies there.
    pub fn writable(&self, path: &str) -> Result<(), Refused> {
        Self::written_at(path).map(|_| ())
    }

    /// What the file at `path` holds, read only where its length is one of `lengths`: the
    /// look that is taken before a file is written over, to know that it still holds what
    /// its window last saw of it. A file of any other length holds something else, whatever
    /// its size, and is not read. A folder there is no file. Refused as a reading is.
    pub fn look(&self, path: &str, lengths: &[usize]) -> Result<Looked, Refused> {
        let parts = parts(path)?;
        let Some((last, above)) = parts.split_last() else {
            return Ok(Looked::Nothing);
        };
        let Some(way) = self.folder(above, Deed::Read)? else {
            return Ok(Looked::Nothing);
        };
        match self.find(&way, last, path, Deed::Read)? {
            Found::Nothing | Found::Folder(_) => Ok(Looked::Nothing),
            Found::Unfollowed(why) => Err(why),
            Found::File { real, about } => {
                if !about.is_file() {
                    return Err(Refused::NotOrdinary {
                        path: path.to_string(),
                    });
                }
                let asked = |length: u64| {
                    lengths
                        .iter()
                        .any(|one| u64::try_from(*one).is_ok_and(|one| one == length))
                };
                if !asked(about.len()) {
                    return Ok(Looked::Other);
                }
                match fs::read(&real) {
                    // The file may have grown or shrunk since its length was read.
                    Ok(bytes) if lengths.contains(&bytes.len()) => Ok(Looked::Holds(bytes)),
                    Ok(_) => Ok(Looked::Other),
                    Err(error) if nothing(&error) => Ok(Looked::Nothing),
                    Err(error) => Err(io_refused(Deed::Read, path, &error)),
                }
            }
        }
    }

    /// Write the file at `path`, making the folders above it; a file of that path is
    /// replaced. The file is whole or as it was: it is written beside its place, and moved
    /// into it only when all of it is on the disk. A link to a file inside the project is
    /// written through, so that the link stays a link.
    pub fn write(&self, path: &str, bytes: &[u8]) -> Result<(), Refused> {
        self.write_with(path, |file| file.write_all(bytes), || true)
            .map(|_| ())
    }

    /// `write`, with the last word left to `still`. It is asked once the new file is whole on
    /// the disk beside its place, and before the file is moved into it. Where it says no,
    /// nothing is changed, nothing is left beside the file, and the answer is `false`.
    /// Whoever writes over what a file is known to hold looks at the file once more there:
    /// the time in which another program's change would go unseen is then the moment of the
    /// move, and not the whole of the writing.
    pub fn write_where(
        &self,
        path: &str,
        bytes: &[u8],
        still: impl FnOnce() -> bool,
    ) -> Result<bool, Refused> {
        self.write_with(path, |file| file.write_all(bytes), still)
    }

    /// `write_where`, with what is written left to `fill`, which may fail half-way: the
    /// tests' way in to a write that is cut short.
    fn write_with(
        &self,
        path: &str,
        fill: impl FnOnce(&mut File) -> io::Result<()>,
        still: impl FnOnce() -> bool,
    ) -> Result<bool, Refused> {
        self.write_by(path, fill, flush::safe, still)
    }

    /// `write_with`, with the making safe of the written file left to `safe`: the tests' way
    /// in to a disk that cannot be told to keep a file, or that fails when it is told.
    fn write_by(
        &self,
        path: &str,
        fill: impl FnOnce(&mut File) -> io::Result<()>,
        safe: impl FnOnce(&File) -> io::Result<()>,
        still: impl FnOnce() -> bool,
    ) -> Result<bool, Refused> {
        let parts = Self::written_at(path)?;
        let Some((last, above)) = parts.split_last() else {
            return Err(Refused::BadPath(path.to_string()));
        };
        let (way, made) = self.folder_made(above, Deed::Write)?;
        let done = self.write_in(&way, last, path, fill, safe, still);
        if done != Ok(true) {
            unmake(&made);
        }
        done
    }

    /// Write the file called `last` in the folder that `way` leads to; `path` is its path as
    /// it was written. Whether the file was moved into its place: `still` has the last word.
    fn write_in(
        &self,
        way: &Way,
        last: &str,
        path: &str,
        fill: impl FnOnce(&mut File) -> io::Result<()>,
        safe: impl FnOnce(&File) -> io::Result<()>,
        still: impl FnOnce() -> bool,
    ) -> Result<bool, Refused> {
        let (target, before) = match self.find(way, last, path, Deed::Write)? {
            Found::Nothing => (way.real.join(last), None),
            Found::Folder(_) => {
                return Err(Refused::FolderInTheWay {
                    path: path.to_string(),
                })
            }
            Found::Unfollowed(why) => return Err(why),
            Found::File { real, about } => {
                if !about.is_file() {
                    return Err(Refused::NotOrdinary {
                        path: path.to_string(),
                    });
                }
                // Whether the reader may write this file is asked of the system, which knows
                // the file's marks, its owner and its lock in the Finder. Moving a new file
                // into its place would otherwise replace a file that may not be written.
                match OpenOptions::new().write(true).open(&real) {
                    Ok(_) => {}
                    Err(error) if nothing(&error) => {}
                    Err(error) if error.kind() == io::ErrorKind::PermissionDenied => {
                        return Err(Refused::ReadOnly {
                            path: path.to_string(),
                        })
                    }
                    Err(error) => return Err(io_refused(Deed::Write, path, &error)),
                }
                (real, Some(about))
            }
        };
        self.not_the_engines(&target, path, Deed::Write)?;
        let (Some(folder), Some(name)) = (target.parent(), target.file_name()) else {
            return Err(Refused::BadPath(path.to_string()));
        };
        let beside = folder.join(saving_name(name));
        let written = (|| -> io::Result<bool> {
            // Whatever lies there from a save cut short is removed, and the file is made
            // anew and never opened: a link left under that name is not written through.
            match fs::remove_file(&beside) {
                Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
                _ => {}
            }
            let mut file = OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&beside)?;
            if let Some(before) = &before {
                file.set_permissions(before.permissions())?;
            }
            fill(&mut file)?;
            if let Some(before) = &before {
                keep_made(&file, before);
            }
            // Made safe on its disk: by the full flush, or where the disk cannot do that,
            // by the plain one (`flush`). A disk that fails at it refuses the file.
            safe(&file)?;
            drop(file);
            // All of the new file is on the disk, and the old one is as it was.
            if !still() {
                return Ok(false);
            }
            fs::rename(&beside, &target)?;
            Ok(true)
        })();
        match written {
            Ok(true) => {}
            Ok(false) => {
                let _ = fs::remove_file(&beside);
                return Ok(false);
            }
            Err(error) => {
                let _ = fs::remove_file(&beside);
                return Err(io_refused(Deed::Write, path, &error));
            }
        }
        // The folder's own record of the file, put on the disk too where the system does so.
        if let Ok(folder) = File::open(folder) {
            let _ = folder.sync_all();
        }
        Ok(true)
    }

    /// Write a file that is not there yet, plainly: its bytes go into the file itself, with
    /// no file beside it to take its place, and are put on the disk before this returns. It
    /// is for a folder that is being made and that no reader sees yet (`making`): there a
    /// file cut short is taken away with the folder. A file of a project that is open is
    /// written by `write`. The folders above the file are made. Refused where anything lies
    /// at the path already, which is left as it is: so of two files of a zip whose names the
    /// disk takes for one, the second is refused, and never written over the first.
    pub fn put(&self, path: &str, bytes: &[u8]) -> Result<(), Refused> {
        let parts = Self::written_at(path)?;
        let Some((last, above)) = parts.split_last() else {
            return Err(Refused::BadPath(path.to_string()));
        };
        let (way, made) = self.folder_made(above, Deed::Write)?;
        let done = self.put_in(&way, last, path, bytes);
        if done.is_err() {
            unmake(&made);
        }
        done
    }

    /// Put the file called `last` in the folder that `way` leads to; `path` is its path as
    /// it was written.
    fn put_in(&self, way: &Way, last: &str, path: &str, bytes: &[u8]) -> Result<(), Refused> {
        let taken = || Refused::Taken {
            path: path.to_string(),
        };
        let target = match self.find(way, last, path, Deed::Write)? {
            Found::Nothing => way.real.join(last),
            Found::Folder(_) | Found::File { .. } => return Err(taken()),
            Found::Unfollowed(why) => return Err(why),
        };
        self.not_the_engines(&target, path, Deed::Write)?;
        Self::made_anew(&target, path, bytes)
    }

    /// Put a file of the engine's own folder that a replication package brings (`of_a_record`)
    /// into a folder that is being made and that no reader sees yet: the one thing the app
    /// ever writes there, beside a lock. Any other path is put as `put` puts it, and refused
    /// where `put` refuses it.
    pub fn put_record(&self, path: &str, bytes: &[u8]) -> Result<(), Refused> {
        if !of_a_record(path) {
            return self.put(path, bytes);
        }
        let parts = parts(path)?;
        Self::not_the_apps_own(&parts, path)?;
        let Some((last, above)) = parts.split_last() else {
            return Err(Refused::BadPath(path.to_string()));
        };
        // Nobody but the app has written in this folder, so each folder on the way is one
        // made here or is not there; a link is neither, and is not followed.
        let mut at = self.root.clone();
        for part in above {
            at.push(part);
            match fs::create_dir(&at) {
                Ok(()) => {}
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {
                    if !fs::symlink_metadata(&at).is_ok_and(|about| about.is_dir()) {
                        return Err(Refused::FileInTheWay {
                            path: path.to_string(),
                        });
                    }
                }
                Err(error) => return Err(io_refused(Deed::Write, path, &error)),
            }
        }
        Self::made_anew(&at.join(last), path, bytes)
    }

    /// Make the file `target`, which is not there, and put its bytes on the disk; `path` is
    /// its path as it was written.
    fn made_anew(target: &Path, path: &str, bytes: &[u8]) -> Result<(), Refused> {
        let taken = || Refused::Taken {
            path: path.to_string(),
        };
        // The file is made anew and never opened: what another program put there in this
        // instant stays, and is not written through.
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(target)
            .map_err(|error| match error.kind() {
                io::ErrorKind::AlreadyExists => taken(),
                _ => io_refused(Deed::Write, path, &error),
            })?;
        file.write_all(bytes)
            .and_then(|()| flush::safe(&file))
            .map_err(|error| {
                // What was made here and cut short is taken away.
                let _ = fs::remove_file(target);
                io_refused(Deed::Write, path, &error)
            })
    }

    /// Make the folder at `path`, and the folders above it. One that is there stays as it is.
    pub fn make(&self, path: &str) -> Result<(), Refused> {
        let parts = parts(path)?;
        Self::not_the_engines_as_written(&parts, path)?;
        Self::not_the_apps_own(&parts, path)?;
        self.folder_made(&parts, Deed::Make).map(|_| ())
    }

    /// Remove the file at `path`, or the folder there with all it holds; nothing where there
    /// is none. A link is removed itself, and what it leads to stays. The project's folder
    /// itself is not removed.
    pub fn remove(&self, path: &str) -> Result<(), Refused> {
        let parts = parts(path)?;
        let Some((last, above)) = parts.split_last() else {
            return Ok(());
        };
        Self::not_the_engines_as_written(&parts, path)?;
        let Some(way) = self.folder(above, Deed::Remove)? else {
            return Ok(());
        };
        let at = way.real.join(last);
        self.not_the_engines(&at, path, Deed::Remove)?;
        let about = match fs::symlink_metadata(&at) {
            Ok(about) => about,
            Err(error) if nothing(&error) => return Ok(()),
            Err(error) => return Err(io_refused(Deed::Remove, path, &error)),
        };
        let removed = if about.is_dir() {
            fs::remove_dir_all(&at)
        } else {
            fs::remove_file(&at)
        };
        match removed {
            Ok(()) => Ok(()),
            Err(error) if nothing(&error) => Ok(()),
            Err(error) => Err(io_refused(Deed::Remove, path, &error)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::{symlink, PermissionsExt};

    /// A project's folder in a temporary place, and a folder beside it that is not the
    /// project's, each by its one true path.
    struct Place {
        _kept: tempfile::TempDir,
        project: PathBuf,
        outside: PathBuf,
    }

    fn place() -> Place {
        let kept = tempfile::tempdir().unwrap();
        let top = fs::canonicalize(kept.path()).unwrap();
        let project = top.join("wages");
        let outside = top.join("elsewhere");
        fs::create_dir(&project).unwrap();
        fs::create_dir(&outside).unwrap();
        fs::write(project.join("zeff.toml"), "[project]\nname = \"wages\"\n").unwrap();
        fs::create_dir(project.join("scripts")).unwrap();
        fs::write(project.join("scripts/main.zeff"), "let a = 1\n").unwrap();
        fs::create_dir(project.join("data")).unwrap();
        fs::write(outside.join("secret.txt"), "not the project's").unwrap();
        Place {
            _kept: kept,
            project,
            outside,
        }
    }

    fn names(entries: &[Entry]) -> Vec<&str> {
        entries.iter().map(|entry| entry.name.as_str()).collect()
    }

    /// Every file under a folder, by its path from it, with the folders that hold nothing.
    fn all(folder: &Path) -> Vec<String> {
        fn walk(top: &Path, at: &Path, found: &mut Vec<String>) {
            let mut held: Vec<_> = fs::read_dir(at).unwrap().map(|e| e.unwrap()).collect();
            held.sort_by_key(|entry| entry.file_name());
            if held.is_empty() && at != top {
                found.push(format!("{}/", at.strip_prefix(top).unwrap().display()));
            }
            for entry in held {
                let path = entry.path();
                if fs::symlink_metadata(&path).unwrap().is_dir() {
                    walk(top, &path, found);
                } else {
                    found.push(path.strip_prefix(top).unwrap().display().to_string());
                }
            }
        }
        let mut found = Vec::new();
        walk(folder, folder, &mut found);
        found
    }

    #[test]
    fn a_folder_is_listed_by_name_with_what_each_thing_is() {
        let place = place();
        fs::write(place.project.join("Notes.md"), "four").unwrap();
        fs::write(place.project.join("éclair.txt"), "").unwrap();
        let folder = Folder::at(&place.project).unwrap();
        let top = folder.list("").unwrap();
        // Capitals before small letters, and an accented letter after both, as a page
        // orders texts.
        assert_eq!(
            names(&top),
            ["Notes.md", "data", "scripts", "zeff.toml", "éclair.txt"]
        );
        assert_eq!(top[0].kind, Kind::File);
        assert_eq!(top[0].size, 4);
        let now = u64::try_from(UNIX_EPOCH.elapsed().unwrap().as_millis()).unwrap();
        let written = top[0].changed.expect("a file says when it was written");
        assert!(
            written <= now + 1000 && now < written + 60_000,
            "{written} {now}"
        );
        assert_eq!(
            top[1],
            Entry {
                name: "data".to_string(),
                kind: Kind::Folder,
                size: 0,
                changed: None
            }
        );
        assert_eq!(names(&folder.list("scripts").unwrap()), ["main.zeff"]);
        // Nothing where there is no such folder: one that is not there, a file, a folder
        // under a file.
        assert_eq!(folder.list("output").unwrap(), []);
        assert_eq!(folder.list("zeff.toml").unwrap(), []);
        assert_eq!(folder.list("zeff.toml/inside").unwrap(), []);
        assert_eq!(folder.list("data").unwrap(), []);
    }

    #[test]
    fn an_entry_is_written_for_the_page_as_zemp_lite_has_it() {
        let file = Entry {
            name: "main.zeff".to_string(),
            kind: Kind::File,
            size: 10,
            changed: Some(1_800_000_000_000),
        };
        assert_eq!(
            serde_json::to_string(&file).unwrap(),
            r#"{"name":"main.zeff","kind":"file","size":10,"changed":1800000000000}"#
        );
        let folder = Entry {
            name: "data".to_string(),
            kind: Kind::Folder,
            size: 0,
            changed: None,
        };
        assert_eq!(
            serde_json::to_string(&folder).unwrap(),
            r#"{"name":"data","kind":"folder","size":0}"#
        );
    }

    #[test]
    fn what_is_at_a_path_is_a_file_a_folder_or_nothing() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        assert_eq!(folder.kind("").unwrap(), Some(Kind::Folder));
        assert_eq!(folder.kind("scripts").unwrap(), Some(Kind::Folder));
        assert_eq!(folder.kind("scripts/main.zeff").unwrap(), Some(Kind::File));
        assert_eq!(folder.kind("scripts/other.zeff").unwrap(), None);
        assert_eq!(folder.kind("output/table.tex").unwrap(), None);
        assert_eq!(folder.kind("zeff.toml/inside").unwrap(), None);
    }

    #[test]
    fn a_file_is_read_whole_and_what_is_no_file_is_none() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        assert_eq!(
            folder.read("scripts/main.zeff").unwrap().as_deref(),
            Some(b"let a = 1\n".as_slice())
        );
        fs::write(place.project.join("data/bytes.bin"), [0u8, 255, 10, 13]).unwrap();
        assert_eq!(
            folder.read("data/bytes.bin").unwrap().as_deref(),
            Some([0u8, 255, 10, 13].as_slice())
        );
        assert_eq!(folder.read("scripts/other.zeff").unwrap(), None);
        assert_eq!(folder.read("scripts").unwrap(), None);
        assert_eq!(folder.read("").unwrap(), None);
        assert_eq!(folder.read("zeff.toml/inside").unwrap(), None);
    }

    #[test]
    fn a_file_is_looked_at_before_it_is_written_and_read_only_where_its_length_was_asked_about() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let script = b"let a = 1\n".to_vec();
        // Its length is one of those asked about: it is read.
        assert_eq!(
            folder.look("scripts/main.zeff", &[3, script.len()]),
            Ok(Looked::Holds(script.clone()))
        );
        // Of another length it holds something else, and is not read.
        assert_eq!(folder.look("scripts/main.zeff", &[3]), Ok(Looked::Other));
        assert_eq!(folder.look("scripts/main.zeff", &[]), Ok(Looked::Other));
        // A file of no bytes is a file, and is told from none.
        fs::write(place.project.join("empty.txt"), "").unwrap();
        assert_eq!(
            folder.look("empty.txt", &[0]),
            Ok(Looked::Holds(Vec::new()))
        );
        // Nothing there, a folder there, or a file on the way to it: no file.
        for path in [
            "scripts/other.zeff",
            "scripts",
            "",
            "zeff.toml/inside",
            "no/such/file",
        ] {
            assert_eq!(folder.look(path, &[0, 10]), Ok(Looked::Nothing), "{path}");
        }

        // A file of any size is looked at without being read: one far larger than a window
        // is given holds something else, and that is all that is asked.
        let large = File::create(place.project.join("data/large.parquet")).unwrap();
        large.set_len(LARGEST_READ + 1).unwrap();
        assert_eq!(folder.look("data/large.parquet", &[10]), Ok(Looked::Other));

        // What is refused to a reading is refused to a look: a link that leads out is not
        // followed, and what is no ordinary file is not opened.
        symlink(
            place.outside.join("secret.txt"),
            place.project.join("data/secret.txt"),
        )
        .unwrap();
        assert_eq!(
            folder.look("data/secret.txt", &[17]),
            Err(Refused::LinkOut {
                path: "data/secret.txt".to_string(),
                to: place.outside.join("secret.txt"),
            })
        );
        assert_eq!(
            folder.look("../elsewhere/secret.txt", &[17]),
            Err(Refused::BadPath("../elsewhere/secret.txt".to_string()))
        );
        // A link to a file inside the project is followed, as a reading follows it.
        symlink(
            place.project.join("scripts/main.zeff"),
            place.project.join("linked.zeff"),
        )
        .unwrap();
        assert_eq!(
            folder.look("linked.zeff", &[script.len()]),
            Ok(Looked::Holds(script))
        );
    }

    #[test]
    fn a_file_larger_than_a_window_is_given_is_not_read() {
        let place = place();
        let large = File::create(place.project.join("data/large.parquet")).unwrap();
        // A file of this length that holds nothing: the disk keeps no bytes for it.
        large.set_len(LARGEST_READ + 1).unwrap();
        let folder = Folder::at(&place.project).unwrap();
        assert_eq!(
            folder.read("data/large.parquet"),
            Err(Refused::TooLarge {
                path: "data/large.parquet".to_string(),
                size: LARGEST_READ + 1
            })
        );
        // It is listed with its size all the same.
        assert_eq!(folder.list("data").unwrap()[0].size, LARGEST_READ + 1);
        large.set_len(3).unwrap();
        assert_eq!(folder.read("data/large.parquet").unwrap().unwrap().len(), 3);
    }

    #[test]
    fn a_file_is_written_with_the_folders_above_it_and_replaces_the_one_there() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        folder.write("output/tables/first.tex", b"a table").unwrap();
        assert_eq!(
            fs::read(place.project.join("output/tables/first.tex")).unwrap(),
            b"a table"
        );
        folder.write("scripts/main.zeff", b"let a = 2\n").unwrap();
        assert_eq!(
            fs::read_to_string(place.project.join("scripts/main.zeff")).unwrap(),
            "let a = 2\n"
        );
        // An empty file is a file.
        folder.write("notes.txt", b"").unwrap();
        assert_eq!(fs::read(place.project.join("notes.txt")).unwrap(), b"");
        // Nothing is left beside what was written.
        assert_eq!(
            all(&place.project),
            [
                "data/",
                "notes.txt",
                "output/tables/first.tex",
                "scripts/main.zeff",
                "zeff.toml"
            ]
        );
    }

    #[test]
    fn a_file_keeps_who_may_read_and_run_it_when_it_is_written_again() {
        let place = place();
        let script = place.project.join("scripts/run.sh");
        fs::write(&script, "#!/bin/sh\n").unwrap();
        fs::set_permissions(&script, fs::Permissions::from_mode(0o750)).unwrap();
        let folder = Folder::at(&place.project).unwrap();
        folder
            .write("scripts/run.sh", b"#!/bin/sh\necho\n")
            .unwrap();
        let mode = fs::metadata(&script).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o750);
    }

    #[test]
    fn a_file_marked_read_only_is_not_written() {
        let place = place();
        let kept = place.project.join("data/raw.csv");
        fs::write(&kept, "a,b\n1,2\n").unwrap();
        fs::set_permissions(&kept, fs::Permissions::from_mode(0o444)).unwrap();
        let folder = Folder::at(&place.project).unwrap();
        let read_only = Err(Refused::ReadOnly {
            path: "data/raw.csv".to_string(),
        });
        assert_eq!(folder.write("data/raw.csv", b"changed"), read_only);
        assert_eq!(fs::read_to_string(&kept).unwrap(), "a,b\n1,2\n");
        assert_eq!(names(&folder.list("data").unwrap()), ["raw.csv"]);
        // It is read all the same.
        assert_eq!(
            folder.read("data/raw.csv").unwrap().as_deref(),
            Some(b"a,b\n1,2\n".as_slice())
        );
        // Locked in the Finder, which is another mark than who may write it.
        fs::set_permissions(&kept, fs::Permissions::from_mode(0o644)).unwrap();
        let chflags = |flag: &str| {
            let done =
                crate::programs::status(std::process::Command::new("chflags").arg(flag).arg(&kept))
                    .unwrap();
            assert!(done.success());
        };
        chflags("uchg");
        let locked = folder.write("data/raw.csv", b"changed");
        chflags("nouchg");
        assert_eq!(locked, read_only);
        assert_eq!(fs::read_to_string(&kept).unwrap(), "a,b\n1,2\n");
        assert_eq!(names(&folder.list("data").unwrap()), ["raw.csv"]);
        // The marks taken off, it is written.
        folder.write("data/raw.csv", b"changed").unwrap();
        assert_eq!(fs::read_to_string(&kept).unwrap(), "changed");
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn a_file_written_again_keeps_the_day_it_was_made() {
        use std::os::macos::fs::FileTimesExt;
        use std::time::{Duration, SystemTime};
        let place = place();
        let script = place.project.join("scripts/main.zeff");
        let made = UNIX_EPOCH + Duration::from_secs(1_600_000_000);
        File::options()
            .write(true)
            .open(&script)
            .unwrap()
            .set_times(fs::FileTimes::new().set_created(made))
            .unwrap();
        assert_eq!(fs::metadata(&script).unwrap().created().unwrap(), made);
        let folder = Folder::at(&place.project).unwrap();
        folder.write("scripts/main.zeff", b"let a = 2\n").unwrap();
        let after = fs::metadata(&script).unwrap();
        assert_eq!(after.created().unwrap(), made);
        // And it says that it was written now.
        let written = after.modified().unwrap();
        assert!(SystemTime::now().duration_since(written).unwrap() < Duration::from_secs(60));
    }

    #[test]
    fn a_write_cut_short_leaves_the_old_file() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let before = all(&place.project);
        // A write that is cut short never comes to its last word.
        let unasked = || -> bool { panic!("a write cut short was asked whether to go on") };
        let cut = folder.write_with(
            "scripts/main.zeff",
            |file| {
                file.write_all(b"let a = 2\nlet b =")?;
                Err(io::Error::other("the disk is full"))
            },
            unasked,
        );
        assert_eq!(
            cut,
            Err(Refused::Io {
                deed: Deed::Write,
                path: "scripts/main.zeff".to_string(),
                why: "the disk is full".to_string()
            })
        );
        assert_eq!(
            fs::read_to_string(place.project.join("scripts/main.zeff")).unwrap(),
            "let a = 1\n"
        );
        // Nothing half-written is left beside it.
        assert_eq!(all(&place.project), before);
        // The same for a file that was not there: none is made.
        let cut = folder.write_with(
            "scripts/new.zeff",
            |file| {
                file.write_all(b"let")?;
                Err(io::Error::other("the disk is full"))
            },
            unasked,
        );
        assert!(cut.is_err());
        assert_eq!(all(&place.project), before);
        // And none of the folders that were made for it is left.
        let cut = folder.write_with(
            "output/tables/new.tex",
            |file| {
                file.write_all(b"\\begin")?;
                Err(io::Error::other("the disk is full"))
            },
            unasked,
        );
        assert!(cut.is_err());
        assert_eq!(all(&place.project), before);
        // A folder that was there stays, with a new one unmade under it.
        let cut = folder.write_with(
            "data/2026/new.csv",
            |_| Err(io::Error::other("the disk is full")),
            unasked,
        );
        assert!(cut.is_err());
        assert_eq!(all(&place.project), before);
        assert!(place.project.join("data").is_dir());
    }

    #[test]
    fn a_disk_that_refuses_the_full_flush_takes_the_file_by_the_plain_one() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let main = place.project.join("scripts/main.zeff");
        let before = all(&place.project);
        let says = |code: i32| -> io::Result<()> { Err(io::Error::from_raw_os_error(code)) };
        // A share says that it cannot do the full flush (WebDAV: "inappropriate ioctl for
        // device"). The plain flush is asked in its place, and the file is saved whole.
        let asked = std::cell::Cell::new(0);
        let done = folder.write_by(
            "scripts/main.zeff",
            |file| file.write_all(b"let a = 2\n"),
            |file| {
                // All of it is in the file beside, and the file itself is as it was.
                assert_eq!(fs::read_to_string(&main).unwrap(), "let a = 1\n");
                flush::safe_by(
                    file,
                    |_| says(libc::ENOTTY),
                    |file| {
                        asked.set(asked.get() + 1);
                        flush::plain(file)
                    },
                )
            },
            || true,
        );
        assert_eq!(done, Ok(true));
        assert_eq!(asked.get(), 1);
        assert_eq!(fs::read_to_string(&main).unwrap(), "let a = 2\n");
        assert_eq!(all(&place.project), before);
        // Where the plain flush fails too, or the full one fails in any other way, the file
        // is refused with the system's words: it is as it was, with nothing beside it, and
        // the last word is never asked.
        let unasked = || -> bool { panic!("a file that is not safe was asked whether to go on") };
        for (full, plain) in [
            (libc::ENOTTY, Some(libc::EIO)),
            (libc::ENOTSUP, Some(libc::ENOSPC)),
            (libc::EIO, None),
            (libc::ENOSPC, None),
            (libc::EDQUOT, None),
        ] {
            let done = folder.write_by(
                "scripts/main.zeff",
                |file| file.write_all(b"let a = 3\n"),
                |file| {
                    flush::safe_by(
                        file,
                        |_| says(full),
                        |_| match plain {
                            Some(code) => says(code),
                            None => panic!("the plain flush was asked after {full}"),
                        },
                    )
                },
                unasked,
            );
            let why = io::Error::from_raw_os_error(plain.unwrap_or(full)).to_string();
            assert_eq!(
                done,
                Err(Refused::Io {
                    deed: Deed::Write,
                    path: "scripts/main.zeff".to_string(),
                    why
                }),
                "{full} {plain:?}"
            );
            assert_eq!(fs::read_to_string(&main).unwrap(), "let a = 2\n");
            assert_eq!(all(&place.project), before);
        }
        // The same of a file that was not there, in a folder made for it: nothing is left.
        let done = folder.write_by(
            "output/tables/new.tex",
            |file| file.write_all(b"\\begin"),
            |_| says(libc::EIO),
            unasked,
        );
        assert!(done.is_err());
        assert_eq!(all(&place.project), before);
    }

    #[test]
    fn a_file_is_put_plainly_where_nothing_lies_and_nowhere_else() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let every: Vec<u8> = (0..=255).collect();
        // A file that is not there is written, with the folders above it, and nothing is left
        // beside it of the way it was written.
        let before = all(&place.project);
        folder.put("output/tables/every.bin", &every).unwrap();
        folder.put("notes.md", b"").unwrap();
        assert_eq!(
            fs::read(place.project.join("output/tables/every.bin")).unwrap(),
            every
        );
        assert_eq!(fs::read(place.project.join("notes.md")).unwrap(), b"");
        let mut wanted = before.clone();
        wanted.extend([
            "notes.md".to_string(),
            "output/tables/every.bin".to_string(),
        ]);
        wanted.sort();
        let mut now = all(&place.project);
        now.sort();
        assert_eq!(now, wanted);

        // What lies at the path already is left as it is: a file, and a folder.
        let before = all(&place.project);
        let taken = |path: &str| {
            Err(Refused::Taken {
                path: path.to_string(),
            })
        };
        assert_eq!(
            folder.put("scripts/main.zeff", b"let a = 2\n"),
            taken("scripts/main.zeff")
        );
        assert_eq!(
            fs::read_to_string(place.project.join("scripts/main.zeff")).unwrap(),
            "let a = 1\n"
        );
        assert_eq!(folder.put("scripts", b"x"), taken("scripts"));
        // A path that is never written is refused as a writing refuses it, and a file on
        // the way is not written through.
        assert_eq!(
            folder.put(".zeff/cache/x", b"x"),
            Err(Refused::EnginesOwn {
                path: ".zeff/cache/x".to_string()
            })
        );
        assert_eq!(
            folder.put(".ZEFF/cache/x", b"x"),
            Err(Refused::EnginesOwn {
                path: ".ZEFF/cache/x".to_string()
            })
        );
        assert_eq!(
            folder.put("data/.x.csv.zemp-saving", b"x"),
            Err(Refused::AppsOwn {
                path: "data/.x.csv.zemp-saving".to_string()
            })
        );
        for bad in ["", "../out.txt", "a//b", "a/./b", "a\\b", "a/\0"] {
            assert_eq!(
                folder.put(bad, b"x"),
                Err(Refused::BadPath(bad.to_string())),
                "{bad:?}"
            );
        }
        assert_eq!(
            folder.put("scripts/main.zeff/inside.txt", b"x"),
            Err(Refused::FileInTheWay {
                path: "scripts/main.zeff".to_string()
            })
        );
        // And none of the folders made for a file that was then refused is left.
        let long = "n".repeat(LONGEST_NAME + 1);
        assert!(matches!(
            folder.put(&format!("new/deeper/{long}"), b"x"),
            Err(Refused::Io { .. })
        ));
        assert_eq!(all(&place.project), before);
    }

    #[test]
    fn a_file_is_not_put_through_a_link_out_of_the_folder() {
        let place = place();
        let outside = place.project.parent().unwrap().join("outside");
        fs::create_dir_all(&outside).unwrap();
        std::os::unix::fs::symlink(&outside, place.project.join("out")).unwrap();
        std::os::unix::fs::symlink(outside.join("file.txt"), place.project.join("link.txt"))
            .unwrap();
        let folder = Folder::at(&place.project).unwrap();
        assert!(matches!(
            folder.put("out/new.txt", b"x"),
            Err(Refused::LinkOut { .. })
        ));
        assert!(folder.put("link.txt", b"x").is_err());
        assert_eq!(fs::read_dir(&outside).unwrap().count(), 0);

        // Nor through a link inside the folder that leads into the engine's own.
        let caches = place.project.join(".zeff").join("cache");
        fs::create_dir_all(&caches).unwrap();
        std::os::unix::fs::symlink(&caches, place.project.join("shortcut")).unwrap();
        assert_eq!(
            folder.put("shortcut/x.bin", b"x"),
            Err(Refused::EnginesOwn {
                path: "shortcut/x.bin".to_string()
            })
        );
        assert_eq!(fs::read_dir(&caches).unwrap().count(), 0);
    }

    #[test]
    fn a_file_is_moved_into_its_place_only_where_its_writer_still_says_so() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let before = all(&place.project);
        let script = place.project.join("scripts/main.zeff");
        // The writer is asked when all of the new file is on the disk beside the old one,
        // which is as it was.
        let mut found = Vec::new();
        let written = folder.write_where("scripts/main.zeff", b"let a = 2\n", || {
            assert_eq!(fs::read_to_string(&script).unwrap(), "let a = 1\n");
            for path in all(&place.project) {
                if !before.contains(&path) {
                    found.push(fs::read_to_string(place.project.join(&path)).unwrap());
                }
            }
            false
        });
        assert_eq!(written, Ok(false));
        assert_eq!(found, ["let a = 2\n"]);
        // It said no: the old file is as it was, and nothing is left beside it.
        assert_eq!(fs::read_to_string(&script).unwrap(), "let a = 1\n");
        assert_eq!(all(&place.project), before);
        // Nor is a file made where none was, nor a folder that was made for it left.
        assert_eq!(
            folder.write_where("scripts/new.zeff", b"let", || false),
            Ok(false)
        );
        assert_eq!(
            folder.write_where("output/tables/new.tex", b"\\begin", || false),
            Ok(false)
        );
        assert_eq!(all(&place.project), before);
        // What another program writes in that moment is what the file holds afterwards.
        let written = folder.write_where("scripts/main.zeff", b"let a = 2\n", || {
            fs::write(&script, "let a = 3\n").unwrap();
            false
        });
        assert_eq!(written, Ok(false));
        assert_eq!(fs::read_to_string(&script).unwrap(), "let a = 3\n");
        assert_eq!(all(&place.project), before);
        // Where the writer says yes, the file is written, as `write` writes it.
        assert_eq!(
            folder.write_where("scripts/main.zeff", b"let a = 2\n", || true),
            Ok(true)
        );
        assert_eq!(fs::read_to_string(&script).unwrap(), "let a = 2\n");
        assert_eq!(
            folder.write_where("output/tables/new.tex", b"\\begin", || true),
            Ok(true)
        );
        assert_eq!(
            fs::read_to_string(place.project.join("output/tables/new.tex")).unwrap(),
            "\\begin"
        );
        // A path that is never written is refused before anything is asked.
        let unasked = || -> bool { panic!("a file that is never written was asked about") };
        assert!(folder.write_where(".zeff/open.lock", b"", unasked).is_err());
    }

    #[test]
    fn a_folder_that_cannot_be_made_leaves_none_of_those_made_on_the_way() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let before = all(&place.project);
        // A name longer than a name may be: the folders above it are made first.
        let long = "n".repeat(LONGEST_NAME + 1);
        let refused = folder.make(&format!("output/figures/{long}/final"));
        let Err(Refused::Io {
            deed: Deed::Make,
            path,
            ..
        }) = refused
        else {
            panic!("a name too long is refused by the system: {refused:?}");
        };
        assert_eq!(path, format!("output/figures/{long}"));
        assert_eq!(all(&place.project), before);
        assert!(folder
            .write(&format!("output/{long}/table.tex"), b"x")
            .is_err());
        assert_eq!(all(&place.project), before);
    }

    #[test]
    fn what_a_crash_left_half_written_is_not_listed_and_the_next_save_replaces_it() {
        let place = place();
        let left = place.project.join("scripts/.main.zeff.zemp-saving");
        fs::write(&left, "let a = 2\nlet b =").unwrap();
        let folder = Folder::at(&place.project).unwrap();
        assert_eq!(names(&folder.list("scripts").unwrap()), ["main.zeff"]);
        assert_eq!(
            fs::read_to_string(place.project.join("scripts/main.zeff")).unwrap(),
            "let a = 1\n"
        );
        folder.write("scripts/main.zeff", b"let a = 3\n").unwrap();
        assert!(!left.exists());
        assert_eq!(
            fs::read_to_string(place.project.join("scripts/main.zeff")).unwrap(),
            "let a = 3\n"
        );
        // A link left under that name is removed, never written through.
        symlink(place.outside.join("secret.txt"), &left).unwrap();
        folder.write("scripts/main.zeff", b"let a = 4\n").unwrap();
        assert_eq!(
            fs::read_to_string(place.outside.join("secret.txt")).unwrap(),
            "not the project's"
        );
        assert!(fs::symlink_metadata(&left).is_err());
    }

    #[test]
    fn a_name_as_long_as_a_name_may_be_is_still_written_whole() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let long = format!("{}.txt", "n".repeat(LONGEST_NAME - 4));
        assert_eq!(long.len(), LONGEST_NAME);
        folder.write(&long, b"kept").unwrap();
        assert_eq!(fs::read(place.project.join(&long)).unwrap(), b"kept");
        assert_eq!(folder.list("").unwrap().len(), 4);
        // Two long names have two names while they are written, and each is known for what
        // it is.
        let one = saving_name(OsStr::new(&long));
        let other = saving_name(OsStr::new(&long.replace(".txt", ".csv")));
        assert_ne!(one, other);
        assert!(one.len() <= LONGEST_NAME);
        assert!(saving(one.to_str().unwrap()));
        assert_eq!(
            saving_name(OsStr::new("main.zeff")),
            ".main.zeff.zemp-saving"
        );
        assert!(saving(".main.zeff.zemp-saving"));
        assert!(!saving("main.zeff"));
        assert!(!saving(".gitignore"));
        assert!(!saving("notes.zemp-saving"));
    }

    #[test]
    fn nothing_is_written_under_a_name_the_app_keeps_for_a_file_being_written() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let before = all(&place.project);
        let own = |path: &str| {
            Err(Refused::AppsOwn {
                path: path.to_string(),
            })
        };
        let long = saving_name(OsStr::new(&"n".repeat(LONGEST_NAME)))
            .into_string()
            .unwrap();
        for name in [".main.zeff.zemp-saving", long.as_str()] {
            let inside = format!("scripts/{name}");
            assert_eq!(folder.write(&inside, b"x"), own(&inside));
            assert_eq!(folder.make(&inside), own(&inside));
            let under = format!("{name}/notes.txt");
            assert_eq!(folder.write(&under, b"x"), own(&under));
        }
        assert_eq!(all(&place.project), before);
        // One that was left is removed like any file.
        fs::write(place.project.join("scripts/.main.zeff.zemp-saving"), "x").unwrap();
        folder.remove("scripts/.main.zeff.zemp-saving").unwrap();
        assert_eq!(all(&place.project), before);
    }

    #[test]
    fn a_name_with_a_backslash_in_it_is_listed_and_not_gone_into() {
        let place = place();
        // As a zip made on Windows leaves them, opened by a program that does not know.
        fs::write(place.project.join("data\\wages.csv"), "a\n1\n").unwrap();
        fs::create_dir(place.project.join("old\\figures")).unwrap();
        fs::write(place.project.join("old\\figures/one.svg"), "<svg/>").unwrap();
        let folder = Folder::at(&place.project).unwrap();
        let top = folder.list("").unwrap();
        assert_eq!(
            names(&top),
            [
                "data",
                "data\\wages.csv",
                "old\\figures",
                "scripts",
                "zeff.toml"
            ]
        );
        for at in [1, 2] {
            assert_eq!(
                (top[at].kind, top[at].size, top[at].changed),
                (Kind::File, 0, None)
            );
        }
        assert_eq!(
            folder.read("data\\wages.csv"),
            Err(Refused::BadPath("data\\wages.csv".to_string()))
        );
        assert_eq!(
            folder.list("old\\figures"),
            Err(Refused::BadPath("old\\figures".to_string()))
        );
    }

    #[test]
    fn a_folder_is_made_with_those_above_it() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        folder.make("output/figures/final").unwrap();
        assert!(place.project.join("output/figures/final").is_dir());
        // One that is there stays as it is, and the project's folder is there.
        folder.make("scripts").unwrap();
        folder.make("").unwrap();
        assert_eq!(names(&folder.list("scripts").unwrap()), ["main.zeff"]);
    }

    #[test]
    fn a_file_in_the_way_of_a_folder_and_a_folder_in_the_way_of_a_file_are_said() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        let in_the_way = Refused::FileInTheWay {
            path: "zeff.toml".to_string(),
        };
        assert_eq!(folder.make("zeff.toml"), Err(in_the_way.clone()));
        assert_eq!(folder.make("zeff.toml/inside"), Err(in_the_way.clone()));
        assert_eq!(folder.write("zeff.toml/inside.txt", b"x"), Err(in_the_way));
        assert_eq!(
            folder.write("scripts", b"x"),
            Err(Refused::FolderInTheWay {
                path: "scripts".to_string()
            })
        );
        assert_eq!(folder.write("", b"x"), Err(Refused::BadPath(String::new())));
        assert_eq!(
            all(&place.project),
            ["data/", "scripts/main.zeff", "zeff.toml"]
        );
    }

    #[test]
    fn a_file_or_a_folder_with_all_it_holds_is_removed() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        folder.write("output/tables/first.tex", b"a table").unwrap();
        folder.remove("output/tables/first.tex").unwrap();
        assert_eq!(all(&place.project.join("output")), ["tables/"]);
        folder
            .write("output/tables/second.tex", b"another")
            .unwrap();
        folder.remove("output").unwrap();
        assert!(!place.project.join("output").exists());
        // Nothing where there is none, and the project's folder itself is not removed.
        folder.remove("output").unwrap();
        folder.remove("output/tables/first.tex").unwrap();
        folder.remove("zeff.toml/inside").unwrap();
        folder.remove("").unwrap();
        assert_eq!(
            all(&place.project),
            ["data/", "scripts/main.zeff", "zeff.toml"]
        );
    }

    #[test]
    fn no_path_as_written_leaves_the_folder() {
        let place = place();
        let folder = Folder::at(&place.project).unwrap();
        for path in [
            "..",
            "../elsewhere/secret.txt",
            "scripts/../../elsewhere/secret.txt",
            "scripts/..",
            ".",
            "./zeff.toml",
            "scripts/./main.zeff",
            "/etc/hosts",
            "scripts//main.zeff",
            "scripts/",
            "/",
            "scripts\\main.zeff",
            "..\\elsewhere",
            "scripts/main.zeff\0",
            "\0",
        ] {
            fn bad<T>(path: &str) -> Result<T, Refused> {
                Err(Refused::BadPath(path.to_string()))
            }
            assert_eq!(folder.list(path), bad(path), "list {path:?}");
            assert_eq!(folder.kind(path), bad(path), "kind {path:?}");
            assert_eq!(folder.read(path), bad(path), "read {path:?}");
            assert_eq!(folder.write(path, b"x"), bad(path), "write {path:?}");
            assert_eq!(folder.make(path), bad(path), "make {path:?}");
            assert_eq!(folder.remove(path), bad(path), "remove {path:?}");
        }
        assert_eq!(fs::read_dir(&place.outside).unwrap().count(), 1);
        assert_eq!(
            all(&place.project),
            ["data/", "scripts/main.zeff", "zeff.toml"]
        );
        // Dots in a name are a name's own.
        folder.write("data/..hidden", b"x").unwrap();
        folder.write("data/a..b", b"x").unwrap();
        folder.write("data/...", b"x").unwrap();
        assert_eq!(
            names(&folder.list("data").unwrap()),
            ["...", "..hidden", "a..b"]
        );
    }

    #[test]
    fn a_link_that_leads_out_of_the_folder_is_not_followed() {
        let place = place();
        fs::create_dir(place.outside.join("shared")).unwrap();
        fs::write(place.outside.join("shared/census.csv"), "a\n1\n").unwrap();
        symlink(place.outside.join("shared"), place.project.join("data/raw")).unwrap();
        symlink(
            place.outside.join("secret.txt"),
            place.project.join("data/secret.txt"),
        )
        .unwrap();
        let folder = Folder::at(&place.project).unwrap();
        let out = |path: &str, to: &str| Refused::LinkOut {
            path: path.to_string(),
            to: place.outside.join(to),
        };

        // Each is listed, as a file of no size, and is something that is there.
        assert_eq!(
            folder.list("data").unwrap(),
            [
                Entry {
                    name: "raw".to_string(),
                    kind: Kind::File,
                    size: 0,
                    changed: None
                },
                Entry {
                    name: "secret.txt".to_string(),
                    kind: Kind::File,
                    size: 0,
                    changed: None
                },
            ]
        );
        assert_eq!(folder.kind("data/raw").unwrap(), Some(Kind::File));
        assert_eq!(folder.kind("data/secret.txt").unwrap(), Some(Kind::File));

        // Reading says why; nothing is read through it.
        assert_eq!(
            folder.read("data/secret.txt"),
            Err(out("data/secret.txt", "secret.txt"))
        );
        assert_eq!(folder.read("data/raw"), Err(out("data/raw", "shared")));
        // What lies beyond the link is not there, for this folder.
        assert_eq!(folder.list("data/raw").unwrap(), []);
        assert_eq!(folder.kind("data/raw/census.csv").unwrap(), None);
        assert_eq!(folder.read("data/raw/census.csv").unwrap(), None);

        // Nothing is written or made through it, and nothing beyond it is removed.
        assert_eq!(
            folder.write("data/secret.txt", b"changed"),
            Err(out("data/secret.txt", "secret.txt"))
        );
        assert_eq!(
            folder.write("data/raw/new.csv", b"x"),
            Err(out("data/raw", "shared"))
        );
        assert_eq!(folder.make("data/raw/sub"), Err(out("data/raw", "shared")));
        assert_eq!(folder.make("data/raw"), Err(out("data/raw", "shared")));
        folder.remove("data/raw/census.csv").unwrap();
        assert_eq!(all(&place.outside), ["secret.txt", "shared/census.csv"]);
        assert_eq!(
            fs::read_to_string(place.outside.join("secret.txt")).unwrap(),
            "not the project's"
        );

        // Removing the link removes the link, and what it leads to stays.
        folder.remove("data/raw").unwrap();
        folder.remove("data/secret.txt").unwrap();
        assert_eq!(folder.list("data").unwrap(), []);
        assert_eq!(all(&place.outside), ["secret.txt", "shared/census.csv"]);
    }

    #[test]
    fn a_folder_with_a_link_out_in_it_is_removed_without_what_the_link_leads_to() {
        let place = place();
        fs::create_dir(place.project.join("old")).unwrap();
        symlink(&place.outside, place.project.join("old/elsewhere")).unwrap();
        let folder = Folder::at(&place.project).unwrap();
        folder.remove("old").unwrap();
        assert!(!place.project.join("old").exists());
        assert_eq!(all(&place.outside), ["secret.txt"]);
    }

    #[test]
    fn a_link_that_leads_to_nothing_or_round_on_itself_is_not_followed() {
        let place = place();
        symlink(
            place.project.join("data/moved-away.csv"),
            place.project.join("data/latest.csv"),
        )
        .unwrap();
        symlink(
            place.project.join("data/round"),
            place.project.join("data/round"),
        )
        .unwrap();
        let folder = Folder::at(&place.project).unwrap();
        assert_eq!(
            names(&folder.list("data").unwrap()),
            ["latest.csv", "round"]
        );
        let nothing = Refused::LinkToNothing {
            path: "data/latest.csv".to_string(),
        };
        assert_eq!(folder.read("data/latest.csv"), Err(nothing.clone()));
        // A file is not made where the link points: the link is not written through.
        assert_eq!(folder.write("data/latest.csv", b"x"), Err(nothing));
        assert!(!place.project.join("data/moved-away.csv").exists());
        let Err(Refused::Io { path, .. }) = folder.read("data/round") else {
            panic!("a link that leads to itself is not read");
        };
        assert_eq!(path, "data/round");
        folder.remove("data/latest.csv").unwrap();
        folder.remove("data/round").unwrap();
        assert_eq!(folder.list("data").unwrap(), []);
    }

    #[test]
    fn a_link_that_stays_inside_the_folder_is_followed() {
        let place = place();
        fs::create_dir_all(place.project.join("shared/2026")).unwrap();
        fs::write(place.project.join("shared/2026/wages.csv"), "a\n1\n").unwrap();
        symlink(
            place.project.join("shared/2026"),
            place.project.join("data/current"),
        )
        .unwrap();
        // A link written from where it lies, as the Finder and `ln -s` write one.
        symlink(
            "../shared/2026/wages.csv",
            place.project.join("data/wages.csv"),
        )
        .unwrap();
        let folder = Folder::at(&place.project).unwrap();

        let data = folder.list("data").unwrap();
        assert_eq!(names(&data), ["current", "wages.csv"]);
        assert_eq!(data[0].kind, Kind::Folder);
        assert_eq!((data[1].kind, data[1].size), (Kind::File, 4));
        assert_eq!(names(&folder.list("data/current").unwrap()), ["wages.csv"]);
        assert_eq!(
            folder.read("data/current/wages.csv").unwrap().as_deref(),
            Some(b"a\n1\n".as_slice())
        );
        assert_eq!(
            folder.read("data/wages.csv").unwrap().as_deref(),
            Some(b"a\n1\n".as_slice())
        );

        // Written through: the link stays a link, and the file it leads to is changed.
        folder.write("data/wages.csv", b"a\n2\n").unwrap();
        assert!(fs::symlink_metadata(place.project.join("data/wages.csv"))
            .unwrap()
            .file_type()
            .is_symlink());
        assert_eq!(
            fs::read_to_string(place.project.join("shared/2026/wages.csv")).unwrap(),
            "a\n2\n"
        );
        folder.write("data/current/more.csv", b"b\n").unwrap();
        assert!(place.project.join("shared/2026/more.csv").is_file());

        // Removed, the link goes and what it led to stays.
        folder.remove("data/current").unwrap();
        folder.remove("data/wages.csv").unwrap();
        assert_eq!(
            all(&place.project.join("shared")),
            ["2026/more.csv", "2026/wages.csv"]
        );
    }

    #[test]
    fn links_do_not_lead_round_for_ever() {
        let place = place();
        // A link back to the folder it lies in, one to the project's folder itself, and two
        // folders that link to one another.
        symlink(place.project.join("data"), place.project.join("data/again")).unwrap();
        symlink(&place.project, place.project.join("scripts/whole")).unwrap();
        fs::create_dir(place.project.join("a")).unwrap();
        fs::create_dir(place.project.join("b")).unwrap();
        fs::write(place.project.join("b/in-b.txt"), "b").unwrap();
        symlink(place.project.join("b"), place.project.join("a/to-b")).unwrap();
        symlink(place.project.join("a"), place.project.join("b/to-a")).unwrap();
        let folder = Folder::at(&place.project).unwrap();

        let back = |path: &str| Refused::LinkBack {
            path: path.to_string(),
        };
        assert_eq!(folder.read("data/again"), Err(back("data/again")));
        assert_eq!(folder.read("scripts/whole"), Err(back("scripts/whole")));
        assert_eq!(folder.kind("data/again").unwrap(), Some(Kind::File));
        assert_eq!(folder.list("data/again").unwrap(), []);
        assert_eq!(folder.make("data/again/sub"), Err(back("data/again")));

        // One link to a folder is followed along a path; the next is not.
        assert_eq!(folder.kind("a/to-b").unwrap(), Some(Kind::Folder));
        assert_eq!(names(&folder.list("a/to-b").unwrap()), ["in-b.txt", "to-a"]);
        assert_eq!(folder.kind("a/to-b/to-a").unwrap(), Some(Kind::File));
        assert_eq!(folder.read("a/to-b/to-a"), Err(back("a/to-b/to-a")));

        // So a walk of the whole folder, going into every folder listed, ends.
        fn walk(folder: &Folder, path: &str, seen: &mut Vec<String>) {
            for entry in folder.list(path).unwrap() {
                let at = if path.is_empty() {
                    entry.name.clone()
                } else {
                    format!("{path}/{}", entry.name)
                };
                seen.push(at.clone());
                assert!(seen.len() < 100, "the walk goes round: {seen:?}");
                if entry.kind == Kind::Folder {
                    walk(folder, &at, seen);
                }
            }
        }
        let mut seen = Vec::new();
        walk(&folder, "", &mut seen);
        assert_eq!(
            seen,
            [
                "a",
                "a/to-b",
                "a/to-b/in-b.txt",
                "a/to-b/to-a",
                "b",
                "b/in-b.txt",
                "b/to-a",
                "b/to-a/to-b",
                "data",
                "data/again",
                "scripts",
                "scripts/main.zeff",
                "scripts/whole",
                "zeff.toml"
            ]
        );
    }

    #[test]
    fn a_link_reached_through_a_link_is_not_followed() {
        let place = place();
        fs::create_dir_all(place.project.join("store/v2/tables")).unwrap();
        fs::create_dir(place.project.join("store/figures")).unwrap();
        fs::write(place.project.join("store/figures/one.svg"), "<svg/>").unwrap();
        symlink(
            place.project.join("store/figures"),
            place.project.join("store/v2/figures"),
        )
        .unwrap();
        symlink(place.project.join("store/v2"), place.project.join("output")).unwrap();
        let folder = Folder::at(&place.project).unwrap();
        // By its own path the folder is reached through one link, and is followed.
        assert_eq!(
            names(&folder.list("store/v2/figures").unwrap()),
            ["one.svg"]
        );
        // Through `output`, itself a link, it is a second link on the path.
        assert_eq!(
            names(&folder.list("output").unwrap()),
            ["figures", "tables"]
        );
        assert_eq!(folder.kind("output/figures").unwrap(), Some(Kind::File));
        assert_eq!(
            folder.read("output/figures"),
            Err(Refused::LinkAfterLink {
                path: "output/figures".to_string()
            })
        );
        assert_eq!(folder.list("output/figures").unwrap(), []);
        // A link to a file is followed wherever it is reached.
        symlink(
            place.project.join("store/figures/one.svg"),
            place.project.join("store/v2/first.svg"),
        )
        .unwrap();
        assert_eq!(
            folder.read("output/first.svg").unwrap().as_deref(),
            Some(b"<svg/>".as_slice())
        );
    }

    #[test]
    fn nothing_of_the_engines_own_folder_is_changed() {
        let place = place();
        fs::create_dir_all(place.project.join(".zeff/runs")).unwrap();
        fs::write(place.project.join(".zeff/open.lock"), "held").unwrap();
        fs::write(place.project.join(".zeff/runs/1.json"), "{}").unwrap();
        // A link inside the project that leads there.
        symlink(place.project.join(".zeff"), place.project.join("records")).unwrap();
        symlink(
            place.project.join(".zeff/open.lock"),
            place.project.join("lock.txt"),
        )
        .unwrap();
        let folder = Folder::at(&place.project).unwrap();
        let own = |path: &str| {
            Err(Refused::EnginesOwn {
                path: path.to_string(),
            })
        };
        assert_eq!(folder.write(".zeff/open.lock", b""), own(".zeff/open.lock"));
        assert_eq!(folder.write(".zeff/new.txt", b"x"), own(".zeff/new.txt"));
        assert_eq!(folder.make(".zeff/cache"), own(".zeff/cache"));
        assert_eq!(folder.make(".zeff"), own(".zeff"));
        assert_eq!(folder.remove(".zeff"), own(".zeff"));
        assert_eq!(folder.remove(".zeff/open.lock"), own(".zeff/open.lock"));
        assert_eq!(folder.remove(".zeff/runs"), own(".zeff/runs"));
        // Whatever the capitals, which a Mac's disk does not tell apart.
        assert_eq!(folder.remove(".ZEFF/open.lock"), own(".ZEFF/open.lock"));
        assert_eq!(folder.write(".Zeff/open.lock", b""), own(".Zeff/open.lock"));
        // And through a link inside the project.
        assert_eq!(folder.write("lock.txt", b""), own("lock.txt"));
        assert_eq!(
            folder.write("records/new.txt", b"x"),
            own("records/new.txt")
        );
        assert_eq!(folder.make("records/cache"), own("records/cache"));
        assert_eq!(folder.remove("records/open.lock"), own("records/open.lock"));
        assert_eq!(
            all(&place.project.join(".zeff")),
            ["open.lock", "runs/1.json"]
        );
        assert_eq!(
            fs::read_to_string(place.project.join(".zeff/open.lock")).unwrap(),
            "held"
        );
        // It is read like any other folder, and a link to it is removed like any other link.
        assert_eq!(
            folder.read(".zeff/open.lock").unwrap().as_deref(),
            Some(b"held".as_slice())
        );
        assert_eq!(names(&folder.list(".zeff").unwrap()), ["open.lock", "runs"]);
        folder.remove("records").unwrap();
        folder.remove("lock.txt").unwrap();
        assert_eq!(
            all(&place.project.join(".zeff")),
            ["open.lock", "runs/1.json"]
        );
        // A folder that only begins alike is the reader's own.
        folder.write(".zeff-notes/a.txt", b"x").unwrap();
        folder.write("data/.zeff/a.txt", b"x").unwrap();
    }

    /// The engine's folder is known by what it is on the disk, not by its name alone.
    #[test]
    fn the_engines_own_folder_is_kept_wherever_it_really_lies() {
        let place = place();
        // The engine's folder kept deeper in the project, and reached by a link.
        fs::create_dir_all(place.project.join("state/engine/runs")).unwrap();
        fs::write(place.project.join("state/engine/open.lock"), "held").unwrap();
        fs::write(place.project.join("state/notes.txt"), "the reader's").unwrap();
        symlink(
            place.project.join("state/engine"),
            place.project.join(".zeff"),
        )
        .unwrap();
        let folder = Folder::at(&place.project).unwrap();
        let own = |path: &str| {
            Err(Refused::EnginesOwn {
                path: path.to_string(),
            })
        };
        // By its real path, which does not name it.
        assert_eq!(
            folder.write("state/engine/open.lock", b""),
            own("state/engine/open.lock")
        );
        assert_eq!(
            folder.write("state/engine/new.txt", b"x"),
            own("state/engine/new.txt")
        );
        assert_eq!(folder.make("state/engine/cache"), own("state/engine/cache"));
        assert_eq!(
            folder.make("state/engine/cache/deep"),
            own("state/engine/cache")
        );
        assert_eq!(
            folder.remove("state/engine/open.lock"),
            own("state/engine/open.lock")
        );
        assert_eq!(folder.remove("state/engine/runs"), own("state/engine/runs"));
        assert_eq!(folder.remove("state/engine"), own("state/engine"));
        // A folder is not removed with the engine's folder in it.
        assert_eq!(folder.remove("state"), own("state"));
        // By its name, as ever.
        assert_eq!(folder.remove(".zeff"), own(".zeff"));
        assert_eq!(folder.write(".zeff/open.lock", b""), own(".zeff/open.lock"));
        assert_eq!(
            all(&place.project.join("state")),
            ["engine/open.lock", "engine/runs/", "notes.txt"]
        );
        // What lies beside it is the reader's own.
        folder.write("state/notes.txt", b"changed").unwrap();
        folder.write("state/more/notes.txt", b"new").unwrap();
        folder.remove("state/more").unwrap();
        folder.remove("state/notes.txt").unwrap();
        assert_eq!(
            all(&place.project.join("state")),
            ["engine/open.lock", "engine/runs/"]
        );
    }

    #[test]
    fn what_is_no_ordinary_file_is_listed_and_not_read() {
        let place = place();
        // A pipe: reading one would wait for ever for a program to write into it.
        let made = crate::programs::status(
            std::process::Command::new("mkfifo").arg(place.project.join("data/live.pipe")),
        )
        .unwrap();
        assert!(made.success());
        let folder = Folder::at(&place.project).unwrap();
        assert_eq!(names(&folder.list("data").unwrap()), ["live.pipe"]);
        assert_eq!(folder.kind("data/live.pipe").unwrap(), Some(Kind::File));
        let not_ordinary = Refused::NotOrdinary {
            path: "data/live.pipe".to_string(),
        };
        assert_eq!(folder.read("data/live.pipe"), Err(not_ordinary.clone()));
        // Nor is it looked at before a write: a pipe's length is 0, and it is not opened.
        assert_eq!(
            folder.look("data/live.pipe", &[0]),
            Err(not_ordinary.clone())
        );
        assert_eq!(folder.write("data/live.pipe", b"x"), Err(not_ordinary));
        folder.remove("data/live.pipe").unwrap();
        assert_eq!(folder.list("data").unwrap(), []);
    }

    #[test]
    fn a_folder_that_is_gone_or_reached_by_another_path_is_not_acted_on() {
        let place = place();
        assert!(Folder::at(&place.project).is_ok());
        assert_eq!(
            Folder::at(&place.project.join("no-such")).unwrap_err(),
            Refused::Gone
        );
        assert_eq!(
            Folder::at(&place.project.join("zeff.toml")).unwrap_err(),
            Refused::Gone
        );
        // The folder moved away, and another put where it was by a link: the path now leads
        // elsewhere, and is not the folder that was opened.
        let moved = place.project.with_file_name("wages-moved");
        fs::rename(&place.project, &moved).unwrap();
        assert_eq!(Folder::at(&place.project).unwrap_err(), Refused::Gone);
        symlink(&place.outside, &place.project).unwrap();
        assert_eq!(Folder::at(&place.project).unwrap_err(), Refused::Gone);
        assert_eq!(Folder::at(&moved).unwrap().root(), moved);
    }

    #[test]
    fn each_refusal_has_a_name_of_its_own() {
        let path = || "x".to_string();
        let all = [
            Refused::BadPath(path()),
            Refused::Gone,
            Refused::LinkOut {
                path: path(),
                to: PathBuf::from("/elsewhere"),
            },
            Refused::LinkToNothing { path: path() },
            Refused::LinkBack { path: path() },
            Refused::LinkAfterLink { path: path() },
            Refused::FileInTheWay { path: path() },
            Refused::FolderInTheWay { path: path() },
            Refused::ReadOnly { path: path() },
            Refused::NotOrdinary { path: path() },
            Refused::TooLarge {
                path: path(),
                size: 1,
            },
            Refused::EnginesOwn { path: path() },
            Refused::AppsOwn { path: path() },
            Refused::Io {
                deed: Deed::Read,
                path: path(),
                why: "no".to_string(),
            },
        ];
        let mut codes: Vec<_> = all.iter().map(Refused::code).collect();
        codes.sort_unstable();
        codes.dedup();
        assert_eq!(codes.len(), all.len());
    }
}
