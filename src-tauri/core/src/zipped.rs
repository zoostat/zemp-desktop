//! Open a zip: a zip exported from Zemp Lite, or a project's folder zipped on the computer,
//! opened as a new folder (release 0.1, step 4e; Zemp Specification, sections 4 and 10).
//!
//! The zip is read and proved by the page, with Zemp Lite's own reader, before anything is
//! written: the reader holds every file of the zip to what the zip says of it, and refuses a
//! zip that holds no project or one that would write outside its folder. The core's part lies
//! on both sides of that. It reads the file the reader chose and gives it to the page as it
//! is, with the most a zip may hold here; and it takes what the page proved, file by file,
//! into a folder that is built beside its place and given its name when it is whole
//! (`making`). The core trusts nothing of what it is given: each path is held inside the
//! folder being built, as a window's writing is held inside its project, and the most a zip
//! may hold is counted here again.
//!
//! The folder is called what the project is called in its `zeff.toml`, as the engine's
//! command line calls the folder of a new project, and what the zip is called where the
//! project has no name. Where a folder of that name is there, a number follows the name, and
//! the folder that is there is never changed.

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

use serde::Serialize;

use crate::folder;
use crate::making::{Making, NotMade};
use crate::project::{self, MANIFEST};

/// The largest zip that is opened: what a window is given of one file.
pub const LARGEST_ZIP: u64 = folder::LARGEST_READ;

/// The most all the files of a zip may come to, unpacked. They are held in the page's memory
/// together while the zip is proved.
pub const LARGEST_UNPACKED: u64 = 1_000_000_000;

/// The largest one file of a zip, unpacked: it crosses from the page in one message.
pub const LARGEST_FILE: u64 = folder::LARGEST_READ;

/// The most files and folders a zip may hold: what a zip of the ordinary kind counts, as
/// Zemp Lite's reader has it.
pub const MOST_ENTRIES: u64 = 65_534;

/// The longest name a folder is given, in bytes: a number may follow it, and a file's name
/// holds 255.
pub const LONGEST_NAME: usize = 200;

/// The name of a folder whose project and whose zip both give none.
pub const NO_NAME: &str = "project";

/// The most a zip may hold here, as the page is told it with the zip.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Limits {
    /// The bytes of all its files together, unpacked.
    pub whole: u64,
    /// The bytes of one file, unpacked.
    pub file: u64,
    /// How many files and folders.
    pub entries: u64,
}

/// The most a zip may hold here.
pub const LIMITS: Limits = Limits {
    whole: LARGEST_UNPACKED,
    file: LARGEST_FILE,
    entries: MOST_ENTRIES,
};

/// Why the file the reader chose was not given to the page.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum NotRead {
    /// Nothing is there now.
    Gone(PathBuf),
    /// It is a folder, or something else that is no file.
    NotAFile(PathBuf),
    /// It is larger than a zip that is opened, and its size.
    TooLarge { zip: PathBuf, size: u64 },
    /// The system refused, in its own words.
    Unreadable { zip: PathBuf, why: String },
}

/// The file the reader chose: what it is called, and its bytes as they are.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Chosen {
    /// The file's name, without the folders it lies in.
    pub name: String,
    /// What the file holds.
    pub bytes: Vec<u8>,
}

/// Read the file the reader chose. Whether it is a zip, and what it holds, is for the page
/// to prove: here it is a file of no more than `LARGEST_ZIP` bytes.
pub fn read(zip: &Path) -> Result<Chosen, NotRead> {
    let unreadable = |error: &std::io::Error| match error.kind() {
        std::io::ErrorKind::NotFound => NotRead::Gone(zip.to_path_buf()),
        _ => NotRead::Unreadable {
            zip: zip.to_path_buf(),
            why: error.to_string(),
        },
    };
    let about = fs::metadata(zip).map_err(|error| unreadable(&error))?;
    if !about.is_file() {
        return Err(NotRead::NotAFile(zip.to_path_buf()));
    }
    let too_large = |size: u64| NotRead::TooLarge {
        zip: zip.to_path_buf(),
        size,
    };
    if about.len() > LARGEST_ZIP {
        return Err(too_large(about.len()));
    }
    // The file may grow while it is read: no more is read than a zip may be, and one byte
    // over says that it grew.
    let mut bytes = Vec::with_capacity(about.len() as usize);
    fs::File::open(zip)
        .and_then(|file| file.take(LARGEST_ZIP + 1).read_to_end(&mut bytes))
        .map_err(|error| unreadable(&error))?;
    if bytes.len() as u64 > LARGEST_ZIP {
        return Err(too_large(bytes.len() as u64));
    }
    Ok(Chosen {
        name: project::folder_name(zip),
        bytes,
    })
}

/// Where the app keeps the zips of its example projects, in the folder of its own files.
pub const EXAMPLES: &str = "examples";

/// The file an example project's zip lies in, by the project's name among them; `None` for
/// what is no such name, so that the page can name no other file.
pub fn example_file(name: &str) -> Option<String> {
    let plain = !name.is_empty()
        && name.len() <= 64
        && name
            .bytes()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'-');
    plain.then(|| format!("study-{name}.zip"))
}

/// The chosen file as it crosses to the page, in one message: four bytes that count the
/// bytes of a head (the least first), the head, and then the file's bytes as they are. The
/// head is JSON: `{"name": …, "limits": {"whole": …, "file": …, "entries": …}}`.
pub fn framed(chosen: &Chosen) -> Vec<u8> {
    let head = serde_json::json!({ "name": chosen.name, "limits": LIMITS }).to_string();
    let mut framed = Vec::with_capacity(4 + head.len() + chosen.bytes.len());
    framed.extend_from_slice(&(head.len() as u32).to_le_bytes());
    framed.extend_from_slice(head.as_bytes());
    framed.extend_from_slice(&chosen.bytes);
    framed
}

/// A name as one part of a path: Zemp Lite's own rule for the name of an exported zip
/// (`fileNameOf` of its `export.ts`), so that a project exported there and opened here lies
/// in a folder called as its zip was. The characters a file's name may not hold on some
/// computer become a hyphen, hyphens together become one, and spaces, dots and hyphens at
/// either end are left out, so that the folder is never hidden. A name too long for a
/// folder is cut. `None` where nothing is left.
fn as_a_name(wanted: &str) -> Option<String> {
    let mut clean = String::with_capacity(wanted.len());
    for character in wanted.chars() {
        let hyphen = (character as u32) < 32 || "\u{7f}<>:\"/\\|?*-".contains(character);
        if !hyphen {
            clean.push(character);
        } else if !clean.ends_with('-') {
            clean.push('-');
        }
    }
    let at_an_end = |character: char| character.is_whitespace() || ".-".contains(character);
    let mut clean = clean.trim_matches(at_an_end);
    if clean.len() > LONGEST_NAME {
        let mut cut = LONGEST_NAME;
        while !clean.is_char_boundary(cut) {
            cut -= 1;
        }
        clean = clean[..cut].trim_end_matches(at_an_end);
    }
    (!clean.is_empty()).then(|| clean.to_string())
}

/// What the folder of a zip's project is called: what the project is called in its
/// `zeff.toml`; where it has no name there, what the zip is called, without its `.zip`; and
/// `project` where neither gives a name.
pub fn folder_name(manifest: Option<&str>, zip: &str) -> String {
    let of_the_zip = || {
        let cut = zip.len().saturating_sub(4);
        match zip.get(cut..) {
            Some(end) if end.eq_ignore_ascii_case(".zip") => &zip[..cut],
            _ => zip,
        }
    };
    manifest
        .and_then(project::name_in)
        .and_then(|name| as_a_name(&name))
        .or_else(|| as_a_name(of_the_zip()))
        .unwrap_or_else(|| NO_NAME.to_string())
}

/// Why a zip's project was not made a folder.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum NotUnpacked {
    /// A file or a folder of it was not written, and why.
    Refused(folder::Refused),
    /// It holds more than a zip may hold here. The page holds a zip to the same before it
    /// gives anything, so this is the app's fault and not the zip's.
    OverTheLimits,
    /// It was given no `zeff.toml` at its top. The page proves that before it gives
    /// anything, so this is the app's fault and not the zip's.
    NoManifest,
    /// The folder was not begun, or not named, and why.
    NotMade(NotMade),
}

/// A zip's project being made a folder: built beside its place, and given its name when it
/// is whole. Dropped before that, what was built is taken away: the whole project is there,
/// or none of it.
#[derive(Debug)]
pub struct Unpacking {
    making: Making,
    /// The bytes written so far.
    held: u64,
    /// The files and folders given so far.
    entries: u64,
    /// The text of the `zeff.toml` at its top, once that was given; nothing where it is no
    /// text.
    manifest: Option<Option<String>>,
}

impl Unpacking {
    /// Begin the folder in `place`, which is made if it is not there. Nothing is begun in a
    /// place that lies in a project.
    pub fn begin(place: &Path) -> Result<Unpacking, NotUnpacked> {
        Ok(Unpacking {
            making: Making::begin(place).map_err(NotUnpacked::NotMade)?,
            held: 0,
            entries: 0,
            manifest: None,
        })
    }

    /// The place the folder is made in, by its one true path.
    pub fn place(&self) -> &Path {
        self.making.place()
    }

    /// Where the folder is being built, for the tests.
    #[cfg(test)]
    fn making_at(&self) -> PathBuf {
        let mut found = fs::read_dir(self.place())
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| project::folder_name(path).starts_with(".zemp-making-"));
        let at = found.next().unwrap();
        assert!(found.next().is_none());
        at
    }

    fn counted(&mut self) -> Result<(), NotUnpacked> {
        self.entries += 1;
        if self.entries > MOST_ENTRIES {
            return Err(NotUnpacked::OverTheLimits);
        }
        Ok(())
    }

    /// What the app never writes in a project is left out of one that is made from a zip, as
    /// an exported zip leaves it out: the engine's own folder, but for the record a
    /// replication package brings (`folder::of_a_record`), and a file under a name the app
    /// gives a file while it is being saved.
    fn left_out(refused: &folder::Refused) -> bool {
        matches!(
            refused,
            folder::Refused::EnginesOwn { .. } | folder::Refused::AppsOwn { .. }
        )
    }

    /// Take a file of the zip, by its path in the project. Two files whose names the disk
    /// takes for one are refused, and neither is written over the other.
    pub fn file(&mut self, path: &str, bytes: &[u8]) -> Result<(), NotUnpacked> {
        self.counted()?;
        let size = bytes.len() as u64;
        if size > LARGEST_FILE || self.held + size > LARGEST_UNPACKED {
            return Err(NotUnpacked::OverTheLimits);
        }
        match self.making.put(path, bytes) {
            Ok(()) => {}
            Err(refused) if Self::left_out(&refused) => return Ok(()),
            Err(refused) => return Err(NotUnpacked::Refused(refused)),
        }
        self.held += size;
        if path == MANIFEST {
            self.manifest = Some(std::str::from_utf8(bytes).ok().map(str::to_string));
        }
        Ok(())
    }

    /// Take a folder of the zip that holds nothing, by its path in the project.
    pub fn folder(&mut self, path: &str) -> Result<(), NotUnpacked> {
        self.counted()?;
        match self.making.make(path) {
            Ok(()) => Ok(()),
            Err(refused) if Self::left_out(&refused) => Ok(()),
            Err(refused) => Err(NotUnpacked::Refused(refused)),
        }
    }

    /// The project is whole: its folder is given its name, with a number after it where a
    /// folder of that name is there, and from now on it is there. `zip` is what the zip is
    /// called. The folder's place on the disk is given.
    pub fn finish(self, zip: &str) -> Result<PathBuf, NotUnpacked> {
        let Some(manifest) = &self.manifest else {
            return Err(NotUnpacked::NoManifest);
        };
        let name = folder_name(manifest.as_deref(), zip);
        self.making
            .finish_numbered(&name)
            .map_err(NotUnpacked::NotMade)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeMap;

    /// A place of the test's own, by its one true path.
    fn place() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let place = fs::canonicalize(dir.path()).unwrap().join("Zeff");
        (dir, place)
    }

    const TOML: &str = "[project]\nname = \"wages\"\nzeff = \"0.11.0\"\n";

    /// Everything under a folder: each file by its path with what it holds, and each folder
    /// that holds nothing by its path and a `/`.
    fn all(folder: &Path) -> BTreeMap<String, Vec<u8>> {
        fn walk(top: &Path, at: &Path, found: &mut BTreeMap<String, Vec<u8>>) {
            let held: Vec<_> = fs::read_dir(at).unwrap().map(|e| e.unwrap()).collect();
            if held.is_empty() && at != top {
                found.insert(
                    format!("{}/", at.strip_prefix(top).unwrap().display()),
                    Vec::new(),
                );
            }
            for entry in held {
                let path = entry.path();
                if entry.file_type().unwrap().is_dir() {
                    walk(top, &path, found);
                } else {
                    found.insert(
                        path.strip_prefix(top).unwrap().display().to_string(),
                        fs::read(&path).unwrap(),
                    );
                }
            }
        }
        let mut found = BTreeMap::new();
        walk(folder, folder, &mut found);
        found
    }

    /// The names of what a place holds, in order.
    fn names(place: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(place)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    /// A small project given whole, as the page gives one.
    fn given(place: &Path) -> Unpacking {
        let mut unpacking = Unpacking::begin(place).unwrap();
        unpacking.file("zeff.toml", TOML.as_bytes()).unwrap();
        unpacking.file("scripts/main.zeff", b"let a = 1\n").unwrap();
        unpacking
            .file("data/raw/every.bin", &[0, 255, 13, 10])
            .unwrap();
        unpacking.folder("output").unwrap();
        unpacking
    }

    #[test]
    fn a_zips_project_is_made_a_folder_that_holds_what_was_given() {
        let (_kept, place) = place();
        let unpacking = given(&place);
        // Until it is whole, nothing of that name is in the place.
        assert!(!place.join("wages").exists());
        assert_eq!(unpacking.place(), place);
        let made = unpacking.finish("Wages panel.zip").unwrap();
        // Called what the project is called, whatever the zip was.
        assert_eq!(made, place.join("wages"));
        assert_eq!(
            all(&made),
            BTreeMap::from([
                ("data/raw/every.bin".to_string(), vec![0, 255, 13, 10]),
                ("output/".to_string(), Vec::new()),
                ("scripts/main.zeff".to_string(), b"let a = 1\n".to_vec()),
                ("zeff.toml".to_string(), TOML.as_bytes().to_vec()),
            ])
        );
        // And nothing else is left in the place.
        assert_eq!(names(&place), ["wages"]);
        // It is a project, as the app reads one.
        assert_eq!(
            project::name_of(&project::read(&made).unwrap()),
            "wages".to_string()
        );
    }

    #[test]
    fn a_name_that_is_taken_is_given_a_number_and_what_is_there_is_never_changed() {
        let (_kept, place) = place();
        // A folder of the name, a file of the next, and a link of the one after.
        fs::create_dir_all(place.join("wages")).unwrap();
        fs::write(place.join("wages/own.txt"), "the reader's own").unwrap();
        fs::write(place.join("wages 2"), "a file of the reader's").unwrap();
        std::os::unix::fs::symlink(place.join("nowhere"), place.join("wages 3")).unwrap();
        let made = given(&place).finish("wages.zip").unwrap();
        assert_eq!(made, place.join("wages 4"));
        assert!(all(&made).contains_key("zeff.toml"));
        // The next is the next number again, and the first that is free is taken.
        fs::remove_file(place.join("wages 2")).unwrap();
        assert_eq!(
            given(&place).finish("wages.zip").unwrap(),
            place.join("wages 2")
        );
        assert_eq!(
            given(&place).finish("wages.zip").unwrap(),
            place.join("wages 5")
        );
        // What was there is as it was.
        assert_eq!(
            all(&place.join("wages")),
            BTreeMap::from([("own.txt".to_string(), b"the reader's own".to_vec())])
        );
        assert!(fs::symlink_metadata(place.join("wages 3"))
            .unwrap()
            .file_type()
            .is_symlink());
        assert_eq!(
            names(&place),
            ["wages", "wages 2", "wages 3", "wages 4", "wages 5"]
        );
        // The file a project is named in is the zip's own, whatever its folder is called.
        assert_eq!(
            fs::read_to_string(place.join("wages 5/zeff.toml")).unwrap(),
            TOML
        );
    }

    #[test]
    fn the_whole_project_is_there_or_none_of_it() {
        let (_kept, place) = place();
        // Given up before it is whole: nothing is left, not even the folder it was built in.
        drop(given(&place));
        assert_eq!(names(&place), Vec::<String>::new());

        // A file that is refused: the caller gives the project up, and nothing is left.
        let mut unpacking = given(&place);
        assert_eq!(
            unpacking.file("../outside.txt", b"x"),
            Err(NotUnpacked::Refused(folder::Refused::BadPath(
                "../outside.txt".to_string()
            )))
        );
        drop(unpacking);
        assert_eq!(names(&place), Vec::<String>::new());
        assert!(!place.parent().unwrap().join("outside.txt").exists());

        // A project given no `zeff.toml` is not named: no folder that is no project is made.
        let mut unpacking = Unpacking::begin(&place).unwrap();
        unpacking.file("scripts/main.zeff", b"let a = 1\n").unwrap();
        unpacking
            .file("scripts/zeff.toml", TOML.as_bytes())
            .unwrap();
        assert_eq!(unpacking.finish("wages.zip"), Err(NotUnpacked::NoManifest));
        assert_eq!(names(&place), Vec::<String>::new());
    }

    #[test]
    fn nothing_of_a_zip_is_written_outside_the_folder_being_made() {
        let (_kept, place) = place();
        let mut unpacking = given(&place);
        for bad in [
            "../outside.txt",
            "data/../../outside.txt",
            "/tmp/outside.txt",
            "",
            "a//b",
            "./a",
            "a\\b",
        ] {
            assert_eq!(
                unpacking.file(bad, b"x"),
                Err(NotUnpacked::Refused(folder::Refused::BadPath(
                    bad.to_string()
                ))),
                "{bad:?}"
            );
            // No path at all is the folder being built itself, which is there.
            if !bad.is_empty() {
                assert_eq!(
                    unpacking.folder(bad),
                    Err(NotUnpacked::Refused(folder::Refused::BadPath(
                        bad.to_string()
                    ))),
                    "{bad:?}"
                );
            }
        }
        unpacking.folder("").unwrap();
        // Nothing lies beside the folder being built but that folder.
        assert_eq!(names(&place).len(), 1);
        assert!(names(&place)[0].starts_with(".zemp-making-"));
        assert_eq!(names(place.parent().unwrap()), ["Zeff"]);
    }

    #[test]
    fn two_files_the_disk_takes_for_one_are_refused_and_neither_is_written_over() {
        let (_kept, place) = place();
        let mut unpacking = given(&place);
        // The very same path twice.
        assert_eq!(
            unpacking.file("scripts/main.zeff", b"let a = 2\n"),
            Err(NotUnpacked::Refused(folder::Refused::Taken {
                path: "scripts/main.zeff".to_string()
            }))
        );
        // A name that differs only in its capitals, where the disk takes the two for one.
        {
            let one_name = fs::metadata(unpacking.making_at().join("ZEFF.TOML")).is_ok();
            let done = unpacking.file("Scripts/MAIN.zeff", b"let a = 3\n");
            if one_name {
                assert_eq!(
                    done,
                    Err(NotUnpacked::Refused(folder::Refused::Taken {
                        path: "Scripts/MAIN.zeff".to_string()
                    }))
                );
            } else {
                assert_eq!(done, Ok(()));
            }
        }
        // A file where a folder was given, and a folder where a file was.
        assert_eq!(
            unpacking.file("output", b"x"),
            Err(NotUnpacked::Refused(folder::Refused::Taken {
                path: "output".to_string()
            }))
        );
        assert_eq!(
            unpacking.folder("scripts/main.zeff"),
            Err(NotUnpacked::Refused(folder::Refused::FileInTheWay {
                path: "scripts/main.zeff".to_string()
            }))
        );
        let made = unpacking.finish("wages.zip").unwrap();
        assert_eq!(
            fs::read_to_string(made.join("scripts/main.zeff")).unwrap(),
            "let a = 1\n"
        );
    }

    #[test]
    fn what_the_app_never_writes_in_a_project_is_left_out() {
        let (_kept, place) = place();
        let mut unpacking = given(&place);
        unpacking.file(".zeff/open.lock", b"held").unwrap();
        unpacking.file(".zeff/runs/1/record.json", b"{}").unwrap();
        unpacking.file(".zeff/runs/../run.json", b"{}").unwrap_err();
        unpacking.file(".zeff/runs/run.json", b"{}").unwrap();
        unpacking.file(".zeff/runs/a b/run.json", b"{}").unwrap();
        unpacking.file(".ZEFF/data.json", b"{}").unwrap();
        unpacking.file(".zeff/roots/", b"{}").unwrap_err();
        unpacking.folder(".zeff/cache").unwrap();
        unpacking
            .file("scripts/.main.zeff.zemp-saving", b"cut short")
            .unwrap();
        // A folder of the engine's name further down is a folder of the project's.
        unpacking.file("data/.zeff/kept.txt", b"kept").unwrap();
        let made = unpacking.finish("wages.zip").unwrap();
        let held: Vec<String> = all(&made).into_keys().collect();
        assert_eq!(
            held,
            [
                "data/.zeff/kept.txt",
                "data/raw/every.bin",
                "output/",
                "scripts/main.zeff",
                "zeff.toml"
            ]
        );
    }

    #[test]
    fn the_record_a_replication_package_brings_is_kept_and_nothing_else_of_the_engines_folder() {
        let (_kept, place) = place();
        let mut unpacking = given(&place);
        let run = ".zeff/runs/2026-12-27-140322/run.json";
        for path in [".zeff/data.json", run, ".zeff/roots/survey/2026/wave.csv"] {
            unpacking.file(path, path.as_bytes()).unwrap();
        }
        // The same file twice is refused, as any file is.
        assert_eq!(
            unpacking.file(run, b"{}"),
            Err(NotUnpacked::Refused(folder::Refused::Taken {
                path: run.to_string()
            }))
        );
        // A path that would leave the folder is refused here too.
        assert_eq!(
            unpacking.file(".zeff/roots/../../../outside.txt", b"x"),
            Err(NotUnpacked::Refused(folder::Refused::BadPath(
                ".zeff/roots/../../../outside.txt".to_string()
            )))
        );
        unpacking.file(".zeff/cache/frame.bin", b"planted").unwrap();
        let made = unpacking.finish("wages.zip").unwrap();
        assert_eq!(
            all(&made)
                .into_iter()
                .filter(|(path, _)| path.starts_with(".zeff"))
                .collect::<Vec<_>>(),
            [".zeff/data.json", ".zeff/roots/survey/2026/wave.csv", run]
                .map(|path| (path.to_string(), path.as_bytes().to_vec()))
        );
        assert_eq!(names(&place), ["wages"]);
    }

    #[test]
    fn an_example_project_is_named_by_its_name_and_by_nothing_else() {
        assert_eq!(
            example_file("two-drugs-for-sleep").as_deref(),
            Some("study-two-drugs-for-sleep.zip")
        );
        for bad in ["", "../cholera", "a/b", "Cholera", "a.zip", "a b", "a\\b"] {
            assert_eq!(example_file(bad), None, "{bad}");
        }
        assert_eq!(example_file(&"a".repeat(65)), None);
    }

    #[test]
    fn more_than_a_zip_may_hold_is_not_taken() {
        let (_kept, place) = place();
        // One file over the most a file may be: counted before anything of it is written.
        let mut unpacking = given(&place);
        let large = vec![0u8; LARGEST_FILE as usize + 1];
        assert_eq!(
            unpacking.file("data/large.bin", &large),
            Err(NotUnpacked::OverTheLimits)
        );
        assert!(!all(&place).keys().any(|path| path.ends_with("large.bin")));
        drop(unpacking);

        // All the files together over the most a zip may unpack to.
        let mut unpacking = Unpacking::begin(&place).unwrap();
        unpacking.held = LARGEST_UNPACKED - 3;
        unpacking.file("three.bin", b"abc").unwrap();
        assert_eq!(
            unpacking.file("one.bin", b"a"),
            Err(NotUnpacked::OverTheLimits)
        );
        drop(unpacking);

        // More files and folders than a zip counts.
        let mut unpacking = Unpacking::begin(&place).unwrap();
        unpacking.entries = MOST_ENTRIES - 1;
        unpacking.folder("last").unwrap();
        assert_eq!(unpacking.folder("over"), Err(NotUnpacked::OverTheLimits));
        assert_eq!(
            unpacking.file("over.txt", b""),
            Err(NotUnpacked::OverTheLimits)
        );
    }

    #[test]
    fn a_folder_is_not_begun_in_a_place_that_lies_in_a_project() {
        let (_kept, place) = place();
        let made = given(&place).finish("wages.zip").unwrap();
        let inner = made.join("data");
        assert_eq!(
            Unpacking::begin(&inner).err(),
            Some(NotUnpacked::NotMade(NotMade::InsideProject {
                place: inner,
                outer: made.join("zeff.toml"),
            }))
        );
    }

    #[test]
    fn the_folder_is_called_what_the_project_is_called_or_else_what_the_zip_is() {
        let named = |name: &str| format!("[project]\nname = {name:?}\n");
        for (manifest, zip, wanted) in [
            // What the project is called, whatever the zip is.
            (Some(named("wages")), "anything.zip", "wages"),
            (Some(named("Wages panel")), "wages.zip", "Wages panel"),
            // Where the project has no name, what the zip is called, without its `.zip`.
            (
                Some("[project]\n".to_string()),
                "wages-2026.zip",
                "wages-2026",
            ),
            (Some(named("")), "Wages.ZIP", "Wages"),
            (Some(named("  ")), "wages.zip", "wages"),
            (None, "wages.backup.zip", "wages.backup"),
            (None, "wages", "wages"),
            // As one part of a path, never hidden, and never two folders deep.
            (Some(named("a/b")), "x.zip", "a-b"),
            (Some(named("../../etc")), "x.zip", "etc"),
            (Some(named(".hidden")), "x.zip", "hidden"),
            (Some(named("what: a <test>?")), "x.zip", "what- a -test"),
            (Some(named("a--b\\c")), "x.zip", "a-b-c"),
            (Some(named("tab\there")), "x.zip", "tab-here"),
            (Some(named(" wages. ")), "x.zip", "wages"),
            (Some(named("salaires été")), "x.zip", "salaires été"),
            // Where neither gives a name.
            (Some(named("...")), ".zip", "project"),
            (None, "", "project"),
            (None, "-.zip", "project"),
        ] {
            assert_eq!(
                folder_name(manifest.as_deref(), zip),
                wanted,
                "{manifest:?} {zip:?}"
            );
        }
        // A name too long for a folder is cut, at a whole character, and a number fits after.
        let long = folder_name(Some(&named(&"é".repeat(300))), "x.zip");
        assert_eq!(long, "é".repeat(100));
        assert_eq!(long.len(), LONGEST_NAME);
        let odd = folder_name(Some(&named(&format!("a{}", "é".repeat(300)))), "x.zip");
        assert_eq!(odd, format!("a{}", "é".repeat(99)));
        assert!(odd.len() < LONGEST_NAME);
        let cut_at_a_dot = folder_name(Some(&named(&format!("{}. b", "n".repeat(199)))), "x.zip");
        assert_eq!(cut_at_a_dot, "n".repeat(199));
    }

    #[test]
    fn the_file_the_reader_chose_is_read_as_it_is() {
        let (_kept, place) = place();
        fs::create_dir_all(&place).unwrap();
        let every: Vec<u8> = (0..=255).collect();
        fs::write(place.join("Wages panel.zip"), &every).unwrap();
        assert_eq!(
            read(&place.join("Wages panel.zip")),
            Ok(Chosen {
                name: "Wages panel.zip".to_string(),
                bytes: every.clone(),
            })
        );
        // Through a link too: the reader chose it in the system's own dialog.
        std::os::unix::fs::symlink(place.join("Wages panel.zip"), place.join("link.zip")).unwrap();
        assert_eq!(read(&place.join("link.zip")).unwrap().name, "link.zip");
        // An empty file is a file: the page says that it is no zip.
        fs::write(place.join("empty.zip"), b"").unwrap();
        assert_eq!(read(&place.join("empty.zip")).unwrap().bytes, b"");

        assert_eq!(
            read(&place.join("gone.zip")),
            Err(NotRead::Gone(place.join("gone.zip")))
        );
        assert_eq!(read(&place), Err(NotRead::NotAFile(place.clone())));
    }

    #[test]
    fn a_file_larger_than_a_zip_may_be_is_not_read() {
        let (_kept, place) = place();
        fs::create_dir_all(&place).unwrap();
        let zip = place.join("large.zip");
        // A file of that size with nothing written in it: the disk keeps no bytes for it.
        let file = fs::File::create(&zip).unwrap();
        file.set_len(LARGEST_ZIP + 1).unwrap();
        assert_eq!(
            read(&zip),
            Err(NotRead::TooLarge {
                zip: zip.clone(),
                size: LARGEST_ZIP + 1
            })
        );
        // It is refused by its size, as the disk says it, before any of it is read.
        file.set_len(3 * LARGEST_ZIP).unwrap();
        assert_eq!(
            read(&zip),
            Err(NotRead::TooLarge {
                zip: zip.clone(),
                size: 3 * LARGEST_ZIP
            })
        );
        file.set_len(LARGEST_ZIP).unwrap();
        assert_eq!(read(&zip).unwrap().bytes.len() as u64, LARGEST_ZIP);
    }

    #[test]
    fn the_chosen_file_crosses_with_its_name_and_the_most_a_zip_may_hold() {
        let chosen = Chosen {
            name: "salaires \"été\".zip".to_string(),
            bytes: vec![80, 75, 5, 6, 0, 255],
        };
        let framed = framed(&chosen);
        let head = u32::from_le_bytes(framed[..4].try_into().unwrap()) as usize;
        let said: serde_json::Value = serde_json::from_slice(&framed[4..4 + head]).unwrap();
        assert_eq!(
            said,
            serde_json::json!({
                "name": "salaires \"été\".zip",
                "limits": { "whole": 1_000_000_000u64, "file": 250_000_000u64, "entries": 65_534 },
            })
        );
        assert_eq!(&framed[4 + head..], [80, 75, 5, 6, 0, 255]);
    }
}
