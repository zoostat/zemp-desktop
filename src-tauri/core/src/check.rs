//! How the app is started: as itself, or to check itself (`--check`).
//!
//! A Mac's web view cannot be driven by a test tool, so the built app checks itself: started
//! with `--check`, it shows the start window, opens the project it is given through the real
//! window, writes what each window drew to a file, and quits; started with `--check-new`, it
//! makes a project in the place it is given, through the start window's own form, and opens
//! it. The checks of the release and GitHub's read that file. A check keeps its settings in a
//! folder of its own, so that it never touches the reader's list of projects; it makes its
//! projects in a place of its own, never in the reader's documents; and it is not handed to a
//! copy of the app that is already running.

use std::path::PathBuf;

/// How the app was started.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Mode {
    /// As the app.
    App,
    /// To check itself.
    Check(Check),
}

/// What a check is given.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Check {
    /// The project to open; or, in a check of **New project**, the place a project is made in.
    pub folder: PathBuf,
    /// Whether this is a check of **New project**: a project is made in the folder, through
    /// the start window, and the folder is not opened as one.
    pub making: bool,
    /// The file the report is written to.
    pub report: PathBuf,
    /// The folder the check keeps its settings in.
    pub settings: PathBuf,
}

/// How to start a check, said when it is started wrongly.
pub const USAGE: &str =
    "usage: zemp-desktop --check <project folder> --report <file> [--settings <folder>]\n       zemp-desktop --check-new <a place for a project> --report <file> [--settings <folder>]";

/// The mode the arguments ask for, the program's own name left out. Arguments the app does not
/// know are passed over, since a system may add its own when it starts an app; a check that is
/// asked for without what it needs is an error.
pub fn mode<I>(arguments: I) -> Result<Mode, String>
where
    I: IntoIterator<Item = String>,
{
    let mut arguments = arguments.into_iter();
    let mut folder = None;
    let mut report = None;
    let mut settings = None;
    let (mut checking, mut making) = (false, false);
    while let Some(argument) = arguments.next() {
        let slot = match argument.as_str() {
            "--check" => {
                checking = true;
                &mut folder
            }
            "--check-new" => {
                making = true;
                &mut folder
            }
            "--report" => &mut report,
            "--settings" => &mut settings,
            _ => continue,
        };
        match arguments.next() {
            Some(value) if !value.starts_with("--") => *slot = Some(PathBuf::from(value)),
            _ => return Err(format!("{argument} needs a path after it\n{USAGE}")),
        }
    }
    if checking && making {
        return Err(format!(
            "--check and --check-new are two checks, and one is run at a time\n{USAGE}"
        ));
    }
    if !(checking || making) {
        return Ok(Mode::App);
    }
    let folder = folder.ok_or_else(|| USAGE.to_string())?;
    let report = report.ok_or_else(|| format!("--check needs --report\n{USAGE}"))?;
    let settings = settings.unwrap_or_else(|| {
        std::env::temp_dir().join(format!("zemp-desktop-check-{}", std::process::id()))
    });
    Ok(Mode::Check(Check {
        folder,
        making,
        report,
        settings,
    }))
}

impl Check {
    /// Where the app makes a new project while it checks itself: the place it was given, in
    /// a check of **New project**, and otherwise a folder beside the check's settings. Never
    /// the reader's documents.
    pub fn place(&self) -> PathBuf {
        if self.making {
            self.folder.clone()
        } else {
            self.settings.join("projects")
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    fn asked(arguments: &[&str]) -> Result<Mode, String> {
        mode(arguments.iter().map(|a| a.to_string()))
    }

    #[test]
    fn started_plainly_it_is_the_app_whatever_else_the_system_adds() {
        assert_eq!(asked(&[]), Ok(Mode::App));
        assert_eq!(asked(&["-psn_0_12345"]), Ok(Mode::App));
        assert_eq!(
            asked(&["/Users/reader/Documents/Zeff/wages"]),
            Ok(Mode::App)
        );
    }

    #[test]
    fn a_check_is_given_its_project_its_report_and_its_settings() {
        assert_eq!(
            asked(&[
                "--check",
                "/tmp/p/wages",
                "--report",
                "/tmp/p/report.json",
                "--settings",
                "/tmp/p/settings"
            ]),
            Ok(Mode::Check(Check {
                folder: PathBuf::from("/tmp/p/wages"),
                making: false,
                report: PathBuf::from("/tmp/p/report.json"),
                settings: PathBuf::from("/tmp/p/settings"),
            }))
        );
        // In any order.
        assert!(matches!(
            asked(&["--report", "r.json", "--check", "wages"]),
            Ok(Mode::Check(Check { folder, report, .. }))
                if folder == Path::new("wages") && report == Path::new("r.json")
        ));
    }

    #[test]
    fn a_check_of_new_project_is_given_the_place_a_project_is_made_in() {
        let Ok(Mode::Check(check)) = asked(&[
            "--check-new",
            "/tmp/p/made",
            "--report",
            "/tmp/p/report.json",
            "--settings",
            "/tmp/p/settings",
        ]) else {
            panic!("a check");
        };
        assert_eq!(
            check,
            Check {
                folder: PathBuf::from("/tmp/p/made"),
                making: true,
                report: PathBuf::from("/tmp/p/report.json"),
                settings: PathBuf::from("/tmp/p/settings"),
            }
        );
        // Its projects are made in the place it was given.
        assert_eq!(check.place(), Path::new("/tmp/p/made"));
        // The two checks are not run as one.
        let both = asked(&["--check", "wages", "--check-new", "made", "--report", "r"]);
        assert!(both.expect_err("two checks").contains(USAGE));
    }

    #[test]
    fn a_check_never_makes_a_project_in_the_readers_documents() {
        let Ok(Mode::Check(check)) = asked(&[
            "--check",
            "/tmp/p/wages",
            "--report",
            "/tmp/p/report.json",
            "--settings",
            "/tmp/p/settings",
        ]) else {
            panic!("a check");
        };
        // A check that opens a project makes none; were it asked to, the project would lie
        // beside its settings.
        assert_eq!(check.place(), Path::new("/tmp/p/settings/projects"));
    }

    #[test]
    fn a_check_without_settings_keeps_them_apart_from_the_readers_own() {
        let Ok(Mode::Check(check)) = asked(&["--check", "wages", "--report", "r.json"]) else {
            panic!("a check");
        };
        assert!(check.settings.starts_with(std::env::temp_dir()));
        assert!(check
            .settings
            .to_string_lossy()
            .contains("zemp-desktop-check-"));
    }

    #[test]
    fn a_check_asked_for_wrongly_says_how_it_is_asked_for() {
        for wrong in [
            vec!["--check"],
            vec!["--check", "--report", "r.json"],
            vec!["--check", "wages"],
            vec!["--check", "wages", "--report"],
            vec!["--check", "wages", "--report", "r.json", "--settings"],
            vec!["--check-new"],
            vec!["--check-new", "made"],
        ] {
            let said = asked(&wrong).expect_err("not a check that can run");
            assert!(said.contains(USAGE), "{wrong:?}: {said}");
        }
    }
}
