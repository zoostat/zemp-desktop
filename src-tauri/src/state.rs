//! What the app holds while it runs: the open projects, the projects opened last, the notes
//! each window is still to show, what was typed and is not yet on the disk, the engine
//! programs of the windows, the windows that are closing, and the places the reader chose
//! for new projects.

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use zemp_desktop_core::check::Mode;
use zemp_desktop_core::desk::Desk;
use zemp_desktop_core::engine::{self, Engines};
use zemp_desktop_core::keeping::Saver;
use zemp_desktop_core::leaving::Leaving;
use zemp_desktop_core::making::Places;
use zemp_desktop_core::place::Rect;
use zemp_desktop_core::recent::Recents;
use zemp_desktop_core::view::{View, Views};
use zemp_desktop_core::zipped::Unpacking;

/// What changes while the app runs.
#[derive(Default)]
pub struct Held {
    /// The open projects, each with its window's label and its lock.
    pub desk: Desk,
    /// The projects opened last; set once the app knows where its settings are kept.
    pub recents: Option<Recents>,
    /// How the reader chose to see the app; set once the app knows where its settings are
    /// kept.
    pub view: Option<Views>,
    /// The notes a window is to show when it next asks, by the window's label.
    pub notes: BTreeMap<String, Vec<String>>,
    /// The choice of a folder is on the screen: a second is not put up behind it.
    pub choosing: bool,
    /// The places the reader chose for a new project while the app has run: beside the usual
    /// place, the only ones a project is made in.
    pub places: Places,
    /// What the start window is to begin when it next asks, said once: the form of a new
    /// project, asked for from the menu.
    pub begin: Option<&'static str>,
    /// The folder being made from a zip, between the first of its files and the last: one at
    /// a time, as there is one start window.
    pub unpacking: Option<Unpacking>,
    /// In a check of **Open a zip**: the zip the project's window exported, which the check
    /// opens the second time.
    pub exported: Option<PathBuf>,
    /// The windows that are closing, and whether the app is quitting.
    pub leaving: Leaving,
    /// In a check: each page a window began or finished loading, in order.
    pub loads: Vec<String>,
    /// In a check: what each window said it drew, by the window's label.
    pub drawn: BTreeMap<String, serde_json::Value>,
    /// In a check: what each project's window was made for, by the window's label: the free
    /// area of its screen as it stood then, and where the window was asked to lie in it. The
    /// free area can change a moment later, as the Dock settles around a new app.
    pub placed: BTreeMap<String, (Rect, Rect)>,
}

/// The app's state, shared by its windows.
pub struct Shared {
    /// How the app was started: as itself, or to check itself.
    pub mode: Mode,
    /// What was typed in the windows and is not yet on the disk. It is apart from the rest:
    /// a file is written while nothing else is held.
    pub saver: Arc<Saver>,
    /// The engine programs of the windows: two for each project's window, started when its
    /// page asks and ended with the window. They are apart from the rest too: a page waits
    /// here for what its program writes while everything else goes on.
    pub engines: Arc<Engines>,
    /// The thread the app was started on, which is the one its windows live on.
    pub main: std::thread::ThreadId,
    /// In a check, the file the comings and goings of the windows are noted in.
    noted: Mutex<Option<std::fs::File>>,
    held: Mutex<Held>,
}

/// Where the engine program lies: beside the app's own program, in the app as it is
/// installed and as it is built. Where the app cannot say where it lies itself, the program
/// is asked for by its name alone; if it is not found, a window says so when it starts one.
pub(crate) fn engine_program() -> PathBuf {
    match std::env::current_exe() {
        Ok(own) => engine::beside(&own),
        Err(_) => PathBuf::from(engine::PROGRAM),
    }
}

impl Shared {
    /// How the reader chose to see the app, as every window shows it.
    pub fn view(&self) -> View {
        self.with(|held| {
            held.view
                .as_ref()
                .map(|views| views.view())
                .unwrap_or_default()
        })
    }

    /// What the app holds as it starts. Called on the thread the app is started on.
    pub fn new(mode: Mode) -> Shared {
        // A check that cannot keep its notes goes on without them.
        let noted = match &mode {
            Mode::Check(check) => std::fs::File::create(check.noted()).ok(),
            Mode::App => None,
        };
        Shared {
            mode,
            main: std::thread::current().id(),
            noted: Mutex::new(noted),
            saver: Arc::new(Saver::default()),
            engines: Arc::new(Engines::new(engine_program())),
            held: Mutex::new(Held::default()),
        }
    }

    /// Read or change what is held. The work given must be short and must ask nothing of a
    /// window: a window answers on the main thread, which may itself be waiting here.
    pub fn with<T>(&self, work: impl FnOnce(&mut Held) -> T) -> T {
        let mut held = self
            .held
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        work(&mut held)
    }

    /// Whether the app was started to check itself.
    pub fn checking(&self) -> bool {
        matches!(self.mode, Mode::Check(_))
    }

    /// In a check, note what a window did, with the time to the thousandth of a second
    /// since 1970: written to the disk at once, each note a line, so that the notes of an app
    /// the Mac ended say what its windows were doing when it did. The Mac's own report of
    /// such an end gives the time, and the two are read side by side. The app as a reader
    /// has it notes nothing.
    pub fn trace(&self, what: &str) {
        use std::io::Write;
        let mut noted = self
            .noted
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some(file) = noted.as_mut() {
            let now = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default();
            let _ = writeln!(file, "{}.{:03} {what}", now.as_secs(), now.subsec_millis());
        }
    }

    /// Leave a note for a window, shown when it next asks.
    pub fn note(&self, label: &str, note: String) {
        self.with(|held| held.notes.entry(label.to_string()).or_default().push(note));
    }

    /// The notes left for a window, taken: each is shown once.
    pub fn notes(&self, label: &str) -> Vec<String> {
        self.with(|held| held.notes.remove(label).unwrap_or_default())
    }
}
