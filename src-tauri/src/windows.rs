//! The windows: the start window, and one for each open project.
//!
//! Every window is made in one way (`make`): on the main thread, and never while another
//! window is going. And every window goes in one way (`let_go`): off the screen at once, and
//! destroyed a moment later. All three are rules learnt from faults (`docs/decisions.md`,
//! steps 4b and 4g).

use std::sync::mpsc;
use std::sync::Arc;
use std::time::{Duration, Instant};

use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window, WindowEvent,
};
use zemp_desktop_core::desk::{self, START};
use zemp_desktop_core::place::{self, Rect, Size};
use zemp_desktop_core::reach::{self, Place};
use zemp_desktop_core::view::Theme;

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
                window.state::<Shared>().trace(&noted);
                window.state::<Shared>().with(|held| held.loads.push(noted));
            }
        })
}

/// How long a window that is going is waited for before another is made all the same. A
/// window goes in a moment; one that has not been heard of after this long is not coming to
/// be heard of, and the reader is not left without the window they asked for.
const GOING_MOST: Duration = Duration::from_secs(10);

/// Make a window, or find it: `build` is run on the main thread, at a moment when no window
/// is going, and what it gives is given back. Called away from the main thread, this waits
/// for that moment. It is the only way a window of the app is made.
///
/// *On the main thread.* The library makes a window where it is asked to, tells the Mac, and
/// only then writes the window in its own list. Asked away from the main thread, the Mac can
/// have the window's page loaded and asking its first question before the library has
/// written the window down: the question is refused (`failed to acquire webview reference`),
/// the page is never told it loaded, and the window stays without its project. Made on the
/// main thread, the window is written down before the Mac can bring anything of its page,
/// for that comes on the main thread too.
///
/// *Never while a window is going.* The library knows a Mac's window by where it lies in
/// memory, and does not forget one that has gone. A window made in the moment between
/// another being destroyed and the library hearing of it can be given that same place, and
/// is then taken for the one that went: the new window is dropped as it appears, and the app
/// is never told that the old one has gone. So a window is marked as going before it is
/// asked to go (`Leaving::goes`), the mark is taken off when the library says it has gone,
/// and `build` is run only where no window bears the mark: looked at on the main thread,
/// where the library's news arrives, so that nothing changes between the look and the making.
fn make<F>(app: &AppHandle, build: F) -> tauri::Result<WebviewWindow>
where
    F: Fn(&AppHandle) -> tauri::Result<WebviewWindow> + Send + Sync + 'static,
{
    let shared = app.state::<Shared>();
    if std::thread::current().id() == shared.main {
        // Here the news that a window has gone cannot come while this waits for it. The app
        // makes a window on the main thread only as it starts, when none can be going.
        if !shared.with(|held| held.leaving.none_going()) {
            return Err(tauri::Error::Io(std::io::Error::other(
                "a window was asked for on the main thread while another was going",
            )));
        }
        return noting(app, build(app));
    }
    let build = Arc::new(build);
    let began = Instant::now();
    loop {
        let regardless = began.elapsed() > GOING_MOST;
        if regardless {
            let going = shared.with(|held| held.leaving.going());
            eprintln!("Zemp Desktop: a window is made though {going:?} was not heard to have gone");
        } else if !shared.with(|held| held.leaving.none_going()) {
            std::thread::sleep(Duration::from_millis(5));
            continue;
        }
        let (tell, told) = mpsc::channel();
        let (maker, build) = (app.clone(), Arc::clone(&build));
        app.run_on_main_thread(move || {
            let free = regardless
                || maker
                    .state::<Shared>()
                    .with(|held| held.leaving.none_going());
            let _ = tell.send(free.then(|| noting(&maker, build(&maker))));
        })?;
        match told.recv() {
            Ok(Some(made)) => return made,
            // A window began to go between the look from here and the look on the main thread.
            Ok(None) => continue,
            // The main thread let the work go undone: the app is ending.
            Err(_) => return Err(tauri::Error::Io(std::io::Error::other("the app is ending"))),
        }
    }
}

/// How long a window is left off the screen before it is destroyed: long enough for its page
/// to have stopped drawing and for what it had still sent to have arrived.
const QUIET: Duration = Duration::from_millis(300);

/// Let a window go: off the screen at once, and destroyed a moment later. It is the only way
/// a window of the app goes, and a window goes this way once.
///
/// The Mac's web view can end the whole app where a window is destroyed while its page is
/// still drawing: the page's last pictures, and the screen's call to draw the next, arrive
/// for a page that is no longer there (step 4g; 7 of 1,000 starts of the check of the
/// windows ended so on GitHub's Macs, each within a tenth of a second of a window being
/// destroyed). A page whose window is off the screen stops drawing. So the window is hidden,
/// which the reader sees as its closing, and destroyed once its page has been quiet for a
/// moment. Until it has gone it is marked as going: no window is made (`make`), it is not
/// brought forward (`come_forward`), and its project is not opened again (`settled`).
///
/// A project's page is also waiting, always, for what its two engine programs write. Hiding
/// alone left 2 of the next 1,000 starts ended: the programs were ended as the window was
/// destroyed, so the page was answered, and drew what it heard, in the moment it was taken
/// down. So the window's programs are ended here, as it leaves the screen: its page hears
/// of it and is quiet again before it is destroyed, and is given no new program while it is
/// going (`commands::engine_start`).
pub fn let_go(app: &AppHandle, window: &WebviewWindow) {
    let shared = app.state::<Shared>();
    let label = window.label().to_string();
    if !shared.with(|held| held.leaving.goes(&label)) {
        return;
    }
    shared.trace(&format!("{label}: let go"));
    let (hider, hidden) = (app.clone(), window.clone());
    // Hidden on the main thread, and the moment counted from there: asked from elsewhere,
    // the window is hidden when the main thread comes to it, which may be later than now.
    let asked = app.run_on_main_thread(move || {
        let _ = hidden.hide();
        hider
            .state::<Shared>()
            .trace(&format!("{}: off the screen", hidden.label()));
        std::thread::spawn(move || {
            hider.state::<Shared>().engines.end_of(hidden.label());
            std::thread::sleep(QUIET);
            if hidden.destroy().is_err() {
                stay(&hider, &hidden);
            }
        });
    });
    if asked.is_err() {
        stay(app, window);
    }
}

/// A window could not be made to go: it is on the screen again, and may be asked again.
fn stay(app: &AppHandle, window: &WebviewWindow) {
    app.state::<Shared>()
        .with(|held| held.leaving.stays(window.label()));
    let _ = window.show();
}

/// Wait until no window is going, away from the main thread: before a folder is opened, so
/// that a project whose window is going is opened anew once that window has gone, and its
/// going window is not brought forward to go a moment later. Not for longer than `make`
/// waits.
pub fn settled(app: &AppHandle) {
    let shared = app.state::<Shared>();
    let began = Instant::now();
    while began.elapsed() < GOING_MOST && !shared.with(|held| held.leaving.none_going()) {
        std::thread::sleep(Duration::from_millis(5));
    }
}

/// A check notes each window as it is made or found, or why it was not.
fn noting(app: &AppHandle, made: tauri::Result<WebviewWindow>) -> tauri::Result<WebviewWindow> {
    let shared = app.state::<Shared>();
    match &made {
        Ok(window) => shared.trace(&format!("{}: made or found", window.label())),
        Err(why) => shared.trace(&format!("a window was not made: {why}")),
    }
    made
}

/// Show the start window: bring it forward if it is open, and make it otherwise. Called away
/// from the main thread, or as the app starts; from the main thread it is `start_soon`.
pub fn show_start(app: &AppHandle) -> tauri::Result<()> {
    make(app, |app| {
        // Looked for where it is made: a start window that is going is not brought forward
        // to go a moment later, since nothing is looked for while a window is going.
        if let Some(window) = app.get_webview_window(START) {
            bring(&window);
            return Ok(window);
        }
        builder(app, START, APP)
            .inner_size(960.0, 640.0)
            .min_inner_size(720.0, 480.0)
            .center()
            .build()
    })?;
    Ok(())
}

/// Show the start window soon, and tell it to ask what there is for it: from the main
/// thread, which cannot wait for a window that is going. A start window that could not be
/// shown is said so where a fault is looked for, and never passed over.
pub fn start_soon(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || match show_start(&app) {
        Ok(()) => {
            if let Some(start) = app.get_webview_window(START) {
                nudge(&start);
            }
        }
        Err(why) => eprintln!("Zemp Desktop: the start window could not be shown: {why}"),
    });
}

/// Show the start window, or bring it forward, and ask it to begin something: the form of a
/// new project, or the choice of a zip. It learns what when it next asks what it is.
pub fn show_start_to(app: &AppHandle, begin: &'static str) {
    app.state::<Shared>().with(|held| held.begin = Some(begin));
    start_soon(app);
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
    let (label, name, from) = (label.to_string(), name.to_string(), from.cloned());
    make(app, move |app| {
        let window = builder(app, &label, &name).min_inner_size(PROJECT.least.0, PROJECT.least.1);
        match placed(app, from.as_ref()) {
            Some((area, at)) => {
                // A check holds the window to what it was made for (`checking::placed`).
                let shared = app.state::<Shared>();
                if shared.checking() {
                    shared.with(|held| held.placed.insert(label.clone(), (area, at)));
                }
                window.inner_size(at.width, at.height).position(at.x, at.y)
            }
            // The screen could not be asked about: the Mac places the window itself.
            None => window.inner_size(PROJECT.wanted.0, PROJECT.wanted.1),
        }
        .build()
    })
}

/// Where the next project's window goes: a step from the project's window in front or, with
/// none in front, from the one made last; on that window's screen, or the screen of the
/// window that asked, or the main one. With it, the free area of that screen as it stands.
fn placed(app: &AppHandle, from: Option<&WebviewWindow>) -> Option<(Rect, Rect)> {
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
    Some((area, place::place(area, PROJECT, from, &others)))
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

/// Tell every window's page to ask again: something changed that is the whole app's. A
/// window that is going is left in peace (`let_go`).
pub fn nudge_all(app: &AppHandle) {
    let shared = app.state::<Shared>();
    for (label, window) in app.webview_windows() {
        if !shared.with(|held| held.leaving.is_going(&label)) {
            nudge(&window);
        }
    }
}

/// The Mac's own parts of every window in the reader's theme: the title bar, the sheets and
/// the system's dialogs. On the Mac a theme is the whole app's, so one call dresses every
/// window there is and every one made later; "as the computer" gives the app back to the
/// computer's own setting, which it then follows as that changes. The page's own colours
/// follow the same choice (`src/shell/view.svelte.ts`), and a page not yet drawn takes its
/// first colour from here too (`index.html`), so a dark window is never white first.
pub fn dress(app: &AppHandle, theme: Theme) {
    app.set_theme(match theme {
        Theme::Computer => None,
        Theme::Light => Some(tauri::Theme::Light),
        Theme::Dark => Some(tauri::Theme::Dark),
    });
}

/// The name of the event by which a page is told to ask again (`src/core/core.ts`).
pub const TOLD: &str = "zemp-desktop:told";

/// The name of the event by which a project's page is asked to open Help (`src/core/core.ts`).
pub const HELPED: &str = "zemp-desktop:help";

/// The name of the event by which a project's page is asked to open the box of a method, with
/// its code (`src/core/core.ts`).
pub const BOXED: &str = "zemp-desktop:box";

/// Open Help in the project's window in front or, with none in front, in the one made last,
/// brought forward. `false` where no project is open, or the last is going: Help is a tab of a
/// project's window, its pages those of the engine the window carries.
pub fn help(app: &AppHandle) -> bool {
    tell_front(app, &format!("new Event('{HELPED}')"))
}

/// Open the box of a method in the project's window in front, found as Help's is; `false`
/// where no project is open. `code` is one the menu's own list holds.
pub fn open_box(app: &AppHandle, code: &str) -> bool {
    tell_front(
        app,
        &format!("new CustomEvent('{BOXED}', {{ detail: '{code}' }})"),
    )
}

/// Bring forward the project's window in front or, with none in front, the one made last, and
/// give its page an event; `false` where no project is open, or the last is going.
fn tell_front(app: &AppHandle, event: &str) -> bool {
    let going = app.state::<Shared>().with(|held| held.leaving.going());
    let open = app
        .webview_windows()
        .into_iter()
        .filter(|(label, _)| !going.contains(label))
        .filter_map(|(label, window)| Some((desk::made_at(&label)?, window)));
    let Some((_, window)) =
        open.max_by_key(|(made, window)| (window.is_focused().unwrap_or(false), *made))
    else {
        return false;
    };
    bring(&window);
    let _ = window.eval(format!("window.dispatchEvent({event})"));
    true
}

/// The app was asked for again, by a second start or from the Dock: bring it forward. The
/// window in front stays in front; with none in front the first is brought, and with none at
/// all the start window is shown. A window that is going is none of these: it is off the
/// screen, and is not brought back to go a moment later.
pub fn come_forward(app: &AppHandle) {
    let going = app.state::<Shared>().with(|held| held.leaving.going());
    let mut windows = app.webview_windows();
    windows.retain(|label, _| !going.contains(label));
    if let Some(front) = windows.values().find(|w| w.is_focused().unwrap_or(false)) {
        bring(front);
    } else if let Some(first) = windows.values().next() {
        bring(first);
    } else {
        start_soon(app);
    }
}

/// The window the reader is looking at, for a message to appear on.
pub fn in_front(app: &AppHandle) -> Option<WebviewWindow> {
    app.webview_windows()
        .into_values()
        .find(|window| window.is_focused().unwrap_or(false))
}

/// A project's window is about to go, everything typed in it written. If no other project's
/// window is to stay, the start window comes back, so that the app is never left with a menu
/// bar and nothing else; unless the app is quitting, when nothing comes back. Of windows
/// closed in one breath, the one that comes here last brings it back (`Leaving::settled`).
///
/// The start window is made here and is there when this returns, and only then may the
/// project's window be asked to go: made first, taken off the screen after. Called away from the main
/// thread, this waits for the main thread to make the window, and for any window that is
/// going to have gone (`make`).
pub fn closing(app: &AppHandle, label: &str) {
    let last = app.state::<Shared>().with(|held| {
        let open = held.desk.labels();
        held.leaving.settled(label, &open)
    });
    if last {
        if let Err(why) = show_start(app) {
            eprintln!("Zemp Desktop: the start window could not be shown: {why}");
        }
    }
}

/// What happens when a window is asked to close, and when it has gone.
pub fn event(window: &Window, event: &WindowEvent) {
    let label = window.label();
    let app = window.app_handle();
    let shared = app.state::<Shared>();
    match event {
        WindowEvent::CloseRequested { .. } => shared.trace(&format!("{label}: asked to close")),
        WindowEvent::Destroyed => shared.trace(&format!("{label}: gone")),
        WindowEvent::Focused(front) => shared.trace(&format!("{label}: in front {front}")),
        _ => {}
    }
    if label == START {
        match event {
            // The start window is asked to close, by the reader or by a check, and nothing
            // keeps it: it goes as every window does, and not at once (`let_go`).
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                if let Some(start) = app.get_webview_window(START) {
                    let_go(app, &start);
                }
            }
            // The start window has gone. What it was still to begin goes with it: a form
            // asked for of a window that closed before it heard is not opened in the next.
            WindowEvent::Destroyed => shared.with(|held| {
                held.begin = None;
                held.leaving.gone(START);
            }),
            _ => {}
        }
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
            // Its engine programs went as it left the screen (`let_go`): each had its input
            // closed, finished a keeping in hand, and ended; one that lingered was ended.
            // Should it have any still, they go now.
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
