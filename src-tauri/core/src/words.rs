//! What the app says when a folder is not opened, and the notes a window shows.
//!
//! Each is said once, here, in plain words: what happened, and what the reader can do. Where
//! the engine's command line says the same thing (a project held open elsewhere, its code
//! Z0722), these are its words, set as sentences for a window.

use crate::desk::Refused;
use crate::lock::{self, Held, Holder};
use crate::project::{self, NotAProject};

/// A message: a short title, and under it what happened and what can be done.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Said {
    pub title: String,
    pub body: String,
    /// The one thing the reader can do about it from here, where there is one: the message
    /// then has a button that does it, and **Cancel**.
    pub offer: Option<Offer>,
}

/// What a message offers to do.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Offer {
    /// Clear a lock that a synced folder brought from another computer, and open the project.
    ClearTheLock,
    /// Take a folder that is no longer a project out of the list of projects opened last.
    RemoveFromTheList,
}

impl Offer {
    /// The name of the button that does it.
    pub fn button(self) -> &'static str {
        match self {
            Offer::ClearTheLock => CLEAR_THE_LOCK,
            Offer::RemoveFromTheList => REMOVE_FROM_THE_LIST,
        }
    }
}

/// Why two programs may not hold one project, as the command line says it.
const ONE_AT_A_TIME: &str =
    "A project is open in one window at a time, so that two never write its files at once.";

/// The name of the button that clears a lock brought from another computer.
pub const CLEAR_THE_LOCK: &str = "Clear the lock";

/// The name of the button that takes a folder out of the list of projects opened last.
pub const REMOVE_FROM_THE_LIST: &str = "Remove from the list";

/// The name of the button that leaves things as they are.
pub const CANCEL: &str = "Cancel";

/// What is said of a folder that was not opened. `listed` says that it was asked for from the
/// list of projects opened last: a folder there that is no longer a project may be taken out
/// of the list.
pub fn refused(refused: &Refused, listed: bool) -> Said {
    let mut said = refused_plainly(refused);
    if listed && said.offer.is_none() && no_longer_a_project(refused) {
        said.offer = Some(Offer::RemoveFromTheList);
    }
    said
}

/// Whether the folder is gone, or is there and is not a project: it will not open until that
/// changes, whatever is tried here.
fn no_longer_a_project(refused: &Refused) -> bool {
    matches!(
        refused,
        Refused::NotAProject(
            NotAProject::Gone(_) | NotAProject::NotAFolder(_) | NotAProject::NoManifest(_)
        )
    )
}

/// What a row of the list of projects says of a folder that is no longer a project, under its
/// name; pressing the row says the rest.
pub fn row_state(why: &NotAProject) -> &'static str {
    match why {
        NotAProject::Gone(_) => "The folder was not found",
        NotAProject::NotAFolder(_) => "No longer a folder",
        NotAProject::NoManifest(_) => "No zeff.toml in the folder now",
        NotAProject::Unreadable(..) => "The folder cannot be read",
    }
}

fn refused_plainly(refused: &Refused) -> Said {
    let plain = |title: &str, body: String| Said {
        title: title.to_string(),
        body,
        offer: None,
    };
    match refused {
        Refused::NotAProject(NotAProject::NoManifest(folder)) => plain(
            "This folder is not a Zeff project",
            format!(
                "{} has no zeff.toml, the file that makes a folder a project. Nothing was written in it.",
                project::folder_name(folder)
            ),
        ),
        Refused::NotAProject(NotAProject::Gone(folder)) => plain(
            "The folder was not found",
            format!(
                "{} is no longer there. It may have been moved, renamed or deleted, or it lies on a disk that is not connected.",
                folder.display()
            ),
        ),
        Refused::NotAProject(NotAProject::NotAFolder(path)) => plain(
            "This is not a folder",
            format!(
                "{} is a file. A project is a folder with a zeff.toml in it.",
                project::folder_name(path)
            ),
        ),
        Refused::NotAProject(NotAProject::Unreadable(path, why)) => plain(
            "The folder could not be read",
            format!("{}: {why}.", path.display()),
        ),
        Refused::Held { name, held, .. } => match held.as_ref() {
            Held::Open(Some(holder)) if is_this_app(holder) => plain(
                "The project is already open",
                format!("{name} is open in another window of {}.", lock::PROGRAM),
            ),
            Held::Open(Some(holder)) => plain(
                "The project is open in another program",
                format!(
                    "{name} is held by {}. Close it there first. {ONE_AT_A_TIME}",
                    holder.described()
                ),
            ),
            Held::Open(None) => plain(
                "The project is open in another program",
                format!(
                    "{name} is open in another program on this computer. Close it there first. {ONE_AT_A_TIME}"
                ),
            ),
            Held::Elsewhere(holder) => Said {
                title: "The project is marked as open on another computer".to_string(),
                body: format!(
                    "{name} was opened on {}: {}. A synced folder brought that lock here, and this computer cannot see whether the program there still runs. If the project is no longer open there, clear the lock, and it opens here.",
                    holder.machine,
                    holder.described()
                ),
                offer: Some(Offer::ClearTheLock),
            },
            Held::Unreadable(why) => plain(
                "The project could not be locked",
                format!(
                    "{why}. A project is opened only when its lock can be kept, so that two programs never write its files at once."
                ),
            ),
        },
    }
}

/// Whether a holder is this very process, which then holds the project in another window.
fn is_this_app(holder: &Holder) -> bool {
    holder.process == std::process::id() && holder.machine == lock::machine_name()
}

/// The note a window shows when its project's lock had been left by a program that ended.
pub fn cleared(holder: &Holder) -> String {
    format!(
        "A lock left by {}, which had ended, was cleared",
        holder.described()
    )
}

/// The note a window shows when it was brought forward for a project already open.
pub const ALREADY_OPEN: &str = "Already open in this window";

/// What the foot of the start window says of the projects that are open, each in a window of
/// its own. The start window holds none itself; it may be shown beside those that do.
pub fn open_said(open: usize) -> String {
    match open {
        0 => "No project open".to_string(),
        1 => "1 project open".to_string(),
        more => format!("{more} projects open"),
    }
}

/// What is said when a lock from another computer could not be cleared.
pub fn not_cleared(name: &str, held: &Held) -> Said {
    let body = match held {
        Held::Open(Some(holder)) => format!(
            "{name} is held by {}: a lock in use is not cleared. Close the project there first.",
            holder.described()
        ),
        Held::Open(None) => format!(
            "{name} is open in another program on this computer: a lock in use is not cleared. Close the project there first."
        ),
        Held::Elsewhere(holder) => format!(
            "{name} is still marked as open on {}.",
            holder.machine
        ),
        Held::Unreadable(why) => format!("{why}."),
    };
    Said {
        title: "The lock was not cleared".to_string(),
        body,
        offer: None,
    }
}

/// What is said when the window of a project could not be made.
pub fn no_window(name: &str, why: &str) -> Said {
    Said {
        title: "The window could not be opened".to_string(),
        body: format!("{name} was not opened: {why}."),
        offer: None,
    }
}

/// What the Mac's About panel says under the app's name.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct About {
    /// The version, as the status bar writes it.
    pub version: String,
    /// The licence the app is under.
    pub licence: &'static str,
}

/// What the About panel says of the build whose version is `version`.
pub fn about(version: &str) -> About {
    About {
        version: version_shown(version),
        licence: "Apache 2.0 licence",
    }
}

/// A version as the app writes it: the first two numbers alone where the third is 0, as the
/// release plan names its releases ("0.1"), and anything after the three numbers kept. It is
/// the status bar's wording, which is Zemp Lite's (`lite/src/app/version.ts`), so that the
/// About panel and the foot of a window name one build in one way.
pub fn version_shown(version: &str) -> String {
    fn number(text: &str) -> Option<(&str, &str)> {
        let end = text
            .find(|c: char| !c.is_ascii_digit())
            .unwrap_or(text.len());
        (end > 0).then(|| text.split_at(end))
    }
    let parts = (|| {
        let (major, rest) = number(version)?;
        let (minor, rest) = number(rest.strip_prefix('.')?)?;
        let (patch, rest) = number(rest.strip_prefix('.')?)?;
        Some((major, minor, patch, rest))
    })();
    match parts {
        Some((major, minor, "0", rest)) => format!("{major}.{minor}{rest}"),
        _ => version.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn holder(machine: &str, program: &str, process: u32) -> Holder {
        Holder {
            machine: machine.to_string(),
            program: program.to_string(),
            process,
            since: "2026-12-15 17:02".to_string(),
        }
    }

    /// What is said of a folder the reader chose, which is in no list.
    fn refused_from_the_chooser(refused: &Refused) -> Said {
        super::refused(refused, false)
    }

    fn held(held: Held) -> Refused {
        Refused::Held {
            name: "Wages panel".to_string(),
            root: PathBuf::from("/Users/reader/Documents/Zeff/wages-panel"),
            held: Box::new(held),
        }
    }

    #[test]
    fn a_folder_that_is_no_project_is_told_so_plainly() {
        let said = refused_from_the_chooser(&Refused::NotAProject(NotAProject::NoManifest(
            PathBuf::from("/Users/reader/Pictures/holiday-photos"),
        )));
        assert_eq!(said.title, "This folder is not a Zeff project");
        assert_eq!(
            said.body,
            "holiday-photos has no zeff.toml, the file that makes a folder a project. Nothing was written in it."
        );
        assert_eq!(said.offer, None);
    }

    #[test]
    fn a_folder_that_is_gone_a_file_or_unreadable_is_said_as_it_is() {
        let gone = refused_from_the_chooser(&Refused::NotAProject(NotAProject::Gone(
            PathBuf::from("/Volumes/Stick/wages"),
        )));
        assert_eq!(gone.title, "The folder was not found");
        assert_eq!(
            gone.body,
            "/Volumes/Stick/wages is no longer there. It may have been moved, renamed or deleted, or it lies on a disk that is not connected."
        );
        let file = refused_from_the_chooser(&Refused::NotAProject(NotAProject::NotAFolder(
            PathBuf::from("/Users/reader/notes.txt"),
        )));
        assert_eq!(
            file.body,
            "notes.txt is a file. A project is a folder with a zeff.toml in it."
        );
        let unreadable = refused_from_the_chooser(&Refused::NotAProject(NotAProject::Unreadable(
            PathBuf::from("/Users/other/wages"),
            "Permission denied (os error 13)".to_string(),
        )));
        assert_eq!(unreadable.title, "The folder could not be read");
        assert_eq!(
            unreadable.body,
            "/Users/other/wages: Permission denied (os error 13)."
        );
    }

    #[test]
    fn a_project_held_by_another_program_names_its_holder_in_the_command_lines_words() {
        let said = refused_from_the_chooser(&held(Held::Open(Some(holder(
            "office-imac",
            "zeff repl",
            4121,
        )))));
        assert_eq!(said.title, "The project is open in another program");
        assert_eq!(
            said.body,
            "Wages panel is held by zeff repl, process 4121, since 2026-12-15 17:02. Close it there first. A project is open in one window at a time, so that two never write its files at once."
        );
        assert_eq!(said.offer, None);
        let unknown = refused_from_the_chooser(&held(Held::Open(None)));
        assert_eq!(
            unknown.body,
            "Wages panel is open in another program on this computer. Close it there first. A project is open in one window at a time, so that two never write its files at once."
        );
    }

    #[test]
    fn a_project_held_by_this_very_app_is_said_to_be_open_in_another_window() {
        let me = Holder::this_process(lock::PROGRAM, "2026-12-23 14:05");
        let said = refused_from_the_chooser(&held(Held::Open(Some(me))));
        assert_eq!(said.title, "The project is already open");
        assert_eq!(
            said.body,
            "Wages panel is open in another window of Zemp Desktop."
        );
    }

    #[test]
    fn a_lock_from_another_computer_is_reported_with_it_and_may_be_cleared() {
        let said = refused_from_the_chooser(&held(Held::Elsewhere(holder(
            "office-imac",
            "Zemp Desktop",
            977,
        ))));
        assert_eq!(
            said.title,
            "The project is marked as open on another computer"
        );
        assert_eq!(
            said.body,
            "Wages panel was opened on office-imac: Zemp Desktop, process 977, since 2026-12-15 17:02. A synced folder brought that lock here, and this computer cannot see whether the program there still runs. If the project is no longer open there, clear the lock, and it opens here."
        );
        assert_eq!(said.offer, Some(Offer::ClearTheLock));
        assert_eq!(Offer::ClearTheLock.button(), "Clear the lock");
    }

    #[test]
    fn a_lock_that_cannot_be_kept_says_why() {
        let said = refused_from_the_chooser(&held(Held::Unreadable(
            "/p/wages/.zeff/open.lock: Read-only file system (os error 30)".to_string(),
        )));
        assert_eq!(said.title, "The project could not be locked");
        assert_eq!(
            said.body,
            "/p/wages/.zeff/open.lock: Read-only file system (os error 30). A project is opened only when its lock can be kept, so that two programs never write its files at once."
        );
    }

    #[test]
    fn the_notes_of_a_window_name_what_happened_and_do_not_end_in_a_stop() {
        assert_eq!(
            cleared(&holder("this-mac", "zeff repl", 4121)),
            "A lock left by zeff repl, process 4121, since 2026-12-15 17:02, which had ended, was cleared"
        );
        assert_eq!(ALREADY_OPEN, "Already open in this window");
    }

    #[test]
    fn a_lock_in_use_is_not_cleared_and_the_reader_is_told_who_has_it() {
        let said = not_cleared(
            "Wages panel",
            &Held::Open(Some(holder("this-mac", "zeff repl", 4121))),
        );
        assert_eq!(said.title, "The lock was not cleared");
        assert_eq!(
            said.body,
            "Wages panel is held by zeff repl, process 4121, since 2026-12-15 17:02: a lock in use is not cleared. Close the project there first."
        );
        assert_eq!(
            not_cleared("Wages panel", &Held::Open(None)).body,
            "Wages panel is open in another program on this computer: a lock in use is not cleared. Close the project there first."
        );
        assert_eq!(
            not_cleared(
                "Wages panel",
                &Held::Elsewhere(holder("office-imac", "Zemp Desktop", 977))
            )
            .body,
            "Wages panel is still marked as open on office-imac."
        );
        assert_eq!(
            not_cleared("Wages panel", &Held::Unreadable("no room left".to_string())).body,
            "no room left."
        );
    }

    #[test]
    fn a_listed_folder_that_is_no_longer_a_project_may_be_taken_out_of_the_list() {
        let gone = Refused::NotAProject(NotAProject::Gone("/Volumes/Stick/wages".into()));
        let from_the_list = refused(&gone, true);
        assert_eq!(from_the_list.offer, Some(Offer::RemoveFromTheList));
        assert_eq!(Offer::RemoveFromTheList.button(), "Remove from the list");
        // The words are the same wherever it was asked from; only the offer differs.
        let chosen = refused(&gone, false);
        assert_eq!(chosen.offer, None);
        assert_eq!(
            (&chosen.title, &chosen.body),
            (&from_the_list.title, &from_the_list.body)
        );
        for no_project in [
            Refused::NotAProject(NotAProject::NotAFolder("/a/notes.txt".into())),
            Refused::NotAProject(NotAProject::NoManifest("/a/photos".into())),
        ] {
            assert_eq!(
                refused(&no_project, true).offer,
                Some(Offer::RemoveFromTheList)
            );
        }
        // A folder that could not be read this once, and a project that is held, stay listed:
        // they may well open the next time.
        let unreadable = Refused::NotAProject(NotAProject::Unreadable(
            "/a/wages".into(),
            "Permission denied (os error 13)".to_string(),
        ));
        assert_eq!(refused(&unreadable, true).offer, None);
        assert_eq!(refused(&held(Held::Open(None)), true).offer, None);
        // A lock from another computer is offered to be cleared, from the list as from anywhere.
        assert_eq!(
            refused(&held(Held::Elsewhere(holder("m", "p", 1))), true).offer,
            Some(Offer::ClearTheLock)
        );
    }

    #[test]
    fn a_row_of_the_list_says_in_a_few_words_why_its_folder_does_not_open() {
        assert_eq!(
            row_state(&NotAProject::Gone("/a".into())),
            "The folder was not found"
        );
        assert_eq!(
            row_state(&NotAProject::NotAFolder("/a".into())),
            "No longer a folder"
        );
        assert_eq!(
            row_state(&NotAProject::NoManifest("/a".into())),
            "No zeff.toml in the folder now"
        );
        assert_eq!(
            row_state(&NotAProject::Unreadable("/a".into(), "why".to_string())),
            "The folder cannot be read"
        );
    }

    #[test]
    fn a_window_that_could_not_be_made_is_said_with_the_project_and_the_reason() {
        let said = no_window("Wages panel", "the system refused a new window");
        assert_eq!(said.title, "The window could not be opened");
        assert_eq!(
            said.body,
            "Wages panel was not opened: the system refused a new window."
        );
        assert_eq!(said.offer, None);
    }

    /// No message of the app ends in an ellipsis, and none leaves a button unnamed.
    #[test]
    fn nothing_said_trails_off() {
        let all = [
            refused_from_the_chooser(&Refused::NotAProject(NotAProject::NoManifest("/a".into()))),
            refused_from_the_chooser(&Refused::NotAProject(NotAProject::Gone("/a".into()))),
            refused_from_the_chooser(&Refused::NotAProject(NotAProject::NotAFolder("/a".into()))),
            refused_from_the_chooser(&held(Held::Open(None))),
            refused_from_the_chooser(&held(Held::Elsewhere(holder("m", "p", 1)))),
        ];
        for said in all {
            for text in [&said.title, &said.body] {
                assert!(!text.ends_with("...") && !text.ends_with('…'), "{text}");
                assert!(!text.is_empty());
            }
            assert!(said.body.ends_with('.'), "{}", said.body);
            assert!(!said.title.ends_with('.'), "{}", said.title);
        }
        assert_eq!(CLEAR_THE_LOCK, "Clear the lock");
        assert_eq!(REMOVE_FROM_THE_LIST, "Remove from the list");
        assert_eq!(CANCEL, "Cancel");
    }

    #[test]
    fn a_version_is_written_as_the_status_bar_writes_it() {
        // The release plan's names: a third number of 0 is left out, and what follows is kept.
        assert_eq!(version_shown("0.1.0"), "0.1");
        assert_eq!(version_shown("0.1.0-dev"), "0.1-dev");
        assert_eq!(version_shown("1.10.0"), "1.10");
        // Any other third number stays.
        assert_eq!(version_shown("0.4.1"), "0.4.1");
        assert_eq!(version_shown("0.4.1-dev"), "0.4.1-dev");
        assert_eq!(version_shown("0.1.10"), "0.1.10");
        assert_eq!(version_shown("0.1.00"), "0.1.00");
        // What is not three numbers is written as it stands.
        assert_eq!(version_shown("0.1"), "0.1");
        assert_eq!(version_shown("0.1.x"), "0.1.x");
        assert_eq!(version_shown(".1.0"), ".1.0");
        assert_eq!(version_shown("dev"), "dev");
        assert_eq!(version_shown(""), "");
    }

    #[test]
    fn the_foot_of_the_start_window_counts_the_projects_open() {
        assert_eq!(open_said(0), "No project open");
        assert_eq!(open_said(1), "1 project open");
        assert_eq!(open_said(2), "2 projects open");
        assert_eq!(open_said(12), "12 projects open");
    }

    #[test]
    fn the_about_panel_names_the_version_and_the_licence() {
        assert_eq!(
            about("0.1.0-dev"),
            About {
                version: "0.1-dev".to_string(),
                licence: "Apache 2.0 licence",
            }
        );
        assert_eq!(about("0.1.0").version, "0.1");
    }
}
