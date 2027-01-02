//! What the page may ask of the core, and all of it (`commands.in`).

use std::path::PathBuf;

use serde::Serialize;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, State, WebviewWindow};
use zemp_desktop_core::copied;
use zemp_desktop_core::desk::NotHeld;
use zemp_desktop_core::desk::{self, START};
use zemp_desktop_core::engine::{self, Taken, Which};
use zemp_desktop_core::folder::{Entry, Folder, Kind};
use zemp_desktop_core::keeping::{Disk, File};
use zemp_desktop_core::making::Place;
use zemp_desktop_core::view::View;
use zemp_desktop_core::words::Refusal;
use zemp_desktop_core::{files, project, words};

use crate::leaving;
use crate::making;
use crate::opening::{self, Opening};
use crate::sharing;
use crate::state::Shared;
use crate::windows;
use crate::zips;

/// What a window is, as its page is told when it asks.
#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum ThisWindow {
    /// The start window.
    Start {
        /// What its foot says of the projects open, each in a window of its own.
        open: String,
        /// Where a new project is made unless the reader chooses another place; nothing
        /// where the system names no folder of documents.
        place: Option<Place>,
        /// What the window is to begin, said once: the form of a new project, where it was
        /// asked for from the menu.
        begin: Option<&'static str>,
        /// How the reader chose to see the app: the theme and the size of the text.
        view: View,
        /// Whether the app is checking itself, and wants to be told what was drawn.
        checking: bool,
    },
    /// The window of a project.
    Project {
        /// Where the project lies.
        folder: String,
        /// The same, as the window shows it: from the reader's own folder.
        shown: String,
        /// What the project is called.
        name: String,
        /// The text of its `zeff.toml` as it stands, or nothing if it can no longer be read.
        manifest: Option<String>,
        /// What this window is to say, each said once.
        notes: Vec<String>,
        /// How the reader chose to see the app: the theme and the size of the text.
        view: View,
        /// Whether the app is checking itself, and wants to be told what was drawn.
        checking: bool,
    },
}

/// A project opened before, as the start window lists it.
#[derive(Debug, Serialize)]
pub struct RecentRow {
    /// Where the project lies.
    folder: String,
    /// The same, as the window shows it.
    shown: String,
    /// The text of its `zeff.toml`, or nothing if the folder is no project now.
    manifest: Option<String>,
    /// Why the folder is no project now, in a few words, where it is not.
    missing: Option<&'static str>,
    /// When it was last opened, in milliseconds since the start of 1970.
    opened: u64,
}

/// What this window is, and what it is to say. A window asks when it is made, and again when
/// it is brought forward or told that there is something new.
#[tauri::command]
pub async fn this_window(
    app: AppHandle,
    window: WebviewWindow,
    shared: State<'_, Shared>,
) -> Result<ThisWindow, String> {
    let label = window.label().to_string();
    let checking = shared.checking();
    if label == START {
        let (open, begin) = shared.with(|held| (held.desk.labels().len(), held.begin.take()));
        return Ok(ThisWindow::Start {
            open: words::open_said(open),
            place: making::usual_place(&app),
            begin,
            view: shared.view(),
            checking,
        });
    }
    let open = shared.with(|held| {
        let root = held.desk.root_of(&label)?.to_path_buf();
        let name = held.desk.name_of(&label)?.to_string();
        Some((root, name))
    });
    let Some((root, name)) = open else {
        return Err(format!("the window {label} holds no project"));
    };
    let home = app.path().home_dir().ok();
    Ok(ThisWindow::Project {
        folder: root.display().to_string(),
        shown: project::shown(&root, home.as_deref()),
        name,
        manifest: project::read(&root).ok().map(|project| project.manifest),
        notes: shared.notes(&label),
        view: shared.view(),
        checking,
    })
}

/// The projects opened last, the latest first.
#[tauri::command]
pub async fn recent_projects(
    app: AppHandle,
    shared: State<'_, Shared>,
) -> Result<Vec<RecentRow>, String> {
    let home = app.path().home_dir().ok();
    let list = shared.with(|held| {
        held.recents
            .as_ref()
            .map(|recents| recents.list().to_vec())
            .unwrap_or_default()
    });
    Ok(list
        .into_iter()
        .map(|recent| {
            let folder = PathBuf::from(&recent.folder);
            let (manifest, missing) = match project::read(&folder) {
                Ok(project) => (Some(project.manifest), None),
                Err(why) => (None, Some(words::row_state(&why))),
            };
            RecentRow {
                shown: project::shown(&folder, home.as_deref()),
                manifest,
                missing,
                folder: recent.folder,
                opened: recent.opened,
            }
        })
        .collect())
}

/// Open folder: the system's own choice of a folder, then the project in a window of its own.
#[tauri::command]
pub async fn open_folder(app: AppHandle, window: WebviewWindow) -> Result<Opening, String> {
    Ok(opening::choose_and_open(&app, Some(window)).await)
}

/// Open a project the start window lists.
#[tauri::command]
pub async fn open_project(
    app: AppHandle,
    window: WebviewWindow,
    folder: String,
) -> Result<Opening, String> {
    Ok(opening::open(&app, &PathBuf::from(folder), Some(window), true).await)
}

/// Choose place: the system's own choice of a folder, for a new project to be made in. The
/// place chosen, or nothing where none was.
#[tauri::command]
pub async fn choose_place(app: AppHandle, window: WebviewWindow) -> Result<Option<Place>, Refusal> {
    if window.label() != START {
        return Err(words::not_the_start_window());
    }
    Ok(making::choose(&app, window).await)
}

/// New project: a project called `name` made in `place`, as `zeff new` makes one, and opened
/// in a window of its own. Where it is not made, the reason is given for the form to show.
#[tauri::command]
pub async fn new_project(
    app: AppHandle,
    window: WebviewWindow,
    name: String,
    place: String,
) -> Result<Opening, Refusal> {
    if window.label() != START {
        return Err(words::not_the_start_window());
    }
    making::create(&app, window, name, place).await
}

/// The start window alone opens a zip, as it alone makes a project.
fn from_the_start(window: &WebviewWindow) -> Result<(), Refusal> {
    if window.label() == START {
        Ok(())
    } else {
        Err(words::not_the_start_window())
    }
}

/// Open a zip: the system's own choice of a file, given to the window as it is, with what
/// it is called and the most a zip may hold here (`zipped::framed`); or nothing where none
/// was chosen. The window's reader proves it before anything is written.
#[tauri::command]
pub async fn choose_zip(app: AppHandle, window: WebviewWindow) -> Result<Response, Refusal> {
    from_the_start(&window)?;
    Ok(match zips::choose(&app, window).await? {
        Some(framed) => Response::new(framed),
        None => Response::new("null".to_string()),
    })
}

/// An example project the app carries, by its name among them: its zip, given to the window
/// as a chosen zip is.
#[tauri::command]
pub async fn example_zip(
    app: AppHandle,
    window: WebviewWindow,
    name: String,
) -> Result<Response, Refusal> {
    from_the_start(&window)?;
    zips::example(&app, &name).await.map(Response::new)
}

/// Begin the folder of a zip's project in `place`, beside which it is built until it is whole.
#[tauri::command]
pub async fn zip_begin(
    app: AppHandle,
    window: WebviewWindow,
    place: String,
) -> Result<(), Refusal> {
    from_the_start(&window)?;
    zips::begin(&app, place).await
}

/// A file of the zip, as the window's reader proved it: the message is the file's bytes
/// themselves, and its path in the project travels beside them (`files::PATH_HEADER`).
#[tauri::command]
pub async fn zip_file(
    app: AppHandle,
    window: WebviewWindow,
    request: Request<'_>,
) -> Result<(), Refusal> {
    from_the_start(&window)?;
    let (path, bytes) = sent(&request)?;
    zips::file(&app, path, bytes).await
}

/// Share, Export project: the zip a project's window wrote of its project, saved where the
/// reader chooses. The message is the zip's bytes themselves, and the name it is offered
/// under travels beside them, as a file's path does (`files::PATH_HEADER`). What was saved,
/// or nothing where no place was chosen. A project's window alone exports.
#[tauri::command]
pub async fn export_project(
    app: AppHandle,
    window: WebviewWindow,
    shared: State<'_, Shared>,
    request: Request<'_>,
) -> Result<Option<sharing::Saved>, Refusal> {
    let (name, bytes) = sent(&request)?;
    folder_of(&window, &shared)?;
    sharing::export(&app, window, name, bytes).await
}

/// Output, Export: one result as the window holds it of the engine, saved where the reader
/// chooses. The message is the result's bytes themselves, and the name it is offered under
/// travels beside them, as with a project's zip. What was saved, or nothing where no place
/// was chosen. A project's window alone exports.
#[tauri::command]
pub async fn export_result(
    app: AppHandle,
    window: WebviewWindow,
    shared: State<'_, Shared>,
    request: Request<'_>,
) -> Result<Option<sharing::Saved>, Refusal> {
    let (name, bytes) = sent(&request)?;
    folder_of(&window, &shared)?;
    sharing::export_result(&app, window, name, bytes).await
}

/// Share, Open a zip: the start window is shown, or brought forward, and asked to begin the
/// choice of a zip, as File, Open a zip of the Mac's menu bar does.
#[tauri::command]
pub async fn ask_for_zip(app: AppHandle) -> Result<(), Refusal> {
    zips::ask(&app);
    Ok(())
}

/// View: the theme and the size of the text the reader chose, in any window. It is the whole
/// app's: it is kept in the app's settings, the Mac's own parts of every window follow the
/// theme (`windows::dress`), and every window is told to ask again, so that each page shows
/// the same. The view as it now stands is given back.
#[tauri::command]
pub async fn set_view(
    app: AppHandle,
    shared: State<'_, Shared>,
    view: View,
) -> Result<View, String> {
    let kept = shared.with(|held| held.view.as_mut().map(|views| views.choose(view)));
    if let Some(Err(why)) = kept {
        // The view holds for this run all the same, and is the usual one at the next start.
        eprintln!("Zemp Desktop: the view could not be kept: {why}");
    }
    windows::dress(&app, view.theme);
    windows::nudge_all(&app);
    Ok(shared.view())
}

/// Put a text on the clipboard: cells of a frame, or a statement, that the reader copied. The
/// core is never asked what the clipboard holds.
#[tauri::command]
pub async fn copy_text(text: String) -> Result<(), Refusal> {
    copied::copy(std::path::Path::new(copied::PROGRAM), &text)
}

/// A folder of the zip that holds nothing, by its path in the project.
#[tauri::command]
pub async fn zip_folder(
    app: AppHandle,
    window: WebviewWindow,
    path: String,
) -> Result<(), Refusal> {
    from_the_start(&window)?;
    zips::folder(&app, path).await
}

/// The zip's project is whole: its folder is given its name, with a number after it where a
/// folder of that name is there, and opened in a window of its own. `zip` is what the zip is
/// called.
#[tauri::command]
pub async fn zip_finish(
    app: AppHandle,
    window: WebviewWindow,
    zip: String,
) -> Result<Opening, Refusal> {
    from_the_start(&window)?;
    zips::finish(&app, window, zip).await
}

/// In a check: what this window drew, for the report. Outside a check the app keeps nothing of
/// what a page says of itself.
#[tauri::command]
pub async fn check_drawn(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    drawn: serde_json::Value,
) -> Result<(), String> {
    if !shared.checking() {
        return Err("the app is not checking itself".to_string());
    }
    let label = window.label().to_string();
    if !(label == START || desk::is_project(&label)) {
        return Err(format!("the window {label} is not one of the app's"));
    }
    shared.trace(&format!("{label}: drew"));
    shared.with(|held| held.drawn.insert(label, drawn));
    Ok(())
}

/// The folder of the project the asking window holds. A command on files names no folder: a
/// window acts on its own project and on no other, and only while the app holds that
/// project's lock.
fn folder_of(window: &WebviewWindow, shared: &Shared) -> Result<Folder, Refusal> {
    shared.with(|held| files::folder_of(&held.desk, window.label()))
}

/// Do the work of a command on files away from the thread that answers the windows: a disk
/// may be slow, and a file is put on the disk before its writing is said to be done.
async fn away<T, W>(work: W) -> Result<T, Refusal>
where
    T: Send + 'static,
    W: FnOnce() -> Result<T, Refusal> + Send + 'static,
{
    match tauri::async_runtime::spawn_blocking(work).await {
        Ok(done) => done,
        Err(why) => Err(words::not_finished(&why.to_string())),
    }
}

/// What the folder at `path` of this window's project holds.
#[tauri::command]
pub async fn files_list(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    path: String,
) -> Result<Vec<Entry>, Refusal> {
    let folder = folder_of(&window, &shared)?;
    away(move || files::list(&folder, &path)).await
}

/// What is at `path` of this window's project: a file, a folder, or nothing.
#[tauri::command]
pub async fn files_kind(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    path: String,
) -> Result<Option<Kind>, Refusal> {
    let folder = folder_of(&window, &shared)?;
    away(move || files::kind(&folder, &path)).await
}

/// The bytes of the file at `path` of this window's project, as they are and not as text; or
/// nothing, where there is no file.
#[tauri::command]
pub async fn files_read(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    path: String,
) -> Result<Response, Refusal> {
    let folder = folder_of(&window, &shared)?;
    let bytes = away(move || files::read(&folder, &path)).await?;
    Ok(match bytes {
        Some(bytes) => Response::new(bytes),
        None => Response::new("null".to_string()),
    })
}

/// A file as a window sends one to be written: the message is the file's bytes themselves,
/// and its path travels beside them (`files::PATH_HEADER`).
fn sent(request: &Request<'_>) -> Result<(String, Vec<u8>), Refusal> {
    let path = request
        .headers()
        .get(files::PATH_HEADER)
        .and_then(|sent| sent.to_str().ok())
        .and_then(files::path_of_hex)
        .ok_or_else(|| words::ill_asked("its path"))?;
    let bytes = match request.body() {
        InvokeBody::Raw(bytes) => Some(bytes.clone()),
        InvokeBody::Json(serde_json::Value::Array(numbers)) => files::bytes_of_numbers(numbers),
        InvokeBody::Json(_) => None,
    }
    .ok_or_else(|| words::ill_asked("its bytes"))?;
    Ok((path, bytes))
}

/// Write a file of this window's project, whole.
#[tauri::command]
pub async fn files_write(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    request: Request<'_>,
) -> Result<(), Refusal> {
    let (path, bytes) = sent(&request)?;
    let folder = folder_of(&window, &shared)?;
    away(move || files::write(&folder, &path, &bytes)).await
}

/// A text as a window sends one to be kept: its path, what it was typed over, where the
/// window says so, and the text itself. What it was typed over travels with the text
/// (`files::OVER_HEADER`).
fn sent_to_keep(request: &Request<'_>) -> Result<(String, Option<Disk>, Vec<u8>), Refusal> {
    let (path, bytes) = sent(request)?;
    let ill_said = || words::ill_asked("what it was typed over");
    let over = match request.headers().get(files::OVER_HEADER) {
        Some(over) => Some(over.to_str().map_err(|_| ill_said())?),
        None => None,
    };
    let (over, text) = files::kept_of(over, bytes).ok_or_else(ill_said)?;
    Ok((path, over, text))
}

/// Keep what was typed in a file of this window's project: the text the file is now to hold,
/// and with the first text of a file, what the file held when the window read it. It is
/// written a moment after the typing pauses, and before the window closes, over what the
/// window last saw of the file and over nothing else (`zemp_desktop_core::keeping`). The text
/// is kept whatever has become of the folder, so that what cannot be written is said, and
/// asked about when the window closes; only a window that holds no project is refused.
#[tauri::command]
pub async fn files_keep(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    request: Request<'_>,
) -> Result<(), Refusal> {
    let (path, over, text) = sent_to_keep(&request)?;
    let label = window.label();
    if !shared.with(|held| held.desk.root_of(label).is_some()) {
        return Err(Refusal::from(NotHeld::NoProject));
    }
    shared
        .saver
        .keep(File::of(label, &path), text, over)
        .map_err(Refusal::from)
}

/// Wait until what was kept for a file of this window's project is on the disk. Where it
/// could not be written, the reason is given, and the text is kept still.
#[tauri::command]
pub async fn files_kept(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    path: String,
) -> Result<(), Refusal> {
    let saver = shared.saver.clone();
    let file = File::of(window.label(), &path);
    away(move || saver.kept(&file)).await
}

/// Forget what was kept for a file of this window's project: its reader took the file as the
/// disk has it, in place of what was typed. Nothing of that text is written afterwards.
#[tauri::command]
pub async fn files_forget(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    path: String,
) -> Result<(), Refusal> {
    shared.saver.let_go(&File::of(window.label(), &path));
    Ok(())
}

/// This window's page has given the core everything typed in it. A window that was asked to
/// close asks its page for that first (`leaving::LEAVING`), and closes on this answer; from
/// a window that was not asked to close, it does nothing.
#[tauri::command]
pub async fn leaving_given(app: AppHandle, window: WebviewWindow) -> Result<(), Refusal> {
    leaving::given(&app, window.label(), None);
    Ok(())
}

/// Start one of this window's two engine programs on the window's project: `runs`, which
/// runs the reader's scripts, or `checks`, which answers the editor's checks. The page is
/// given the number it speaks to the program under. The program reads the project's folder
/// itself; a window whose folder is no longer where it was opened is given none.
#[tauri::command]
pub async fn engine_start(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    which: String,
) -> Result<u64, Refusal> {
    let which = Which::named(&which)
        .ok_or_else(|| words::engine_ill_spoken("it named neither of a window's two programs"))?;
    let label = window.label().to_string();
    // A window that is going had its programs ended as it left the screen, and is given no
    // new one: nothing is to be answered to its page as it is destroyed (`windows::let_go`).
    if shared.with(|held| held.leaving.is_going(&label)) {
        return Err(words::engine_not_started("its window is closing"));
    }
    let root = shared
        .with(|held| held.desk.held_root(&label).map(|root| root.to_path_buf()))
        .map_err(Refusal::from)?;
    let engines = shared.engines.clone();
    away(move || engines.start(&label, which, &root)).await
}

/// A number that travels beside the bytes for an engine program.
fn number_beside(request: &Request<'_>, header: &str) -> Result<u64, Refusal> {
    request
        .headers()
        .get(header)
        .and_then(|sent| sent.to_str().ok())
        .and_then(|sent| sent.parse::<u64>().ok())
        .ok_or_else(|| words::engine_ill_spoken("bytes were sent without their number"))
}

/// Bytes for the input of one of this window's engine programs: the message is the bytes
/// themselves, and beside them travel the program's number and the piece's
/// (`engine::ENGINE_HEADER`, `engine::PIECE_HEADER`). The pieces of one program are written
/// in the order of their numbers, whichever reaches the core first.
#[tauri::command]
pub async fn engine_send(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    request: Request<'_>,
) -> Result<(), Refusal> {
    let number = number_beside(&request, engine::ENGINE_HEADER)?;
    let piece = number_beside(&request, engine::PIECE_HEADER)?;
    let bytes = match request.body() {
        InvokeBody::Raw(bytes) => Some(bytes.clone()),
        InvokeBody::Json(serde_json::Value::Array(numbers)) => files::bytes_of_numbers(numbers),
        InvokeBody::Json(_) => None,
    }
    .ok_or_else(|| words::engine_ill_spoken("what was sent was no bytes"))?;
    shared.engines.send(window.label(), number, piece, bytes)
}

/// What one of this window's engine programs has written since the page last took, waited
/// for: its bytes as they are; or, once the program has ended and all it wrote was taken,
/// `{"ended": …}` with what it said as it went.
#[tauri::command]
pub async fn engine_take(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    number: u64,
) -> Result<Response, Refusal> {
    let (engines, label) = (shared.engines.clone(), window.label().to_string());
    Ok(match away(move || engines.take(&label, number)).await? {
        Taken::Bytes(bytes) => Response::new(bytes),
        Taken::Ended(said) => Response::new(serde_json::json!({ "ended": said }).to_string()),
    })
}

/// End one of this window's engine programs: its input is closed, and it goes.
#[tauri::command]
pub async fn engine_end(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    number: u64,
) -> Result<(), Refusal> {
    shared.engines.end(window.label(), number)
}

/// Make a folder of this window's project, and the folders above it.
#[tauri::command]
pub async fn files_make(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    path: String,
) -> Result<(), Refusal> {
    let folder = folder_of(&window, &shared)?;
    away(move || files::make(&folder, &path)).await
}

/// Remove a file of this window's project, or a folder with all it holds.
#[tauri::command]
pub async fn files_remove(
    window: WebviewWindow,
    shared: State<'_, Shared>,
    path: String,
) -> Result<(), Refusal> {
    let folder = folder_of(&window, &shared)?;
    away(move || files::remove(&folder, &path)).await
}
