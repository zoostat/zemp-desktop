//! A project is a folder with a `zeff.toml` (Engine and Project Specification, section 2).
//!
//! Here the app only finds out whether a folder is one, and reads the project file's text. The
//! file's meaning is the engine's to read; the two things the window needs before the engine
//! has spoken, the project's name and where it lies, are read as Zemp Lite reads them.

use std::path::{Path, PathBuf};

/// The project file.
pub const MANIFEST: &str = "zeff.toml";

/// No project file is this large: one that is, is not read.
const LARGEST_MANIFEST: u64 = 1 << 20;

/// A folder that is a project.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Project {
    /// The folder by its one true path, every link followed, so that a folder reached by two
    /// names is still one project.
    pub root: PathBuf,
    /// The text of its `zeff.toml`.
    pub manifest: String,
}

/// Why a folder was not opened as a project.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum NotAProject {
    /// Nothing is at the path.
    Gone(PathBuf),
    /// A file is at the path, not a folder.
    NotAFolder(PathBuf),
    /// A folder with no `zeff.toml` in it.
    NoManifest(PathBuf),
    /// The folder or its project file could not be read; the text says why.
    Unreadable(PathBuf, String),
}

/// The project in `folder`, if it is one. Nothing is written.
pub fn read(folder: &Path) -> Result<Project, NotAProject> {
    let root = match std::fs::canonicalize(folder) {
        Ok(root) => root,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            return Err(NotAProject::Gone(folder.to_path_buf()))
        }
        Err(e) => return Err(NotAProject::Unreadable(folder.to_path_buf(), e.to_string())),
    };
    if !root.is_dir() {
        return Err(NotAProject::NotAFolder(root));
    }
    let file = root.join(MANIFEST);
    let about = match std::fs::metadata(&file) {
        Ok(about) if about.is_file() => about,
        Ok(_) => return Err(NotAProject::NoManifest(root)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            return Err(NotAProject::NoManifest(root))
        }
        Err(e) => return Err(NotAProject::Unreadable(file, e.to_string())),
    };
    if about.len() > LARGEST_MANIFEST {
        return Err(NotAProject::Unreadable(
            file,
            "the file is larger than a project file can be".to_string(),
        ));
    }
    match std::fs::read(&file) {
        Ok(bytes) => match String::from_utf8(bytes) {
            Ok(manifest) => Ok(Project { root, manifest }),
            Err(_) => Err(NotAProject::Unreadable(
                file,
                "the file is not text".to_string(),
            )),
        },
        Err(e) => Err(NotAProject::Unreadable(file, e.to_string())),
    }
}

/// The name a `zeff.toml` gives its project, or `None` where it gives none that can be read.
///
/// This is Zemp Lite's own reading (`nameIn` of its `project/projects.ts`), so that the
/// window's title and the list of projects name a project as the page does: the first line
/// that sets `name` to a quoted text, a comment allowed after it.
pub fn name_in(manifest: &str) -> Option<String> {
    for line in manifest.lines() {
        let Some(after) = line.trim_start().strip_prefix("name") else {
            continue;
        };
        let Some(value) = after.trim_start().strip_prefix('=') else {
            continue;
        };
        let value = value.trim_start();
        let Some(end) = quoted_end(value) else {
            continue;
        };
        let rest = value[end..].trim();
        if !(rest.is_empty() || rest.starts_with('#')) {
            continue;
        }
        return serde_json::from_str::<String>(&value[..end]).ok();
    }
    None
}

/// Where the quoted text that `text` begins with ends, the closing quote counted: a backslash
/// takes the character after it. `None` where `text` begins with no quoted text.
fn quoted_end(text: &str) -> Option<usize> {
    let mut letters = text.char_indices();
    if letters.next()?.1 != '"' {
        return None;
    }
    while let Some((at, letter)) = letters.next() {
        match letter {
            '"' => return Some(at + 1),
            '\\' => {
                letters.next()?;
            }
            _ => {}
        }
    }
    None
}

/// What a project is called: the name its file gives it, and without one the name of its
/// folder.
pub fn name_of(project: &Project) -> String {
    match name_in(&project.manifest) {
        Some(name) if !name.trim().is_empty() => name,
        _ => folder_name(&project.root),
    }
}

/// The last part of a path, as a folder is called.
pub fn folder_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.display().to_string())
}

/// A path as the window shows it: with `~` for the reader's own folder.
pub fn shown(path: &Path, home: Option<&Path>) -> String {
    if let Some(home) = home {
        if let Ok(rest) = path.strip_prefix(home) {
            return if rest.as_os_str().is_empty() {
                "~".to_string()
            } else {
                format!("~/{}", rest.display())
            };
        }
    }
    path.display().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The file `zeff new demo` writes, as Zemp Lite's own tests keep it.
    const OF_ZEFF_NEW: &str = "[project]\n\
        name = \"demo\"             # the project's name\n\
        zeff = \"0.10.0\"           # the engine this project runs on, exactly\n\
        edition = \"preview\"       # \"2027\" from Zeff 1.0.0\n";

    #[test]
    fn a_folder_with_a_project_file_is_a_project_and_nothing_is_written() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join(MANIFEST), OF_ZEFF_NEW).unwrap();
        let project = read(dir.path()).expect("a project");
        assert_eq!(project.manifest, OF_ZEFF_NEW);
        assert_eq!(project.root, std::fs::canonicalize(dir.path()).unwrap());
        assert_eq!(name_of(&project), "demo");
        let held: Vec<_> = std::fs::read_dir(dir.path())
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(held, vec![std::ffi::OsString::from(MANIFEST)]);
    }

    #[test]
    fn a_folder_without_one_is_not_and_nothing_is_written_in_it() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::create_dir(dir.path().join("scripts")).unwrap();
        let root = std::fs::canonicalize(dir.path()).unwrap();
        assert_eq!(read(dir.path()), Err(NotAProject::NoManifest(root.clone())));
        // A folder of that name is no project file.
        std::fs::create_dir(dir.path().join(MANIFEST)).unwrap();
        assert_eq!(read(dir.path()), Err(NotAProject::NoManifest(root)));
        assert!(!dir.path().join(".zeff").exists());
    }

    #[test]
    fn what_is_gone_is_a_file_or_cannot_be_read_is_said_as_it_is() {
        let dir = tempfile::tempdir().unwrap();
        let gone = dir.path().join("moved-away");
        assert_eq!(read(&gone), Err(NotAProject::Gone(gone)));
        let file = dir.path().join("notes.txt");
        std::fs::write(&file, "notes").unwrap();
        assert_eq!(
            read(&file),
            Err(NotAProject::NotAFolder(
                std::fs::canonicalize(&file).unwrap()
            ))
        );
        // A project file that is not text.
        std::fs::write(dir.path().join(MANIFEST), [0xff, 0xfe, 0x00]).unwrap();
        let Err(NotAProject::Unreadable(path, why)) = read(dir.path()) else {
            panic!("bytes that are not text are no project file");
        };
        assert!(path.ends_with(MANIFEST));
        assert_eq!(why, "the file is not text");
        // One too large to be a project file is not read at all.
        std::fs::write(
            dir.path().join(MANIFEST),
            vec![b'#'; (LARGEST_MANIFEST + 1) as usize],
        )
        .unwrap();
        let Err(NotAProject::Unreadable(_, why)) = read(dir.path()) else {
            panic!("a file that large is no project file");
        };
        assert_eq!(why, "the file is larger than a project file can be");
    }

    #[test]
    fn a_folder_reached_by_a_link_is_the_folder_itself() {
        let dir = tempfile::tempdir().unwrap();
        let real = dir.path().join("wages");
        std::fs::create_dir(&real).unwrap();
        std::fs::write(real.join(MANIFEST), OF_ZEFF_NEW).unwrap();
        let link = dir.path().join("shortcut");
        std::os::unix::fs::symlink(&real, &link).unwrap();
        let by_link = read(&link).expect("a project");
        let by_name = read(&real).expect("a project");
        assert_eq!(by_link.root, by_name.root);
        assert!(by_link.root.ends_with("wages"));
    }

    /// The cases of Zemp Lite's own test of `nameIn`, and those its pattern decides.
    #[test]
    fn the_name_is_read_as_zemp_lite_reads_it() {
        assert_eq!(name_in(OF_ZEFF_NEW).as_deref(), Some("demo"));
        let long = "Returns to schooling, a second look";
        let pushed = format!("[project]\nname = \"{long}\"# the project's name\n");
        assert_eq!(name_in(&pushed).as_deref(), Some(long));
        assert_eq!(
            name_in("[project]\nname = \"A \\\"quoted\\\" name\"   # the project's name\n")
                .as_deref(),
            Some("A \"quoted\" name")
        );
        assert_eq!(
            name_in("[project]\n  name = \"x\"  # the name\n").as_deref(),
            Some("x")
        );
        assert_eq!(name_in("[project]\nzeff = \"0.10.0\"\n"), None);
        // No space is asked for, and the first such line is the one read.
        assert_eq!(name_in("name=\"a\"\nname = \"b\"\n").as_deref(), Some("a"));
        // Another setting whose word begins alike, or text after the name, is not the name.
        assert_eq!(name_in("named = \"x\"\n"), None);
        assert_eq!(name_in("rename = \"x\"\n"), None);
        assert_eq!(name_in("name = \"x\" y\n"), None);
        assert_eq!(name_in("name = x\n"), None);
        assert_eq!(name_in("name = \"never closed\n"), None);
        // An escape a text may not hold makes the name unreadable, as in Lite.
        assert_eq!(name_in("name = \"a\\qb\"\n"), None);
        assert_eq!(
            name_in("name = \"Élan vital\"\n").as_deref(),
            Some("Élan vital")
        );
        assert_eq!(name_in(""), None);
    }

    #[test]
    fn a_project_without_a_name_is_called_by_its_folder() {
        let unnamed = Project {
            root: PathBuf::from("/Users/reader/Documents/Zeff/wages-panel"),
            manifest: "[project]\nzeff = \"0.10.0\"\n".to_string(),
        };
        assert_eq!(name_of(&unnamed), "wages-panel");
        let blank = Project {
            manifest: "[project]\nname = \"  \"\n".to_string(),
            ..unnamed.clone()
        };
        assert_eq!(name_of(&blank), "wages-panel");
        assert_eq!(folder_name(Path::new("/")), "/");
    }

    #[test]
    fn a_path_is_shown_from_the_readers_own_folder() {
        let home = Path::new("/Users/reader");
        assert_eq!(
            shown(
                Path::new("/Users/reader/Documents/Zeff/wages-panel"),
                Some(home)
            ),
            "~/Documents/Zeff/wages-panel"
        );
        assert_eq!(shown(home, Some(home)), "~");
        assert_eq!(
            shown(Path::new("/Volumes/Shared/wages"), Some(home)),
            "/Volumes/Shared/wages"
        );
        // A folder whose name only begins as the reader's does is not inside it.
        assert_eq!(
            shown(Path::new("/Users/reader2/wages"), Some(home)),
            "/Users/reader2/wages"
        );
        assert_eq!(shown(Path::new("/Users/reader/x"), None), "/Users/reader/x");
    }
}
