//! The windows that are closing, and the app when it quits (release 0.1, step 4b).
//!
//! A project's window does not close the moment it is asked to. Its page is first asked for
//! whatever was typed that the core does not yet hold; when the page has given it, or has
//! been given long enough to, the window's files are written, and then the window closes. If
//! a file could not be written the reader is asked, and the window may stay after all. To
//! quit is to close every project's window in this way, and then to go; a window that stays
//! ends the quitting.
//!
//! Two more things are kept here, of every window and not of a project's alone (step 4g).
//! Which windows are going: asked to go, and not yet known to have gone. No window is made
//! while one is going (`none_going`), for the library that keeps the windows can take a
//! window made in that moment for the one that went. And whether the start window is to come
//! back as a project's window goes: it is, where every other project's window is going too,
//! so that windows closed in one breath leave the start window and not an app with no window.
//!
//! This is the order of it, kept apart from the windows themselves: each step is taken once,
//! whoever asks for it and however often.

use std::collections::{BTreeMap, BTreeSet};

/// How far a closing window has got.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Stage {
    /// Its page was asked for what it holds; the number tells this asking from an earlier.
    Asked(u64),
    /// Its files are being written, or the reader is being asked about them.
    Settling,
    /// Its files are written and it is to go: nothing can keep it now but the Mac.
    Settled,
}

/// The windows that are closing, by their labels, and whether the app is quitting.
#[derive(Debug, Default)]
pub struct Leaving {
    stages: BTreeMap<String, Stage>,
    /// The windows asked to go and not yet known to have gone: the start window among them.
    going: BTreeSet<String>,
    asked: u64,
    quitting: bool,
}

impl Leaving {
    /// A window is asked to close. Where it is not closing already, its page is to be asked
    /// for what it holds, and the number of this asking is given; where it is, nothing.
    pub fn begin(&mut self, window: &str) -> Option<u64> {
        if self.stages.contains_key(window) {
            return None;
        }
        self.asked += 1;
        self.stages
            .insert(window.to_string(), Stage::Asked(self.asked));
        Some(self.asked)
    }

    /// A window's page has given what it holds; or, with `late` the number of an asking, the
    /// page was given long enough to answer that asking. Whether the window's files are now
    /// to be written: so once only, and for a late answer only where it is the same asking
    /// that still waits.
    pub fn given(&mut self, window: &str, late: Option<u64>) -> bool {
        match (self.stages.get(window), late) {
            (Some(Stage::Asked(_)), None) => {}
            (Some(Stage::Asked(asked)), Some(late)) if *asked == late => {}
            _ => return false,
        }
        self.stages.insert(window.to_string(), Stage::Settling);
        true
    }

    /// A window's files are written, or the reader chose to lose what could not be: it is to
    /// go. Whether the start window is to come back first, `open` being the windows that hold
    /// a project: it is where the app is not quitting and no other project's window is to
    /// stay, each being as far as this one or gone. Of windows closed in one breath, then,
    /// the one that comes here last brings the start window back, and one does.
    pub fn settled(&mut self, window: &str, open: &[String]) -> bool {
        self.stages.insert(window.to_string(), Stage::Settled);
        !self.quitting
            && open
                .iter()
                .all(|other| self.stages.get(other) == Some(&Stage::Settled))
    }

    /// A window is asked to go, now: a project's, or the start window. Until it is known to
    /// have gone, no window is made, and it is not brought forward. Whether it was not going
    /// already: a window is taken off the screen and destroyed once, however often it is
    /// asked to go.
    pub fn goes(&mut self, window: &str) -> bool {
        self.going.insert(window.to_string())
    }

    /// Whether this window is going: off the screen already, and soon destroyed.
    pub fn is_going(&self, window: &str) -> bool {
        self.going.contains(window)
    }

    /// Whether no window is going, so that one may be made.
    pub fn none_going(&self) -> bool {
        self.going.is_empty()
    }

    /// The windows that are going, for a message about one that never went.
    pub fn going(&self) -> Vec<String> {
        self.going.iter().cloned().collect()
    }

    /// The reader chose that the window stay open, or it could not be made to go. It may be
    /// asked to close again, and the app is no longer quitting.
    pub fn stays(&mut self, window: &str) {
        self.stages.remove(window);
        self.going.remove(window);
        self.quitting = false;
    }

    /// The window has gone.
    pub fn gone(&mut self, window: &str) {
        self.stages.remove(window);
        self.going.remove(window);
    }

    /// The app is to quit, once every project's window has closed.
    pub fn quit(&mut self) {
        self.quitting = true;
    }

    /// Whether the app is quitting.
    pub fn quitting(&self) -> bool {
        self.quitting
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_window_is_asked_once_and_its_files_are_written_once() {
        let mut leaving = Leaving::default();
        let asked = leaving.begin("project-1");
        assert!(asked.is_some());
        // Asked again before it has gone (the close button pressed twice): nothing more.
        assert_eq!(leaving.begin("project-1"), None);
        // Its page answers: the files are written. The time given to answer runs out after
        // that, and does nothing.
        assert!(leaving.given("project-1", None));
        assert!(!leaving.given("project-1", asked));
        assert!(!leaving.given("project-1", None));
        assert_eq!(leaving.begin("project-1"), None);
        leaving.gone("project-1");
        assert!(!leaving.given("project-1", None));
    }

    #[test]
    fn a_page_that_does_not_answer_is_not_waited_for_beyond_its_time() {
        let mut leaving = Leaving::default();
        let asked = leaving.begin("project-1");
        assert!(leaving.given("project-1", asked));
        // The page answers after all: too late to count twice.
        assert!(!leaving.given("project-1", None));
    }

    #[test]
    fn a_page_cannot_close_a_window_that_was_not_asked_to_close() {
        let mut leaving = Leaving::default();
        assert!(!leaving.given("project-1", None));
        assert!(!leaving.given("project-1", Some(1)));
    }

    #[test]
    fn a_window_that_stays_may_be_asked_again_and_an_old_asking_does_not_count_for_the_new() {
        let mut leaving = Leaving::default();
        let first = leaving.begin("project-1");
        assert!(leaving.given("project-1", None));
        // A file could not be written, and the reader chose Cancel.
        leaving.stays("project-1");
        let second = leaving.begin("project-1");
        assert!(second.is_some());
        assert_ne!(first, second);
        // The time given to the first asking runs out now: the second still waits for its page.
        assert!(!leaving.given("project-1", first));
        assert!(leaving.given("project-1", second));
    }

    #[test]
    fn quitting_ends_where_a_window_stays() {
        let mut leaving = Leaving::default();
        assert!(!leaving.quitting());
        leaving.quit();
        leaving.begin("project-1");
        leaving.begin("project-2");
        assert!(leaving.given("project-1", None));
        leaving.gone("project-1");
        assert!(leaving.quitting());
        assert!(leaving.given("project-2", None));
        leaving.stays("project-2");
        assert!(!leaving.quitting());
        // Each window is its own: one that has gone does not hold another back.
        assert!(leaving.begin("project-2").is_some());
    }

    fn open(labels: &[&str]) -> Vec<String> {
        labels.iter().map(|label| label.to_string()).collect()
    }

    #[test]
    fn the_start_window_comes_back_as_the_last_project_goes() {
        let mut leaving = Leaving::default();
        // The only project open.
        leaving.begin("project-1");
        assert!(leaving.given("project-1", None));
        assert!(leaving.settled("project-1", &open(&["project-1"])));
        // One of two: the other stays, and so nothing comes back.
        let mut leaving = Leaving::default();
        leaving.begin("project-1");
        assert!(leaving.given("project-1", None));
        assert!(!leaving.settled("project-1", &open(&["project-1", "project-2"])));
        leaving.goes("project-1");
        leaving.gone("project-1");
        // Then the other, alone by now.
        leaving.begin("project-2");
        assert!(leaving.given("project-2", None));
        assert!(leaving.settled("project-2", &open(&["project-2"])));
    }

    #[test]
    fn windows_closed_in_one_breath_bring_the_start_window_back_once() {
        let both = open(&["project-1", "project-2", "project-3"]);
        let mut leaving = Leaving::default();
        for window in &both {
            leaving.begin(window);
        }
        for window in &both {
            assert!(leaving.given(window, None));
        }
        // None has gone yet, and each is still on the desk as the next is settled: the first
        // two see a window that is not as far, and the last sees none.
        assert!(!leaving.settled("project-2", &both));
        assert!(!leaving.settled("project-1", &both));
        assert!(leaving.settled("project-3", &both));
        // A window that is only asked, or whose files are being written, is to stay as far
        // as anyone knows: the reader may yet keep it.
        let mut leaving = Leaving::default();
        leaving.begin("project-1");
        leaving.begin("project-2");
        assert!(leaving.given("project-1", None));
        assert!(!leaving.settled("project-1", &open(&["project-1", "project-2"])));
        assert!(leaving.given("project-2", None));
        leaving.stays("project-2");
        // It stayed, and is asked again later: it is the last now, the first having gone.
        leaving.gone("project-1");
        leaving.begin("project-2");
        assert!(leaving.given("project-2", None));
        assert!(leaving.settled("project-2", &open(&["project-2"])));
    }

    #[test]
    fn nothing_comes_back_as_the_app_quits() {
        let mut leaving = Leaving::default();
        leaving.quit();
        leaving.begin("project-1");
        assert!(leaving.given("project-1", None));
        assert!(!leaving.settled("project-1", &open(&["project-1"])));
    }

    #[test]
    fn no_window_is_made_while_one_is_going() {
        let mut leaving = Leaving::default();
        assert!(leaving.none_going());
        // The start window goes as a project opens, and a project's window as it closes.
        // A window asked to go twice goes once: the second asking says it is going already.
        assert!(leaving.goes("start"));
        assert!(leaving.goes("project-1"));
        assert!(!leaving.goes("project-1"));
        assert!(!leaving.none_going());
        assert_eq!(leaving.going(), ["project-1", "start"]);
        assert!(leaving.is_going("start") && leaving.is_going("project-1"));
        assert!(!leaving.is_going("project-2"));
        leaving.gone("start");
        assert!(!leaving.none_going());
        assert!(!leaving.is_going("start"));
        leaving.gone("project-1");
        assert!(leaving.none_going());
        // A window that could not be made to go is not waited for, and may be asked again.
        assert!(leaving.goes("project-2"));
        leaving.stays("project-2");
        assert!(leaving.none_going());
        assert!(leaving.goes("project-2"));
        leaving.gone("project-2");
        // News of a window that was never asked to go changes nothing.
        leaving.gone("project-9");
        assert!(leaving.none_going());
    }
}
