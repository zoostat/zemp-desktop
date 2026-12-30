//! A window that closes, and the app when it quits: what was typed is written first
//! (`zemp_desktop_core::leaving` has the order of it, `zemp_desktop_core::keeping` the text).

use std::time::Duration;

use tauri::{AppHandle, Manager};
use zemp_desktop_core::keeping::{Disk, File};
use zemp_desktop_core::words::{self, Refusal};
use zemp_desktop_core::{desk, files};

use crate::state::Shared;
use crate::{dialogs, windows};

/// The name of the event by which a window's page is asked for whatever was typed that the
/// core does not yet hold (`src/core/core.ts`). The page gives it, and then says so
/// (`leaving_given`).
pub const LEAVING: &str = "zemp-desktop:leaving";

/// How long a page is given to answer. A page that works answers in a moment; one that has
/// stopped is not waited for longer, and what the core holds of it is written.
const GRACE: Duration = Duration::from_secs(2);

/// Write a text kept for a window, in the folder its window holds now, over what the window
/// last saw of the file, `over`, and over nothing else: where another program has changed the
/// file since, nothing is written (`files::write_over`). The app writes every kept text
/// through here: when its time comes, when its window closes, and when the app quits.
pub fn write(app: &AppHandle, file: &File, over: &Disk, text: &[u8]) -> Result<(), Refusal> {
    let folder = app
        .state::<Shared>()
        .with(|held| files::folder_of(&held.desk, &file.window))?;
    files::write_over(&folder, &file.path, over, text)
}

/// A project's window was asked to close. Its page is asked for what it still holds; the
/// window closes when that is written.
pub fn begin(app: &AppHandle, label: &str) {
    let shared = app.state::<Shared>();
    let Some(asked) = shared.with(|held| held.leaving.begin(label)) else {
        return;
    };
    if let Some(window) = app.get_webview_window(label) {
        let _ = window.eval(format!("window.dispatchEvent(new Event('{LEAVING}'))"));
    }
    let (app, label) = (app.clone(), label.to_string());
    std::thread::spawn(move || {
        std::thread::sleep(GRACE);
        given(&app, &label, Some(asked));
    });
}

/// A window's page has given what it holds; or, with `late`, it was given long enough to.
/// The window's files are written, once, and the window closes.
pub fn given(app: &AppHandle, label: &str, late: Option<u64>) {
    let shared = app.state::<Shared>();
    if !shared.with(|held| held.leaving.given(label, late)) {
        return;
    }
    let (app, label) = (app.clone(), label.to_string());
    tauri::async_runtime::spawn(async move { settle(&app, &label).await });
}

/// Write everything the window gave, then close it. Where a file could not be written, the
/// reader is asked first, on the window itself, and the window stays if they choose so.
async fn settle(app: &AppHandle, label: &str) {
    let shared = app.state::<Shared>();
    let saver = shared.saver.clone();
    let (writer, window) = (app.clone(), label.to_string());
    let refused = tauri::async_runtime::spawn_blocking(move || {
        saver.flush(Some(&window), &|file, over, text| {
            write(&writer, file, over, text)
        })
    })
    .await
    .unwrap_or_default();
    if !refused.is_empty() {
        let refused: Vec<(String, String)> = refused
            .into_iter()
            .map(|(file, refusal)| (file.path, refusal.said))
            .collect();
        let on = app.get_webview_window(label);
        if let Some(window) = &on {
            // The question is asked where it is seen.
            windows::bring(window);
        }
        if !dialogs::say(app, on, words::not_saved(&refused)).await {
            shared.with(|held| held.leaving.stays(label));
            return;
        }
    }
    // The start window first, where it is to come back; then this window goes, and not
    // before the other is there (`windows::closing` says why the order matters). It is
    // marked as going before it is asked to go: no window is made until it has gone.
    let (maker, going) = (app.clone(), label.to_string());
    let _ = tauri::async_runtime::spawn_blocking(move || windows::closing(&maker, &going)).await;
    match app.get_webview_window(label) {
        Some(window) => {
            shared.with(|held| held.leaving.goes(label));
            shared.trace(&format!("{label}: let go"));
            if window.destroy().is_err() {
                shared.with(|held| held.leaving.stays(label));
            }
        }
        None => shared.with(|held| held.leaving.gone(label)),
    }
}

/// Quit: every project's window closes as the reader closes one, and when the last has gone
/// the app goes. A window that stays, because a file of it could not be written and the
/// reader chose so, ends the quitting.
pub fn quit(app: &AppHandle) {
    let open = app.state::<Shared>().with(|held| {
        held.leaving.quit();
        held.desk.labels()
    });
    app.state::<Shared>().trace("the app is asked to quit");
    if open.is_empty() {
        app.exit(0);
        return;
    }
    for label in open.iter().filter(|label| desk::is_project(label)) {
        begin(app, label);
    }
}
