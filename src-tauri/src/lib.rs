//! Zemp Desktop's core: the program that makes the windows, holds each open project's lock,
//! and answers the page's commands.
//!
//! What it decides is in `zemp-desktop-core`, which has no window in it and is tested there.
//! This crate does what that one says: it makes and closes the windows, shows the system's
//! dialogs, builds the Mac's menu bar, and passes the page's questions on.

mod checking;
mod commands;
mod dialogs;
mod leaving;
mod making;
mod menus;
mod opening;
mod sharing;
mod state;
mod windows;
mod zips;

use tauri::{Manager, RunEvent};
use zemp_desktop_core::check::{self, Mode};
use zemp_desktop_core::recent::Recents;
use zemp_desktop_core::view::Views;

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
            commands::choose_place,
            commands::new_project,
            commands::choose_zip,
            commands::example_zip,
            commands::zip_begin,
            commands::zip_file,
            commands::zip_folder,
            commands::zip_finish,
            commands::export_project,
            commands::export_result,
            commands::ask_for_zip,
            commands::set_view,
            commands::copy_text,
            commands::check_drawn,
            commands::files_list,
            commands::files_kind,
            commands::files_read,
            commands::files_write,
            commands::files_make,
            commands::files_remove,
            commands::files_keep,
            commands::files_kept,
            commands::files_forget,
            commands::leaving_given,
            commands::engine_start,
            commands::engine_send,
            commands::engine_take,
            commands::engine_end,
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
            // How the reader chose to see the app is kept there too. The Mac's own parts of
            // the windows are dressed in it before the first window is made.
            let views = Views::read(&settings);
            windows::dress(app.handle(), views.view().theme);
            shared.with(|held| held.view = Some(views));
            // What is typed in a window is written by a thread of its own, when its time comes.
            let (saver, writer) = (shared.saver.clone(), app.handle().clone());
            std::thread::spawn(move || {
                saver.run(&|file, over, text| leaving::write(&writer, file, over, text));
            });
            windows::show_start(app.handle())?;
            if let Mode::Check(check) = &shared.mode {
                checking::begin(app.handle().clone(), check.clone());
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Zemp Desktop could not start");

    app.run(|app, event| match event {
        // The app is going. What was typed and is not yet on the disk is written now: a quit
        // from the menu has closed every window first, and this is for an end that asked
        // nobody (the Dock's Quit, a logout). Then every project is closed and its lock given
        // up, so that none is left for the next program to find and clear.
        RunEvent::Exit => {
            let shared = app.state::<Shared>();
            shared.trace("the app goes");
            let _ = shared.saver.flush(None, &|file, over, text| {
                leaving::write(app, file, over, text)
            });
            shared.with(|held| held.desk.leave_all());
            // No engine program outlives the app: each is asked to go, and waited for.
            shared.engines.end_all();
        }
        // The app was asked for from the Dock with no window showing.
        #[cfg(target_os = "macos")]
        RunEvent::Reopen {
            has_visible_windows: false,
            ..
        } => windows::come_forward(app),
        _ => {}
    });
}
