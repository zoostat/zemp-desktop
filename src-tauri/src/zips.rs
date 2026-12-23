//! Open a zip: the choice of the file, and the folder made from what the window proved.
//!
//! What is read, what is made, and how, is the core's (`zemp_desktop_core::zipped`). Here the
//! app shows the system's own choice of a file, gives the chosen file to the start window,
//! takes back what the window's reader proved of it, file by file, and opens the folder that
//! was made in a window of its own.

use std::path::PathBuf;

use tauri::{AppHandle, Manager, WebviewWindow};
use zemp_desktop_core::words::{self, Refusal};
use zemp_desktop_core::zipped::{self, NotUnpacked, Unpacking};

use crate::opening::{self, Opening};
use crate::state::Shared;
use crate::{dialogs, making};

/// Open a zip: the system's own choice of a file. The file chosen is given as it crosses to
/// the window (`zipped::framed`), or nothing where none was chosen. Nothing is chosen while
/// another choice is on the screen, and nothing in a check, where nobody is there to choose.
pub async fn choose(app: &AppHandle, window: WebviewWindow) -> Result<Option<Vec<u8>>, Refusal> {
    let shared = app.state::<Shared>();
    if shared.checking() || shared.with(|held| std::mem::replace(&mut held.choosing, true)) {
        return Ok(None);
    }
    let chosen = dialogs::choose_file(
        app,
        Some(window),
        dialogs::Kind {
            title: "Choose a zip to open",
            called: "Zip",
            endings: &["zip"],
        },
    )
    .await;
    shared.with(|held| held.choosing = false);
    let Some(zip) = chosen else {
        return Ok(None);
    };
    let home = app.path().home_dir().ok();
    let read = tauri::async_runtime::spawn_blocking(move || {
        zipped::read(&zip).map(|chosen| zipped::framed(&chosen))
    })
    .await
    .map_err(|why| words::not_finished(&why.to_string()))?;
    read.map(Some)
        .map_err(|why| words::zip_not_read(&why, home.as_deref()))
}

/// Do a piece of the work of a zip away from the thread that answers the windows.
async fn away<T, W>(work: W) -> Result<T, Refusal>
where
    T: Send + 'static,
    W: FnOnce() -> T + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|why| words::not_finished(&why.to_string()))
}

/// Begin the folder of a zip's project in `place`: the usual place, or one the reader chose
/// in this run of the app, as for a new project. A folder begun before and never finished is
/// given up, and what was built of it taken away.
pub async fn begin(app: &AppHandle, place: String) -> Result<(), Refusal> {
    let shared = app.state::<Shared>();
    let place = PathBuf::from(place);
    if !shared.with(|held| held.places.known(making::usual(app).as_deref(), &place)) {
        return Err(words::place_not_chosen());
    }
    let before = shared.with(|held| held.unpacking.take());
    let home = app.path().home_dir().ok();
    let begun = away(move || {
        drop(before);
        Unpacking::begin(&place)
    })
    .await?
    .map_err(|why| words::not_unpacked(&why, home.as_deref()))?;
    shared.with(|held| held.unpacking = Some(begun));
    Ok(())
}

/// Take a file or a folder of the zip into the folder being made. Where it is refused, the
/// folder is given up: the whole project is made, or none of it.
async fn take<W>(app: &AppHandle, work: W) -> Result<(), Refusal>
where
    W: FnOnce(&mut Unpacking) -> Result<(), NotUnpacked> + Send + 'static,
{
    let shared = app.state::<Shared>();
    let Some(mut unpacking) = shared.with(|held| held.unpacking.take()) else {
        return Err(words::nothing_unpacking());
    };
    let home = app.path().home_dir().ok();
    // Where it is refused the folder is given up there, away from the windows: what was
    // built is taken away with it.
    let taken = away(move || work(&mut unpacking).map(|()| unpacking))
        .await?
        .map_err(|why| words::not_unpacked(&why, home.as_deref()))?;
    shared.with(|held| held.unpacking = Some(taken));
    Ok(())
}

/// Take a file of the zip, by its path in the project.
pub async fn file(app: &AppHandle, path: String, bytes: Vec<u8>) -> Result<(), Refusal> {
    take(app, move |unpacking| unpacking.file(&path, &bytes)).await
}

/// Take a folder of the zip that holds nothing, by its path in the project.
pub async fn folder(app: &AppHandle, path: String) -> Result<(), Refusal> {
    take(app, move |unpacking| unpacking.folder(&path)).await
}

/// The project is whole: its folder is given its name and opened in a window of its own.
/// `zip` is what the zip is called. Where the folder is not made, the reason is given for
/// the window to show; where it is made and cannot be opened, the app has said why itself.
pub async fn finish(
    app: &AppHandle,
    window: WebviewWindow,
    zip: String,
) -> Result<Opening, Refusal> {
    let shared = app.state::<Shared>();
    let Some(unpacking) = shared.with(|held| held.unpacking.take()) else {
        return Err(words::nothing_unpacking());
    };
    let home = app.path().home_dir().ok();
    let made = away(move || unpacking.finish(&zip)).await?;
    match made {
        Ok(folder) => Ok(opening::open(app, &folder, Some(window), false).await),
        Err(why) => Err(words::not_unpacked(&why, home.as_deref())),
    }
}
