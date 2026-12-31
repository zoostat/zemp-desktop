//! Opening a folder as a project: in a window of its own, or its window brought forward, or a
//! plain word on why not.

use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager, WebviewWindow};
use zemp_desktop_core::desk::{Arrival, Refused, START};
use zemp_desktop_core::lock::{self, Holder};
use zemp_desktop_core::recent;
use zemp_desktop_core::words::{self, Offer, Said};

use crate::state::Shared;
use crate::{dialogs, windows};

/// What came of opening a folder, as the page and a check are told it.
#[derive(Debug, Clone, Serialize)]
pub struct Opening {
    /// `opened`, `forward` (it was already open, and its window was brought forward),
    /// `refused` or `cancelled`.
    pub outcome: &'static str,
    /// The label of the project's window, where it has one.
    pub label: Option<String>,
    /// What was said, where it was refused.
    pub said: Option<Words>,
}

/// A message's words.
#[derive(Debug, Clone, Serialize)]
pub struct Words {
    pub title: String,
    pub body: String,
}

impl Opening {
    fn of(outcome: &'static str, label: Option<String>) -> Opening {
        Opening {
            outcome,
            label,
            said: None,
        }
    }

    fn refused(said: &Said) -> Opening {
        Opening {
            outcome: "refused",
            label: None,
            said: Some(Words {
                title: said.title.clone(),
                body: said.body.clone(),
            }),
        }
    }
}

/// Ask the reader for a folder and open it. While the choice is on the screen a second is not
/// put up behind it.
pub async fn choose_and_open(app: &AppHandle, from: Option<WebviewWindow>) -> Opening {
    let shared = app.state::<Shared>();
    if shared.with(|held| std::mem::replace(&mut held.choosing, true)) {
        return Opening::of("cancelled", None);
    }
    let on = from.clone().or_else(|| windows::in_front(app));
    let chosen = dialogs::choose_folder(
        app,
        on,
        begin_in(app),
        dialogs::Choice {
            title: "Open folder",
            may_make: false,
        },
    )
    .await;
    shared.with(|held| held.choosing = false);
    match chosen {
        Some(folder) => open(app, &folder, from, false).await,
        None => Opening::of("cancelled", None),
    }
}

/// Where the choice of a folder begins: Documents/Zeff, where the app keeps new projects, if
/// it is there, and the reader's documents otherwise.
fn begin_in(app: &AppHandle) -> Option<PathBuf> {
    let documents = app.path().document_dir().ok()?;
    let zeff = documents.join("Zeff");
    Some(if zeff.is_dir() { zeff } else { documents })
}

/// Open the folder: its project in a window of its own. A project already open here has its
/// window brought forward. A folder that is not opened is said so on the window that asked,
/// with the one thing that can be done about it, where there is one: a lock that came from
/// another computer cleared, or a folder that is no project now taken out of the list it was
/// asked from (`listed`).
pub async fn open(
    app: &AppHandle,
    folder: &Path,
    from: Option<WebviewWindow>,
    listed: bool,
) -> Opening {
    let shared = app.state::<Shared>();
    let holder = Holder::this_app();
    let mut cleared_already = false;
    loop {
        // A window that is going holds its project until it has gone. Asked for in that
        // moment, the project is opened anew once it has; its going window is not brought
        // forward to go.
        let waiter = app.clone();
        let _ = tauri::async_runtime::spawn_blocking(move || windows::settled(&waiter)).await;
        let refused = match shared.with(|held| held.desk.arrive(folder, &holder)) {
            Ok(Arrival::Forward(label)) => {
                shared.note(&label, words::ALREADY_OPEN.to_string());
                if let Some(window) = app.get_webview_window(&label) {
                    windows::bring(&window);
                    windows::nudge(&window);
                }
                close_start(app);
                return Opening::of("forward", Some(label));
            }
            Ok(Arrival::New {
                label,
                name,
                project,
                cleared,
            }) => {
                if let Some(ended) = cleared {
                    shared.note(&label, words::cleared(&ended));
                }
                if let Err(why) = windows::make_project(app, &label, &name, from.as_ref()) {
                    shared.with(|held| {
                        held.desk.leave(&label);
                        held.notes.remove(&label);
                    });
                    let said = words::no_window(&name, &why.to_string());
                    tell(app, &from, said.clone()).await;
                    return Opening::refused(&said);
                }
                let at = recent::now();
                let kept = shared.with(|held| {
                    held.recents
                        .as_mut()
                        .map(|recents| recents.opened(&project.root, at))
                });
                if let Some(Err(why)) = kept {
                    eprintln!("Zemp Desktop: the list of projects could not be written: {why}");
                }
                close_start(app);
                return Opening::of("opened", Some(label));
            }
            Err(refused) => refused,
        };
        let said = words::refused(&refused, listed);
        let taken = tell(app, &from, said.clone()).await;
        match (taken, said.offer, &refused) {
            (true, Some(Offer::ClearTheLock), Refused::Held { name, root, .. })
                if !cleared_already =>
            {
                match lock::clear(root) {
                    Ok(_) => {
                        cleared_already = true;
                        continue;
                    }
                    Err(held) => {
                        tell(app, &from, words::not_cleared(name, &held)).await;
                    }
                }
            }
            (true, Some(Offer::RemoveFromTheList), _) => {
                let kept =
                    shared.with(|held| held.recents.as_mut().map(|recents| recents.forget(folder)));
                if let Some(Err(why)) = kept {
                    eprintln!("Zemp Desktop: the list of projects could not be written: {why}");
                }
            }
            _ => {}
        }
        return Opening::refused(&said);
    }
}

/// Say it on the window that asked, or on the one in front; `true` if the message offered to
/// do something and the reader chose it. In a check nothing is shown and nothing is chosen,
/// since nobody is there to answer.
async fn tell(app: &AppHandle, from: &Option<WebviewWindow>, said: Said) -> bool {
    if app.state::<Shared>().checking() {
        return false;
    }
    let on = from.clone().or_else(|| windows::in_front(app));
    dialogs::say(app, on, said).await
}

/// The start window goes when a project's window is there: it is where a project is chosen.
/// It goes as every window does (`windows::let_go`), marked as going from this moment, so
/// that a start window asked for in the next is a new one, made once this one has gone, and
/// not this one brought forward to go (`windows::make`).
fn close_start(app: &AppHandle) {
    if let Some(start) = app.get_webview_window(START) {
        windows::let_go(app, &start);
    }
}
