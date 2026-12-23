//! The projects opened last, as the start window lists them.
//!
//! They are kept in the app's own settings, never in a project: one small file, read when the
//! app starts and written whole each time a project is opened. A file that is missing or
//! damaged is an empty list, since nothing in it is worth stopping the app for.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

/// How many are kept: the list is for the projects one is working on, not a record.
pub const KEPT: usize = 12;

/// The file, in the app's own folder of settings.
pub const FILE: &str = "recent.json";

/// The form of the file. A later form is read by a later app; this one reads its own.
const FORM: u32 = 1;

/// A project that was opened, and when it last was.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Recent {
    /// Where the project lies, by its true path.
    pub folder: String,
    /// When it was last opened, in milliseconds since the start of 1970.
    pub opened: u64,
}

#[derive(Serialize, Deserialize)]
struct Kept {
    form: u32,
    projects: Vec<Recent>,
}

/// The list and the file it is kept in.
#[derive(Debug)]
pub struct Recents {
    file: PathBuf,
    list: Vec<Recent>,
}

impl Recents {
    /// The list kept in `folder`, the app's folder of settings; empty where none is kept yet
    /// or the file cannot be read as one.
    pub fn read(folder: &Path) -> Recents {
        let file = folder.join(FILE);
        let list = std::fs::read_to_string(&file)
            .ok()
            .and_then(|text| serde_json::from_str::<Kept>(&text).ok())
            .filter(|kept| kept.form == FORM)
            .map(|kept| tidied(kept.projects))
            .unwrap_or_default();
        Recents { file, list }
    }

    /// The projects, the one opened last first.
    pub fn list(&self) -> &[Recent] {
        &self.list
    }

    /// A project was opened at `at`: it goes to the top, and the list is written.
    pub fn opened(&mut self, folder: &Path, at: u64) -> std::io::Result<()> {
        let Some(folder) = folder.to_str() else {
            // A path that is not text cannot be kept in the file; the project opens all the same.
            return Ok(());
        };
        self.list.retain(|recent| recent.folder != folder);
        self.list.insert(
            0,
            Recent {
                folder: folder.to_string(),
                opened: at,
            },
        );
        self.list.truncate(KEPT);
        self.write()
    }

    /// A folder is taken out of the list, and the list is written. A folder that is not in
    /// the list changes nothing, and nothing is written.
    pub fn forget(&mut self, folder: &Path) -> std::io::Result<()> {
        let before = self.list.len();
        self.list
            .retain(|recent| Path::new(&recent.folder) != folder);
        if self.list.len() == before {
            return Ok(());
        }
        self.write()
    }

    /// The file written whole or not at all: beside itself first, then put in its place.
    fn write(&self) -> std::io::Result<()> {
        let kept = Kept {
            form: FORM,
            projects: self.list.clone(),
        };
        let text = serde_json::to_string_pretty(&kept).map_err(std::io::Error::other)?;
        if let Some(folder) = self.file.parent() {
            std::fs::create_dir_all(folder)?;
        }
        let beside = self.file.with_extension("json.new");
        std::fs::write(&beside, text + "\n")?;
        std::fs::rename(&beside, &self.file)
    }
}

/// A list as it is kept: the newest first, each folder once, no more than are kept.
fn tidied(mut projects: Vec<Recent>) -> Vec<Recent> {
    projects.sort_by_key(|recent| std::cmp::Reverse(recent.opened));
    let mut seen = std::collections::BTreeSet::new();
    projects.retain(|recent| seen.insert(recent.folder.clone()));
    projects.truncate(KEPT);
    projects
}

/// Now, in milliseconds since the start of 1970.
pub fn now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|since| since.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folders(recents: &Recents) -> Vec<&str> {
        recents.list().iter().map(|r| r.folder.as_str()).collect()
    }

    #[test]
    fn nothing_is_kept_until_a_project_is_opened() {
        let dir = tempfile::tempdir().unwrap();
        let recents = Recents::read(dir.path());
        assert!(recents.list().is_empty());
        assert!(!dir.path().join(FILE).exists());
    }

    #[test]
    fn the_one_opened_last_is_first_and_each_project_is_listed_once() {
        let dir = tempfile::tempdir().unwrap();
        let mut recents = Recents::read(dir.path());
        recents.opened(Path::new("/p/wages"), 1_000).unwrap();
        recents.opened(Path::new("/p/staff"), 2_000).unwrap();
        recents.opened(Path::new("/p/wages"), 3_000).unwrap();
        assert_eq!(folders(&recents), vec!["/p/wages", "/p/staff"]);
        assert_eq!(recents.list()[0].opened, 3_000);
        // Read again, as the app does when it next starts.
        let again = Recents::read(dir.path());
        assert_eq!(again.list(), recents.list());
    }

    #[test]
    fn a_folder_taken_out_of_the_list_is_gone_from_the_file_too_and_the_others_stay() {
        let settings = tempfile::tempdir().unwrap();
        let mut recents = Recents::read(settings.path());
        recents.opened(Path::new("/p/wages"), 1_000).unwrap();
        recents.opened(Path::new("/p/prices"), 2_000).unwrap();
        recents.opened(Path::new("/p/trade"), 3_000).unwrap();

        recents.forget(Path::new("/p/prices")).unwrap();
        assert_eq!(folders(&recents), vec!["/p/trade", "/p/wages"]);
        assert_eq!(
            folders(&Recents::read(settings.path())),
            vec!["/p/trade", "/p/wages"]
        );

        // A folder that is not in the list changes nothing, and the file is not written again.
        let file = settings.path().join(FILE);
        std::fs::remove_file(&file).unwrap();
        recents.forget(Path::new("/p/never-opened")).unwrap();
        assert_eq!(folders(&recents), vec!["/p/trade", "/p/wages"]);
        assert!(!file.exists());
    }

    #[test]
    fn no_more_than_a_dozen_are_kept() {
        let dir = tempfile::tempdir().unwrap();
        let mut recents = Recents::read(dir.path());
        for n in 0..20u64 {
            recents
                .opened(Path::new(&format!("/p/project-{n}")), 1_000 + n)
                .unwrap();
        }
        assert_eq!(recents.list().len(), KEPT);
        assert_eq!(recents.list()[0].folder, "/p/project-19");
        assert_eq!(recents.list()[KEPT - 1].folder, "/p/project-8");
        assert_eq!(Recents::read(dir.path()).list().len(), KEPT);
    }

    #[test]
    fn the_file_is_plain_to_read_and_is_made_with_its_folder() {
        let dir = tempfile::tempdir().unwrap();
        let settings = dir.path().join("not-made-yet");
        let mut recents = Recents::read(&settings);
        recents
            .opened(Path::new("/p/wages"), 1_798_000_000_000)
            .unwrap();
        assert_eq!(
            std::fs::read_to_string(settings.join(FILE)).unwrap(),
            "{\n  \"form\": 1,\n  \"projects\": [\n    {\n      \"folder\": \"/p/wages\",\n      \"opened\": 1798000000000\n    }\n  ]\n}\n"
        );
        // Nothing is left beside it.
        assert_eq!(std::fs::read_dir(&settings).unwrap().count(), 1);
    }

    #[test]
    fn a_file_that_is_damaged_or_of_another_form_is_an_empty_list_and_is_written_anew() {
        let dir = tempfile::tempdir().unwrap();
        for damaged in [
            "",
            "{",
            "[]",
            "{\"form\": 2, \"projects\": []}",
            "{\"form\": 1, \"projects\": [{\"folder\": 3}]}",
        ] {
            std::fs::write(dir.path().join(FILE), damaged).unwrap();
            assert!(Recents::read(dir.path()).list().is_empty(), "{damaged}");
        }
        let mut recents = Recents::read(dir.path());
        recents.opened(Path::new("/p/wages"), 1_000).unwrap();
        assert_eq!(folders(&Recents::read(dir.path())), vec!["/p/wages"]);
    }

    #[test]
    fn a_list_written_by_hand_out_of_order_is_put_in_order() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(
            dir.path().join(FILE),
            r#"{"form": 1, "projects": [
                {"folder": "/p/old", "opened": 1},
                {"folder": "/p/new", "opened": 9},
                {"folder": "/p/old", "opened": 5}
            ]}"#,
        )
        .unwrap();
        let recents = Recents::read(dir.path());
        assert_eq!(folders(&recents), vec!["/p/new", "/p/old"]);
        assert_eq!(recents.list()[1].opened, 5);
    }

    #[test]
    fn a_write_that_fails_says_so_and_the_list_in_hand_still_holds_the_project() {
        let dir = tempfile::tempdir().unwrap();
        // The folder of settings cannot be made: a file stands where it would be.
        let blocked = dir.path().join("settings");
        std::fs::write(&blocked, "a file").unwrap();
        let mut recents = Recents::read(&blocked);
        assert!(recents.opened(Path::new("/p/wages"), 1_000).is_err());
        assert_eq!(folders(&recents), vec!["/p/wages"]);
    }

    #[test]
    fn now_is_a_time_of_this_decade_in_milliseconds() {
        // After the start of 2025 and before that of 2100.
        assert!(now() > 1_735_689_600_000 && now() < 4_102_444_800_000);
    }
}
