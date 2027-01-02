//! The app checking itself (`--check`): it shows the start window, opens the project it was
//! given through the real window, has a line typed in the script the window shows and reads
//! it back from the disk, writes a line in that script as another program would and waits
//! for the window to show it of its own accord, shows the start window beside it, has
//! another line typed and closes the window at once, opens the project once more, writes
//! what happened to a file, has a last line typed and quits as its menu quits it.
//!
//! Started with `--check-new`, it makes a project instead: it shows the start window, chooses
//! **New project** from its menu bar, has the name typed in the form and **Create**
//! pressed, waits for the project to be made and opened in a window of its own, asks for
//! another under the same name, which the form refuses, writes what happened to a file, has
//! a line typed in the project made and quits as its menu quits it.
//!
//! Started with `--check-zip`, it opens a zip instead: it shows the start window, chooses
//! **Open a zip** from its menu bar, gives the window the zip it was started with in
//! the place of the reader's choice, waits for the window's reader to prove it and show the
//! form, has **Open** pressed, waits for the folder to be made and opened in a window of its
//! own, does the same once more, so that the second folder is given a number, writes what
//! happened to a file, has a line typed in each project and quits as its menu quits it.
//!
//! Started with `--check-run`, it runs a script instead: it shows the start window, opens the
//! project it was given through the real window, waits for the window to name at its foot
//! the Zeff its engine program reports, asks the window to run the script it shows as its
//! own **Run** does, waits for the results, writes what the window shows of them and which
//! engine programs the app started to a file, asks the engine program it carries to prove
//! itself (the engine's own identity cases, run inside the very program the window was
//! given, each held to the result the engine published) and writes down what it said, has a
//! line typed in the script and quits as its menu quits it. Whoever started the check then
//! sees that no engine program is left.
//!
//! Started with `--check-going`, it ends a run in its middle instead, in each way one is
//! ended: it opens the project it was given, whose script runs until it is stopped, has the
//! window run it and waits for the window to say which pass of its loop the run is at; has
//! the window's own **Cancel** end it, and the engine say where; runs it again and ends the
//! engine program under it, as the system ends one, and waits for the window to say so; runs
//! it again, by a program started anew, and has the window's own **Stop** end it; runs it a
//! last time, has a line typed in the script and quits as its menu quits it, the run still
//! going. Whoever started the check then sees that no engine program is left.
//!
//! Started with `--check-windows`, it opens and closes windows instead, round after round:
//! every project of the folder it was given is opened in a window of its own, all are asked
//! to close in one breath, and the start window comes back; it writes how many rounds it
//! made to a file after each, opens every project once more, has a line typed in each and
//! quits as its menu quits it. A fault of the windows that one opening seldom meets is met
//! in a hundred rounds, and whoever started the check counts how it ended.
//!
//! Started with `--check-examples`, it opens the example projects the app carries, one after
//! another: it has the start window open each by its name, as a press on its row does, waits
//! for the window of the copy that is made, has that window verify the project against the
//! record of its author's runs, and closes it, and the start window comes back.
//!
//! Nothing here stands in for the app: the windows are the app's windows, the page is the
//! app's page, the lock is the project's lock. The check only waits, reads and writes down.

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use zemp_desktop_core::check::{Check, What};
use zemp_desktop_core::desk::START;
use zemp_desktop_core::engine::{self, Which};
use zemp_desktop_core::lock;
use zemp_desktop_core::words;

use crate::opening;
use crate::state::Shared;

/// How long a window is given to draw, and a project to close.
const PATIENCE: Duration = Duration::from_secs(30);

/// How long the engine is given to verify an example project: it runs every script of it.
const VERIFYING: Duration = Duration::from_secs(300);

/// The name of the event by which a project's window is asked, in a check, to type a line in
/// the file it shows (`src/app/check-typing.ts`).
const CHECK_TYPE: &str = "zemp-desktop:check-type";

/// The name of the event by which the start window is asked, in a check, to type a name in
/// the form of a new project and press Create (`src/app/check-making.ts`).
const CHECK_NEW: &str = "zemp-desktop:check-new";

/// The name of the event by which the start window is asked, in a check, to press Open in
/// the form of a zip (`src/app/check-making.ts`).
const CHECK_ZIP: &str = "zemp-desktop:check-zip";

/// The name of the event by which a project's window is asked, in a check, to export its
/// project as a zip, as Export project of its Share menu does (`src/app/check-sharing.ts`).
const CHECK_EXPORT: &str = "zemp-desktop:check-export";

/// The name of the event by which a project's window is asked, in a check, to choose the next
/// of the check's views, as the items of its View menu choose one (`src/app/check-view.ts`).
const CHECK_VIEW: &str = "zemp-desktop:check-view";

/// The views the check chooses in turn, each by its theme and its size of text: the same
/// three, in the same order, as the window's page chooses (`CHECK_VIEWS` of
/// `src/app/check-view.ts`); `tools/check-app.mjs` holds the two to each other. The last is
/// the view the check is started in, so the app ends as it began.
const VIEWS: [(&str, &str); 3] = [
    ("light", "standard"),
    ("computer", "large"),
    ("dark", "larger"),
];

/// The name of the event by which a project's window is asked, in a check, to run the script
/// it shows, as its own Run does (`src/app/check-running.ts`).
const CHECK_RUN: &str = "zemp-desktop:check-run";

/// The name of the event by which a project's window is asked, in a check, to make a paper
/// and show its page, as New paper of its Paper place does (`src/app/check-paper.ts`).
const CHECK_PAPER: &str = "zemp-desktop:check-paper";

/// The names of the events by which a project's window is asked, in a check, to end the run
/// that is going, as its own Cancel and its own Stop do (`src/app/check-running.ts`).
const CHECK_CANCEL: &str = "zemp-desktop:check-cancel";
const CHECK_STOP: &str = "zemp-desktop:check-stop";

/// The name of the event by which the start window is asked, in a check, to open the example
/// project it is given the name of (`src/app/check-making.ts`).
const CHECK_EXAMPLE: &str = "zemp-desktop:check-example";

/// The name of the event by which a project's window is asked, in a check, to verify the
/// package its project came as (`src/app/check-verifying.ts`).
const CHECK_VERIFY: &str = "zemp-desktop:check-verify";

/// The line the check writes in the script the window shows, on the disk itself, as another
/// program would (`tools/check-app.mjs` holds the script to it).
const OUTSIDE: &str = "// written by another program";

/// The line a window types in a check, the first or the second.
fn typed_line(which: u32) -> String {
    format!("// typed by the check, {which}")
}

/// Begin the check, on a thread of its own: the windows live on the main one.
pub fn begin(app: AppHandle, check: Check) {
    std::thread::spawn(move || {
        let mut report = json!({
            "app": format!("{} {}", crate::windows::APP, app.package_info().version),
            "webview": tauri::webview_version().unwrap_or_default(),
        });
        let failed = match check.what {
            What::Project => run(&app, &check, &mut report),
            What::New => run_new(&app, &check, &mut report),
            What::Zip => run_zip(&app, &mut report),
            What::Run => run_script(&app, &check, &mut report),
            What::Going => run_going(&app, &check, &mut report),
            What::Windows => run_windows(&app, &check, &mut report),
            What::Examples => run_examples(&app, &mut report),
        }
        .err();
        report["failed"] = json!(failed);
        // The Mac's own parts of each window that is open at the end: light or dark.
        report["native"] = natives(&app);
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
        if failed.is_some() || written.is_err() {
            app.exit(1);
            return;
        }
        // The check went well. A project is open again (but for the check of the example
        // projects), and a line is typed in it as the app is quit, the way its menu quits it (Zemp Desktop, Quit): the app ends itself once
        // the line is written and the lock given up. Nothing is left to write that down, so
        // whoever started the check reads the disk afterwards. An app that does not go is
        // ended, and said to have failed.
        let typed = app
            .state::<Shared>()
            .with(|held| held.desk.labels())
            .iter()
            .try_for_each(|label| type_in(&app, label));
        if let Err(why) = typed {
            eprintln!("Zemp Desktop: the check failed: {why}");
            app.exit(1);
            return;
        }
        crate::leaving::quit(&app);
        std::thread::sleep(PATIENCE);
        eprintln!("Zemp Desktop: the check failed: the app did not quit when it was asked to");
        app.exit(1);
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
    let opening = tauri::async_runtime::block_on(opening::open(app, &check.given, None, true));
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
    let again = tauri::async_runtime::block_on(opening::open(app, &check.given, None, true));
    report["opening_again"] = json!(again);
    report["project_again"] = drawn_where(app, &label, "said that it was already open", |seen| {
        seen["notes"]
            .as_array()
            .is_some_and(|notes| notes.iter().any(|note| note == words::ALREADY_OPEN))
    })?;

    // A line is typed in the script the window shows, as keys would type it. Once the window
    // says the file is saved, the line is in the file on the disk.
    let shown = root.join(
        report["project_again"]["files"]["chosen"]
            .as_str()
            .ok_or("the project's window shows no file")?,
    );
    // The script may hold such a line from an earlier start, and the window says what it
    // shows at other moments too (each time it looks at its folder, and when its engine is
    // there): the line has been typed and saved when the window shows one more of them than
    // the file held. A report of the window as it was before the line is not taken for it.
    let line = typed_line(1);
    let before = std::fs::read_to_string(&shown).map_err(|why| why.to_string())?;
    let wanted = before.lines().filter(|one| *one == line).count() + 1;
    shared.with(|held| held.drawn.remove(&label));
    type_in(app, &label)?;
    report["typed"] = drawn_where(app, &label, "said that what was typed is saved", |seen| {
        seen["saved"] == "saved"
            && seen["code"].as_array().is_some_and(|lines| {
                lines.iter().filter(|one| **one == line.as_str()).count() == wanted
            })
    })?;
    report["typed_on_disk"] = json!(std::fs::read_to_string(&shown).ok());

    // Another program writes in the script while the window shows it: a line is added to the
    // file on the disk itself, with no word to the app or to the window. The window looks at
    // its folder every few seconds, and shows the file anew of its own accord: nothing here
    // asks it to. Nothing was typed meanwhile, so nothing is asked of a reader, and the file
    // is as the other program left it.
    let had = std::fs::read_to_string(&shown).map_err(|why| why.to_string())?;
    // The script may hold such a line from an earlier start: the window has shown this one
    // when it shows one more of them than the file held.
    let wanted = had.lines().filter(|line| *line == OUTSIDE).count() + 1;
    shared.with(|held| held.drawn.remove(&label));
    std::fs::write(&shown, format!("{had}{OUTSIDE}\n")).map_err(|why| why.to_string())?;
    report["changed_outside"] = drawn_where(
        app,
        &label,
        "shown what another program wrote in its file",
        |seen| {
            seen["saved"] == "saved"
                && seen["code"].as_array().is_some_and(|lines| {
                    lines.iter().filter(|one| **one == OUTSIDE).count() == wanted
                })
        },
    )?;
    report["changed_outside_on_disk"] = json!(std::fs::read_to_string(&shown).ok());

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

    // The window closed, as the reader closes it, with a line typed just before: the window
    // is asked to close before its page has so much as heard of the line. What was typed is
    // written all the same, and then the window goes; the lock is given up, and the start
    // window comes back, since no other project is open. Its foot says so once the project
    // has gone, which may be a moment after the window is drawn.
    shared.with(|held| held.drawn.remove(START));
    let window = app
        .get_webview_window(&label)
        .ok_or("the project's window has gone")?;
    // Its two engine programs are running while it is open, and have gone once it has.
    let programs = shared.engines.started();
    report["engine_programs_while_open"] = json!(there(&programs));
    type_in(app, &label)?;
    window.close().map_err(|why| why.to_string())?;
    if !until(|| shared.with(|held| held.desk.is_empty())) {
        return Err("the project was not closed with its window".to_string());
    }
    until(|| there(&programs).is_empty());
    report["engine_programs_after_closing"] = json!(there(&programs));
    report["typed_at_close_on_disk"] = json!(std::fs::read_to_string(&shown).ok());
    report["lock_after_closing"] = json!(lock_text(&root));
    let none_open = words::open_said(0);
    report["start_again"] = drawn_where(app, START, "said that no project is open", |seen| {
        seen["status"][0] == none_open.as_str()
    })?;
    report["windows_after_closing"] = json!(labels(app));

    // The project opened once more, in a new window, which is drawn with the script as the
    // disk now has it. The check ends by quitting with this window open (`begin`).
    let once_more = tauri::async_runtime::block_on(opening::open(app, &check.given, None, true));
    report["opening_to_quit"] = json!(once_more);
    let label = match (once_more.outcome, &once_more.label) {
        ("opened", Some(label)) => label.clone(),
        _ => return Err("the project was not opened once more".to_string()),
    };
    report["project_to_quit"] = drawn(app, &label)?;
    // The start window goes with this opening as with the first, a moment after the project's
    // window is drawn: the check waits for it, so that it ends with the windows settled and
    // asks no window that is going whether it is light or dark.
    report["start_closed_to_quit"] = json!(until(|| app.get_webview_window(START).is_none()));
    Ok(())
}

/// The check of **New project**: a project made through the start window's own form, in the
/// place the check was given, and a second of the same name refused.
fn run_new(app: &AppHandle, check: &Check, report: &mut Value) -> Result<(), String> {
    let shared = app.state::<Shared>();
    report["start"] = drawn(app, START)?;

    // New project, chosen from the menu bar: the form opens in the start window, and says
    // where the project will lie.
    shared.with(|held| held.drawn.remove(START));
    crate::menus::choose(app, "File", "New project")?;
    report["form"] = drawn_where(app, START, "opened the form of a new project", |seen| {
        seen["making"].is_object()
    })?;

    // The name is typed in the form and Create pressed, by the page itself. The project is
    // made, and opened in a window of its own, and the start window goes.
    press(app, CHECK_NEW)?;
    the_one_made(app, report)?;

    // Asked for once more under the same name, with the project open: the start window comes
    // beside it with the form open, and the form says that the folder is there already.
    // Nothing is made, and the project made is as it was.
    shared.with(|held| held.drawn.remove(START));
    crate::menus::choose(app, "File", "New project")?;
    report["form_again"] = drawn_where(
        app,
        START,
        "opened the form of a new project a second time",
        |seen| seen["making"].is_object(),
    )?;
    press(app, CHECK_NEW)?;
    report["refused"] = drawn_where(app, START, "said why no project was made", |seen| {
        seen["making"]["refused"].is_string()
    })?;

    // View, with the two windows open: the project's window chooses a view, as the items of
    // its View menu do. The choice is the whole app's: the core keeps it, both pages come to
    // wear it, the start window having chosen nothing, and the Mac's own parts of both
    // windows (their title bars) are in the same theme as their pages.
    let project = shared
        .with(|held| held.desk.labels())
        .into_iter()
        .next()
        .ok_or("no project is open for the check of the view")?;
    let mut views = Vec::new();
    for (theme, text) in VIEWS {
        ask(app, &project, CHECK_VIEW)?;
        views.push(worn(app, &[project.as_str(), START], theme, text)?);
    }
    report["views"] = json!(views);
    report["view_kept"] =
        json!(std::fs::read_to_string(check.settings.join(zemp_desktop_core::view::FILE)).ok());
    report["windows_at_the_end"] = json!(labels(app));
    report["open_at_the_end"] = json!(shared.with(|held| held.desk.labels()));
    Ok(())
}

fn run_zip(app: &AppHandle, report: &mut Value) -> Result<(), String> {
    let shared = app.state::<Shared>();
    report["start"] = drawn(app, START)?;

    // Open a zip, chosen from the menu bar: the start window asks for the file and is given
    // the zip of this check, its reader proves it, and the form says what the zip holds and
    // where its folder will lie.
    shared.with(|held| held.drawn.remove(START));
    crate::menus::choose(app, "File", "Open a zip")?;
    report["form"] = drawn_where(app, START, "opened the form of a zip", |seen| {
        seen["unzipping"].is_object()
    })?;

    // Open is pressed, by the page itself. The folder is made, whole, and opened in a window
    // of its own, and the start window goes.
    press(app, CHECK_ZIP)?;
    let first = the_one_made(app, report)?;

    // Share, Export project, asked of the project's window as its own menu asks it: the
    // window writes the zip of its project, and the core saves it, in a check beside the
    // check's settings. What the window says of it is written down.
    shared.with(|held| held.drawn.remove(&first));
    ask(app, &first, CHECK_EXPORT)?;
    let after = drawn_where(app, &first, "exported its project", |seen| {
        seen["exported"].is_object()
    })?;
    report["exported"] = after["exported"].clone();
    report["exported_said"] = after["notes"].clone();
    report["exported_to"] =
        json!(shared.with(|held| { held.exported.as_ref().map(|zip| zip.display().to_string()) }));

    // Open a zip, asked for once more, beside the project: this time the zip is the one the
    // project was exported as. It is proved as the first was, and its folder is given a
    // number, since one of its name is there. The first is as it was.
    shared.with(|held| held.drawn.remove(START));
    crate::menus::choose(app, "File", "Open a zip")?;
    report["form_again"] = drawn_where(app, START, "opened the form of a zip again", |seen| {
        seen["unzipping"].is_object()
    })?;
    press(app, CHECK_ZIP)?;
    let other = || shared.with(|held| held.desk.labels().into_iter().find(|label| *label != first));
    if !until(|| other().is_some()) {
        return Err(format!(
            "the zip was not opened a second time: the start window shows {}",
            look(app, START)
        ));
    }
    let second = other().ok_or("the second project of the zip is no longer open")?;
    report["second_label"] = json!(second);
    report["second"] = drawn(app, &second)?;
    report["second_title"] = json!(title_of(app, &second));
    report["second_folder"] = json!(shared.with(|held| {
        held.desk
            .root_of(&second)
            .map(|root| root.display().to_string())
    }));
    report["start_closed_on_the_second"] = json!(until(|| app.get_webview_window(START).is_none()));
    report["windows_at_the_end"] = json!(labels(app));
    report["open_at_the_end"] = json!(shared.with(|held| held.desk.labels()));
    Ok(())
}

/// The check of a run: the project opened through the real window, and the script its window
/// shows run through the window's own Run, by the window's own engine programs.
fn run_script(app: &AppHandle, check: &Check, report: &mut Value) -> Result<(), String> {
    let shared = app.state::<Shared>();
    report["start"] = drawn(app, START)?;
    let opening = tauri::async_runtime::block_on(opening::open(app, &check.given, None, true));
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
    let root = shared
        .with(|held| held.desk.root_of(&label).map(Path::to_path_buf))
        .ok_or("the project's window holds no project")?;
    report["folder"] = json!(root.display().to_string());

    // The window with its engine: its two programs are started, and its foot names the Zeff
    // they report. A window whose engine did not start says why, and the check with it.
    report["project"] = drawn_where(
        app,
        &label,
        "named the engine at its foot, or said why it has none",
        |seen| {
            seen["actions"].is_object()
                && (seen["engine"]["version"].is_string() || seen["engine"]["said"].is_string())
        },
    )?;
    if let Some(said) = report["project"]["engine"]["said"].as_str() {
        return Err(format!("the window's engine did not start: {said}"));
    }
    report["engine_programs"] = json!(shared.engines.started());

    // Run, asked of the window as its own button asks: the script as the editor holds it is
    // run by the engine program, which reads the project's folder itself, and the window
    // shows what the run printed and what the engine said.
    shared.with(|held| held.drawn.remove(&label));
    ask(app, &label, CHECK_RUN)?;
    report["ran"] = drawn_where(app, &label, "shown the results of a run", |seen| {
        seen["engine"]["ran"].is_string() && seen["engine"]["running"] == false
    })?;
    report["engine_programs_after_the_run"] = json!(shared.engines.started());

    // A paper, made in the project and set by the Typst the app carries, in the Mac's own web
    // view: what the window says of its page, or why it has none.
    shared.with(|held| held.drawn.remove(&label));
    ask(app, &label, CHECK_PAPER)?;
    report["paper"] = drawn_where(app, &label, "shown the page of a paper", |seen| {
        seen["paper"].is_object()
    })?["paper"]
        .clone();

    // The engine the app carries, proved where the app is: the program the window was given
    // runs the engine's own identity cases and holds each to the published result (#443,
    // rule 7). It takes some seconds, and the window stays as it is meanwhile.
    let proof = engine::proof(&crate::state::engine_program())?;
    report["identity"] = json!(proof);
    if proof.code != Some(0) {
        return Err(format!(
            "the engine this app carries does not give the published results: {}",
            proof.said.lines().next().unwrap_or("it said nothing")
        ));
    }
    report["windows_at_the_end"] = json!(labels(app));
    Ok(())
}

/// The check of a run that is ended in its middle, in each way one is ended. The project's
/// script runs until it is stopped. The window runs it and says which pass of its loop it is
/// at; the window's own Cancel ends it, and the engine says where, the program staying as it
/// was; it is run again and the system ends the program under it, which the window says, the
/// next run starting another; the window's own Stop ends that one, and the program with it;
/// and it is run a last time, so that the app is quit with a run in its middle.
fn run_going(app: &AppHandle, check: &Check, report: &mut Value) -> Result<(), String> {
    let shared = app.state::<Shared>();
    report["start"] = drawn(app, START)?;
    let opening = tauri::async_runtime::block_on(opening::open(app, &check.given, None, true));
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
    let root = shared
        .with(|held| held.desk.root_of(&label).map(Path::to_path_buf))
        .ok_or("the project's window holds no project")?;
    report["folder"] = json!(root.display().to_string());
    report["project"] = drawn_where(
        app,
        &label,
        "named the engine at its foot, or said why it has none",
        |seen| {
            seen["actions"].is_object()
                && (seen["engine"]["version"].is_string() || seen["engine"]["said"].is_string())
        },
    )?;
    if let Some(said) = report["project"]["engine"]["said"].as_str() {
        return Err(format!("the window's engine did not start: {said}"));
    }
    report["engine_programs"] = json!(shared.engines.started());

    // The window is asked to run the script, as its own Run asks, and tells the app what it
    // shows once the run is in the script's loop: which pass it is at, and what ends it.
    let begin = || -> Result<Value, String> {
        shared.with(|held| held.drawn.remove(&label));
        ask(app, &label, CHECK_RUN)?;
        drawn_where(app, &label, "shown a run in its loop", |seen| {
            seen["engine"]["running"] == true
                && seen["engine"]["going"]
                    .as_str()
                    .is_some_and(|said| said.contains(", pass "))
        })
    };
    // What the window shows once the run is over, and says that it ended so.
    let ended = |how: &'static str| -> Result<Value, String> {
        drawn_where(app, &label, how, |seen| {
            seen["engine"]["running"] == false && seen["engine"]["how"] == how
        })
    };
    let runs = || shared.engines.running_of(&label, Which::Runs);

    // Cancel, as the window's own button asks: the run ends before its next step, in the
    // engine's own words, and the program that ran it stays.
    report["going"] = begin()?;
    shared.with(|held| held.drawn.remove(&label));
    ask(app, &label, CHECK_CANCEL)?;
    report["cancelled"] = ended("cancelled")?;
    report["engine_programs_after_cancel"] = json!(shared.engines.started());

    // The system ends the program in the middle of a run, as it ends one that has taken too
    // much: the window says that the engine ended, and that there was no run.
    report["going_again"] = begin()?;
    let doomed = runs().ok_or("the window has no engine program for its runs")?;
    report["ended_by_the_system"] = json!(doomed);
    shared.with(|held| held.drawn.remove(&label));
    let killed = zemp_desktop_core::programs::status(
        std::process::Command::new("/bin/kill").args(["-KILL", &doomed.to_string()]),
    )
    .map_err(|why| format!("the engine program could not be ended: {why}"))?;
    if !killed.success() {
        return Err(format!("the engine program {doomed} could not be ended"));
    }
    report["died"] = ended("not run")?;

    // The next run starts the program again. Stop, as the window's own button asks, ends
    // that run and the program with it, at once.
    report["going_after_that"] = begin()?;
    report["engine_programs_after_that"] = json!(shared.engines.started());
    shared.with(|held| held.drawn.remove(&label));
    ask(app, &label, CHECK_STOP)?;
    report["stopped"] = ended("stopped")?;
    report["runs_program_after_stop"] = json!(runs());

    // A last run, by a program started once more: the app is quit with it going.
    report["going_at_the_end"] = begin()?;
    report["engine_programs_at_the_end"] = json!(shared.engines.started());
    report["windows_at_the_end"] = json!(labels(app));
    Ok(())
}

/// The check of the windows as they come and go. Every project of the folder given is opened,
/// each in a window of its own, which draws; the start window goes with the first. Then all
/// the windows are asked to close in one breath: each closes as a reader closes one, the
/// start window comes back and says that no project is open, and every window that went is
/// known to have gone. That is one round, and the check makes as many as it was told to.
/// One opening seldom meets a fault of the windows; a hundred rounds meet it. After the
/// rounds every project is opened once more, and the app quits with them open.
///
/// The report is written after each round too, marked unfinished: if the Mac ends the app,
/// whoever started the check reads from it how far the app had come.
fn run_windows(app: &AppHandle, check: &Check, report: &mut Value) -> Result<(), String> {
    let shared = app.state::<Shared>();
    report["start"] = drawn(app, START)?;
    let mut projects: Vec<PathBuf> = std::fs::read_dir(&check.given)
        .map_err(|why| format!("the folder of projects could not be read: {why}"))?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| path.is_dir())
        .collect();
    projects.sort();
    if projects.is_empty() {
        return Err("the folder given holds no project's folder".to_string());
    }
    report["projects"] = json!(projects
        .iter()
        .map(|folder| folder.display().to_string())
        .collect::<Vec<_>>());
    report["rounds"] = json!(0);
    let none_open = words::open_said(0);
    let mut programs: Vec<u32> = Vec::new();
    // Every project opened, each in a window of its own that draws, and the start window
    // gone: the labels of the windows.
    let all_open = || -> Result<Vec<String>, String> {
        let mut open = Vec::new();
        for folder in &projects {
            let opening = tauri::async_runtime::block_on(opening::open(app, folder, None, true));
            let label = match (opening.outcome, opening.label, &opening.said) {
                ("opened", Some(label), _) => label,
                (_, _, Some(words)) => {
                    return Err(format!(
                        "{} was not opened: {} {}",
                        folder.display(),
                        words.title,
                        words.body
                    ))
                }
                (outcome, _, None) => {
                    return Err(format!("{} was not opened: {outcome}", folder.display()))
                }
            };
            drawn_where(app, &label, "shown its project's files", |seen| {
                seen["files"]["chosen"].is_string()
            })?;
            open.push(label);
        }
        if !until(|| app.get_webview_window(START).is_none()) {
            return Err("the start window did not go".to_string());
        }
        Ok(open)
    };
    for round in 1..=check.times {
        let said = |what: String| format!("in round {round} of {}: {what}", check.times);
        let open = all_open().map_err(said)?;
        for program in shared.engines.started() {
            if !programs.contains(&program) {
                programs.push(program);
            }
        }
        // All of them asked to close in one breath.
        shared.with(|held| held.drawn.remove(START));
        for label in &open {
            app.get_webview_window(label)
                .ok_or_else(|| said(format!("the window {label} has gone")))?
                .close()
                .map_err(|why| said(why.to_string()))?;
        }
        if !until(|| shared.with(|held| held.desk.is_empty())) {
            return Err(said(
                "the projects were not closed with their windows".to_string(),
            ));
        }
        drawn_where(app, START, "said that no project is open", |seen| {
            seen["status"][0] == none_open.as_str()
        })
        .map_err(said)?;
        if !until(|| labels(app) == [START]) {
            return Err(said(format!(
                "the windows left are {:?}, not the start window alone",
                labels(app)
            )));
        }
        report["rounds"] = json!(round);
        let mut so_far = report.clone();
        so_far["unfinished"] = json!(true);
        if let Ok(text) = serde_json::to_string_pretty(&so_far) {
            let _ = std::fs::write(&check.report, text + "\n");
        }
    }
    until(|| there(&programs).is_empty());
    report["engine_programs_left"] = json!(there(&programs));
    report["windows_after_the_rounds"] = json!(labels(app));
    report["open_after_the_rounds"] = json!(shared.with(|held| held.desk.labels()));
    // Opened once more, for the app to quit with every project open, as a reader quits it:
    // a line is typed in each as it goes.
    let open = all_open().map_err(|what| format!("after the rounds: {what}"))?;
    report["windows_at_the_end"] = json!(labels(app));
    report["open_at_the_end"] = json!(open);
    Ok(())
}

/// The check of the example projects: each opened as a copy through the start window's own
/// list, one after another, and verified by the engine of the window it opens in.
fn run_examples(app: &AppHandle, report: &mut Value) -> Result<(), String> {
    let shared = app.state::<Shared>();
    report["start"] = drawn(app, START)?;
    let names: Vec<String> = report["start"]["examples"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|name| name.as_str().map(str::to_string))
        // The name goes into a script of the page's: a name that is not plain is none.
        .filter(|name| zemp_desktop_core::zipped::example_file(name).is_some())
        .collect();
    if names.is_empty() {
        return Err("the start window lists no example project".to_string());
    }
    report["opened"] = json!([]);
    for name in &names {
        let said = |what: String| format!("{name}: {what}");
        app.get_webview_window(START)
            .ok_or_else(|| said("the start window has gone".to_string()))?
            .eval(format!(
                "window.dispatchEvent(new CustomEvent('{CHECK_EXAMPLE}', {{ detail: '{name}' }}))"
            ))
            .map_err(|why| said(why.to_string()))?;
        if !until(|| !shared.with(|held| held.desk.is_empty())) {
            return Err(said(format!(
                "it was not opened: the start window shows {}",
                look(app, START)
            )));
        }
        let label = shared
            .with(|held| held.desk.labels().into_iter().next())
            .ok_or_else(|| said("its project is no longer open".to_string()))?;
        let window = drawn_where(app, &label, "named the engine at its foot", |seen| {
            seen["files"]["chosen"].is_string() && seen["engine"]["version"].is_string()
        })
        .map_err(said)?;
        let folder = shared.with(|held| {
            held.desk
                .root_of(&label)
                .map(|root| root.display().to_string())
        });
        if !until(|| app.get_webview_window(START).is_none()) {
            return Err(said("the start window did not go".to_string()));
        }
        ask(app, &label, CHECK_VERIFY).map_err(said)?;
        let done = "said how its package was verified";
        let verified = drawn_within(app, &label, done, VERIFYING, |seen| {
            seen["verified"].is_object()
        })
        .map_err(said)?["verified"]
            .clone();
        if let Some(opened) = report["opened"].as_array_mut() {
            opened.push(json!({
                "name": name,
                "folder": folder,
                "title": title_of(app, &label),
                "shown": window["files"]["chosen"],
                "verified": verified,
            }));
        }
        shared.with(|held| held.drawn.remove(START));
        app.get_webview_window(&label)
            .ok_or_else(|| said("its window has gone".to_string()))?
            .close()
            .map_err(|why| said(why.to_string()))?;
        if !until(|| shared.with(|held| held.desk.is_empty())) {
            return Err(said(
                "its project was not closed with its window".to_string(),
            ));
        }
        drawn(app, START).map_err(said)?;
    }
    report["windows_at_the_end"] = json!(labels(app));
    Ok(())
}

/// The first project the app made in a check, of a new project or of a zip: waited for, and
/// written down as its window shows it, with its folder, its lock and the list of projects
/// opened last. Its window's label.
fn the_one_made(app: &AppHandle, report: &mut Value) -> Result<String, String> {
    let shared = app.state::<Shared>();
    if !until(|| !shared.with(|held| held.desk.is_empty())) {
        return Err(format!(
            "no project was made and opened: the start window shows {}",
            look(app, START)
        ));
    }
    let label = shared
        .with(|held| held.desk.labels().into_iter().next())
        .ok_or("the project made is no longer open")?;
    report["made_label"] = json!(label);
    report["made"] = drawn(app, &label)?;
    report["made_title"] = json!(title_of(app, &label));
    let root = shared
        .with(|held| held.desk.root_of(&label).map(Path::to_path_buf))
        .ok_or("the window of the project made holds no project")?;
    report["folder"] = json!(root.display().to_string());
    report["lock_while_open"] = json!(lock_text(&root));
    report["start_closed_on_making"] = json!(until(|| app.get_webview_window(START).is_none()));
    report["windows_after_making"] = json!(labels(app));
    report["recent"] = json!(shared.with(|held| {
        held.recents
            .as_ref()
            .map(|recents| recents.list().to_vec())
            .unwrap_or_default()
    }));
    Ok(label)
}

/// Ask the start window to do what a reader would with the form it shows: type a name in
/// the form of a new project and press Create (`CHECK_NEW`), or press Open in the form of a
/// zip (`CHECK_ZIP`).
/// The Mac's own parts of every open window, each light or dark, by the window's label.
fn natives(app: &AppHandle) -> Value {
    let mut seen = serde_json::Map::new();
    for label in labels(app) {
        let theme = app
            .get_webview_window(&label)
            .and_then(|window| window.theme().ok());
        seen.insert(label, json!(theme.map(|theme| theme.to_string())));
    }
    Value::Object(seen)
}

/// A view was chosen: wait until each of `windows` wears it, with the Mac's own parts of the
/// window in the theme its page is in, and give what each then drew and what the Mac's parts
/// are. A page is asked again until it says so, since "as the computer" reaches a page by
/// the Mac's own news, which may come a moment after the core's.
fn worn(app: &AppHandle, windows: &[&str], theme: &str, text: &str) -> Result<Value, String> {
    let shared = app.state::<Shared>();
    let mut seen = serde_json::Map::new();
    for label in windows {
        let window = app
            .get_webview_window(label)
            .ok_or(format!("the window {label} has gone"))?;
        let mut last = Value::Null;
        let wears = until(|| {
            shared.with(|held| held.drawn.remove(*label));
            crate::windows::nudge(&window);
            let Ok(drew) = drawn(app, label) else {
                return false;
            };
            let native = window.theme().ok().map(|theme| theme.to_string());
            let holds = drew["view"]["theme"] == theme
                && drew["view"]["text"] == text
                && (theme == "computer" || drew["theme"] == theme)
                && json!(native) == drew["theme"];
            last = json!({ "drew": drew, "native": native });
            holds
        });
        if !wears {
            return Err(format!(
                "the window {label} did not come to wear the view {theme}, {text} within {} seconds: {last}",
                PATIENCE.as_secs()
            ));
        }
        seen.insert((*label).to_string(), last);
    }
    Ok(json!({ "chosen": { "theme": theme, "text": text }, "windows": seen }))
}

fn press(app: &AppHandle, asked: &str) -> Result<(), String> {
    app.get_webview_window(START)
        .ok_or("the start window has gone")?
        .eval(format!("window.dispatchEvent(new Event('{asked}'))"))
        .map_err(|why| why.to_string())
}

/// Where a window lies on its screen: the free area of the screen, and the window, each as
/// its left, its top, its width and its height in points; and what the window was made for,
/// the free area as it stood then and where the window was asked to lie in it.
fn placed(app: &AppHandle, label: &str) -> Option<Value> {
    let window = app.get_webview_window(label)?;
    let (area, frame) = crate::windows::lies(&window)?;
    let listed = |rect: zemp_desktop_core::place::Rect| [rect.x, rect.y, rect.width, rect.height];
    let made = app
        .state::<Shared>()
        .with(|held| held.placed.get(label).copied());
    Some(json!({
        "area": listed(area),
        "window": listed(frame),
        "made": made.map(|(area, asked)| json!({ "area": listed(area), "asked": listed(asked) })),
    }))
}

/// Ask a project's window to type a line in the file it shows.
fn type_in(app: &AppHandle, label: &str) -> Result<(), String> {
    ask(app, label, CHECK_TYPE)
}

/// Ask a project's window, in a check, to do what one of the page's own events asks for.
fn ask(app: &AppHandle, label: &str, asked: &str) -> Result<(), String> {
    app.get_webview_window(label)
        .ok_or("the project's window has gone")?
        .eval(format!("window.dispatchEvent(new Event('{asked}'))"))
        .map_err(|why| why.to_string())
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
    drawn_within(app, label, done, PATIENCE, holds)
}

/// The same, waited for as long as `patience` says.
fn drawn_within(
    app: &AppHandle,
    label: &str,
    done: &str,
    patience: Duration,
    holds: impl Fn(&Value) -> bool,
) -> Result<Value, String> {
    let shared = app.state::<Shared>();
    let mut found = None;
    until_within(patience, || {
        found = shared
            .with(|held| held.drawn.get(label).cloned())
            .filter(&holds);
        found.is_some()
    });
    found.ok_or_else(|| {
        format!(
            "the window {label} had not {done} within {} seconds",
            patience.as_secs()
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

/// Those of `programs`, each by the system's own number, that are still there: as the
/// system's own list of what is running has them.
fn there(programs: &[u32]) -> Vec<u32> {
    if programs.is_empty() {
        return Vec::new();
    }
    let asked: Vec<String> = programs.iter().map(u32::to_string).collect();
    let listed = zemp_desktop_core::programs::output(std::process::Command::new("/bin/ps").args([
        "-o",
        "pid=",
        "-p",
        &asked.join(","),
    ]));
    match listed {
        Ok(listed) => String::from_utf8_lossy(&listed.stdout)
            .lines()
            .filter_map(|line| line.trim().parse().ok())
            .filter(|pid| programs.contains(pid))
            .collect(),
        // Where the list cannot be had, none is said to have gone.
        Err(_) => programs.to_vec(),
    }
}

/// Wait until something holds, or patience runs out. Whether it came to hold.
fn until(holds: impl FnMut() -> bool) -> bool {
    until_within(PATIENCE, holds)
}

/// The same, for as long as `patience` says.
fn until_within(patience: Duration, mut holds: impl FnMut() -> bool) -> bool {
    let began = Instant::now();
    loop {
        if holds() {
            return true;
        }
        if began.elapsed() > patience {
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
