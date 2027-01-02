//! The Mac's own menu bar, built from the list the core keeps (`core/src/menu.rs`) and from
//! nothing else.

use serde_json::{json, Value};
use tauri::menu::{
    AboutMetadata, Menu, MenuEvent, MenuItem, MenuItemKind, PredefinedMenuItem, Submenu,
    HELP_SUBMENU_ID, WINDOW_SUBMENU_ID,
};
use tauri::{AppHandle, Manager, Wry};
use zemp_desktop_core::menu::{self, Kind, System};
use zemp_desktop_core::{programs, words};

use crate::{dialogs, leaving, making, opening, windows, zips};

/// The menu bar.
pub fn bar(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let bar = Menu::new(app)?;
    for listed in menu::bar() {
        // The system lists the open windows, the one in front ticked, under the menu the app
        // names as its Window menu. Tauri names it once the bar is in place, and knows it by
        // this identifier; named any earlier, the naming is lost without a word.
        let submenu = if listed.lists_windows {
            Submenu::with_id(app, WINDOW_SUBMENU_ID, listed.title, true)?
        } else if listed.is_help {
            // Likewise the menu the system knows as the app's Help.
            Submenu::with_id(app, HELP_SUBMENU_ID, listed.title, true)?
        } else {
            Submenu::new(app, listed.title, true)?
        };
        for entry in &listed.entries {
            match entry.kind {
                Kind::Line => submenu.append(&PredefinedMenuItem::separator(app)?)?,
                Kind::Own { id, keys } => {
                    submenu.append(&MenuItem::with_id(app, id, entry.text, true, keys)?)?
                }
                Kind::System(item) => submenu.append(&system(app, item, entry.text)?)?,
            }
        }
        bar.append(&submenu)?;
    }
    Ok(bar)
}

/// An item the system itself carries out, under the words the list gives it.
fn system(app: &AppHandle, item: System, text: &str) -> tauri::Result<PredefinedMenuItem<Wry>> {
    let text = Some(text);
    match item {
        System::About => {
            let said = words::about(&app.package_info().version.to_string());
            let about = AboutMetadata {
                name: Some(windows::APP.to_string()),
                // The Mac's own panel writes "Version" before the first and puts the second in
                // brackets after it; the app has one version, so the second is left empty.
                short_version: Some(said.version),
                version: Some(String::new()),
                copyright: Some(said.licence.to_string()),
                ..Default::default()
            };
            PredefinedMenuItem::about(app, text, Some(about))
        }
        System::Hide => PredefinedMenuItem::hide(app, text),
        System::HideOthers => PredefinedMenuItem::hide_others(app, text),
        System::ShowAll => PredefinedMenuItem::show_all(app, text),
        System::Undo => PredefinedMenuItem::undo(app, text),
        System::Redo => PredefinedMenuItem::redo(app, text),
        System::Cut => PredefinedMenuItem::cut(app, text),
        System::Copy => PredefinedMenuItem::copy(app, text),
        System::Paste => PredefinedMenuItem::paste(app, text),
        System::SelectAll => PredefinedMenuItem::select_all(app, text),
        System::Minimise => PredefinedMenuItem::minimize(app, text),
        System::Zoom => PredefinedMenuItem::maximize(app, text),
        System::CloseWindow => PredefinedMenuItem::close_window(app, text),
    }
}

/// The menu bar as it is in place, for the app's check of itself: each menu's title and the
/// words of its items, a line between groups as nothing; and the title of the menu under
/// which the system lists the open windows.
pub fn in_place(app: &AppHandle) -> tauri::Result<Value> {
    let Some(bar) = app.menu() else {
        return Ok(json!({ "menus": [], "windows_menu": null }));
    };
    let mut menus = Vec::new();
    for listed in bar.items()? {
        let Some(submenu) = listed.as_submenu() else {
            continue;
        };
        let mut items = Vec::new();
        for entry in submenu.items()? {
            let text = match &entry {
                MenuItemKind::MenuItem(item) => item.text()?,
                MenuItemKind::Submenu(item) => item.text()?,
                MenuItemKind::Predefined(item) => item.text()?,
                MenuItemKind::Check(item) => item.text()?,
                MenuItemKind::Icon(item) => item.text()?,
            };
            // A line has no words.
            items.push((!text.is_empty()).then_some(text));
        }
        menus.push(json!({ "title": submenu.text()?, "items": items }));
    }
    let windows_menu = match bar.get(WINDOW_SUBMENU_ID) {
        Some(found) => match found.as_submenu() {
            Some(submenu) => Some(submenu.text()?),
            None => None,
        },
        None => None,
    };
    Ok(json!({ "menus": menus, "windows_menu": windows_menu }))
}

/// In the app's check of itself: choose an item of the app's own from the bar as it is in
/// place, by the menu's title and the item's words. The item on the bar is found, and what
/// a press on it sends is sent: the word that item carries, to the code a press reaches.
/// Nothing is chosen, and that is said, where the bar holds no such item.
pub fn choose(app: &AppHandle, menu: &str, item: &str) -> Result<(), String> {
    let none = || format!("the menu bar holds no item {item} under {menu}");
    let bar = app.menu().ok_or_else(none)?;
    for listed in bar.items().map_err(|why| why.to_string())? {
        let Some(submenu) = listed.as_submenu() else {
            continue;
        };
        if submenu.text().map_err(|why| why.to_string())? != menu {
            continue;
        }
        for entry in submenu.items().map_err(|why| why.to_string())? {
            if let MenuItemKind::MenuItem(found) = &entry {
                if found.text().map_err(|why| why.to_string())? == item {
                    chosen(
                        app,
                        MenuEvent {
                            id: found.id().clone(),
                        },
                    );
                    return Ok(());
                }
            }
        }
    }
    Err(none())
}

/// An item of the app's own was chosen. The work is done off the main thread, which the
/// windows and the dialogs need free.
pub fn chosen(app: &AppHandle, event: MenuEvent) {
    let app = app.clone();
    match event.id().as_ref() {
        menu::NEW_PROJECT => {
            tauri::async_runtime::spawn(async move {
                making::begin(&app);
            });
        }
        menu::OPEN_FOLDER => {
            tauri::async_runtime::spawn(async move {
                opening::choose_and_open(&app, None).await;
            });
        }
        menu::OPEN_ZIP => {
            tauri::async_runtime::spawn(async move {
                zips::ask(&app);
            });
        }
        menu::START_WINDOW => windows::start_soon(&app),
        menu::QUIT => leaving::quit(&app),
        menu::HELP => {
            tauri::async_runtime::spawn(async move {
                if !windows::help(&app) {
                    let on = windows::in_front(&app);
                    dialogs::say(&app, on, words::no_help()).await;
                }
            });
        }
        menu::LICENCES => {
            tauri::async_runtime::spawn(async move {
                if !shows_licences(&app) {
                    let on = windows::in_front(&app);
                    dialogs::say(&app, on, words::no_licences()).await;
                }
            });
        }
        other => {
            let Some(code) = menu::code_of(other).map(str::to_string) else {
                return;
            };
            tauri::async_runtime::spawn(async move {
                if !windows::open_box(&app, &code) {
                    let on = windows::in_front(&app);
                    dialogs::say(&app, on, words::no_project_for_box()).await;
                }
            });
        }
    }
}

/// Show in the Finder the folder of licences that is packed in the app. `false` where there is
/// none, as in an app that was built and not packed, or where the Finder did not show it.
fn shows_licences(app: &AppHandle) -> bool {
    let Ok(folder) = app.path().resource_dir().map(|dir| dir.join("notices")) else {
        return false;
    };
    folder.is_dir()
        && programs::status(std::process::Command::new("/usr/bin/open").arg(&folder))
            .is_ok_and(|done| done.success())
}
