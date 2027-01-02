//! Share, Export project: the zip a project's window wrote, saved where the reader chooses.
//! And Export of one result in Output, saved the same way.
//!
//! The window writes the zip itself, through Zemp Lite's own writer, from the files of its
//! project. Here the app shows the system's own choice of where a file is saved and puts the
//! zip there, whole or not at all (`zemp_desktop_core::exported`).

use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Manager, WebviewWindow};
use zemp_desktop_core::check::{Mode, What};
use zemp_desktop_core::words::{self, Refusal};
use zemp_desktop_core::{exported, project};

use crate::dialogs;
use crate::state::Shared;

/// A zip that was saved: where, as a window shows a place, and how many bytes.
#[derive(Debug, Clone, Serialize)]
pub struct Saved {
    pub shown: String,
    pub bytes: u64,
}

/// Where the zip is to go: the reader's choice, in the system's own dialog on the window
/// that asked, which begins with the name the window gives. Nothing where no place was
/// chosen, or while another choice is on the screen. In a check nobody is there to choose: a
/// check of **Open a zip** saves beside its settings, and any other check saves nothing.
async fn place(app: &AppHandle, window: WebviewWindow, name: String) -> Option<PathBuf> {
    let shared = app.state::<Shared>();
    if let Mode::Check(check) = &shared.mode {
        return match check.what {
            What::Zip => Some(check.exported()),
            What::Project
            | What::New
            | What::Run
            | What::Going
            | What::Windows
            | What::Examples => None,
        };
    }
    if shared.with(|held| std::mem::replace(&mut held.choosing, true)) {
        return None;
    }
    let chosen = dialogs::choose_to_save(
        app,
        Some(window),
        dialogs::Saving {
            title: "Export project",
            name,
            called: "Zip",
            endings: &["zip"],
        },
    )
    .await;
    shared.with(|held| held.choosing = false);
    chosen
}

/// Export, of one result in Output: `bytes`, the result as the window holds it of the engine,
/// saved where the reader chooses, under `name` unless the reader names it otherwise. What
/// was saved, or nothing where no place was chosen; where it is not saved, the reason as a
/// sentence for the window to show. In a check nobody is there to choose, and nothing is
/// saved.
pub async fn export_result(
    app: &AppHandle,
    window: WebviewWindow,
    name: String,
    bytes: Vec<u8>,
) -> Result<Option<Saved>, Refusal> {
    // A name that is of no kind a result is exported as is refused before anything is asked.
    let Some(kind) = exported::Kind::of(&name) else {
        return Err(words::ill_asked("what the result is to be called"));
    };
    let shared = app.state::<Shared>();
    if shared.checking() || shared.with(|held| std::mem::replace(&mut held.choosing, true)) {
        return Ok(None);
    }
    let (called, endings) = kind.called();
    let chosen = dialogs::choose_to_save(
        app,
        Some(window),
        dialogs::Saving {
            title: "Export",
            name,
            called,
            endings,
        },
    )
    .await;
    shared.with(|held| held.choosing = false);
    let Some(to) = chosen else {
        return Ok(None);
    };
    let home = app.path().home_dir().ok();
    let size = bytes.len() as u64;
    let at = to.clone();
    let saved = tauri::async_runtime::spawn_blocking(move || exported::put(&at, &bytes))
        .await
        .map_err(|why| words::not_finished(&why.to_string()))?;
    saved.map_err(|why| words::result_not_exported(&why, home.as_deref()))?;
    Ok(Some(Saved {
        shown: project::shown(&to, home.as_deref()),
        bytes: size,
    }))
}

/// Export project: `bytes`, the zip the window wrote, saved where the reader chooses, under
/// `name` unless the reader names it otherwise. What was saved, or nothing where no place was
/// chosen; where it is not saved, the reason as a sentence for the window to show.
pub async fn export(
    app: &AppHandle,
    window: WebviewWindow,
    name: String,
    bytes: Vec<u8>,
) -> Result<Option<Saved>, Refusal> {
    // What is no zip is refused before the reader is asked anything.
    if !exported::is_zip(&bytes) {
        return Err(words::not_exported(&exported::NotSaved::NotAZip, None));
    }
    let Some(to) = place(app, window, name).await else {
        return Ok(None);
    };
    let home = app.path().home_dir().ok();
    let size = bytes.len() as u64;
    let at = to.clone();
    let saved = tauri::async_runtime::spawn_blocking(move || exported::save(&at, &bytes))
        .await
        .map_err(|why| words::not_finished(&why.to_string()))?;
    saved.map_err(|why| words::not_exported(&why, home.as_deref()))?;
    let shared = app.state::<Shared>();
    if shared.checking() {
        shared.with(|held| held.exported = Some(to.clone()));
    }
    Ok(Some(Saved {
        shown: project::shown(&to, home.as_deref()),
        bytes: size,
    }))
}
