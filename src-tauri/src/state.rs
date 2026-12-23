//! What the app holds while it runs: the open projects, the projects opened last, and the
//! notes each window is still to show.

use std::collections::BTreeMap;
use std::sync::Mutex;

use zemp_desktop_core::check::Mode;
use zemp_desktop_core::desk::Desk;
use zemp_desktop_core::recent::Recents;

/// What changes while the app runs.
#[derive(Default)]
pub struct Held {
    /// The open projects, each with its window's label and its lock.
    pub desk: Desk,
    /// The projects opened last; set once the app knows where its settings are kept.
    pub recents: Option<Recents>,
    /// The notes a window is to show when it next asks, by the window's label.
    pub notes: BTreeMap<String, Vec<String>>,
    /// The last project's window is closing and the start window is on its way back: the app
    /// is not to quit in the moment between the two.
    pub start_due: bool,
    /// The choice of a folder is on the screen: a second is not put up behind it.
    pub choosing: bool,
    /// In a check: each page a window began or finished loading, in order.
    pub loads: Vec<String>,
    /// In a check: what each window said it drew, by the window's label.
    pub drawn: BTreeMap<String, serde_json::Value>,
}

/// The app's state, shared by its windows.
pub struct Shared {
    /// How the app was started: as itself, or to check itself.
    pub mode: Mode,
    held: Mutex<Held>,
}

impl Shared {
    pub fn new(mode: Mode) -> Shared {
        Shared {
            mode,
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

    /// Leave a note for a window, shown when it next asks.
    pub fn note(&self, label: &str, note: String) {
        self.with(|held| held.notes.entry(label.to_string()).or_default().push(note));
    }

    /// The notes left for a window, taken: each is shown once.
    pub fn notes(&self, label: &str) -> Vec<String> {
        self.with(|held| held.notes.remove(label).unwrap_or_default())
    }
}
