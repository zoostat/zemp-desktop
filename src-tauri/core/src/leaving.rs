//! The windows that are closing, and the app when it quits (release 0.1, step 4b).
//!
//! A project's window does not close the moment it is asked to. Its page is first asked for
//! whatever was typed that the core does not yet hold; when the page has given it, or has
//! been given long enough to, the window's files are written, and then the window closes. If
//! a file could not be written the reader is asked, and the window may stay after all. To
//! quit is to close every project's window in this way, and then to go; a window that stays
//! ends the quitting.
//!
//! This is the order of it, kept apart from the windows themselves: each step is taken once,
//! whoever asks for it and however often.

use std::collections::BTreeMap;

/// How far a closing window has got.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Stage {
    /// Its page was asked for what it holds; the number tells this asking from an earlier.
    Asked(u64),
    /// Its files are being written, or the reader is being asked about them.
    Settling,
}

/// The windows that are closing, by their labels, and whether the app is quitting.
#[derive(Debug, Default)]
pub struct Leaving {
    stages: BTreeMap<String, Stage>,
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

    /// The reader chose that the window stay open. It may be asked to close again, and the
    /// app is no longer quitting.
    pub fn stays(&mut self, window: &str) {
        self.stages.remove(window);
        self.quitting = false;
    }

    /// The window has gone.
    pub fn gone(&mut self, window: &str) {
        self.stages.remove(window);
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
}
