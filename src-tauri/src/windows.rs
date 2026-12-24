//! The windows: the start window, and one for each open project.

use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window, WindowEvent,
};
use zemp_desktop_core::desk::{self, START};
use zemp_desktop_core::place::{self, Rect, Size};
use zemp_desktop_core::reach::{self, Place};

use crate::leaving;
use crate::state::Shared;

/// The app's name, and the start window's title.
pub const APP: &str = "Zemp Desktop";

/// A window on the app's own page, which it may not leave (Zemp Specification, section 13).
fn builder<'a>(
    app: &'a AppHandle,
    label: &str,
    title: &str,
) -> WebviewWindowBuilder<'a, tauri::Wry, AppHandle> {
    let checking = app.state::<Shared>().checking();
    WebviewWindowBuilder::new(app, label, WebviewUrl::App("index.html".into()))
        .title(title)
        .on_navigation(|url| {
            reach::ours(Place {
                scheme: url.scheme(),
                host: url.host_str(),
                port: url.port(),
            })
        })
        .on_page_load(move |window, load| {
            // A page that is loaded anew has new engine programs: those of the page before
            // it go as it begins to load.
            if matches!(load.event(), PageLoadEvent::Started) && desk::is_project(window.label()) {
                window.state::<Shared>().engines.end_of(window.label());
            }
            // A check notes what each window loads, to say so if a window does not draw.
            if checking {
                let noted = format!("{}: {:?} {}", window.label(), load.event(), load.url());
                window.state::<Shared>().with(|held| held.loads.push(noted));
            }
        })
}

/// Show the start window: bring it forward if it is open, and make it otherwise.
pub fn show_start(app: &AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window(START) {
        bring(&window);
        return Ok(());
    }
    builder(app, START, APP)
        .inner_size(960.0, 640.0)
        .min_inner_size(720.0, 480.0)
        .center()
        .build()?;
    Ok(())
}

/// Show the start window, or bring it forward, and ask it to begin something: the form of a
/// new project, or the choice of a zip. It learns what when it next asks what it is.
pub fn show_start_to(app: &AppHandle, begin: &'static str) {
    app.state::<Shared>().with(|held| held.begin = Some(begin));
    if show_start(app).is_ok() {
        if let Some(start) = app.get_webview_window(START) {
            nudge(&start);
        }
    }
}

/// What a project's window is asked to be: its size where the screen has the room, and the
/// least it may be.
const PROJECT: Size = Size {
    wanted: (1200.0, 800.0),
    least: (800.0, 560.0),
};

/// Make the window of a project, under the label the desk gave it and the project's name. It
/// goes where `place` says: in the middle of the screen the reader is at or, with a project's
/// window open already, a step from that one and never exactly over it. `from` is the window
/// that asked for it, where one did.
pub fn make_project(
    app: &AppHandle,
    label: &str,
    name: &str,
    from: Option<&WebviewWindow>,
) -> tauri::Result<WebviewWindow> {
    let window = builder(app, label, name).min_inner_size(PROJECT.least.0, PROJECT.least.1);
    match placed(app, from) {
        Some(at) => window.inner_size(at.width, at.height).position(at.x, at.y),
        // The screen could not be asked about: the Mac places the window itself.
        None => window.inner_size(PROJECT.wanted.0, PROJECT.wanted.1),
    }
    .build()
}

/// Where the next project's window goes: a step from the project's window in front or, with
/// none in front, from the one made last; on that window's screen, or the screen of the
/// window that asked, or the main one.
fn placed(app: &AppHandle, from: Option<&WebviewWindow>) -> Option<Rect> {
    let mut open: Vec<(u32, WebviewWindow)> = app
        .webview_windows()
        .into_iter()
        .filter_map(|(label, window)| Some((desk::made_at(&label)?, window)))
        .collect();
    open.sort_by_key(|(made, _)| *made);
    let beside = open
        .iter()
        .map(|(_, window)| window)
        .find(|window| window.is_focused().unwrap_or(false))
        .or(open.last().map(|(_, window)| window));
    let at = beside.or(from).cloned().or_else(|| in_front(app));
    let area = match at.and_then(|window| lies(&window)) {
        Some((area, _)) => area,
        None => area_of(&app.primary_monitor().ok().flatten()?),
    };
    let others: Vec<(f64, f64)> = open
        .iter()
        .filter_map(|(_, window)| lies(window))
        .map(|(_, frame)| (frame.x, frame.y))
        .collect();
    let from = beside.and_then(lies).map(|(_, frame)| (frame.x, frame.y));
    Some(place::place(area, PROJECT, from, &others))
}

/// What the menu bar and the Dock leave free of a screen, in points.
fn area_of(screen: &tauri::Monitor) -> Rect {
    let scale = screen.scale_factor();
    let free = screen.work_area();
    Rect {
        x: f64::from(free.position.x) / scale,
        y: f64::from(free.position.y) / scale,
        width: f64::from(free.size.width) / scale,
        height: f64::from(free.size.height) / scale,
    }
}

/// Where a window lies: the free area of its screen, and the window itself, in points.
pub fn lies(window: &WebviewWindow) -> Option<(Rect, Rect)> {
    let area = area_of(&window.current_monitor().ok().flatten()?);
    let scale = window.scale_factor().ok()?;
    let corner = window.outer_position().ok()?;
    let size = window.outer_size().ok()?;
    Some((
        area,
        Rect {
            x: f64::from(corner.x) / scale,
            y: f64::from(corner.y) / scale,
            width: f64::from(size.width) / scale,
            height: f64::from(size.height) / scale,
        },
    ))
}

/// Bring a window forward, out of the Dock if it was put there.
pub fn bring(window: &WebviewWindow) {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

/// Tell a window's page that the core has something new for it, which the page then asks
/// for. The page is told nothing else this way, and nothing of what there is to know.
pub fn nudge(window: &WebviewWindow) {
    let _ = window.eval(format!("window.dispatchEvent(new Event('{TOLD}'))"));
}

/// The name of the event by which a page is told to ask again (`src/core/core.ts`).
pub const TOLD: &str = "zemp-desktop:told";

/// The app was asked for again, by a second start or from the Dock: bring it forward. The
/// window in front stays in front; with none in front the first is brought, and with none at
/// all the start window is shown.
pub fn come_forward(app: &AppHandle) {
    let windows = app.webview_windows();
    if let Some(front) = windows.values().find(|w| w.is_focused().unwrap_or(false)) {
        bring(front);
    } else if let Some(first) = windows.values().next() {
        bring(first);
    } else {
        let _ = show_start(app);
    }
}

/// The window the reader is looking at, for a message to appear on.
pub fn in_front(app: &AppHandle) -> Option<WebviewWindow> {
    app.webview_windows()
        .into_values()
        .find(|window| window.is_focused().unwrap_or(false))
}

/// A project's window is about to go, everything typed in it written. If it is the last, the
/// start window comes back, so that the app is never left with a menu bar and nothing else;
/// unless the app is quitting, when nothing comes back.
///
/// The start window is made here and is there when this returns, and only then may the
/// project's window be asked to go: made first, destroyed after, never the two in one breath.
/// The library that keeps the windows knows a Mac's window by where it lies in memory, and
/// does not forget one that has gone. A window made in the moment between another being
/// destroyed and the library hearing of it can be given that same place, and is then taken
/// for the one that went: the new window is dropped as it appears, and the app is never told
/// that the old one has gone, so its project stays open with nothing to show it. The app's
/// check of itself met this about one start in three (`docs/decisions.md`, step 4b). Called
/// away from the main thread, this waits for the main thread to make the window.
pub fn closing(app: &AppHandle, label: &str) {
    let last = app.state::<Shared>().with(|held| {
        !held.leaving.quitting() && held.desk.labels().iter().all(|open| open == label)
    });
    if last {
        let _ = show_start(app);
    }
}

/// What happens when a window is asked to close, and when it has gone.
pub fn event(window: &Window, event: &WindowEvent) {
    let label = window.label();
    let app = window.app_handle();
    let shared = app.state::<Shared>();
    if label == START && matches!(event, WindowEvent::Destroyed) {
        // The start window has gone. What it was still to begin goes with it: a form asked
        // for of a window that closed before it heard is not opened in the next one.
        shared.with(|held| held.begin = None);
    }
    if !desk::is_project(label) {
        return;
    }
    match event {
        // The reader closes a project's window. It does not close at once: what was typed in
        // it is written first, and then it closes (`leaving`).
        WindowEvent::CloseRequested { api, .. } => {
            api.prevent_close();
            leaving::begin(app, label);
        }
        // The window has gone. What reached the core after its files were written, a key
        // pressed as it went, is written first, while its project is still held. Then its
        // project is closed and its lock given up. The start window, if it is there, counts
        // the projects open at its foot, and is told to ask. Where the app is quitting and
        // this was the last project, the app goes.
        WindowEvent::Destroyed => {
            shared.saver.finish(label, &|file, over, text| {
                leaving::write(app, file, over, text)
            });
            // Its engine programs go with it: each has its input closed, finishes a keeping
            // in hand, and ends; one that lingers is ended.
            shared.engines.end_of(label);
            let quit = shared.with(|held| {
                held.desk.leave(label);
                held.notes.remove(label);
                held.leaving.gone(label);
                held.leaving.quitting() && held.desk.is_empty()
            });
            shared.saver.forget(label);
            if quit {
                app.exit(0);
            } else if let Some(start) = app.get_webview_window(START) {
                nudge(&start);
            }
        }
        _ => {}
    }
}
