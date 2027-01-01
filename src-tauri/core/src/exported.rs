//! Export project: the zip a project's window wrote is saved where the reader chose. And
//! Export, of one result in Output: its text, saved the same way (`put`, `Kind`).
//!
//! The zip is written by the window, through Zemp Lite's own writer, from the files of its
//! project. Here it is put on the disk: whole or not at all. It is written beside its place
//! under another name, made safe, and given its name only then, so a file of that name that
//! was there before is as it was until the new one is whole. The system's own dialog has
//! asked the reader about such a file before this is reached.

use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use crate::flush;

/// How a file begins that holds a zip's first file, and how one begins that holds none.
const BEGINS: [&[u8]; 2] = [b"PK\x03\x04", b"PK\x05\x06"];

/// What is added to a zip's name while it is being written beside its place.
pub const PART: &str = ".zemp-part";

/// Why a zip was not saved.
#[derive(Debug)]
pub enum NotSaved {
    /// What was to be saved is no zip: the window sent something else.
    NotAZip,
    /// The place chosen is not a file's place in a folder.
    NoPlace(PathBuf),
    /// The disk refused: the file that was to be written, and the system's reason.
    Failed(PathBuf, io::Error),
}

/// Whether some bytes begin as a zip begins.
pub fn is_zip(bytes: &[u8]) -> bool {
    BEGINS.iter().any(|begins| bytes.starts_with(begins))
}

/// Where a zip is written before it has its name: beside its place, under a name the list of
/// a folder does not show.
pub fn beside(to: &Path) -> Option<PathBuf> {
    let name = to.file_name()?.to_str()?;
    Some(to.with_file_name(format!(".{name}{PART}")))
}

/// Save a zip at `to`, whole or not at all. Where it is not saved, nothing is left of the
/// attempt, and a file that was at `to` before is as it was.
pub fn save(to: &Path, bytes: &[u8]) -> Result<(), NotSaved> {
    if !is_zip(bytes) {
        return Err(NotSaved::NotAZip);
    }
    put(to, bytes)
}

/// The kinds of file a result of Output is exported as, each by how its name ends.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    /// What a statement printed, or what the engine said of it, as plain text.
    Text,
    /// A plot, as the engine's `export` writes it.
    Svg,
    /// The report of a problem, as `zeff report-bug` builds it.
    Markdown,
    /// A paper, as Typst sets it (Export PDF, in Paper).
    Pdf,
}

impl Kind {
    /// The kind a name is of, by its ending; none for any other ending, and for a name that
    /// is a path.
    pub fn of(name: &str) -> Option<Kind> {
        if name.contains(['/', '\\']) || name.starts_with('.') {
            return None;
        }
        let (stem, ending) = name.rsplit_once('.')?;
        if stem.is_empty() {
            return None;
        }
        match ending {
            "txt" => Some(Kind::Text),
            "svg" => Some(Kind::Svg),
            "md" => Some(Kind::Markdown),
            "pdf" => Some(Kind::Pdf),
            _ => None,
        }
    }

    /// What the system's dialog calls a file of the kind, and how its name ends.
    pub fn called(self) -> (&'static str, &'static [&'static str]) {
        match self {
            Kind::Text => ("Text", &["txt"]),
            Kind::Svg => ("SVG", &["svg"]),
            Kind::Markdown => ("Markdown", &["md"]),
            Kind::Pdf => ("PDF", &["pdf"]),
        }
    }
}

/// Put some bytes at `to`, whole or not at all. Where they are not put there, nothing is left
/// of the attempt, and a file that was at `to` before is as it was.
pub fn put(to: &Path, bytes: &[u8]) -> Result<(), NotSaved> {
    let part = beside(to).ok_or_else(|| NotSaved::NoPlace(to.to_path_buf()))?;
    let failed = |why: io::Error| NotSaved::Failed(to.to_path_buf(), why);
    // What an attempt cut short left behind is not built on.
    match fs::remove_file(&part) {
        Err(why) if why.kind() != io::ErrorKind::NotFound => return Err(failed(why)),
        _ => {}
    }
    let written = (|| {
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&part)?;
        file.write_all(bytes)?;
        flush::safe(&file)?;
        drop(file);
        fs::rename(&part, to)
    })();
    written.map_err(|why| {
        let _ = fs::remove_file(&part);
        failed(why)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The smallest zip: one that holds nothing.
    const EMPTY: &[u8] = b"PK\x05\x06\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0";

    fn names(folder: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn a_zip_is_saved_whole_under_its_name_and_nothing_is_left_beside_it() {
        let folder = tempfile::tempdir().unwrap();
        let to = folder.path().join("wages-panel.zip");
        let zip = [b"PK\x03\x04".as_slice(), &[7u8; 5000]].concat();
        save(&to, &zip).unwrap();
        assert_eq!(fs::read(&to).unwrap(), zip);
        assert_eq!(names(folder.path()), ["wages-panel.zip"]);
    }

    #[test]
    fn a_result_is_put_whole_under_its_name_whatever_it_holds() {
        let folder = tempfile::tempdir().unwrap();
        let to = folder.path().join("main-line-3.txt");
        fs::write(&to, b"what was exported last week").unwrap();
        let printed = "  variable   N\n  wage       4\n  \u{b7} \u{2265}\n";
        put(&to, printed.as_bytes()).unwrap();
        assert_eq!(fs::read(&to).unwrap(), printed.as_bytes());
        // A result that printed nothing is a file that holds nothing.
        put(&to, b"").unwrap();
        assert_eq!(fs::read(&to).unwrap(), b"");
        assert_eq!(names(folder.path()), ["main-line-3.txt"]);
        // A place that is not there is said, and nothing is left.
        let gone = folder.path().join("gone").join("main-line-3.txt");
        assert!(matches!(put(&gone, b"1\n"), Err(NotSaved::Failed(..))));
        assert_eq!(names(folder.path()), ["main-line-3.txt"]);
    }

    #[test]
    fn the_kind_of_a_result_is_told_by_how_its_name_ends() {
        assert_eq!(Kind::of("main-line-3.txt"), Some(Kind::Text));
        assert_eq!(Kind::of("main-line-7.svg"), Some(Kind::Svg));
        assert_eq!(Kind::of("zeff-bug-report.md"), Some(Kind::Markdown));
        assert_eq!(Kind::of("paper.pdf"), Some(Kind::Pdf));
        assert_eq!(Kind::of("my.script-line-3.txt"), Some(Kind::Text));
        for name in [
            "main-line-3",
            "main.zip",
            "main.TXT",
            ".txt",
            ".hidden.txt",
            "../main.txt",
            "output/main.txt",
            "a\\b.txt",
            "",
        ] {
            assert_eq!(Kind::of(name), None, "{name}");
        }
        assert_eq!(Kind::Svg.called(), ("SVG", &["svg"][..]));
    }

    #[test]
    fn a_zip_that_holds_nothing_is_a_zip() {
        let folder = tempfile::tempdir().unwrap();
        let to = folder.path().join("empty.zip");
        save(&to, EMPTY).unwrap();
        assert_eq!(fs::read(&to).unwrap(), EMPTY);
    }

    #[test]
    fn a_file_of_the_name_is_replaced_and_what_an_attempt_left_is_not_built_on() {
        let folder = tempfile::tempdir().unwrap();
        let to = folder.path().join("wages-panel.zip");
        fs::write(&to, b"the zip of last week").unwrap();
        fs::write(beside(&to).unwrap(), b"half a zip").unwrap();
        save(&to, EMPTY).unwrap();
        assert_eq!(fs::read(&to).unwrap(), EMPTY);
        assert_eq!(names(folder.path()), ["wages-panel.zip"]);
    }

    #[test]
    fn what_is_no_zip_is_not_saved_and_touches_nothing() {
        let folder = tempfile::tempdir().unwrap();
        let to = folder.path().join("wages-panel.zip");
        fs::write(&to, b"the zip of last week").unwrap();
        for sent in [
            b"".as_slice(),
            b"PK",
            b"a script, not a zip",
            b"\x7fELF\x02\x01\x01",
        ] {
            assert!(matches!(save(&to, sent), Err(NotSaved::NotAZip)));
        }
        assert_eq!(fs::read(&to).unwrap(), b"the zip of last week");
        assert_eq!(names(folder.path()), ["wages-panel.zip"]);
    }

    #[test]
    fn a_place_that_cannot_be_written_is_said_and_leaves_what_was_there() {
        let folder = tempfile::tempdir().unwrap();
        // A folder that is not there.
        let to = folder.path().join("gone").join("wages-panel.zip");
        match save(&to, EMPTY) {
            Err(NotSaved::Failed(file, why)) => {
                assert_eq!(file, to);
                assert_eq!(why.kind(), io::ErrorKind::NotFound);
            }
            other => panic!("saved in a folder that is not there: {other:?}"),
        }
        // A folder where the name is a folder's: the zip is not put in its place, the folder
        // is as it was, and nothing is left beside it.
        let taken = folder.path().join("taken.zip");
        fs::create_dir(&taken).unwrap();
        fs::write(taken.join("kept.txt"), b"kept").unwrap();
        assert!(matches!(save(&taken, EMPTY), Err(NotSaved::Failed(..))));
        assert_eq!(fs::read(taken.join("kept.txt")).unwrap(), b"kept");
        assert_eq!(names(folder.path()), ["taken.zip"]);
        // No name at all.
        assert!(matches!(
            save(Path::new("/"), EMPTY),
            Err(NotSaved::NoPlace(_))
        ));
    }

    #[test]
    fn the_name_beside_is_hidden_and_is_the_zip_s_own() {
        assert_eq!(
            beside(Path::new("/Users/reader/Downloads/wages panel.zip")).unwrap(),
            Path::new("/Users/reader/Downloads/.wages panel.zip.zemp-part")
        );
        assert_eq!(beside(Path::new("/")), None);
    }
}
