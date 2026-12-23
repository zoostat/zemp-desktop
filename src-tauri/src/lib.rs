//! Zemp Desktop's core: the program that makes the windows, holds each open project's lock,
//! and answers the page's commands.
//!
//! What it decides is in `zemp-desktop-core`, which has no window in it and is tested there.
//! This crate does what that one says: it makes and closes the windows, shows the system's
//! dialogs, builds the Mac's menu bar, and passes the page's questions on.

mod checking;
mod commands;
mod dialogs;
mod menus;
mod opening;
mod state;
mod windows;

use tauri::{Manager, RunEvent};
use zemp_desktop_core::check::{self, Mode};
use zemp_desktop_core::recent::Recents;

use crate::state::Shared;

/// Start the app.
pub fn run() {
    let mode = match check::mode(std::env::args().skip(1)) {
        Ok(mode) => mode,
        Err(said) => {
            eprintln!("{said}");
            std::process::exit(2);
        }
    };

    let mut builder = tauri::Builder::default();
    if mode == Mode::App {
        // A second start of the app is handed to the first, which comes forward. A check is a
        // run of its own and is handed to nobody.
        builder = builder.plugin(tauri_plugin_single_instance::init(
            |app, _arguments, _folder| {
                windows::come_forward(app);
            },
        ));
    }

    let app = builder
        .manage(Shared::new(mode))
        .menu(menus::bar)
        .on_menu_event(menus::chosen)
        .on_window_event(windows::event)
        .invoke_handler(tauri::generate_handler![
            commands::this_window,
            commands::recent_projects,
            commands::open_folder,
            commands::open_project,
            commands::check_drawn,
            commands::files_list,
            commands::files_kind,
            commands::files_read,
            commands::files_write,
            commands::files_make,
            commands::files_remove,
        ])
        .setup(|app| {
            let shared = app.state::<Shared>();
            // The projects opened last are kept in the app's own settings, never in a project;
            // a check keeps its own, apart from the reader's.
            let settings = match &shared.mode {
                Mode::App => app.path().app_config_dir()?,
                Mode::Check(check) => check.settings.clone(),
            };
            shared.with(|held| held.recents = Some(Recents::read(&settings)));
            windows::show_start(app.handle())?;
            if let Mode::Check(check) = &shared.mode {
                checking::begin(app.handle().clone(), check.clone());
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Zemp Desktop could not start");

    app.run(|app, event| match event {
        // The last window has closed. If it was a project's, the start window is on its way
        // back and the app stays; if it was the start window, there is nothing left to show.
        RunEvent::ExitRequested {
            code: None, api, ..
        } => {
            if app.state::<Shared>().with(|held| held.start_due) {
                api.prevent_exit();
            }
        }
        // The app is quitting: every project is closed and its lock given up, so that none is
        // left for the next program to find and clear.
        RunEvent::Exit => app.state::<Shared>().with(|held| held.desk.leave_all()),
        // The app was asked for from the Dock with no window showing.
        #[cfg(target_os = "macos")]
        RunEvent::Reopen {
            has_visible_windows: false,
            ..
        } => windows::come_forward(app),
        _ => {}
    });
}
