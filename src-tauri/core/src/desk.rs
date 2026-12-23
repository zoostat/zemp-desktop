//! Which window holds which project (Zemp Specification, section 4: one project per window, and
//! no project opened twice).
//!
//! Each open project has a window of its own and its lock, kept together here: a project is
//! open exactly while its entry lives, and the lock is given up with the entry. The windows
//! themselves are the app's; this knows them only by their labels.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use crate::lock::{self, Held, Holder, Lock};
use crate::project::{self, NotAProject, Project};

/// The label of the start window.
pub const START: &str = "start";

/// Whether a label is that of a project's window.
pub fn is_project(label: &str) -> bool {
    label.starts_with("project-")
}

/// Where a project's window stands in the order in which the windows were made, as its label
/// says; `None` for a label that is not a project's window's.
pub fn made_at(label: &str) -> Option<u32> {
    label.strip_prefix("project-")?.parse().ok()
}

/// An open project: where it lies, what it is called, and its lock.
#[derive(Debug)]
struct Open {
    root: PathBuf,
    name: String,
    /// Held for as long as the entry lives.
    lock: Lock,
}

/// The projects open in this app, by the labels of their windows.
#[derive(Debug, Default)]
pub struct Desk {
    open: BTreeMap<String, Open>,
    made: u32,
}

/// What came of a folder asked for.
#[derive(Debug, PartialEq, Eq)]
pub enum Arrival {
    /// The project is already open in this app: its window is to be brought forward.
    Forward(String),
    /// The project is taken: a window is to be made for it under `label`.
    New {
        label: String,
        name: String,
        project: Project,
        /// A holder whose program had ended without closing the project, whose lock was
        /// cleared: the window says so.
        cleared: Option<Holder>,
    },
}

/// Why a window is given no folder to act on.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NotHeld {
    /// The window holds no project: it is the start window, or its project has been closed.
    NoProject,
    /// The folder at the project's path is no longer the one that was opened.
    Moved,
}

/// Why a folder was not opened.
#[derive(Debug, PartialEq, Eq)]
pub enum Refused {
    /// It is not a project, or could not be read.
    NotAProject(NotAProject),
    /// It is a project, held open elsewhere.
    Held {
        name: String,
        root: PathBuf,
        /// Who holds it, as far as can be told. Kept apart, so that a refusal is small to
        /// hand back.
        held: Box<Held>,
    },
}

impl Desk {
    /// Open the folder for `holder`, this app: bring its window forward if the project is open
    /// here, and otherwise take its lock and name the window to make. Nothing is written in a
    /// folder that is not a project.
    pub fn arrive(&mut self, folder: &Path, holder: &Holder) -> Result<Arrival, Refused> {
        let project = project::read(folder).map_err(Refused::NotAProject)?;
        if let Some(label) = self.label_of(&project.root) {
            return Ok(Arrival::Forward(label));
        }
        let name = project::name_of(&project);
        let lock = lock::take(&project.root, holder).map_err(|held| Refused::Held {
            name: name.clone(),
            root: project.root.clone(),
            held: Box::new(held),
        })?;
        self.made += 1;
        let label = format!("project-{}", self.made);
        let cleared = lock.cleared.clone();
        self.open.insert(
            label.clone(),
            Open {
                root: project.root.clone(),
                name: name.clone(),
                lock,
            },
        );
        Ok(Arrival::New {
            label,
            name,
            project,
            cleared,
        })
    }

    /// The window under `label` has closed: its project is closed and its lock given up.
    /// Where the project lay, or `None` for a label that holds none.
    pub fn leave(&mut self, label: &str) -> Option<PathBuf> {
        self.open.remove(label).map(|open| open.root)
    }

    /// The app is quitting: every project is closed and every lock given up.
    pub fn leave_all(&mut self) {
        self.open.clear();
    }

    /// The label of the window that holds the project at `root`, a true path.
    pub fn label_of(&self, root: &Path) -> Option<String> {
        self.open
            .iter()
            .find(|(_, open)| open.root == root)
            .map(|(label, _)| label.clone())
    }

    /// Where the project of the window under `label` lies.
    pub fn root_of(&self, label: &str) -> Option<&Path> {
        self.open.get(label).map(|open| open.root.as_path())
    }

    /// The folder of the project of the window under `label`, for an action on its files. It
    /// is given only while the folder at the project's path is the one whose lock this app
    /// holds: a window acts on no folder that it does not hold.
    pub fn held_root(&self, label: &str) -> Result<&Path, NotHeld> {
        let open = self.open.get(label).ok_or(NotHeld::NoProject)?;
        if open.lock.is_of(&open.root) {
            Ok(&open.root)
        } else {
            Err(NotHeld::Moved)
        }
    }

    /// What the project of the window under `label` is called.
    pub fn name_of(&self, label: &str) -> Option<&str> {
        self.open.get(label).map(|open| open.name.as_str())
    }

    /// The labels of the windows that hold a project.
    pub fn labels(&self) -> Vec<String> {
        self.open.keys().cloned().collect()
    }

    /// Whether no project is open.
    pub fn is_empty(&self) -> bool {
        self.open.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::MANIFEST;

    fn project_in(dir: &Path, folder: &str, name: &str) -> PathBuf {
        let root = dir.join(folder);
        std::fs::create_dir(&root).unwrap();
        std::fs::write(
            root.join(MANIFEST),
            format!("[project]\nname = \"{name}\"\nzeff = \"0.10.0\"\nedition = \"preview\"\n"),
        )
        .unwrap();
        root
    }

    fn app() -> Holder {
        Holder::this_process(lock::PROGRAM, "2026-12-23 14:05")
    }

    #[test]
    fn each_project_has_a_window_of_its_own() {
        let dir = tempfile::tempdir().unwrap();
        let wages = project_in(dir.path(), "wages", "Wages panel");
        let staff = project_in(dir.path(), "staff", "Taking up training");
        let mut desk = Desk::default();
        assert!(desk.is_empty());
        let Ok(Arrival::New {
            label: first,
            name,
            project,
            cleared,
        }) = desk.arrive(&wages, &app())
        else {
            panic!("a project that is free is opened");
        };
        assert_eq!(first, "project-1");
        assert_eq!(name, "Wages panel");
        assert_eq!(project.root, std::fs::canonicalize(&wages).unwrap());
        assert_eq!(cleared, None);
        let Ok(Arrival::New { label: second, .. }) = desk.arrive(&staff, &app()) else {
            panic!("a second project is opened beside the first");
        };
        assert_eq!(second, "project-2");
        assert_eq!(desk.labels(), vec!["project-1", "project-2"]);
        assert_eq!(desk.name_of("project-2"), Some("Taking up training"));
        assert_eq!(
            desk.root_of("project-1"),
            Some(std::fs::canonicalize(&wages).unwrap().as_path())
        );
        assert_eq!(
            lock::named(&wages).map(|h| h.program).as_deref(),
            Some("Zemp Desktop")
        );
        assert!(is_project(&first) && !is_project(START));
    }

    #[test]
    fn a_project_already_open_is_brought_forward_whatever_name_it_is_reached_by() {
        let dir = tempfile::tempdir().unwrap();
        let wages = project_in(dir.path(), "wages", "Wages panel");
        let mut desk = Desk::default();
        desk.arrive(&wages, &app()).expect("opened");
        assert_eq!(
            desk.arrive(&wages, &app()),
            Ok(Arrival::Forward("project-1".to_string()))
        );
        // By a link, and by a path that wanders.
        let link = dir.path().join("shortcut");
        std::os::unix::fs::symlink(&wages, &link).unwrap();
        assert_eq!(
            desk.arrive(&link, &app()),
            Ok(Arrival::Forward("project-1".to_string()))
        );
        assert_eq!(
            desk.arrive(&wages.join("..").join("wages"), &app()),
            Ok(Arrival::Forward("project-1".to_string()))
        );
        assert_eq!(desk.labels(), vec!["project-1"]);
    }

    #[test]
    fn a_closed_window_gives_its_project_up_and_a_label_is_never_used_twice() {
        let dir = tempfile::tempdir().unwrap();
        let wages = project_in(dir.path(), "wages", "Wages panel");
        let mut desk = Desk::default();
        desk.arrive(&wages, &app()).expect("opened");
        assert!(lock::named(&wages).is_some());
        assert_eq!(
            desk.leave("project-1"),
            Some(std::fs::canonicalize(&wages).unwrap())
        );
        assert_eq!(lock::named(&wages), None);
        assert!(desk.is_empty());
        assert_eq!(desk.leave("project-1"), None);
        assert_eq!(desk.leave(START), None);
        let Ok(Arrival::New { label, .. }) = desk.arrive(&wages, &app()) else {
            panic!("a project that was closed opens again");
        };
        assert_eq!(label, "project-2");
    }

    #[test]
    fn a_window_is_given_its_folder_to_act_on_only_while_it_holds_it() {
        let dir = tempfile::tempdir().unwrap();
        let wages = project_in(dir.path(), "wages", "Wages panel");
        let root = std::fs::canonicalize(&wages).unwrap();
        let mut desk = Desk::default();
        desk.arrive(&wages, &app()).expect("opened");
        assert_eq!(desk.held_root("project-1"), Ok(root.as_path()));
        assert_eq!(desk.held_root(START), Err(NotHeld::NoProject));
        assert_eq!(desk.held_root("project-2"), Err(NotHeld::NoProject));
        // The folder is moved away while its window is open, and another project put where
        // it was: the window does not act on the newcomer.
        std::fs::rename(&wages, dir.path().join("wages-old")).unwrap();
        assert_eq!(desk.held_root("project-1"), Err(NotHeld::Moved));
        project_in(dir.path(), "wages", "Another project");
        assert_eq!(desk.held_root("project-1"), Err(NotHeld::Moved));
        // Moved back, it is the folder that was opened again.
        std::fs::remove_dir_all(&wages).unwrap();
        std::fs::rename(dir.path().join("wages-old"), &wages).unwrap();
        assert_eq!(desk.held_root("project-1"), Ok(root.as_path()));
        desk.leave("project-1");
        assert_eq!(desk.held_root("project-1"), Err(NotHeld::NoProject));
    }

    #[test]
    fn a_label_says_in_which_order_the_windows_were_made() {
        assert_eq!(made_at("project-1"), Some(1));
        assert_eq!(made_at("project-12"), Some(12));
        assert!(made_at("project-2") < made_at("project-10"));
        // The start window, and anything else, is no project's window.
        assert_eq!(made_at(START), None);
        assert_eq!(made_at("project-"), None);
        assert_eq!(made_at("project-two"), None);
        assert_eq!(made_at("projects-1"), None);
    }

    #[test]
    fn quitting_gives_every_project_up() {
        let dir = tempfile::tempdir().unwrap();
        let wages = project_in(dir.path(), "wages", "Wages panel");
        let staff = project_in(dir.path(), "staff", "Taking up training");
        let mut desk = Desk::default();
        desk.arrive(&wages, &app()).expect("opened");
        desk.arrive(&staff, &app()).expect("opened");
        desk.leave_all();
        assert!(desk.is_empty());
        assert_eq!(lock::named(&wages), None);
        assert_eq!(lock::named(&staff), None);
    }

    #[test]
    fn a_project_held_by_another_program_is_refused_and_the_holder_named() {
        let dir = tempfile::tempdir().unwrap();
        let wages = project_in(dir.path(), "wages", "Wages panel");
        let console = Holder::this_process("zeff repl", "2026-12-23 14:01");
        let held = lock::take(&wages, &console).expect("the console takes it");
        let mut desk = Desk::default();
        assert_eq!(
            desk.arrive(&wages, &app()),
            Err(Refused::Held {
                name: "Wages panel".to_string(),
                root: std::fs::canonicalize(&wages).unwrap(),
                held: Box::new(Held::Open(Some(console))),
            })
        );
        assert!(desk.is_empty());
        drop(held);
        assert!(matches!(
            desk.arrive(&wages, &app()),
            Ok(Arrival::New { .. })
        ));
    }

    #[test]
    fn a_lock_left_by_a_program_that_ended_is_cleared_and_said() {
        let dir = tempfile::tempdir().unwrap();
        let wages = project_in(dir.path(), "wages", "Wages panel");
        let ended = Holder {
            process: 4121,
            ..Holder::this_process("zeff repl", "2026-12-22 18:40")
        };
        std::fs::create_dir(wages.join(".zeff")).unwrap();
        std::fs::write(wages.join(".zeff").join(lock::LOCK_FILE), ended.text()).unwrap();
        let mut desk = Desk::default();
        let Ok(Arrival::New { cleared, .. }) = desk.arrive(&wages, &app()) else {
            panic!("an ended program holds nothing");
        };
        assert_eq!(cleared, Some(ended));
    }

    #[test]
    fn a_folder_that_is_no_project_is_refused_and_nothing_is_written_in_it() {
        let dir = tempfile::tempdir().unwrap();
        let plain = dir.path().join("holiday-photos");
        std::fs::create_dir(&plain).unwrap();
        let mut desk = Desk::default();
        assert_eq!(
            desk.arrive(&plain, &app()),
            Err(Refused::NotAProject(NotAProject::NoManifest(
                std::fs::canonicalize(&plain).unwrap()
            )))
        );
        assert_eq!(std::fs::read_dir(&plain).unwrap().count(), 0);
        assert!(desk.is_empty());
    }
}
