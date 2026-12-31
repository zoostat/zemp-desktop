//! The system's own dialogs: the choice of a folder, the choice of a file, and a message.
//!
//! Each is the Mac's own sheet, on the window that asked. A dialog is made on the main thread,
//! as the system requires, and waited for off it, so that the windows stay alive meanwhile.

use std::future::Future;
use std::path::PathBuf;

use tauri::{AppHandle, WebviewWindow};
use zemp_desktop_core::words::Said;

/// Make a dialog on the main thread and give back what the reader chose, or `None` if the
/// dialog could not be shown.
async fn asked<T, F, D>(app: &AppHandle, dialog: D) -> Option<T>
where
    T: Send + 'static,
    F: Future<Output = T> + Send + 'static,
    D: FnOnce() -> F + Send + 'static,
{
    let (tell, told) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let shown = dialog();
        std::thread::spawn(move || {
            let _ = tell.send(tauri::async_runtime::block_on(shown));
        });
    })
    .ok()?;
    tauri::async_runtime::spawn_blocking(move || told.recv().ok())
        .await
        .ok()
        .flatten()
}

/// What a choice of a folder is for.
#[derive(Debug, Clone, Copy)]
pub struct Choice {
    /// What the system's dialog is called.
    pub title: &'static str,
    /// Whether a folder may be made in the dialog: where a project is to go, and not where
    /// one is opened.
    pub may_make: bool,
}

/// Ask the reader for a folder, beginning in `begin_in`. `None` if none was chosen.
pub async fn choose_folder(
    app: &AppHandle,
    on: Option<WebviewWindow>,
    begin_in: Option<PathBuf>,
    choice: Choice,
) -> Option<PathBuf> {
    asked(app, move || {
        let mut dialog = rfd::AsyncFileDialog::new()
            .set_title(choice.title)
            .set_can_create_directories(choice.may_make);
        if let Some(folder) = begin_in {
            dialog = dialog.set_directory(folder);
        }
        if let Some(window) = &on {
            dialog = dialog.set_parent(window);
        }
        dialog.pick_folder()
    })
    .await
    .flatten()
    .map(|chosen| chosen.path().to_path_buf())
}

/// What a choice of a file is for.
#[derive(Debug, Clone, Copy)]
pub struct Kind {
    /// What the system's dialog is called.
    pub title: &'static str,
    /// What the files that may be chosen are called.
    pub called: &'static str,
    /// How their names end, without the dot.
    pub endings: &'static [&'static str],
}

/// Ask the reader for a file of a kind. `None` if none was chosen. The dialog begins where
/// the system last left one: a file to be opened lies where the reader put it.
pub async fn choose_file(
    app: &AppHandle,
    on: Option<WebviewWindow>,
    kind: Kind,
) -> Option<PathBuf> {
    asked(app, move || {
        let mut dialog = rfd::AsyncFileDialog::new()
            .set_title(kind.title)
            .add_filter(kind.called, kind.endings);
        if let Some(window) = &on {
            dialog = dialog.set_parent(window);
        }
        dialog.pick_file()
    })
    .await
    .flatten()
    .map(|chosen| chosen.path().to_path_buf())
}

/// What a choice of where a file is saved is for.
#[derive(Debug, Clone)]
pub struct Saving {
    /// What the system's dialog is called.
    pub title: &'static str,
    /// What the file is called unless the reader names it otherwise.
    pub name: String,
    /// What a file of its kind is called, and how its name ends, without the dot.
    pub called: &'static str,
    pub endings: &'static [&'static str],
}

/// Ask the reader where a file is to be saved. `None` if no place was chosen. Where a file
/// of the name is there already, the system's dialog asks before it gives the place.
pub async fn choose_to_save(
    app: &AppHandle,
    on: Option<WebviewWindow>,
    saving: Saving,
) -> Option<PathBuf> {
    asked(app, move || {
        let mut dialog = rfd::AsyncFileDialog::new()
            .set_title(saving.title)
            .set_file_name(saving.name)
            .add_filter(saving.called, saving.endings)
            .set_can_create_directories(true);
        if let Some(window) = &on {
            dialog = dialog.set_parent(window);
        }
        dialog.save_file()
    })
    .await
    .flatten()
    .map(|chosen| chosen.path().to_path_buf())
}

/// Say something to the reader. `true` if the message offered to do something and the reader
/// chose that it be done. The buttons go to the Mac in the order the core gives them, which
/// settles what the Return key presses: what is offered, or nothing at all where what is
/// offered loses something that cannot be brought back. Escape presses **Cancel**.
pub async fn say(app: &AppHandle, on: Option<WebviewWindow>, said: Said) -> bool {
    let loses = said.offer.is_some_and(|offer| offer.loses());
    let order = said.offer.map(|offer| offer.buttons());
    let offer = said.offer.map(|offer| offer.button());
    let chosen = asked(app, move || {
        let buttons = match order {
            Some([first, second]) => {
                rfd::MessageButtons::OkCancelCustom(first.to_string(), second.to_string())
            }
            None => rfd::MessageButtons::Ok,
        };
        let level = if loses {
            rfd::MessageLevel::Warning
        } else {
            rfd::MessageLevel::Info
        };
        let mut dialog = rfd::AsyncMessageDialog::new()
            .set_level(level)
            .set_title(said.title)
            .set_description(said.body)
            .set_buttons(buttons);
        if let Some(window) = &on {
            dialog = dialog.set_parent(window);
        }
        dialog.show()
    })
    .await;
    match (offer, chosen) {
        (Some(_), Some(rfd::MessageDialogResult::Ok | rfd::MessageDialogResult::Yes)) => true,
        (Some(button), Some(rfd::MessageDialogResult::Custom(pressed))) => pressed == button,
        _ => false,
    }
}
