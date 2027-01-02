//! How the app is started: as itself, or to check itself (`--check`).
//!
//! A Mac's web view cannot be driven by a test tool, so the built app checks itself: started
//! with `--check`, it shows the start window, opens the project it is given through the real
//! window, writes what each window drew to a file, and quits; started with `--check-new`, it
//! makes a project in the place it is given, through the start window's own form, and opens
//! it; started with `--check-zip`, it opens the zip it is given as a new folder, through the
//! start window's own reader and form; started with `--check-run`, it opens the project it is
//! given and runs the script its window shows, through the window's own **Run** and the
//! window's own engine programs; started with `--check-going`, it opens the project it is
//! given, runs the long script its window shows and ends the run in each way a run is ended
//! in its middle (**Cancel**, **Stop**, the engine program ended by the system, the app
//! quit); started with `--check-windows`, it opens every project of
//! the folder it is given, each in a window of its own, and closes them all in one breath,
//! round after round (`--times`), so that a fault of the windows as they come and go, which
//! one opening seldom meets, is met; started with `--check-examples`, it opens each example
//! project it carries as a copy in the place it is given, through the start window's own
//! list, and has each verified by the window's own engine. The checks of the release and GitHub's read that file.
//! A check keeps its settings in a folder of its own, so that it never touches the reader's
//! list of projects; it makes its projects in a place of its own, never in the reader's
//! documents; and it is not handed to a copy of the app that is already running.

use std::path::PathBuf;

/// How the app was started.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Mode {
    /// As the app.
    App,
    /// To check itself.
    Check(Check),
}

/// What a check does.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum What {
    /// It opens the project it is given (`--check`).
    Project,
    /// It makes a project in the place it is given, through the form of **New project**
    /// (`--check-new`).
    New,
    /// It opens the zip it is given as a new folder, through **Open a zip** (`--check-zip`).
    Zip,
    /// It opens the project it is given and runs the script its window shows
    /// (`--check-run`).
    Run,
    /// It opens the project it is given, runs the long script its window shows, and ends the
    /// run in its middle in each way one is ended (`--check-going`).
    Going,
    /// It opens every project of the folder it is given and closes them all, round after
    /// round (`--check-windows`).
    Windows,
    /// It opens every example project it carries, one after another, each as a copy in the
    /// place it is given, and has each verified (`--check-examples`).
    Examples,
}

/// How many rounds a check of the windows makes where it is not told (`--times`).
pub const ROUNDS: u32 = 3;

/// What a check is given.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Check {
    /// What the check does.
    pub what: What,
    /// What it does it with: the project's folder, to be opened, or opened and run; in a check
    /// of **New project**, the place a project is made in; in a check of **Open a zip**, the
    /// zip; in a check of the windows, a folder that holds the projects' folders.
    pub given: PathBuf,
    /// In a check of the windows, how many rounds it makes.
    pub times: u32,
    /// The file the report is written to.
    pub report: PathBuf,
    /// The folder the check keeps its settings in.
    pub settings: PathBuf,
}

/// How to start a check, said when it is started wrongly.
pub const USAGE: &str =
    "usage: zemp-desktop --check <project folder> --report <file> [--settings <folder>]\n       zemp-desktop --check-new <a place for a project> --report <file> [--settings <folder>]\n       zemp-desktop --check-zip <a zip> --report <file> [--settings <folder>]\n       zemp-desktop --check-run <project folder> --report <file> [--settings <folder>]\n       zemp-desktop --check-going <project folder> --report <file> [--settings <folder>]\n       zemp-desktop --check-windows <a folder of projects> --report <file> [--settings <folder>] [--times <rounds>]\n       zemp-desktop --check-examples <a place for the copies> --report <file> [--settings <folder>]";

/// The mode the arguments ask for, the program's own name left out. Arguments the app does not
/// know are passed over, since a system may add its own when it starts an app; a check that is
/// asked for without what it needs is an error.
pub fn mode<I>(arguments: I) -> Result<Mode, String>
where
    I: IntoIterator<Item = String>,
{
    let mut arguments = arguments.into_iter();
    let mut given = None;
    let mut report = None;
    let mut settings = None;
    let mut times = None;
    let mut asked: Vec<What> = vec![];
    while let Some(argument) = arguments.next() {
        let slot = match argument.as_str() {
            "--check" => {
                asked.push(What::Project);
                &mut given
            }
            "--check-new" => {
                asked.push(What::New);
                &mut given
            }
            "--check-zip" => {
                asked.push(What::Zip);
                &mut given
            }
            "--check-run" => {
                asked.push(What::Run);
                &mut given
            }
            "--check-going" => {
                asked.push(What::Going);
                &mut given
            }
            "--check-windows" => {
                asked.push(What::Windows);
                &mut given
            }
            "--check-examples" => {
                asked.push(What::Examples);
                &mut given
            }
            "--times" => {
                match arguments.next().map(|count| count.parse::<u32>()) {
                    Some(Ok(count)) if count >= 1 => times = Some(count),
                    _ => {
                        return Err(format!(
                            "--times needs a whole number of at least 1 after it\n{USAGE}"
                        ))
                    }
                }
                continue;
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
    let what = match asked[..] {
        [] => return Ok(Mode::App),
        [what] => what,
        _ => {
            return Err(format!(
                "--check, --check-new, --check-zip, --check-run, --check-going, --check-windows and --check-examples are seven checks, and one is run at a time\n{USAGE}"
            ))
        }
    };
    let given = given.ok_or_else(|| USAGE.to_string())?;
    let report = report.ok_or_else(|| format!("a check needs --report\n{USAGE}"))?;
    let settings = settings.unwrap_or_else(|| {
        std::env::temp_dir().join(format!("zemp-desktop-check-{}", std::process::id()))
    });
    Ok(Mode::Check(Check {
        what,
        given,
        times: times.unwrap_or(ROUNDS),
        report,
        settings,
    }))
}

impl Check {
    /// The file a check notes the comings and goings of its windows in, as they happen:
    /// beside its report, and under its name.
    pub fn noted(&self) -> PathBuf {
        self.report.with_extension("windows.log")
    }

    /// Where a check of **Open a zip** saves the zip it exports of the project it made, since
    /// nobody is there to choose a place: beside the check's settings.
    pub fn exported(&self) -> PathBuf {
        self.settings.join("exported.zip")
    }

    /// Where the app makes a project while it checks itself: the place it was given, in a
    /// check of **New project**, and otherwise a folder beside the check's settings, which is
    /// where the folder of a zip is made. Never the reader's documents.
    pub fn place(&self) -> PathBuf {
        match self.what {
            What::New | What::Examples => self.given.clone(),
            What::Project | What::Zip | What::Run | What::Going | What::Windows => {
                self.settings.join("projects")
            }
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
                what: What::Project,
                given: PathBuf::from("/tmp/p/wages"),
                times: ROUNDS,
                report: PathBuf::from("/tmp/p/report.json"),
                settings: PathBuf::from("/tmp/p/settings"),
            }))
        );
        // In any order.
        assert!(matches!(
            asked(&["--report", "r.json", "--check", "wages"]),
            Ok(Mode::Check(Check { given, report, .. }))
                if given == Path::new("wages") && report == Path::new("r.json")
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
                what: What::New,
                given: PathBuf::from("/tmp/p/made"),
                times: ROUNDS,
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
    fn a_check_of_a_run_is_given_the_project_whose_script_is_run() {
        let Ok(Mode::Check(check)) = asked(&[
            "--check-run",
            "/tmp/p/example",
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
                what: What::Run,
                given: PathBuf::from("/tmp/p/example"),
                times: ROUNDS,
                report: PathBuf::from("/tmp/p/report.json"),
                settings: PathBuf::from("/tmp/p/settings"),
            }
        );
        assert_eq!(check.place(), Path::new("/tmp/p/settings/projects"));
        // One check at a time, and a check that names no project is none.
        let both = asked(&["--check", "wages", "--check-run", "wages", "--report", "r"]);
        let said = both.expect_err("two checks");
        assert!(said.contains("seven checks") && said.contains(USAGE));
        assert!(asked(&["--check-run", "--report", "r"]).is_err());
        assert!(USAGE.contains("--check-run <project folder>"));
    }

    #[test]
    fn a_check_of_a_run_that_is_ended_is_given_the_project_whose_long_script_is_run() {
        let Ok(Mode::Check(check)) = asked(&[
            "--check-going",
            "/tmp/p/long",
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
                what: What::Going,
                given: PathBuf::from("/tmp/p/long"),
                times: ROUNDS,
                report: PathBuf::from("/tmp/p/report.json"),
                settings: PathBuf::from("/tmp/p/settings"),
            }
        );
        assert_eq!(check.place(), Path::new("/tmp/p/settings/projects"));
        let both = asked(&[
            "--check-going",
            "long",
            "--check-run",
            "long",
            "--report",
            "r",
        ]);
        assert!(both.expect_err("two checks").contains("seven checks"));
        assert!(asked(&["--check-going", "--report", "r"]).is_err());
        assert!(USAGE.contains("--check-going <project folder>"));
    }

    #[test]
    fn a_check_of_open_a_zip_is_given_the_zip_and_makes_its_folder_beside_its_settings() {
        let Ok(Mode::Check(check)) = asked(&[
            "--check-zip",
            "/tmp/p/wages.zip",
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
                what: What::Zip,
                given: PathBuf::from("/tmp/p/wages.zip"),
                times: ROUNDS,
                report: PathBuf::from("/tmp/p/report.json"),
                settings: PathBuf::from("/tmp/p/settings"),
            }
        );
        // Never beside the zip, which may lie anywhere, and never in the reader's documents.
        assert_eq!(check.place(), Path::new("/tmp/p/settings/projects"));
        // One check at a time, whichever two are asked for, and the same check twice is two.
        for two in [
            vec!["--check-zip", "w.zip", "--check", "wages", "--report", "r"],
            vec![
                "--check-new",
                "made",
                "--check-zip",
                "w.zip",
                "--report",
                "r",
            ],
            vec![
                "--check-zip",
                "w.zip",
                "--check-zip",
                "v.zip",
                "--report",
                "r",
            ],
        ] {
            let said = asked(&two).expect_err("two checks");
            assert!(said.contains(USAGE), "{two:?}: {said}");
        }
    }

    #[test]
    fn a_check_of_the_windows_is_given_a_folder_of_projects_and_its_rounds() {
        let given = [
            "--check-windows",
            "/tmp/p/projects",
            "--report",
            "/tmp/p/report.json",
            "--settings",
            "/tmp/p/settings",
        ];
        let Ok(Mode::Check(check)) = asked(&given) else {
            panic!("a check");
        };
        assert_eq!(
            check,
            Check {
                what: What::Windows,
                given: PathBuf::from("/tmp/p/projects"),
                times: ROUNDS,
                report: PathBuf::from("/tmp/p/report.json"),
                settings: PathBuf::from("/tmp/p/settings"),
            }
        );
        assert_eq!(check.place(), Path::new("/tmp/p/settings/projects"));
        // Told how many rounds, it makes that many, wherever the word stands.
        let told = |times: &[&str]| asked(&[times, &given[..]].concat());
        assert!(matches!(
            told(&["--times", "250"]),
            Ok(Mode::Check(Check {
                times: 250,
                what: What::Windows,
                ..
            }))
        ));
        // A number of rounds that is none is an error, and so is the word alone.
        for wrong in [
            &["--times", "0"][..],
            &["--times", "many"],
            &["--times", "-3"],
        ] {
            let said = told(wrong).expect_err("no number of rounds");
            assert!(said.contains("--times needs a whole number") && said.contains(USAGE));
        }
        assert!(asked(&["--check-windows", "p", "--report", "r", "--times"]).is_err());
        // One check at a time.
        let both = asked(&["--check-windows", "p", "--check", "wages", "--report", "r"]);
        assert!(both.expect_err("two checks").contains("seven checks"));
        assert!(USAGE.contains("--check-windows <a folder of projects>"));
    }

    #[test]
    fn a_check_notes_its_windows_beside_its_report() {
        let Ok(Mode::Check(check)) = asked(&["--check", "wages", "--report", "/tmp/p/first.json"])
        else {
            panic!("a check");
        };
        assert_eq!(check.noted(), Path::new("/tmp/p/first.windows.log"));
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
            vec!["--check-zip"],
            vec!["--check-zip", "--report", "r.json"],
            vec!["--check-zip", "wages.zip"],
        ] {
            let said = asked(&wrong).expect_err("not a check that can run");
            assert!(said.contains(USAGE), "{wrong:?}: {said}");
        }
    }
}
