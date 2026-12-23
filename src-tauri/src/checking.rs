//! The app checking itself (`--check`): it shows the start window, opens the project it was
//! given through the real window, shows the start window beside it, closes each again, writes
//! what happened to a file and quits.
//!
//! Nothing here stands in for the app: the windows are the app's windows, the page is the
//! app's page, the lock is the project's lock. The check only waits, reads and writes down.

use std::path::Path;
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use zemp_desktop_core::check::Check;
use zemp_desktop_core::desk::START;
use zemp_desktop_core::lock;
use zemp_desktop_core::words;

use crate::opening;
use crate::state::Shared;

/// How long a window is given to draw, and a project to close.
const PATIENCE: Duration = Duration::from_secs(30);

/// Begin the check, on a thread of its own: the windows live on the main one.
pub fn begin(app: AppHandle, check: Check) {
    std::thread::spawn(move || {
        let mut report = json!({
            "app": format!("{} {}", crate::windows::APP, app.package_info().version),
            "webview": tauri::webview_version().unwrap_or_default(),
        });
        let failed = run(&app, &check, &mut report).err();
        report["failed"] = json!(failed);
        if failed.is_some() {
            // What went wrong is easier to mend when the report says what was on the screen.
            let mut seen = serde_json::Map::new();
            for label in labels(&app) {
                seen.insert(label.clone(), look(&app, &label));
            }
            report["seen"] = Value::Object(seen);
            report["loads"] = json!(app.state::<Shared>().with(|held| held.loads.clone()));
        }
        let written = serde_json::to_string_pretty(&report)
            .map_err(std::io::Error::other)
            .and_then(|text| std::fs::write(&check.report, text + "\n"));
        if let Err(why) = &written {
            eprintln!(
                "Zemp Desktop: the report could not be written to {}: {why}",
                check.report.display()
            );
        }
        if let Some(why) = &failed {
            eprintln!("Zemp Desktop: the check failed: {why}");
        }
        app.exit(if failed.is_none() && written.is_ok() {
            0
        } else {
            1
        });
    });
}

fn run(app: &AppHandle, check: &Check, report: &mut Value) -> Result<(), String> {
    let shared = app.state::<Shared>();

    // What the Mac's menu bar holds, as it is in place, and what the About panel says.
    let bar = crate::menus::in_place(app).map_err(|why| why.to_string())?;
    report["menus"] = bar["menus"].clone();
    report["windows_menu"] = bar["windows_menu"].clone();
    report["about"] = json!(words::about(&app.package_info().version.to_string()));

    // The start window, as the app shows it when it starts.
    report["start"] = drawn(app, START)?;
    report["start_title"] = json!(title_of(app, START));

    // The project, opened as the reader opens one from the start window's list.
    let opening = tauri::async_runtime::block_on(opening::open(app, &check.folder, None, true));
    report["opening"] = json!(opening);
    let label = match (opening.outcome, &opening.label) {
        ("opened", Some(label)) => label.clone(),
        _ => {
            return Err(match &opening.said {
                Some(said) => format!("the project was not opened: {} {}", said.title, said.body),
                None => format!("the project was not opened: {}", opening.outcome),
            })
        }
    };
    report["project"] = drawn(app, &label)?;
    report["project_title"] = json!(title_of(app, &label));
    report["placed"] = json!(placed(app, &label));
    let root = shared
        .with(|held| held.desk.root_of(&label).map(Path::to_path_buf))
        .ok_or("the project's window holds no project")?;
    report["folder"] = json!(root.display().to_string());
    report["lock_while_open"] = json!(lock_text(&root));
    report["holder"] = json!(lock::named(&root).map(|holder| holder.described()));
    report["start_closed_on_opening"] = json!(until(|| app.get_webview_window(START).is_none()));
    report["recent"] = json!(shared.with(|held| {
        held.recents
            .as_ref()
            .map(|recents| recents.list().to_vec())
            .unwrap_or_default()
    }));
    report["windows_while_open"] = json!(labels(app));

    // Asked for a second time, the project is not opened twice: its window is brought forward
    // and told so, and says it. What the window says is read from the window, once it has.
    let again = tauri::async_runtime::block_on(opening::open(app, &check.folder, None, true));
    report["opening_again"] = json!(again);
    report["project_again"] = drawn_where(app, &label, "said that it was already open", |seen| {
        seen["notes"]
            .as_array()
            .is_some_and(|notes| notes.iter().any(|note| note == words::ALREADY_OPEN))
    })?;

    // The start window asked for while the project is open (File, Start window): it comes
    // beside the project's window, and its foot says that a project is open. Closed again,
    // it takes nothing with it: the app and the project stay.
    shared.with(|held| held.drawn.remove(START));
    crate::windows::show_start(app).map_err(|why| why.to_string())?;
    report["start_beside"] = drawn(app, START)?;
    report["windows_beside"] = json!(labels(app));
    let start = app
        .get_webview_window(START)
        .ok_or("the start window has gone")?;
    start.close().map_err(|why| why.to_string())?;
    report["start_closed_beside"] = json!(until(|| app.get_webview_window(START).is_none()));
    report["open_beside"] = json!(shared.with(|held| held.desk.labels()));

    // The window closed, as the reader closes it: the lock is given up, and the start window
    // comes back, since no other project is open. Its foot says so once the project has
    // gone, which may be a moment after the window is drawn.
    shared.with(|held| held.drawn.remove(START));
    let window = app
        .get_webview_window(&label)
        .ok_or("the project's window has gone")?;
    window.close().map_err(|why| why.to_string())?;
    if !until(|| shared.with(|held| held.desk.is_empty())) {
        return Err("the project was not closed with its window".to_string());
    }
    report["lock_after_closing"] = json!(lock_text(&root));
    let none_open = words::open_said(0);
    report["start_again"] = drawn_where(app, START, "said that no project is open", |seen| {
        seen["status"][0] == none_open.as_str()
    })?;
    report["windows_after_closing"] = json!(labels(app));
    Ok(())
}

/// Where a window lies on its screen: the free area of the screen, and the window, each as
/// its left, its top, its width and its height in points.
fn placed(app: &AppHandle, label: &str) -> Option<Value> {
    let window = app.get_webview_window(label)?;
    let (area, frame) = crate::windows::lies(&window)?;
    let listed = |rect: zemp_desktop_core::place::Rect| [rect.x, rect.y, rect.width, rect.height];
    Some(json!({ "area": listed(area), "window": listed(frame) }))
}

/// What a window said it drew, waited for.
fn drawn(app: &AppHandle, label: &str) -> Result<Value, String> {
    drawn_where(app, label, "drawn", |_| true)
}

/// What a window said it drew, once it says something that `holds`; `done` names that, for
/// the report of a window that never does.
fn drawn_where(
    app: &AppHandle,
    label: &str,
    done: &str,
    holds: impl Fn(&Value) -> bool,
) -> Result<Value, String> {
    let shared = app.state::<Shared>();
    let mut found = None;
    until(|| {
        found = shared
            .with(|held| held.drawn.get(label).cloned())
            .filter(&holds);
        found.is_some()
    });
    found.ok_or_else(|| {
        format!(
            "the window {label} had not {done} within {} seconds",
            PATIENCE.as_secs()
        )
    })
}

/// What a window shows, asked of the web view itself and not of the page's own script: the
/// page may be what failed. Read only when a check has failed.
fn look(app: &AppHandle, label: &str) -> Value {
    const LOOK: &str = r#"(function () {
        try {
            var root = document.documentElement;
            return JSON.stringify({
                address: String(location.href),
                started: root.hasAttribute("data-started"),
                too_old: root.hasAttribute("data-too-old"),
                core: typeof window.__TAURI_INTERNALS__,
                scripts: Array.prototype.map.call(document.scripts, function (s) { return s.src; }),
                words: (document.body ? document.body.innerText : "").slice(0, 2000)
            });
        } catch (fault) {
            return JSON.stringify(String(fault));
        }
    })()"#;
    let Some(window) = app.get_webview_window(label) else {
        return json!("the window is not there");
    };
    let (tell, told) = std::sync::mpsc::channel();
    let asked = window.eval_with_callback(LOOK, move |answer| {
        let _ = tell.send(answer);
    });
    if let Err(why) = asked {
        return json!(format!("the web view could not be asked: {why}"));
    }
    match told.recv_timeout(Duration::from_secs(10)) {
        // The answer is a text of JSON, itself given as JSON.
        Ok(answer) => serde_json::from_str::<String>(&answer)
            .ok()
            .and_then(|inner| serde_json::from_str(&inner).ok())
            .unwrap_or(json!(answer)),
        Err(_) => json!("the web view did not answer"),
    }
}

/// Wait until something holds, or patience runs out. Whether it came to hold.
fn until(mut holds: impl FnMut() -> bool) -> bool {
    let began = Instant::now();
    loop {
        if holds() {
            return true;
        }
        if began.elapsed() > PATIENCE {
            return false;
        }
        std::thread::sleep(Duration::from_millis(40));
    }
}

fn title_of(app: &AppHandle, label: &str) -> Option<String> {
    app.get_webview_window(label)
        .and_then(|window| window.title().ok())
}

fn labels(app: &AppHandle) -> Vec<String> {
    let mut labels: Vec<String> = app.webview_windows().into_keys().collect();
    labels.sort();
    labels
}

/// The text of the project's lock file, as it stands.
fn lock_text(root: &Path) -> Option<String> {
    std::fs::read_to_string(root.join(".zeff").join(lock::LOCK_FILE)).ok()
}
