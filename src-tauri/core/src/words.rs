//! What the app says when a folder is not opened or a file not read or written, and the
//! notes a window shows.
//!
//! Each is said once, here, in plain words: what happened, and what the reader can do. Where
//! the engine's command line says the same thing (a project held open elsewhere, its code
//! Z0722), these are its words, set as sentences for a window.

use std::path::Path;

use crate::desk::{NotHeld, Refused};
use crate::folder::{self, Deed};
use crate::keeping::NotTold;
use crate::lock::{self, Held, Holder};
use crate::making::{NotMade, LONGEST_NAME};
use crate::project::{self, NotAProject};
use crate::zipped::{self, NotRead, NotUnpacked};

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
    /// Close a window although what was typed in it could not all be written.
    CloseWithoutSaving,
}

impl Offer {
    /// The name of the button that does it.
    pub fn button(self) -> &'static str {
        match self {
            Offer::ClearTheLock => CLEAR_THE_LOCK,
            Offer::RemoveFromTheList => REMOVE_FROM_THE_LIST,
            Offer::CloseWithoutSaving => CLOSE_WITHOUT_SAVING,
        }
    }

    /// Whether what is offered loses something that cannot be brought back. Such a button is
    /// never the one the Return key presses.
    pub fn loses(self) -> bool {
        matches!(self, Offer::CloseWithoutSaving)
    }

    /// The two buttons of the message that offers it, in the order they are given to the
    /// Mac. The Mac lets Return press the first button it is given, unless that button is
    /// called Cancel: a button of that name is pressed by Escape, and by Escape alone. So
    /// what is offered is given first, and Return presses it; but where it loses something
    /// **Cancel** is given first, and then Return presses neither button, Escape presses
    /// **Cancel**, and what loses is pressed only by pointing at it. That is how the sheet
    /// behaved on the real screen (macOS 27.2, 1 January 2027).
    pub fn buttons(self) -> [&'static str; 2] {
        if self.loses() {
            [CANCEL, self.button()]
        } else {
            [self.button(), CANCEL]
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

/// The name of the button that closes a window whose files could not all be written.
pub const CLOSE_WITHOUT_SAVING: &str = "Close without saving";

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

/// What is said when Help is chosen from the Mac's own menu bar and no project is open.
pub fn no_help() -> Said {
    Said {
        title: "No project is open".to_string(),
        body: "Help opens in a project's window. Open a project, and choose Help again."
            .to_string(),
        offer: None,
    }
}

/// What is said when a method of Data files is chosen from the File menu and no project is open.
pub fn no_project_for_box() -> Said {
    Said {
        title: "No project is open".to_string(),
        body: "Data is opened and saved by a line of a project's script. Open a project, and \
               choose it again."
            .to_string(),
        offer: None,
    }
}

/// What is said when the folder of licences cannot be shown.
pub fn no_licences() -> Said {
    Said {
        title: "The licences could not be shown".to_string(),
        body: "They lie in the app itself, in Contents/Resources/notices.".to_string(),
        offer: None,
    }
}

/// What is said when a window is closing and what was typed in it could not all be written:
/// each file with the reason it was not written, and what closing now would lose. `refused`
/// is each such file's path with the sentence said of it in the window, where a name stands
/// between backticks; a sheet of the Mac's shows no such marks, so they are left out.
pub fn not_saved(refused: &[(String, String)]) -> Said {
    let title = match refused {
        [(path, _)] => format!("Not saved: {path}"),
        files => format!("Not saved: {} files", files.len()),
    };
    let mut body: Vec<String> = refused
        .iter()
        .map(|(_, said)| said.replace('`', ""))
        .collect();
    body.push(
        if refused.len() == 1 {
            "If the window is closed now, what was typed in this file since it was last saved is lost."
        } else {
            "If the window is closed now, what was typed in these files since they were last saved is lost."
        }
        .to_string(),
    );
    Said {
        title,
        body: body.join("\n\n"),
        offer: Some(Offer::CloseWithoutSaving),
    }
}

/// What is said in a window whose project's folder is no longer the one that was opened.
pub const FOLDER_MOVED: &str = "The project's folder is no longer where it was when the project was opened: it may have been moved, renamed or deleted. Close this window, and open the project from where it lies now.";

/// What is said to a window that asks for a project's files and holds no project.
pub const NO_PROJECT_HERE: &str = "This window holds no project.";

/// A refusal as a page is told it: its kind, by a short name, and the sentence for the reader.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct Refusal {
    pub code: &'static str,
    pub said: String,
}

impl From<&folder::Refused> for Refusal {
    fn from(refused: &folder::Refused) -> Refusal {
        Refusal {
            code: refused.code(),
            said: file_refused(refused),
        }
    }
}

impl From<NotHeld> for Refusal {
    fn from(not_held: NotHeld) -> Refusal {
        match not_held {
            NotHeld::NoProject => Refusal {
                code: "no-project",
                said: NO_PROJECT_HERE.to_string(),
            },
            NotHeld::Moved => Refusal::from(&folder::Refused::Gone),
        }
    }
}

/// How a project's name is written, as the engine's command line says it.
const HOW_A_NAME_IS_WRITTEN: &str =
    "in lowercase letters and digits, with `_` or `-` between words";

/// What is said when a new project is not made. The place and what lies in it are written
/// as a window shows a folder: from the reader's own folder, `home`, where they lie in it.
pub fn not_made(why: &NotMade, home: Option<&Path>) -> Refusal {
    let shown = |path: &Path| project::shown(path, home);
    let (code, said) = match why {
        NotMade::NoName => ("no-name", "A project needs a name.".to_string()),
        NotMade::BadName {
            name,
            would_do: Some(would_do),
        } => (
            "bad-name",
            format!(
                "`{name}` is not written as a project's name is: {HOW_A_NAME_IS_WRITTEN}. `{would_do}` would do."
            ),
        ),
        NotMade::BadName {
            name,
            would_do: None,
        } => (
            "bad-name",
            format!(
                "`{name}` is not written as a project's name is: {HOW_A_NAME_IS_WRITTEN}, beginning with a letter or a digit, and of {LONGEST_NAME} characters at most."
            ),
        ),
        NotMade::NoPlace(place) => (
            "no-place",
            format!(
                "`{}` is not a folder, so no project is made there. Choose another place.",
                shown(place)
            ),
        ),
        NotMade::InsideProject { place, outer } => (
            "inside-project",
            format!(
                "`{}` lies in another project, whose file is `{}`. A project inside another is read as part of it, so none is made there. Choose a place outside `{}`.",
                shown(place),
                shown(outer),
                shown(outer.parent().unwrap_or(outer))
            ),
        ),
        NotMade::Exists(there) => (
            "exists",
            format!(
                "`{}` is there already, and a folder that is there is not changed. Choose another name, or another place.",
                shown(there)
            ),
        ),
        NotMade::Denied(place) => (
            "denied",
            format!(
                "The Mac does not let Zemp Desktop write in `{}`. Choose another place.",
                shown(place)
            ),
        ),
        NotMade::Io { place, why } => (
            "system",
            format!(
                "The project could not be made in `{}`: {why}.",
                shown(place)
            ),
        ),
    };
    Refusal { code, said }
}

/// What is said when a command on a project's files reaches the core without what it needs:
/// a fault of the app, not of the reader, which a reader should never meet.
pub fn ill_asked(missing: &str) -> Refusal {
    Refusal {
        code: "ill-asked",
        said: format!(
            "Zemp Desktop asked for a file to be written without {missing}, so nothing was written. This is a fault of the app, not of the project."
        ),
    }
}

impl From<NotTold> for Refusal {
    /// A text was given for a file whose window never said what the file held when it read
    /// it: a fault of the app.
    fn from(_: NotTold) -> Refusal {
        ill_asked("what the file held when it was read")
    }
}

/// The kind of refusal of a text that was not written because another program had changed
/// its file: the reader is asked which of the two is to stay (`changed_outside`).
pub const CHANGED_OUTSIDE: &str = "changed-outside";

/// The kind of refusal of a text that was not written because another program had taken its
/// file away (`removed_outside`).
pub const REMOVED_OUTSIDE: &str = "removed-outside";

/// What is said when what was typed in a file is not written because the file no longer
/// holds what its window last saw of it: another program has changed it. Nothing is written
/// over the change; the window asks its reader which of the two is to stay.
pub fn changed_outside(path: &str) -> Refusal {
    Refusal {
        code: CHANGED_OUTSIDE,
        said: format!(
            "`{path}` has been changed by another program since this window last read or saved it. What was typed here was not written over that change."
        ),
    }
}

/// What is said when what was typed in a file is not written because the file is no longer
/// there: another program has removed it, or moved or renamed it, which leaves nothing
/// under its name. It is not written again unless the reader says so.
pub fn removed_outside(path: &str) -> Refusal {
    Refusal {
        code: REMOVED_OUTSIDE,
        said: format!(
            "`{path}` has been removed, moved or renamed by another program since this window last read or saved it. What was typed here was not written in its place."
        ),
    }
}

/// What is said when a window asks for a project in a place that is neither the usual one
/// nor one the reader chose: a fault of the app, not of the reader, which a reader should
/// never meet.
pub fn place_not_chosen() -> Refusal {
    Refusal {
        code: "ill-asked",
        said: "Zemp Desktop asked for a project in a place that was not chosen in this window, so nothing was made. This is a fault of the app.".to_string(),
    }
}

/// What is said to a window that asks for what only the start window does.
pub fn not_the_start_window() -> Refusal {
    Refusal {
        code: "ill-asked",
        said: "Zemp Desktop asked for a new project from a window that makes none, so nothing was made. This is a fault of the app.".to_string(),
    }
}

/// The way out for a zip that is more than the app opens as one.
const UNZIP_IT: &str = "Unzip it in the Finder, and open its folder with Open folder.";

/// A size beside the most that is taken: a size a little over the limit rounds to the limit
/// itself, and is then said to be just over it.
fn over_said(size: u64, limit: u64) -> (String, String) {
    let limit = size_said(limit);
    let is = match size_said(size) {
        is if is == limit => format!("just over {limit}"),
        is => is,
    };
    (is, limit)
}

/// What is said when the file chosen for **Open a zip** is not given to the window. The file
/// is written as a window shows a path: from the reader's own folder, `home`, where it lies
/// in it.
pub fn zip_not_read(why: &NotRead, home: Option<&Path>) -> Refusal {
    let shown = |path: &Path| project::shown(path, home);
    let (code, said) = match why {
        NotRead::Gone(zip) => (
            "zip-gone",
            format!("`{}` is no longer there, so it was not opened.", shown(zip)),
        ),
        NotRead::NotAFile(zip) => (
            "zip-not-a-file",
            format!(
                "`{}` is not a file, so it is not opened as a zip. A project's folder is opened with Open folder.",
                shown(zip)
            ),
        ),
        NotRead::TooLarge { zip, size } => {
            let (is, limit) = over_said(*size, zipped::LARGEST_ZIP);
            (
                "zip-too-large",
                format!(
                    "`{}` is {is}, more than Zemp Desktop opens as a zip ({limit}). {UNZIP_IT}",
                    project::folder_name(zip)
                ),
            )
        }
        NotRead::Unreadable { zip, why } => (
            "system",
            format!("`{}` could not be read: {why}.", shown(zip)),
        ),
    };
    Refusal { code, said }
}

/// What is said when an example project is not among the app's own files, or cannot be read.
pub fn example_not_there(name: &str) -> Refusal {
    Refusal {
        code: "example-gone",
        said: format!(
            "The example project `{name}` is not in this copy of Zemp Desktop, so it was not opened. A new copy of the app has it."
        ),
    }
}

/// What is said when a project's zip is not saved where the reader chose.
pub fn not_exported(why: &crate::exported::NotSaved, home: Option<&Path>) -> Refusal {
    use crate::exported::NotSaved;
    let shown = |path: &Path| project::shown(path, home);
    match why {
        NotSaved::NotAZip => Refusal {
            code: "ill-asked",
            said: "Zemp Desktop asked for a zip to be saved that is no zip, so nothing was saved. This is a fault of the app, not of the project.".to_string(),
        },
        NotSaved::NoPlace(to) => Refusal {
            code: "bad-path",
            said: format!(
                "`{}` is not a place for a file, so the project was not exported.",
                shown(to)
            ),
        },
        NotSaved::Failed(to, why) => Refusal {
            code: "system",
            said: format!(
                "The project was not exported: `{}` could not be written ({why}). Nothing was saved, and what was there before is as it was.",
                shown(to)
            ),
        },
    }
}

/// What is said when a result of Output is not saved where the reader chose.
pub fn result_not_exported(why: &crate::exported::NotSaved, home: Option<&Path>) -> Refusal {
    use crate::exported::NotSaved;
    let shown = |path: &Path| project::shown(path, home);
    match why {
        NotSaved::NotAZip => ill_asked("what the result is to be called"),
        NotSaved::NoPlace(to) => Refusal {
            code: "bad-path",
            said: format!(
                "`{}` is not a place for a file, so the result was not exported.",
                shown(to)
            ),
        },
        NotSaved::Failed(to, why) => Refusal {
            code: "system",
            said: format!(
                "The result was not exported: `{}` could not be written ({why}). Nothing was saved, and what was there before is as it was.",
                shown(to)
            ),
        },
    }
}

/// What is said when a zip's project is not made a folder. Nothing of it is left then, and
/// the sentence begins by saying so.
pub fn not_unpacked(why: &NotUnpacked, home: Option<&Path>) -> Refusal {
    use folder::Refused as R;
    const NOTHING: &str = "Nothing was made from the zip";
    match why {
        NotUnpacked::Refused(R::Taken { path }) => Refusal {
            code: "taken",
            said: format!(
                "{NOTHING}: it holds `{path}` twice, or under two names that this disk takes for one."
            ),
        },
        NotUnpacked::Refused(R::BadPath(path)) if path.contains('\\') => Refusal {
            code: "bad-path",
            said: format!(
                "{NOTHING}: it holds `{path}`, which has a backslash in a name. A project's files and folders are named without one, so that a project reads alike on every computer."
            ),
        },
        NotUnpacked::Refused(R::BadPath(path)) => Refusal {
            code: "bad-path",
            said: format!(
                "{NOTHING}: it holds `{path}`, which is not a path inside the project's folder."
            ),
        },
        NotUnpacked::Refused(refused) => Refusal {
            code: refused.code(),
            said: format!("{NOTHING}. {}", file_refused(refused)),
        },
        NotUnpacked::OverTheLimits => Refusal {
            code: "ill-asked",
            said: format!(
                "Zemp Desktop asked for more to be made from a zip than it opens from one, so nothing was made. This is a fault of the app. {UNZIP_IT}"
            ),
        },
        NotUnpacked::NoManifest => Refusal {
            code: "ill-asked",
            said: "Zemp Desktop asked for a folder to be made from a zip without the project's `zeff.toml`, so nothing was made. This is a fault of the app.".to_string(),
        },
        // Every numbered name that was tried is taken.
        NotUnpacked::NotMade(NotMade::Exists(there)) => Refusal {
            code: "exists",
            said: format!(
                "{NOTHING}: `{}` is there already, and so is every name with a number after it that was tried. Choose another place.",
                project::shown(there, home)
            ),
        },
        NotUnpacked::NotMade(NotMade::Io { place, why }) => Refusal {
            code: "system",
            said: format!(
                "{NOTHING}: its folder could not be made in `{}`: {why}.",
                project::shown(place, home)
            ),
        },
        NotUnpacked::NotMade(why) => not_made(why, home),
    }
}

/// What is said when a file of a zip reaches the core and no folder is being made for it: a
/// fault of the app, not of the reader, which a reader should never meet.
pub fn nothing_unpacking() -> Refusal {
    Refusal {
        code: "ill-asked",
        said: "Zemp Desktop gave a file of a zip that it had not begun to open, so nothing was written. This is a fault of the app.".to_string(),
    }
}

/// What is said when one of a window's engine programs could not be started: with the
/// system's reason, and with what stands all the same.
pub fn engine_not_started(why: &str) -> Refusal {
    Refusal {
        code: "no-engine",
        said: format!(
            "Zemp Desktop could not start the Zeff engine: {why}. Nothing can be run or checked in this window until it starts; the project's files are as they were, and can be edited."
        ),
    }
}

/// What is said to a page that speaks to an engine program its window does not have: one
/// that was ended, or another window's.
pub fn engine_not_there() -> Refusal {
    Refusal {
        code: "no-engine-here",
        said: "This window has no such engine program: it was ended, or never started.".to_string(),
    }
}

/// What is said when a page speaks to an engine program as no page of the app does: a fault
/// of the app, which a reader should never meet.
pub fn engine_ill_spoken(how: &str) -> Refusal {
    Refusal {
        code: "ill-asked",
        said: format!(
            "Zemp Desktop spoke to the Zeff engine wrongly ({how}), so nothing was sent. This is a fault of the app, not of the project."
        ),
    }
}

/// What is said when the app could not finish an action on a project's files for a reason
/// of its own.
pub fn not_finished(why: &str) -> Refusal {
    Refusal {
        code: "system",
        said: format!("Zemp Desktop could not finish this: {why}."),
    }
}

/// What is said when an action on a file or a folder of a project is not carried out.
pub fn file_refused(refused: &folder::Refused) -> String {
    use folder::Refused as R;
    match refused {
        R::BadPath(path) if path.contains('\\') => format!(
            "`{path}` has a backslash in a name. A project's files and folders are named without one, so that a project reads alike on every computer. Rename it in the Finder."
        ),
        R::BadPath(path) => format!("`{path}` is not a path inside the project's folder."),
        R::Gone => FOLDER_MOVED.to_string(),
        R::LinkOut { path, to } => format!(
            "`{path}` is a link that leads out of the project's folder, to {}. A project reads and writes only its own folder, so the link is not followed. Copy what is needed into the project.",
            to.display()
        ),
        R::LinkToNothing { path } => format!(
            "`{path}` is a link that leads to nothing: what it pointed at has been moved or deleted."
        ),
        R::LinkBack { path } => format!(
            "`{path}` is a link back to a folder it lies in, so it is not followed: following it would go round for ever."
        ),
        R::LinkAfterLink { path } => format!(
            "`{path}` is a link to a folder, reached through another link. One such link is followed along a path, so that links cannot lead round for ever. The folder opens by its own path in the project."
        ),
        R::FileInTheWay { path } => {
            format!("`{path}` is a file, so nothing can be put inside it.")
        }
        R::FolderInTheWay { path } => {
            format!("`{path}` is a folder, so no file can be written in its place.")
        }
        R::ReadOnly { path } => format!(
            "`{path}` is marked read only on this computer, so it was not changed. Get Info in the Finder shows who may write it."
        ),
        R::NotOrdinary { path } => {
            format!("`{path}` is not an ordinary file, so it is not read or written here.")
        }
        R::TooLarge { path, size } => {
            let (is, limit) = over_said(*size, folder::LARGEST_READ);
            format!("`{path}` is {is}, more than a window is given of one file ({limit}).")
        }
        R::EnginesOwn { path } => format!(
            "`{path}` lies in `.zeff`, the engine's own folder, which holds the project's lock, its records of runs and its caches. Nothing there is changed from a window."
        ),
        R::AppsOwn { path } => format!(
            "`{path}` has a name that Zemp Desktop gives a file while it is being saved, and removes afterwards. Choose another name."
        ),
        R::Taken { path } => {
            format!("`{path}` is there already, so nothing was put in its place.")
        }
        R::Io { deed, path, why } => {
            let done = match deed {
                Deed::List => "listed",
                Deed::Read => "read",
                Deed::Write => "written",
                Deed::Make => "made",
                Deed::Remove => "removed",
            };
            format!("`{path}` could not be {done}: {why}.")
        }
    }
}

/// A size in bytes as the interface writes sizes, which is Zemp Lite's way (`size` of
/// `lite/src/app/format.ts`): "28 B", "5.6 kB", "56 kB", "1.2 MB", in units of 1,000, and to
/// one decimal under ten of a unit. It is Lite's own arithmetic, step for step, so that the
/// core and the page write one size in one way; the table `tests/kept/sizes.json` holds the
/// two to one another.
pub fn size_said(bytes: u64) -> String {
    const UNITS: [&str; 3] = ["kB", "MB", "GB"];
    if bytes < 1000 {
        return format!("{bytes} B");
    }
    let mut value = bytes as f64;
    let mut unit = 0;
    loop {
        value /= 1000.0;
        if value < 999.5 || unit == UNITS.len() - 1 {
            break;
        }
        unit += 1;
    }
    if value < 9.95 {
        format!("{} {}", one_decimal(value), UNITS[unit])
    } else {
        format!("{} {}", value.round() as u64, UNITS[unit])
    }
}

/// A number to one decimal as a page's script writes one: the tenth nearest to the number as
/// it is held, and the larger where two are as near.
fn one_decimal(value: f64) -> String {
    // Two tenths are as near only at a quarter and at three quarters, which a number holds
    // exactly; doubling and doubling again loses nothing.
    if (value * 4.0).fract() == 0.0 && (value * 2.0).fract() != 0.0 {
        let tenths = (value * 10.0).ceil() as u64;
        return format!("{}.{}", tenths / 10, tenths % 10);
    }
    format!("{value:.1}")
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
    fn a_zip_that_is_not_saved_says_where_and_why_from_the_reader_s_own_folder() {
        use crate::exported::NotSaved;
        let home = Path::new("/Users/reader");
        let to = home.join("Downloads/Wages panel.zip");
        let full = std::io::Error::from_raw_os_error(libc::ENOSPC);
        let said = not_exported(&NotSaved::Failed(to.clone(), full), Some(home));
        assert_eq!(said.code, "system");
        assert_eq!(
            said.said,
            "The project was not exported: `~/Downloads/Wages panel.zip` could not be written (No space left on device (os error 28)). Nothing was saved, and what was there before is as it was."
        );
        let result = result_not_exported(
            &NotSaved::Failed(
                home.join("Downloads/main-line-3.txt"),
                std::io::Error::from_raw_os_error(28),
            ),
            Some(home),
        );
        assert_eq!(result.code, "system");
        assert_eq!(
            result.said,
            "The result was not exported: `~/Downloads/main-line-3.txt` could not be written (No space left on device (os error 28)). Nothing was saved, and what was there before is as it was."
        );
        assert_eq!(
            result_not_exported(&NotSaved::NoPlace(PathBuf::from("/")), Some(home)).said,
            "`/` is not a place for a file, so the result was not exported."
        );
        let nowhere = not_exported(&NotSaved::NoPlace(PathBuf::from("/")), Some(home));
        assert_eq!(nowhere.code, "bad-path");
        assert_eq!(
            nowhere.said,
            "`/` is not a place for a file, so the project was not exported."
        );
        // A fault of the app is said as one, and not as the reader's.
        let fault = not_exported(&NotSaved::NotAZip, Some(home));
        assert_eq!(fault.code, "ill-asked");
        assert!(fault
            .said
            .ends_with("This is a fault of the app, not of the project."));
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
    fn help_with_no_project_open_says_where_help_is_and_offers_nothing() {
        let said = no_help();
        assert_eq!(said.title, "No project is open");
        assert!(said.body.contains("in a project's window"));
        assert_eq!(said.offer, None);
        let boxes = no_project_for_box();
        assert_eq!(boxes.title, "No project is open");
        assert!(boxes.body.contains("Open a project"));
        assert_eq!(boxes.offer, None);
        let licences = no_licences();
        assert!(licences.body.contains("Contents/Resources/notices"));
        assert_eq!(licences.offer, None);
    }

    #[test]
    fn a_window_closing_with_a_file_not_saved_says_why_and_what_would_be_lost() {
        let read_only = Refusal::from(&folder::Refused::ReadOnly {
            path: "scripts/main.zeff".to_string(),
        });
        let said = not_saved(&[("scripts/main.zeff".to_string(), read_only.said.clone())]);
        assert_eq!(said.title, "Not saved: scripts/main.zeff");
        assert_eq!(
            said.body,
            "scripts/main.zeff is marked read only on this computer, so it was not changed. Get Info in the Finder shows who may write it.\n\nIf the window is closed now, what was typed in this file since it was last saved is lost."
        );
        // What is offered loses what was typed, so it is not what the Return key does.
        assert_eq!(said.offer, Some(Offer::CloseWithoutSaving));
        assert_eq!(Offer::CloseWithoutSaving.button(), "Close without saving");
        assert!(Offer::CloseWithoutSaving.loses());
        assert!(!Offer::ClearTheLock.loses());
        assert!(!Offer::RemoveFromTheList.loses());
        // The button the Mac is given first is the one Return could press: never the one
        // that loses what was typed.
        assert_eq!(
            Offer::CloseWithoutSaving.buttons(),
            ["Cancel", "Close without saving"]
        );
        for offer in [Offer::ClearTheLock, Offer::RemoveFromTheList] {
            assert_eq!(offer.buttons(), [offer.button(), "Cancel"]);
        }
        for offer in [
            Offer::ClearTheLock,
            Offer::RemoveFromTheList,
            Offer::CloseWithoutSaving,
        ] {
            assert_eq!(offer.loses(), offer.buttons()[0] == CANCEL);
        }

        let gone = Refusal::from(&folder::Refused::Gone);
        let said = not_saved(&[
            ("notes.md".to_string(), gone.said.clone()),
            ("scripts/main.zeff".to_string(), read_only.said),
        ]);
        assert_eq!(said.title, "Not saved: 2 files");
        let parts: Vec<_> = said.body.split("\n\n").collect();
        assert_eq!(parts.len(), 3);
        assert_eq!(parts[0], FOLDER_MOVED);
        assert!(parts[1].starts_with("scripts/main.zeff is marked read only"));
        assert_eq!(
            parts[2],
            "If the window is closed now, what was typed in these files since they were last saved is lost."
        );
        assert!(!said.body.contains('`'));
    }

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
    fn an_action_on_a_file_that_is_refused_says_what_lies_there_and_what_to_do() {
        use folder::Refused as R;
        let path = || "data/raw".to_string();
        let said = |refused: R| file_refused(&refused);
        assert_eq!(
            said(R::BadPath("../elsewhere".to_string())),
            "`../elsewhere` is not a path inside the project's folder."
        );
        assert_eq!(
            said(R::BadPath("data\\wages.csv".to_string())),
            "`data\\wages.csv` has a backslash in a name. A project's files and folders are named without one, so that a project reads alike on every computer. Rename it in the Finder."
        );
        assert_eq!(
            said(R::AppsOwn {
                path: "scripts/.main.zeff.zemp-saving".to_string()
            }),
            "`scripts/.main.zeff.zemp-saving` has a name that Zemp Desktop gives a file while it is being saved, and removes afterwards. Choose another name."
        );
        assert_eq!(
            said(R::LinkOut {
                path: path(),
                to: PathBuf::from("/Volumes/Lab/raw")
            }),
            "`data/raw` is a link that leads out of the project's folder, to /Volumes/Lab/raw. A project reads and writes only its own folder, so the link is not followed. Copy what is needed into the project."
        );
        assert_eq!(
            said(R::LinkToNothing { path: path() }),
            "`data/raw` is a link that leads to nothing: what it pointed at has been moved or deleted."
        );
        assert_eq!(
            said(R::LinkBack { path: path() }),
            "`data/raw` is a link back to a folder it lies in, so it is not followed: following it would go round for ever."
        );
        assert_eq!(
            said(R::LinkAfterLink { path: path() }),
            "`data/raw` is a link to a folder, reached through another link. One such link is followed along a path, so that links cannot lead round for ever. The folder opens by its own path in the project."
        );
        assert_eq!(
            said(R::FileInTheWay { path: path() }),
            "`data/raw` is a file, so nothing can be put inside it."
        );
        assert_eq!(
            said(R::FolderInTheWay { path: path() }),
            "`data/raw` is a folder, so no file can be written in its place."
        );
        assert_eq!(
            said(R::ReadOnly { path: path() }),
            "`data/raw` is marked read only on this computer, so it was not changed. Get Info in the Finder shows who may write it."
        );
        assert_eq!(
            said(R::NotOrdinary { path: path() }),
            "`data/raw` is not an ordinary file, so it is not read or written here."
        );
        assert_eq!(
            said(R::TooLarge {
                path: path(),
                size: 2_140_000_000
            }),
            "`data/raw` is 2.1 GB, more than a window is given of one file (250 MB)."
        );
        // A file a byte over the limit is not said to be as large as the limit.
        assert_eq!(
            said(R::TooLarge {
                path: "data/raw".into(),
                size: folder::LARGEST_READ + 1
            }),
            "`data/raw` is just over 250 MB, more than a window is given of one file (250 MB)."
        );
        assert_eq!(
            said(R::EnginesOwn {
                path: ".zeff/open.lock".to_string()
            }),
            "`.zeff/open.lock` lies in `.zeff`, the engine's own folder, which holds the project's lock, its records of runs and its caches. Nothing there is changed from a window."
        );
        for (deed, done) in [
            (Deed::List, "listed"),
            (Deed::Read, "read"),
            (Deed::Write, "written"),
            (Deed::Make, "made"),
            (Deed::Remove, "removed"),
        ] {
            assert_eq!(
                said(R::Io {
                    deed,
                    path: path(),
                    why: "Permission denied (os error 13)".to_string()
                }),
                format!("`data/raw` could not be {done}: Permission denied (os error 13).")
            );
        }
        assert_eq!(
            said(R::Taken { path: path() }),
            "`data/raw` is there already, so nothing was put in its place."
        );
        assert_eq!(said(R::Gone), FOLDER_MOVED);
        // Each is a whole sentence, and none trails off.
        for text in [FOLDER_MOVED, NO_PROJECT_HERE] {
            assert!(text.ends_with('.') && !text.ends_with("..."), "{text}");
        }
    }

    #[test]
    fn a_refusal_is_told_to_the_page_with_its_kind_and_its_sentence() {
        let refused = folder::Refused::ReadOnly {
            path: "data/raw.csv".to_string(),
        };
        let told = Refusal::from(&refused);
        assert_eq!(told.code, "read-only");
        assert_eq!(told.said, file_refused(&refused));
        assert_eq!(
            serde_json::to_string(&Refusal::from(NotHeld::NoProject)).unwrap(),
            r#"{"code":"no-project","said":"This window holds no project."}"#
        );
        let moved = Refusal::from(NotHeld::Moved);
        assert_eq!((moved.code, moved.said.as_str()), ("gone", FOLDER_MOVED));
        assert_eq!(
            ill_asked("its path"),
            Refusal {
                code: "ill-asked",
                said: "Zemp Desktop asked for a file to be written without its path, so nothing was written. This is a fault of the app, not of the project.".to_string()
            }
        );
        assert_eq!(
            not_finished("the work was stopped"),
            Refusal {
                code: "system",
                said: "Zemp Desktop could not finish this: the work was stopped.".to_string()
            }
        );
        assert_eq!(
            Refusal::from(NotTold),
            Refusal {
                code: "ill-asked",
                said: "Zemp Desktop asked for a file to be written without what the file held when it was read, so nothing was written. This is a fault of the app, not of the project.".to_string()
            }
        );
    }

    #[test]
    fn a_file_changed_or_removed_by_another_program_is_said_so_and_what_was_not_done() {
        assert_eq!(
            changed_outside("scripts/main.zeff"),
            Refusal {
                code: "changed-outside",
                said: "`scripts/main.zeff` has been changed by another program since this window last read or saved it. What was typed here was not written over that change.".to_string()
            }
        );
        assert_eq!(
            removed_outside("scripts/main.zeff"),
            Refusal {
                code: "removed-outside",
                said: "`scripts/main.zeff` has been removed, moved or renamed by another program since this window last read or saved it. What was typed here was not written in its place.".to_string()
            }
        );
        // The page knows the two by their kinds, and by no other word of them.
        assert_eq!(CHANGED_OUTSIDE, "changed-outside");
        assert_eq!(REMOVED_OUTSIDE, "removed-outside");

        // A window that closes while its reader has not yet chosen says the same on its
        // sheet, and what closing would lose.
        let said = not_saved(&[(
            "scripts/main.zeff".to_string(),
            changed_outside("scripts/main.zeff").said,
        )]);
        assert_eq!(said.title, "Not saved: scripts/main.zeff");
        assert_eq!(
            said.body,
            "scripts/main.zeff has been changed by another program since this window last read or saved it. What was typed here was not written over that change.\n\nIf the window is closed now, what was typed in this file since it was last saved is lost."
        );
    }

    #[test]
    fn a_size_is_written_as_zemp_lite_writes_it() {
        // The table was made by Lite's own `size`, and a test of the page holds Lite to it
        // (`src/core/sizes.test.ts`): so the core writes every size here as Lite does.
        let table: Vec<(u64, String)> =
            serde_json::from_str(include_str!("../../../tests/kept/sizes.json")).unwrap();
        assert!(table.len() >= 40);
        for (bytes, said) in &table {
            assert_eq!(&size_said(*bytes), said, "{bytes} bytes");
        }
        // Among them: each unit, a number that rounds up into the next unit, and the tenths
        // that lie half-way, which Lite writes as the number is held.
        let said = |bytes: u64| size_said(bytes);
        assert_eq!(said(999), "999 B");
        assert_eq!(said(1_000), "1.0 kB");
        assert_eq!(said(1_150), "1.1 kB");
        assert_eq!(said(1_250), "1.3 kB");
        assert_eq!(said(999_500), "1.0 MB");
        assert_eq!(said(2_140_000_000), "2.1 GB");
        assert_eq!(said(folder::LARGEST_READ), "250 MB");
        // Past what the table reaches, the largest unit stays.
        assert_eq!(said(u64::MAX), "18446744074 GB");
    }

    #[test]
    fn a_number_is_written_to_one_decimal_as_a_page_writes_it() {
        // Where two tenths are as near, the larger; elsewhere the nearer to the number as held.
        assert_eq!(one_decimal(1.25), "1.3");
        assert_eq!(one_decimal(1.75), "1.8");
        assert_eq!(one_decimal(2.25), "2.3");
        assert_eq!(one_decimal(1.5), "1.5");
        assert_eq!(one_decimal(1.0), "1.0");
        assert_eq!(one_decimal(1.15), "1.1");
        assert_eq!(one_decimal(1.35), "1.4");
        assert_eq!(one_decimal(9.94), "9.9");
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

    #[test]
    fn a_zip_that_is_not_read_is_said_so_with_what_to_do() {
        let home = PathBuf::from("/Users/asha");
        let said = |why: NotRead| zip_not_read(&why, Some(&home));
        let zip = home.join("Downloads").join("wages.zip");

        let gone = said(NotRead::Gone(zip.clone()));
        assert_eq!(gone.code, "zip-gone");
        assert_eq!(
            gone.said,
            "`~/Downloads/wages.zip` is no longer there, so it was not opened."
        );
        let folder = said(NotRead::NotAFile(home.join("Downloads").join("wages")));
        assert_eq!(folder.code, "zip-not-a-file");
        assert_eq!(
            folder.said,
            "`~/Downloads/wages` is not a file, so it is not opened as a zip. A project's folder is opened with Open folder."
        );
        let large = said(NotRead::TooLarge {
            zip: zip.clone(),
            size: 2_140_000_000,
        });
        assert_eq!(large.code, "zip-too-large");
        assert_eq!(
            large.said,
            "`wages.zip` is 2.1 GB, more than Zemp Desktop opens as a zip (250 MB). Unzip it in the Finder, and open its folder with Open folder."
        );
        // A zip a byte over the limit is not said to be as large as the limit.
        assert_eq!(
            said(NotRead::TooLarge {
                zip: zip.clone(),
                size: zipped::LARGEST_ZIP + 1
            })
            .said,
            "`wages.zip` is just over 250 MB, more than Zemp Desktop opens as a zip (250 MB). Unzip it in the Finder, and open its folder with Open folder."
        );
        let system = said(NotRead::Unreadable {
            zip: zip.clone(),
            why: "Permission denied (os error 13)".to_string(),
        });
        assert_eq!(system.code, "system");
        assert_eq!(
            system.said,
            "`~/Downloads/wages.zip` could not be read: Permission denied (os error 13)."
        );
        // Without the reader's own folder known, the file is written whole.
        assert_eq!(
            zip_not_read(&NotRead::Gone(zip), None).said,
            "`/Users/asha/Downloads/wages.zip` is no longer there, so it was not opened."
        );
    }

    #[test]
    fn an_example_project_that_is_not_there_is_said_so_with_what_to_do() {
        let gone = example_not_there("cholera");
        assert_eq!(gone.code, "example-gone");
        assert_eq!(
            gone.said,
            "The example project `cholera` is not in this copy of Zemp Desktop, so it was not opened. A new copy of the app has it."
        );
    }

    #[test]
    fn a_zip_that_is_not_made_a_folder_says_that_nothing_was_made_and_why() {
        use folder::Refused as R;
        let home = PathBuf::from("/Users/asha");
        let said = |why: NotUnpacked| not_unpacked(&why, Some(&home));
        let zeff = home.join("Documents").join("Zeff");

        let twice = said(NotUnpacked::Refused(R::Taken {
            path: "Data/wages.csv".to_string(),
        }));
        assert_eq!(twice.code, "taken");
        assert_eq!(
            twice.said,
            "Nothing was made from the zip: it holds `Data/wages.csv` twice, or under two names that this disk takes for one."
        );
        let outside = said(NotUnpacked::Refused(R::BadPath("../wages.csv".to_string())));
        assert_eq!(outside.code, "bad-path");
        assert_eq!(
            outside.said,
            "Nothing was made from the zip: it holds `../wages.csv`, which is not a path inside the project's folder."
        );
        let backslash = said(NotUnpacked::Refused(R::BadPath(
            "data\\wages.csv".to_string(),
        )));
        assert_eq!(backslash.code, "bad-path");
        assert_eq!(
            backslash.said,
            "Nothing was made from the zip: it holds `data\\wages.csv`, which has a backslash in a name. A project's files and folders are named without one, so that a project reads alike on every computer."
        );
        // Any other refusal of a file is said as it is said of a file, after the same words.
        let in_the_way = said(NotUnpacked::Refused(R::FileInTheWay {
            path: "data".to_string(),
        }));
        assert_eq!(in_the_way.code, "file-in-the-way");
        assert_eq!(
            in_the_way.said,
            "Nothing was made from the zip. `data` is a file, so nothing can be put inside it."
        );
        let full = said(NotUnpacked::Refused(R::Io {
            deed: Deed::Write,
            path: "data/wages.csv".to_string(),
            why: "No space left on device (os error 28)".to_string(),
        }));
        assert_eq!(full.code, "system");
        assert_eq!(
            full.said,
            "Nothing was made from the zip. `data/wages.csv` could not be written: No space left on device (os error 28)."
        );

        // The place, said as it is said of a new project's.
        let inside = said(NotUnpacked::NotMade(NotMade::InsideProject {
            place: zeff.join("wages").join("data"),
            outer: zeff.join("wages").join("zeff.toml"),
        }));
        assert_eq!(inside.code, "inside-project");
        assert_eq!(
            inside.said,
            "`~/Documents/Zeff/wages/data` lies in another project, whose file is `~/Documents/Zeff/wages/zeff.toml`. A project inside another is read as part of it, so none is made there. Choose a place outside `~/Documents/Zeff/wages`."
        );
        let denied = said(NotUnpacked::NotMade(NotMade::Denied(zeff.clone())));
        assert_eq!(denied.code, "denied");
        assert_eq!(
            denied.said,
            "The Mac does not let Zemp Desktop write in `~/Documents/Zeff`. Choose another place."
        );
        let taken = said(NotUnpacked::NotMade(NotMade::Exists(zeff.join("wages"))));
        assert_eq!(taken.code, "exists");
        assert_eq!(
            taken.said,
            "Nothing was made from the zip: `~/Documents/Zeff/wages` is there already, and so is every name with a number after it that was tried. Choose another place."
        );
        let system = said(NotUnpacked::NotMade(NotMade::Io {
            place: PathBuf::from("/Volumes/Stick/projects"),
            why: "No space left on device (os error 28)".to_string(),
        }));
        assert_eq!(system.code, "system");
        assert_eq!(
            system.said,
            "Nothing was made from the zip: its folder could not be made in `/Volumes/Stick/projects`: No space left on device (os error 28)."
        );

        // What only a fault of the app comes to says so.
        for (why, begins) in [
            (
                NotUnpacked::OverTheLimits,
                "Zemp Desktop asked for more to be made from a zip than it opens from one, so nothing was made. This is a fault of the app.",
            ),
            (
                NotUnpacked::NoManifest,
                "Zemp Desktop asked for a folder to be made from a zip without the project's `zeff.toml`, so nothing was made. This is a fault of the app.",
            ),
        ] {
            let told = said(why);
            assert_eq!(told.code, "ill-asked");
            assert!(told.said.starts_with(begins), "{}", told.said);
        }
        assert_eq!(nothing_unpacking().code, "ill-asked");
        assert_eq!(
            nothing_unpacking().said,
            "Zemp Desktop gave a file of a zip that it had not begun to open, so nothing was written. This is a fault of the app."
        );
    }

    #[test]
    fn a_project_that_is_not_made_is_said_so_with_what_to_do() {
        let home = PathBuf::from("/Users/asha");
        let said = |why: NotMade| not_made(&why, Some(&home));
        let zeff = home.join("Documents").join("Zeff");

        let no_name = said(NotMade::NoName);
        assert_eq!(no_name.code, "no-name");
        assert_eq!(no_name.said, "A project needs a name.");

        let advised = said(NotMade::BadName {
            name: "Wages panel".to_string(),
            would_do: Some("wages_panel".to_string()),
        });
        assert_eq!(advised.code, "bad-name");
        assert_eq!(
            advised.said,
            "`Wages panel` is not written as a project's name is: in lowercase letters and digits, with `_` or `-` between words. `wages_panel` would do."
        );
        let plain = said(NotMade::BadName {
            name: "étude".to_string(),
            would_do: None,
        });
        assert_eq!(plain.code, "bad-name");
        assert_eq!(
            plain.said,
            "`étude` is not written as a project's name is: in lowercase letters and digits, with `_` or `-` between words, beginning with a letter or a digit, and of 64 characters at most."
        );

        let no_place = said(NotMade::NoPlace(home.join("notes.txt")));
        assert_eq!(no_place.code, "no-place");
        assert_eq!(
            no_place.said,
            "`~/notes.txt` is not a folder, so no project is made there. Choose another place."
        );

        let inside = said(NotMade::InsideProject {
            place: zeff.join("wages").join("data"),
            outer: zeff.join("wages").join("zeff.toml"),
        });
        assert_eq!(inside.code, "inside-project");
        assert_eq!(
            inside.said,
            "`~/Documents/Zeff/wages/data` lies in another project, whose file is `~/Documents/Zeff/wages/zeff.toml`. A project inside another is read as part of it, so none is made there. Choose a place outside `~/Documents/Zeff/wages`."
        );

        let exists = said(NotMade::Exists(zeff.join("schooling")));
        assert_eq!(exists.code, "exists");
        assert_eq!(
            exists.said,
            "`~/Documents/Zeff/schooling` is there already, and a folder that is there is not changed. Choose another name, or another place."
        );

        let denied = said(NotMade::Denied(zeff.clone()));
        assert_eq!(denied.code, "denied");
        assert_eq!(
            denied.said,
            "The Mac does not let Zemp Desktop write in `~/Documents/Zeff`. Choose another place."
        );

        let system = said(NotMade::Io {
            place: PathBuf::from("/Volumes/Stick/projects"),
            why: "No space left on device (os error 28)".to_string(),
        });
        assert_eq!(system.code, "system");
        assert_eq!(
            system.said,
            "The project could not be made in `/Volumes/Stick/projects`: No space left on device (os error 28)."
        );
        // Without the reader's own folder known, a place is written whole.
        assert_eq!(
            not_made(&NotMade::Denied(zeff), None).said,
            "The Mac does not let Zemp Desktop write in `/Users/asha/Documents/Zeff`. Choose another place."
        );
    }
}
