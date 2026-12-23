//! New project: where one is made, the choice of another place, and the making itself.
//!
//! What is made, and how, is the core's (`zemp_desktop_core::making`). Here the app says where
//! a project goes unless the reader chooses another place, shows the system's own choice of a
//! folder, and opens what was made in a window of its own.

use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager, WebviewWindow};
use zemp_desktop_core::check::Mode;
use zemp_desktop_core::desk::START;
use zemp_desktop_core::making::{self, Place};
use zemp_desktop_core::words::{self, Refusal};

use crate::opening::{self, Opening};
use crate::state::Shared;
use crate::{dialogs, windows};

/// What the start window is asked to begin when **New project** is chosen from the menu: the
/// form of a new project (`src/start/Start.svelte` knows it by the same word).
pub const NEW_PROJECT: &str = "new-project";

/// A place as the start window is told it: shown from the reader's own folder.
fn place_of(app: &AppHandle, folder: &Path) -> Place {
    Place::of(folder, app.path().home_dir().ok().as_deref())
}

/// Where a new project is made unless the reader chooses another place: Zeff, in the
/// reader's documents. While the app checks itself it is a folder of the check's own, so that
/// a check never writes in the reader's documents.
pub fn usual(app: &AppHandle) -> Option<PathBuf> {
    match &app.state::<Shared>().mode {
        Mode::App => Some(app.path().document_dir().ok()?.join("Zeff")),
        Mode::Check(check) => Some(check.place()),
    }
}

/// The usual place, as the start window is told it.
pub fn usual_place(app: &AppHandle) -> Option<Place> {
    usual(app).map(|folder| place_of(app, &folder))
}

/// File, New project: the start window is shown, or brought forward, and asked to open the
/// form of a new project. It learns of it when it next asks what it is.
pub fn begin(app: &AppHandle) {
    app.state::<Shared>()
        .with(|held| held.begin = Some(NEW_PROJECT));
    if windows::show_start(app).is_ok() {
        if let Some(start) = app.get_webview_window(START) {
            windows::nudge(&start);
        }
    }
}

/// The reader chooses another place: the system's own choice of a folder, in which one may
/// be made. The place chosen is remembered while the app runs, as one a project may be made
/// in. Nothing is chosen while another choice is on the screen, and nothing in a check, where
/// nobody is there to choose.
pub async fn choose(app: &AppHandle, window: WebviewWindow) -> Option<Place> {
    let shared = app.state::<Shared>();
    if shared.checking() || shared.with(|held| std::mem::replace(&mut held.choosing, true)) {
        return None;
    }
    let begin_in = usual(app).and_then(|usual| {
        if usual.is_dir() {
            Some(usual)
        } else {
            usual.parent().map(Path::to_path_buf)
        }
    });
    let chosen = dialogs::choose_folder(
        app,
        Some(window),
        begin_in,
        dialogs::Choice {
            title: "Choose a place for the project",
            may_make: true,
        },
    )
    .await;
    shared.with(|held| held.choosing = false);
    let folder = chosen?;
    shared.with(|held| held.places.chose(&folder));
    Some(place_of(app, &folder))
}

/// Make a new project called `name` in `place` and open it in a window of its own. The place
/// is the usual one, or one the reader chose in this run of the app: the page names no place
/// of its own. Where the project is not made, the reason is given for the form to show;
/// where it is made and cannot be opened, the app has said why itself.
pub async fn create(
    app: &AppHandle,
    window: WebviewWindow,
    name: String,
    place: String,
) -> Result<Opening, Refusal> {
    let shared = app.state::<Shared>();
    let place = PathBuf::from(place);
    if !shared.with(|held| held.places.known(usual(app).as_deref(), &place)) {
        return Err(words::place_not_chosen());
    }
    let home = app.path().home_dir().ok();
    let made = tauri::async_runtime::spawn_blocking(move || making::new_project(&place, &name))
        .await
        .map_err(|why| words::not_finished(&why.to_string()))?;
    match made {
        Ok(folder) => Ok(opening::open(app, &folder, Some(window), false).await),
        Err(why) => Err(words::not_made(&why, home.as_deref())),
    }
}
