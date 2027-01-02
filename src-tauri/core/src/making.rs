//! A project made by the app (Engine and Project Specification, section 2, `zeff new`; Zemp
//! Specification, section 4).
//!
//! **New project** makes what `zeff new` of the engine the app carries makes: the folder, its
//! `zeff.toml`, `scripts/main.zeff`, `data/` and the `.gitignore`, each to the character,
//! under a name held to the engine's own rule. The window's program does not link the engine,
//! which is a program of its own (`docs/decisions.md`, 1 January 2027), and the engine's
//! function writes a folder in its place where the app makes one whole or not at all. So the
//! three texts are the engine's own, written out here and held to its source letter for
//! letter at the commit the app carries (`tools/engines-own.mjs`; release 0.1, step 13a); and
//! the rule of a name and the folder made are held to what the engine's own command line
//! made (`tests/kept/zeff-new.json`) and said of each of a list of names
//! (`tests/kept/zeff-names.json`).
//!
//! A folder is made whole or not at all. It is built beside its place, under a name of the
//! app's own that begins with a full stop, and is given its name in one step when all of it
//! is on the disk; whatever fails before that, what was built is taken away. A folder that is
//! there is never changed: the name is first taken by making an empty folder of it, which the
//! system refuses where anything lies there, and the folder that was built then takes that
//! empty folder's place. And a project is never made inside another, which would read every
//! file of the inner one as its own.

use std::collections::BTreeSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};

use serde::Serialize;

use crate::folder::{self, Folder};
use crate::project::{self, MANIFEST};

/// The engine the app carries: the one a new project is pinned to (`base.json`).
pub const ENGINE: &str = "0.11.0";

/// The most characters a project's name has.
pub const LONGEST_NAME: usize = 64;

/// What a folder is called while it is being made, before it takes its name; the number of
/// this program and a count of its own follow.
const MAKING: &str = ".zemp-making";

/// A place for a new project, as the start window is told it: the folder, and the same as a
/// window shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Place {
    /// Where the place lies.
    pub folder: String,
    /// The same, from the reader's own folder (`~/…`) where it lies in it.
    pub shown: String,
}

impl Place {
    /// The place at `folder`, shown from the reader's own folder, `home`.
    pub fn of(folder: &Path, home: Option<&Path>) -> Place {
        Place {
            folder: folder.display().to_string(),
            shown: project::shown(folder, home),
        }
    }
}

/// The places the reader chose for a new project while the app has run. A project is made
/// in the usual place or in one of these, and nowhere else: the page names no place of its
/// own, so that nothing a page is brought to ask can have a folder made anywhere on the disk.
#[derive(Debug, Default)]
pub struct Places {
    chosen: BTreeSet<PathBuf>,
}

impl Places {
    /// The reader chose this place, in the system's own dialog.
    pub fn chose(&mut self, place: &Path) {
        self.chosen.insert(place.to_path_buf());
    }

    /// Whether a project may be made in `place`: it is the usual place, or one the reader
    /// chose. A place is known by the very path it was given under, and by no other writing
    /// of it.
    pub fn known(&self, usual: Option<&Path>, place: &Path) -> bool {
        usual == Some(place) || self.chosen.contains(place)
    }
}

/// Why a project was not made.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum NotMade {
    /// No name was given.
    NoName,
    /// Not written as a project's name is. `would_do` is the name in lowercase with `_` for
    /// each space, where that is a name.
    BadName {
        name: String,
        would_do: Option<String>,
    },
    /// The place is not a folder, or is not written from the top of the disk.
    NoPlace(PathBuf),
    /// The place lies in a project, whose project file is `outer`.
    InsideProject { place: PathBuf, outer: PathBuf },
    /// Something lies under that name already.
    Exists(PathBuf),
    /// The system does not let the app write in the place.
    Denied(PathBuf),
    /// The system refused for another reason; its own words are given.
    Io { place: PathBuf, why: String },
}

/// A name as it is typed, written the way the engine advises: each space an underscore, and
/// each capital of the English alphabet its small letter. What the field of the name makes
/// of what is typed in it (`src/start/naming.ts` is held to the same cases).
pub fn tidied(name: &str) -> String {
    name.chars()
        .map(|letter| {
            if letter.is_whitespace() {
                '_'
            } else {
                letter.to_ascii_lowercase()
            }
        })
        .collect()
}

/// Whether `name` is written as a project's name is: in lowercase letters and digits, with
/// `_` or `-` between words, beginning with a letter or a digit, of 64 characters at most.
/// It is the engine's own rule (`check_name` of its `create.rs`), step for step.
fn is_a_name(name: &str) -> bool {
    let allowed = |letter: char| {
        letter.is_ascii_lowercase() || letter.is_ascii_digit() || letter == '_' || letter == '-'
    };
    let begins = name
        .chars()
        .next()
        .is_some_and(|letter| letter.is_ascii_lowercase() || letter.is_ascii_digit());
    name.chars().all(allowed) && begins && name.len() <= LONGEST_NAME
}

/// Hold `name` to the rule of a project's name.
pub fn check_name(name: &str) -> Result<(), NotMade> {
    if name.is_empty() {
        return Err(NotMade::NoName);
    }
    if is_a_name(name) {
        return Ok(());
    }
    let tidy = tidied(name);
    Err(NotMade::BadName {
        name: name.to_string(),
        // The engine offers the tidied name even where it is too long to be one; a name is
        // offered here only if it is one.
        would_do: (tidy != name && is_a_name(&tidy)).then_some(tidy),
    })
}

/// The text of a new project's `zeff.toml`, as the engine writes it: each setting set in 26
/// columns, and its comment after it.
pub fn manifest_text(name: &str) -> String {
    let line = |setting: String, comment: &str| format!("{setting:<26}# {comment}\n");
    format!(
        "[project]\n{}{}{}",
        line(format!("name = \"{name}\""), "the project's name"),
        line(
            format!("zeff = \"{ENGINE}\""),
            "the engine this project runs on, exactly"
        ),
        line(
            "edition = \"preview\"".to_string(),
            "\"2027\" from Zeff 1.0.0"
        ),
    )
}

/// The text of a new project's `.gitignore`, as the engine writes it: what is rebuilt is left
/// out of Git, and so is the data unless the reader adds it on purpose.
pub const GITIGNORE: &str = "# Rebuilt on every run, so not shared.\n.zeff/cache/\n.zeff/fetched/\n.zeff/runs/\n.zeff/schemas/\n.zeff/open.lock\n.zeff/session.zeff\n.zemp/views.json\n\n# Data stays out of Git unless you add it on purpose.\ndata/\n";

/// The text of a new project's `scripts/main.zeff`, as the engine writes it.
pub const MAIN_SCRIPT: &str = "// scripts/main.zeff — the script `zeff run` starts from.\n// Put your data in data/ and read it with import(\"data/yourfile.csv\").\n";

/// The script a new project begins with, by its path in the project.
pub const MAIN_SCRIPT_AT: &str = "scripts/main.zeff";

/// The folder a new project keeps its data in.
pub const DATA: &str = "data";

fn refused_by_system(place: &Path, error: &io::Error) -> NotMade {
    if error.kind() == io::ErrorKind::PermissionDenied {
        NotMade::Denied(place.to_path_buf())
    } else {
        NotMade::Io {
            place: place.to_path_buf(),
            why: error.to_string(),
        }
    }
}

/// A place by its one true path, every link followed, as far as the place is there: where
/// its last folders are not yet made, they are written after the true path of the folder
/// that is.
fn real(place: &Path) -> Result<PathBuf, NotMade> {
    if !place.is_absolute() {
        return Err(NotMade::NoPlace(place.to_path_buf()));
    }
    let mut to_make = Vec::new();
    let mut there = place;
    loop {
        match fs::canonicalize(there) {
            Ok(mut real) => {
                real.extend(to_make.iter().rev());
                return Ok(real);
            }
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                let (Some(name), Some(above)) = (there.file_name(), there.parent()) else {
                    return Err(NotMade::NoPlace(place.to_path_buf()));
                };
                to_make.push(name.to_os_string());
                there = above;
            }
            Err(error) if error.kind() == io::ErrorKind::NotADirectory => {
                return Err(NotMade::NoPlace(place.to_path_buf()));
            }
            Err(error) => return Err(refused_by_system(place, &error)),
        }
    }
}

/// The project that a place lies in, by its project file: the nearest `zeff.toml` in the
/// place itself or in a folder above it. `place` is a true path (`real`).
pub fn outer_project(place: &Path) -> Option<PathBuf> {
    place
        .ancestors()
        .map(|folder| folder.join(MANIFEST))
        .find(|file| file.is_file())
}

/// How many folders of one name a place is looked through for a free one: `wages`, `wages 2`
/// and on to `wages 9999`.
pub const MOST_OF_A_NAME: u32 = 9999;

/// Each folder being made has a number of its own in this program.
static MADE: AtomicU32 = AtomicU32::new(0);

/// A folder that is being made: built beside its place, and given its name when it is whole.
/// Dropped before that, what was built is taken away.
#[derive(Debug)]
pub struct Making {
    place: PathBuf,
    beside: PathBuf,
    inside: Folder,
    named: bool,
}

impl Making {
    /// Begin a folder in `place`, which is made if it is not there. Nothing is begun in a
    /// place that lies in a project.
    pub fn begin(place: &Path) -> Result<Making, NotMade> {
        Self::begin_counting(place, || MADE.fetch_add(1, Ordering::Relaxed))
    }

    /// `begin`, with the count that tells this folder's name from the others left to `next`:
    /// the tests' way in to a name that is taken.
    fn begin_counting(place: &Path, mut next: impl FnMut() -> u32) -> Result<Making, NotMade> {
        let place = real(place)?;
        if let Some(outer) = outer_project(&place) {
            return Err(NotMade::InsideProject { place, outer });
        }
        match fs::create_dir_all(&place) {
            Ok(()) => {}
            Err(error)
                if matches!(
                    error.kind(),
                    io::ErrorKind::AlreadyExists | io::ErrorKind::NotADirectory
                ) =>
            {
                return Err(NotMade::NoPlace(place));
            }
            Err(error) => return Err(refused_by_system(&place, &error)),
        }
        if !place.is_dir() {
            return Err(NotMade::NoPlace(place));
        }
        // A name left by a program that was cut short is passed over, never reused.
        for _ in 0..100 {
            let beside = place.join(format!("{MAKING}-{}-{}", std::process::id(), next()));
            match fs::create_dir(&beside) {
                Ok(()) => {
                    let inside = Folder::at(&beside).map_err(|_| NotMade::Io {
                        place: place.clone(),
                        why: "the folder being made was taken away".to_string(),
                    });
                    return match inside {
                        Ok(inside) => Ok(Making {
                            place,
                            beside,
                            inside,
                            named: false,
                        }),
                        Err(why) => {
                            let _ = fs::remove_dir(&beside);
                            Err(why)
                        }
                    };
                }
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
                Err(error) => return Err(refused_by_system(&place, &error)),
            }
        }
        Err(NotMade::Io {
            place,
            why: "no name was free for the folder while it is made".to_string(),
        })
    }

    /// The place the folder is made in, by its one true path.
    pub fn place(&self) -> &Path {
        &self.place
    }

    /// Whether nothing lies in the place under `name`, a link not followed.
    pub fn free(&self, name: &str) -> bool {
        matches!(
            fs::symlink_metadata(self.place.join(name)),
            Err(error) if error.kind() == io::ErrorKind::NotFound
        )
    }

    fn built<T>(&self, done: Result<T, folder::Refused>) -> Result<T, NotMade> {
        done.map_err(|refused| match refused {
            folder::Refused::Io { why, .. } => NotMade::Io {
                place: self.place.clone(),
                why,
            },
            other => NotMade::Io {
                place: self.place.clone(),
                why: format!("the folder could not be built ({})", other.code()),
            },
        })
    }

    /// Write a file of the folder being made, by its path in it; the folders above it are
    /// made. It is held inside the folder, as a window's writing is (`folder`).
    pub fn write(&self, path: &str, bytes: &[u8]) -> Result<(), folder::Refused> {
        self.inside.write(path, bytes)
    }

    /// Put a file that is not there yet into the folder being made, by its path in it; the
    /// folders above it are made. What lies at the path already is left as it is, and the
    /// file is refused. A replication package's record is put too (`Folder::put_record`).
    pub fn put(&self, path: &str, bytes: &[u8]) -> Result<(), folder::Refused> {
        self.inside.put_record(path, bytes)
    }

    /// Make a folder of the folder being made, by its path in it.
    pub fn make(&self, path: &str) -> Result<(), folder::Refused> {
        self.inside.make(path)
    }

    /// Give the folder its name: it is whole, and from now on it is there. Where anything
    /// lies under that name the folder is not named, what was built is taken away, and what
    /// lies there is as it was. The folder's place on the disk is given.
    pub fn finish(mut self, name: &str) -> Result<PathBuf, NotMade> {
        match self.named_as(name)? {
            Some(target) => Ok(target),
            None => Err(NotMade::Exists(self.place.join(name))),
        }
    }

    /// Give the folder its name, with a number after it where anything lies under that
    /// name: `wages`, then `wages 2`, `wages 3` and so on, the first that is free. What
    /// lies in the place is as it was, whatever it is called.
    pub fn finish_numbered(mut self, name: &str) -> Result<PathBuf, NotMade> {
        if let Some(target) = self.named_as(name)? {
            return Ok(target);
        }
        for number in 2..=MOST_OF_A_NAME {
            if let Some(target) = self.named_as(&format!("{name} {number}"))? {
                return Ok(target);
            }
        }
        Err(NotMade::Exists(self.place.join(name)))
    }

    /// The folder under `name`, if nothing lay there; nothing, and the folder still to be
    /// named, if something did.
    fn named_as(&mut self, name: &str) -> Result<Option<PathBuf>, NotMade> {
        let target = self.place.join(name);
        // The name is taken first, by an empty folder of it: the system makes one only
        // where nothing is there, in one step, so that nothing of anyone's is ever replaced.
        match fs::create_dir(&target) {
            Ok(()) => {}
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => return Ok(None),
            Err(error) => return Err(refused_by_system(&self.place, &error)),
        }
        // The folder that was built takes the empty folder's place, in one step again. Had
        // another program put something into the empty folder meanwhile, the system would
        // refuse, and what it put there would stay.
        if let Err(error) = fs::rename(&self.beside, &target) {
            let _ = fs::remove_dir(&target);
            return Err(refused_by_system(&self.place, &error));
        }
        self.named = true;
        // The place's own record of the folder, put on the disk too where the system does so.
        if let Ok(place) = fs::File::open(&self.place) {
            let _ = place.sync_all();
        }
        Ok(Some(target))
    }
}

impl Drop for Making {
    fn drop(&mut self) {
        if !self.named {
            let _ = fs::remove_dir_all(&self.beside);
        }
    }
}

/// One thing a new project holds: a file with its text, or a folder.
enum Thing {
    File(&'static str, String),
    Folder(&'static str),
}

/// What a new project called `name` holds, in the order the engine makes it.
fn things(name: &str) -> Vec<Thing> {
    vec![
        Thing::File(MANIFEST, manifest_text(name)),
        Thing::File(".gitignore", GITIGNORE.to_string()),
        Thing::File(MAIN_SCRIPT_AT, MAIN_SCRIPT.to_string()),
        Thing::Folder(DATA),
    ]
}

/// Make a new project called `name` in `place`, as `zeff new <name>` run in that place makes
/// one; the place is made if it is not there. The project's folder is given. Where it is not
/// made, nothing is left of it, and nothing that was there is changed.
pub fn new_project(place: &Path, name: &str) -> Result<PathBuf, NotMade> {
    check_name(name)?;
    build(place, name, &things(name))
}

fn build(place: &Path, name: &str, things: &[Thing]) -> Result<PathBuf, NotMade> {
    let making = Making::begin(place)?;
    // Said before anything is built, where it can be: the same is held when the folder is
    // named, by the system itself.
    if !making.free(name) {
        return Err(NotMade::Exists(making.place().join(name)));
    }
    for thing in things {
        let done = match thing {
            Thing::File(path, text) => making.write(path, text.as_bytes()),
            Thing::Folder(path) => making.make(path),
        };
        making.built(done)?;
    }
    making.finish(name)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;
    use std::collections::BTreeMap;
    use std::os::unix::fs::MetadataExt;

    /// What `zeff new wages-panel` of the engine carried made (`tools/zeff-new.mjs`).
    fn kept() -> Value {
        serde_json::from_str(include_str!("../../../tests/kept/zeff-new.json")).unwrap()
    }

    /// A place of the test's own, by its one true path.
    fn place() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let real = fs::canonicalize(dir.path()).unwrap();
        (dir, real)
    }

    /// Everything under a folder: each folder by its path, and each file with its text.
    fn holds(folder: &Path) -> (Vec<String>, BTreeMap<String, String>) {
        fn walk(
            top: &Path,
            dir: &Path,
            folders: &mut Vec<String>,
            files: &mut BTreeMap<String, String>,
        ) {
            let mut entries: Vec<_> = fs::read_dir(dir)
                .unwrap()
                .map(|entry| entry.unwrap())
                .collect();
            entries.sort_by_key(|entry| entry.file_name());
            for entry in entries {
                let at = entry.path();
                let from = at.strip_prefix(top).unwrap().to_str().unwrap().to_string();
                if entry.file_type().unwrap().is_dir() {
                    folders.push(from);
                    walk(top, &at, folders, files);
                } else {
                    files.insert(from, fs::read_to_string(&at).unwrap());
                }
            }
        }
        let (mut folders, mut files) = (Vec::new(), BTreeMap::new());
        walk(folder, folder, &mut folders, &mut files);
        (folders, files)
    }

    /// The names in a place, in order.
    fn names_in(place: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(place)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_str().unwrap().to_string())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn the_engine_named_is_the_engine_the_app_carries() {
        let base: Value = serde_json::from_str(include_str!("../../../base.json")).unwrap();
        assert_eq!(base["zeff"]["version"], ENGINE);
        assert_eq!(kept()["engine"], ENGINE);
    }

    #[test]
    fn a_new_project_is_what_zeff_new_of_the_carried_engine_makes() {
        let kept = kept();
        let name = kept["name"].as_str().unwrap();
        let (_dir, place) = place();
        let made = new_project(&place, name).expect("a project");
        assert_eq!(made, place.join(name));
        let (folders, files) = holds(&made);
        let wanted_folders: Vec<String> = kept["folders"]
            .as_array()
            .unwrap()
            .iter()
            .map(|folder| folder.as_str().unwrap().to_string())
            .collect();
        let wanted_files: BTreeMap<String, String> = kept["files"]
            .as_object()
            .unwrap()
            .iter()
            .map(|(path, text)| (path.clone(), text.as_str().unwrap().to_string()))
            .collect();
        assert_eq!(folders, wanted_folders);
        assert_eq!(files, wanted_files);
        // Nothing else is in the place: what the folder was built as has gone.
        assert_eq!(names_in(&place), vec![name.to_string()]);
        // It is a project, and no engine's folder or lock was made with it.
        assert!(crate::project::read(&made).is_ok());
        assert!(!made.join(folder::ENGINES_OWN).exists());
    }

    #[test]
    fn a_new_projects_files_and_folders_are_the_readers_to_change_as_the_command_lines_are() {
        let (_dir, place) = place();
        let made = new_project(&place, "schooling").unwrap();
        let mode = |path: &str| fs::metadata(made.join(path)).unwrap().mode() & 0o777;
        // The reader may read and change each, and open each folder, as with a project the
        // command line made.
        assert_eq!(mode("") & 0o700, 0o700);
        assert_eq!(mode("scripts") & 0o700, 0o700);
        assert_eq!(mode(DATA) & 0o700, 0o700);
        assert_eq!(mode(MANIFEST) & 0o700, 0o600);
        assert_eq!(mode(MAIN_SCRIPT_AT) & 0o700, 0o600);
        assert_eq!(mode(".gitignore") & 0o700, 0o600);
    }

    #[test]
    fn the_rule_of_a_name_is_the_engines_own_case_by_case() {
        let kept: Value =
            serde_json::from_str(include_str!("../../../tests/kept/zeff-names.json")).unwrap();
        assert_eq!(kept["engine"], ENGINE);
        let rows = kept["names"].as_array().unwrap();
        assert!(rows.len() >= 20, "{} names are kept", rows.len());
        for row in rows {
            let name = row["name"].as_str().unwrap();
            let made = row["made"].as_bool().unwrap();
            assert_eq!(check_name(name).is_ok(), made, "{name:?}");
            // What the engine advised writing is what the field makes of the name.
            if let Some(advised) = row["advised"].as_str() {
                assert_eq!(tidied(name), advised, "{name:?}");
            }
            // A name is offered only if it is one: the engine offers one that is too long.
            match check_name(name) {
                Err(NotMade::BadName { would_do, .. }) => {
                    let wanted = row["advised"]
                        .as_str()
                        .filter(|advised| is_a_name(advised))
                        .map(str::to_string);
                    assert_eq!(would_do, wanted, "{name:?}");
                }
                Err(NotMade::NoName) => assert_eq!(name, ""),
                Err(other) => panic!("{name:?}: {other:?}"),
                Ok(()) => assert!(row["advised"].is_null(), "{name:?}"),
            }
        }
        // What a made name is, is a name the field leaves as it is.
        for row in rows.iter().filter(|row| row["made"] == true) {
            let name = row["name"].as_str().unwrap();
            assert_eq!(tidied(name), name);
        }
    }

    #[test]
    fn a_name_the_command_line_would_take_for_an_option_is_no_name() {
        // The command line reads `-x` as an option, so it is not among the kept names.
        assert!(matches!(
            check_name("-x"),
            Err(NotMade::BadName { would_do: None, .. })
        ));
        assert!(matches!(
            check_name("-X y"),
            Err(NotMade::BadName { would_do: None, .. })
        ));
    }

    #[test]
    fn a_project_with_a_bad_name_is_not_begun() {
        let (_dir, place) = place();
        let wanted = place.join("made-on-demand");
        assert_eq!(
            new_project(&wanted, "Wages panel"),
            Err(NotMade::BadName {
                name: "Wages panel".to_string(),
                would_do: Some("wages_panel".to_string()),
            })
        );
        assert_eq!(new_project(&wanted, ""), Err(NotMade::NoName));
        // Not even the place was made.
        assert!(!wanted.exists());
        assert!(names_in(&place).is_empty());
    }

    #[test]
    fn the_place_is_made_if_it_is_not_there() {
        let (_dir, place) = place();
        let zeff = place.join("Documents").join("Zeff");
        let made = new_project(&zeff, "schooling").unwrap();
        assert_eq!(made, zeff.join("schooling"));
        assert!(made.join(MANIFEST).is_file());
        assert_eq!(names_in(&zeff), vec!["schooling".to_string()]);
    }

    #[test]
    fn a_folder_that_is_there_is_never_changed() {
        let (_dir, place) = place();
        // A folder with something in it.
        let there = place.join("schooling");
        fs::create_dir(&there).unwrap();
        fs::write(there.join("notes.txt"), "mine").unwrap();
        let before = fs::metadata(&there).unwrap();
        assert_eq!(
            new_project(&place, "schooling"),
            Err(NotMade::Exists(there.clone()))
        );
        let after = fs::metadata(&there).unwrap();
        assert_eq!(
            (after.ino(), after.mtime(), after.mtime_nsec()),
            (before.ino(), before.mtime(), before.mtime_nsec())
        );
        assert_eq!(names_in(&there), vec!["notes.txt".to_string()]);
        assert_eq!(fs::read_to_string(there.join("notes.txt")).unwrap(), "mine");

        // An empty folder is a folder that is there: it stays the folder it was.
        let empty = place.join("empty");
        fs::create_dir(&empty).unwrap();
        let before = fs::metadata(&empty).unwrap().ino();
        assert_eq!(
            new_project(&place, "empty"),
            Err(NotMade::Exists(empty.clone()))
        );
        assert_eq!(fs::metadata(&empty).unwrap().ino(), before);
        assert!(names_in(&empty).is_empty());

        // A file of that name, and a link that leads nowhere, are there too.
        fs::write(place.join("a-file"), "text").unwrap();
        assert_eq!(
            new_project(&place, "a-file"),
            Err(NotMade::Exists(place.join("a-file")))
        );
        assert_eq!(fs::read_to_string(place.join("a-file")).unwrap(), "text");
        std::os::unix::fs::symlink(place.join("nowhere"), place.join("a-link")).unwrap();
        assert_eq!(
            new_project(&place, "a-link"),
            Err(NotMade::Exists(place.join("a-link")))
        );
        assert!(fs::symlink_metadata(place.join("a-link"))
            .unwrap()
            .file_type()
            .is_symlink());

        // Nothing was left of the four that were not made.
        assert_eq!(
            names_in(&place),
            vec!["a-file", "a-link", "empty", "schooling"]
        );
    }

    #[test]
    fn a_name_taken_while_the_folder_is_built_is_not_replaced() {
        let (_dir, place) = place();
        let making = Making::begin(&place).unwrap();
        making.write(MANIFEST, b"[project]\n").unwrap();
        assert!(making.free("schooling"));
        // Another program makes a folder of that name, empty, before this one is named.
        let theirs = place.join("schooling");
        fs::create_dir(&theirs).unwrap();
        let before = fs::metadata(&theirs).unwrap().ino();
        assert_eq!(
            making.finish("schooling"),
            Err(NotMade::Exists(theirs.clone()))
        );
        assert_eq!(fs::metadata(&theirs).unwrap().ino(), before);
        assert!(names_in(&theirs).is_empty());
        assert_eq!(names_in(&place), vec!["schooling".to_string()]);
    }

    #[test]
    fn there_is_the_whole_project_or_none_of_it() {
        let (_dir, place) = place();
        // The third thing cannot be written: a file lies where its folder is to be.
        let broken = [
            Thing::File(MANIFEST, manifest_text("schooling")),
            Thing::File("scripts", "a file where a folder is needed".to_string()),
            Thing::File(MAIN_SCRIPT_AT, MAIN_SCRIPT.to_string()),
            Thing::Folder(DATA),
        ];
        let failed = build(&place, "schooling", &broken);
        assert!(
            matches!(failed, Err(NotMade::Io { .. })),
            "it came to {failed:?}"
        );
        // Neither the project nor what it was built as is in the place.
        assert!(names_in(&place).is_empty());
        // And the same place takes the project when it can be made.
        let made = new_project(&place, "schooling").unwrap();
        assert_eq!(names_in(&place), vec!["schooling".to_string()]);
        assert_eq!(
            fs::read_to_string(made.join(MAIN_SCRIPT_AT)).unwrap(),
            MAIN_SCRIPT
        );
    }

    #[test]
    fn a_folder_begun_and_dropped_leaves_nothing() {
        let (_dir, place) = place();
        {
            let making = Making::begin(&place).unwrap();
            making.write("zeff.toml", b"[project]\n").unwrap();
            making.make("data").unwrap();
            let built = names_in(&place);
            assert_eq!(built.len(), 1);
            assert!(built[0].starts_with(MAKING), "{built:?}");
        }
        assert!(names_in(&place).is_empty());
    }

    #[test]
    fn a_name_left_by_a_program_cut_short_is_passed_over() {
        let (_dir, place) = place();
        // What this very program would call its next three folders is there already.
        let left = |count: u32| place.join(format!("{MAKING}-{}-{count}", std::process::id()));
        for count in 8..11 {
            fs::create_dir(left(count)).unwrap();
            fs::write(left(count).join("left.txt"), "left").unwrap();
        }
        let mut count = 7;
        let making = Making::begin_counting(&place, || {
            count += 1;
            count
        })
        .unwrap();
        assert_eq!(making.beside, left(11));
        making.write(MANIFEST, b"[project]\n").unwrap();
        let made = making.finish("schooling").unwrap();
        assert!(made.join(MANIFEST).is_file());
        // What was left is as it was: it is not this making's to take away.
        let names = names_in(&place);
        assert_eq!(names.len(), 4, "{names:?}");
        for count in 8..11 {
            assert_eq!(
                fs::read_to_string(left(count).join("left.txt")).unwrap(),
                "left"
            );
        }
        // Where every name tried is taken, the folder is not begun, and nothing is replaced.
        let always = Making::begin_counting(&place, || 8);
        assert!(matches!(always, Err(NotMade::Io { .. })), "{always:?}");
        assert_eq!(names_in(&place).len(), 4);
    }

    #[test]
    fn a_project_is_never_made_inside_another() {
        let (_dir, place) = place();
        let outer = place.join("outer");
        fs::create_dir_all(outer.join("scripts").join("deep")).unwrap();
        fs::write(outer.join(MANIFEST), "[project]\nname = \"outer\"\n").unwrap();
        let file = outer.join(MANIFEST);
        // In the project's own folder, in a folder of it, and in one not yet made.
        for inside in [
            outer.clone(),
            outer.join("scripts"),
            outer.join("scripts").join("deep"),
            outer.join("not").join("yet").join("made"),
        ] {
            assert_eq!(
                new_project(&inside, "inner"),
                Err(NotMade::InsideProject {
                    place: inside.clone(),
                    outer: file.clone(),
                }),
                "{}",
                inside.display()
            );
        }
        // Nothing was made, not even the folders of the place that was not there.
        assert!(!outer.join("not").exists());
        assert!(!outer.join("inner").exists());
        assert_eq!(names_in(&outer), vec!["scripts", MANIFEST]);
        // Beside the project, one is made.
        assert!(new_project(&place, "beside").is_ok());
        // A folder called `zeff.toml` is no project file.
        let plain = place.join("plain");
        fs::create_dir_all(plain.join(MANIFEST)).unwrap();
        assert!(new_project(&plain, "inner").is_ok());
    }

    #[test]
    fn a_place_reached_through_a_link_into_a_project_is_inside_it() {
        let (_dir, place) = place();
        let outer = place.join("outer");
        fs::create_dir_all(outer.join("data")).unwrap();
        fs::write(outer.join(MANIFEST), "[project]\n").unwrap();
        let link = place.join("shortcut");
        std::os::unix::fs::symlink(outer.join("data"), &link).unwrap();
        assert_eq!(
            new_project(&link, "inner"),
            Err(NotMade::InsideProject {
                place: outer.join("data"),
                outer: outer.join(MANIFEST),
            })
        );
        assert!(names_in(&outer.join("data")).is_empty());
    }

    #[test]
    fn a_place_that_is_no_folder_is_said_so() {
        let (_dir, place) = place();
        fs::write(place.join("a-file"), "text").unwrap();
        assert_eq!(
            new_project(&place.join("a-file"), "schooling"),
            Err(NotMade::NoPlace(place.join("a-file")))
        );
        assert_eq!(
            new_project(&place.join("a-file").join("below"), "schooling"),
            Err(NotMade::NoPlace(place.join("a-file").join("below")))
        );
        assert_eq!(
            new_project(Path::new("Documents/Zeff"), "schooling"),
            Err(NotMade::NoPlace(PathBuf::from("Documents/Zeff")))
        );
        assert_eq!(fs::read_to_string(place.join("a-file")).unwrap(), "text");
        assert_eq!(names_in(&place), vec!["a-file".to_string()]);
    }

    #[test]
    fn a_place_the_reader_may_not_write_in_is_said_so_and_nothing_is_left() {
        let (_dir, place) = place();
        let closed = place.join("closed");
        fs::create_dir(&closed).unwrap();
        fs::set_permissions(&closed, std::os::unix::fs::PermissionsExt::from_mode(0o555)).unwrap();
        let failed = new_project(&closed, "schooling");
        // Whoever may write anywhere, as the system's own keeper may, is not refused.
        if fs::create_dir(closed.join("probe")).is_ok() {
            let _ = fs::remove_dir(closed.join("probe"));
        } else {
            assert_eq!(failed, Err(NotMade::Denied(closed.clone())));
            assert!(names_in(&closed).is_empty());
        }
        fs::set_permissions(&closed, std::os::unix::fs::PermissionsExt::from_mode(0o755)).unwrap();
    }

    #[test]
    fn a_project_is_made_in_the_usual_place_or_one_the_reader_chose_and_nowhere_else() {
        let usual = Path::new("/Users/asha/Documents/Zeff");
        let mut places = Places::default();
        assert!(places.known(Some(usual), usual));
        assert!(!places.known(Some(usual), Path::new("/Users/asha/Documents")));
        assert!(!places.known(Some(usual), Path::new("/Users/asha/Documents/Zeff/x")));
        assert!(!places.known(Some(usual), Path::new("/")));
        // Another writing of the usual place is not it: the page gives back what it was given.
        assert!(!places.known(Some(usual), Path::new("/Users/asha/Documents/x/../Zeff")));
        assert!(!places.known(None, usual));
        places.chose(Path::new("/Volumes/Stick/projects"));
        assert!(places.known(Some(usual), Path::new("/Volumes/Stick/projects")));
        assert!(places.known(None, Path::new("/Volumes/Stick/projects")));
        assert!(!places.known(None, Path::new("/Volumes/Stick")));
        assert!(places.known(Some(usual), usual));
    }

    #[test]
    fn a_place_is_shown_from_the_readers_own_folder() {
        let home = Path::new("/Users/asha");
        assert_eq!(
            Place::of(Path::new("/Users/asha/Documents/Zeff"), Some(home)),
            Place {
                folder: "/Users/asha/Documents/Zeff".to_string(),
                shown: "~/Documents/Zeff".to_string(),
            }
        );
        assert_eq!(
            Place::of(Path::new("/Volumes/Stick"), Some(home)).shown,
            "/Volumes/Stick"
        );
        assert_eq!(
            serde_json::to_value(Place::of(Path::new("/Users/asha/Zeff"), None)).unwrap(),
            serde_json::json!({ "folder": "/Users/asha/Zeff", "shown": "/Users/asha/Zeff" })
        );
    }

    #[test]
    fn the_file_a_project_is_named_in_is_written_as_the_engine_writes_it() {
        assert_eq!(
            manifest_text("schooling"),
            "[project]\n\
             name = \"schooling\"        # the project's name\n\
             zeff = \"0.11.0\"           # the engine this project runs on, exactly\n\
             edition = \"preview\"       # \"2027\" from Zeff 1.0.0\n"
        );
        // A name that reaches past the column keeps its comment, with nothing between.
        let long = "a".repeat(LONGEST_NAME);
        assert!(manifest_text(&long).contains(&format!("name = \"{long}\"# the project's name\n")));
        // The page reads the name back as Zemp Lite reads one.
        assert_eq!(
            crate::project::name_in(&manifest_text("wages-panel")),
            Some("wages-panel".to_string())
        );
    }
}
