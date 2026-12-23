//! A window's six actions on its project's files, as they are answered.
//!
//! The app's commands and the bridge of the browser tests both come through here, so that a
//! page tested in a browser is answered by the very code that answers it in the app: the
//! folder is given only to the window that holds it (`desk`), every action is held inside it
//! (`folder`), and what is refused is told in the same words (`words`).
//!
//! What was typed in a window is written through here too, and over nothing but what the
//! window last saw of the file (`write_over`; release 0.1, step 4d).

use std::sync::Mutex;

use crate::desk::Desk;
use crate::folder::{Entry, Folder, Kind, Looked};
use crate::keeping::Disk;
use crate::words::{self, Refusal};

/// One change of a project's files at a time: a file being written has one name beside its
/// place, which two writes of it at once would share.
static CHANGING: Mutex<()> = Mutex::new(());

fn changing<T>(change: impl FnOnce() -> T) -> T {
    let _one = CHANGING
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    change()
}

fn told<T>(done: Result<T, crate::folder::Refused>) -> Result<T, Refusal> {
    done.map_err(|refused| Refusal::from(&refused))
}

/// The folder of the project that the window under `label` holds.
pub fn folder_of(desk: &Desk, label: &str) -> Result<Folder, Refusal> {
    let root = desk.held_root(label).map_err(Refusal::from)?;
    told(Folder::at(root))
}

/// What the folder at `path` holds.
pub fn list(folder: &Folder, path: &str) -> Result<Vec<Entry>, Refusal> {
    told(folder.list(path))
}

/// What is at `path`.
pub fn kind(folder: &Folder, path: &str) -> Result<Option<Kind>, Refusal> {
    told(folder.kind(path))
}

/// The bytes of the file at `path`.
pub fn read(folder: &Folder, path: &str) -> Result<Option<Vec<u8>>, Refusal> {
    told(folder.read(path))
}

/// Write the file at `path`.
pub fn write(folder: &Folder, path: &str, bytes: &[u8]) -> Result<(), Refusal> {
    changing(|| told(folder.write(path, bytes)))
}

/// Write what was typed in the file at `path`, over what its window last saw of the file
/// and over nothing else. The file is looked at first. Where it holds what it is known to
/// hold, `over`, the text is written. Where it holds the very text to be written, there is
/// nothing to write, and the file is left as it lies. Where it holds anything else, another
/// program has changed it since: nothing is written, and the refusal says so
/// (`words::changed_outside`); and where it has gone, likewise (`words::removed_outside`).
/// What cannot be looked at is not written over: the reason is the one a reading gives. A
/// path that is never written, the engine's own folder among them, is said to be so before
/// anything is looked at.
///
/// The file is looked at twice: before anything is written, and once more when the new file
/// is whole on the disk beside it, in the moment before it takes the file's name. A change
/// that another program makes while the new file is being written is so seen like any
/// other. What is not seen is a change made in the instant between that second look and the
/// naming, a small part of a thousandth of a second: a system gives no way to look at a
/// file and replace it in one step. No change of the app's own falls between the two.
pub fn write_over(folder: &Folder, path: &str, over: &Disk, bytes: &[u8]) -> Result<(), Refusal> {
    write_over_while(folder, path, over, bytes, || ())
}

/// `write_over`, with `meanwhile` done when the new file is whole beside its place and
/// before the file is looked at for the second time: the tests' way in to what another
/// program does while a file is being written.
fn write_over_while(
    folder: &Folder,
    path: &str,
    over: &Disk,
    bytes: &[u8],
    meanwhile: impl FnOnce(),
) -> Result<(), Refusal> {
    changing(|| {
        told(folder.writable(path))?;
        let known = match over {
            Disk::Nothing => None,
            Disk::Holds(known) => Some(&known[..]),
        };
        let lengths = [bytes.len(), known.map_or(bytes.len(), <[u8]>::len)];
        // Whether the file, as it is found, is to be written: yes where it holds what it is
        // known to hold, no where it already holds the very text.
        let to_write = || -> Result<bool, Refusal> {
            match (told(folder.look(path, &lengths))?, known) {
                (Looked::Holds(held), _) if held == bytes => Ok(false),
                (Looked::Nothing, None) => Ok(true),
                (Looked::Holds(held), Some(known)) if held == known => Ok(true),
                (Looked::Nothing, Some(_)) => Err(words::removed_outside(path)),
                _ => Err(words::changed_outside(path)),
            }
        };
        if !to_write()? {
            return Ok(());
        }
        let mut then = Ok(true);
        told(folder.write_where(path, bytes, || {
            meanwhile();
            then = to_write();
            then == Ok(true)
        }))?;
        then.map(|_| ())
    })
}

/// Make the folder at `path`.
pub fn make(folder: &Folder, path: &str) -> Result<(), Refusal> {
    changing(|| told(folder.make(path)))
}

/// Remove what is at `path`.
pub fn remove(folder: &Folder, path: &str) -> Result<(), Refusal> {
    changing(|| told(folder.remove(path)))
}

/// Where the path of a file to be written travels from the page: beside the file's bytes,
/// which are the message itself, in a place that takes plain letters and digits alone. So the
/// path is sent as the hexadecimal digits of its bytes (`src/core/core.ts` names the same).
pub const PATH_HEADER: &str = "zemp-path";

/// Where what a text was typed over travels from the page, with a text to be kept: beside
/// the text, as the path does. `OVER_NOTHING` says that no file was there when the window
/// read it. A number says that one was, of that many bytes, and those bytes are then the
/// first of the message, with the text after them (`kept_of`). Without it, the text was
/// typed over what the core already knows the file to hold (`src/core/kept.ts` names the
/// same).
pub const OVER_HEADER: &str = "zemp-over";

/// What `OVER_HEADER` says where no file was there.
pub const OVER_NOTHING: &str = "nothing";

/// A text to be kept, as it was sent: what it was typed over, where the window says so, and
/// the text itself. `over` is what travelled under `OVER_HEADER`, and `sent` the bytes of
/// the message. `None` where the two do not agree: a length that is no number, or longer
/// than the message.
pub fn kept_of(over: Option<&str>, mut sent: Vec<u8>) -> Option<(Option<Disk>, Vec<u8>)> {
    let Some(over) = over else {
        return Some((None, sent));
    };
    if over == OVER_NOTHING {
        return Some((Some(Disk::Nothing), sent));
    }
    // A length is written in digits alone: no sign, no space.
    if over.is_empty() || !over.bytes().all(|digit| digit.is_ascii_digit()) {
        return None;
    }
    let length = over.parse::<usize>().ok()?;
    if length > sent.len() {
        return None;
    }
    let text = sent.split_off(length);
    Some((Some(Disk::holds(&sent)), text))
}

/// A file's bytes where the page could send them only as a list of numbers, each from 0 to
/// 255; `None` where the list holds anything else.
pub fn bytes_of_numbers(numbers: &[serde_json::Value]) -> Option<Vec<u8>> {
    numbers
        .iter()
        .map(|number| number.as_u64().and_then(|number| u8::try_from(number).ok()))
        .collect()
}

/// Bytes as two hexadecimal digits each.
pub fn hex_of(bytes: &[u8]) -> String {
    const DIGITS: &[u8; 16] = b"0123456789abcdef";
    let mut hex = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        hex.push(char::from(DIGITS[usize::from(byte >> 4)]));
        hex.push(char::from(DIGITS[usize::from(byte & 15)]));
    }
    hex
}

/// The bytes that hexadecimal digits stand for, or `None` where they are not digits in pairs.
pub fn bytes_of_hex(hex: &str) -> Option<Vec<u8>> {
    let (pairs, odd) = hex.as_bytes().as_chunks::<2>();
    if !odd.is_empty() {
        return None;
    }
    let digit = |letter: u8| char::from(letter).to_digit(16);
    pairs
        .iter()
        .map(|[high, low]| u8::try_from(digit(*high)? * 16 + digit(*low)?).ok())
        .collect()
}

/// The path that hexadecimal digits stand for, or `None` where they stand for no text.
pub fn path_of_hex(hex: &str) -> Option<String> {
    String::from_utf8(bytes_of_hex(hex)?).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lock::{self, Holder};
    use crate::project::MANIFEST;
    use crate::words;

    #[test]
    fn a_window_acts_on_the_folder_it_holds_and_on_no_other() {
        let dir = tempfile::tempdir().unwrap();
        let wages = dir.path().join("wages");
        std::fs::create_dir(&wages).unwrap();
        std::fs::write(wages.join(MANIFEST), "[project]\nname = \"wages\"\n").unwrap();
        let mut desk = Desk::default();
        desk.arrive(
            &wages,
            &Holder::this_process(lock::PROGRAM, "2026-12-23 19:00"),
        )
        .expect("opened");

        let folder = folder_of(&desk, "project-1").expect("the window holds its project");
        write(&folder, "scripts/main.zeff", b"let a = 1\n").unwrap();
        make(&folder, "data").unwrap();
        let names: Vec<_> = list(&folder, "")
            .unwrap()
            .into_iter()
            .map(|entry| entry.name)
            .collect();
        assert_eq!(names, [".zeff", "data", "scripts", "zeff.toml"]);
        assert_eq!(
            kind(&folder, "scripts/main.zeff").unwrap(),
            Some(Kind::File)
        );
        assert_eq!(
            read(&folder, "scripts/main.zeff").unwrap().as_deref(),
            Some(b"let a = 1\n".as_slice())
        );
        remove(&folder, "scripts").unwrap();
        assert_eq!(kind(&folder, "scripts").unwrap(), None);

        // What is refused is told with its kind and its sentence.
        let refused = write(&folder, ".zeff/open.lock", b"").unwrap_err();
        assert_eq!(refused.code, "engines-own");
        assert!(refused
            .said
            .starts_with("`.zeff/open.lock` lies in `.zeff`"));
        let refused = read(&folder, "../wages/zeff.toml").unwrap_err();
        assert_eq!(refused.code, "bad-path");

        // The start window holds no project, and a window whose folder has gone holds none
        // that it may act on.
        assert_eq!(
            folder_of(&desk, "start").unwrap_err(),
            Refusal {
                code: "no-project",
                said: words::NO_PROJECT_HERE.to_string()
            }
        );
        std::fs::rename(&wages, dir.path().join("moved")).unwrap();
        assert_eq!(
            folder_of(&desk, "project-1").unwrap_err(),
            Refusal {
                code: "gone",
                said: words::FOLDER_MOVED.to_string()
            }
        );
    }

    /// A project in a temporary place, with one script in it, and the folder it lies in.
    fn project() -> (tempfile::TempDir, std::path::PathBuf, Folder) {
        let dir = tempfile::tempdir().unwrap();
        let wages = std::fs::canonicalize(dir.path()).unwrap().join("wages");
        std::fs::create_dir_all(wages.join("scripts")).unwrap();
        std::fs::write(wages.join(MANIFEST), "[project]\nname = \"wages\"\n").unwrap();
        std::fs::write(wages.join("scripts/main.zeff"), "as read\n").unwrap();
        let folder = Folder::at(&wages).unwrap();
        (dir, wages, folder)
    }

    /// Which file lies at a place: another after it was written anew, since a file is
    /// written beside its place and moved into it.
    fn which(at: &std::path::Path) -> u64 {
        use std::os::unix::fs::MetadataExt;
        std::fs::metadata(at).unwrap().ino()
    }

    const SCRIPT: &str = "scripts/main.zeff";

    #[test]
    fn what_was_typed_is_written_over_what_the_window_saw_and_over_nothing_else() {
        let (_dir, wages, folder) = project();
        let at = wages.join(SCRIPT);
        let read = |at: &std::path::Path| std::fs::read_to_string(at).unwrap();
        let as_read = Disk::holds(b"as read\n");

        // The file holds what its window read: the text is written.
        write_over(&folder, SCRIPT, &as_read, b"typed\n").unwrap();
        assert_eq!(read(&at), "typed\n");

        // Another program has changed it since: nothing is written, and the change stays.
        // The file is told by what it holds, not by its length: these two are as long.
        std::fs::write(&at, "other\n").unwrap();
        let before = which(&at);
        let refused = write_over(&folder, SCRIPT, &Disk::holds(b"typed\n"), b"typed more\n");
        assert_eq!(refused, Err(words::changed_outside(SCRIPT)));
        assert_eq!(read(&at), "other\n");
        assert_eq!(which(&at), before);
        // Whatever its size: a file far larger than what was known is not so much as read.
        let large = std::fs::File::create(&at).unwrap();
        large.set_len(crate::folder::LARGEST_READ + 1).unwrap();
        drop(large);
        assert_eq!(
            write_over(&folder, SCRIPT, &Disk::holds(b"typed\n"), b"typed more\n"),
            Err(words::changed_outside(SCRIPT))
        );
        assert_eq!(
            std::fs::metadata(&at).unwrap().len(),
            crate::folder::LARGEST_READ + 1
        );

        // The reader chose what was typed: the window read the file as it is now, and the
        // text is written over that.
        std::fs::write(&at, "other\n").unwrap();
        write_over(&folder, SCRIPT, &Disk::holds(b"other\n"), b"typed more\n").unwrap();
        assert_eq!(read(&at), "typed more\n");

        // Another program has taken the file away: it is not written again.
        std::fs::remove_file(&at).unwrap();
        let refused = write_over(&folder, SCRIPT, &Disk::holds(b"typed more\n"), b"again\n");
        assert_eq!(refused, Err(words::removed_outside(SCRIPT)));
        assert!(!at.exists());
        // Nor where a folder now lies under its name: no file is there.
        std::fs::create_dir(&at).unwrap();
        let refused = write_over(&folder, SCRIPT, &Disk::holds(b"typed more\n"), b"again\n");
        assert_eq!(refused, Err(words::removed_outside(SCRIPT)));
        std::fs::remove_dir(&at).unwrap();

        // Written where no file was, by a window that knows none was there, with the folders
        // above it.
        write_over(&folder, SCRIPT, &Disk::Nothing, b"again\n").unwrap();
        assert_eq!(read(&at), "again\n");
        write_over(&folder, "notes/new.md", &Disk::Nothing, b"").unwrap();
        assert_eq!(read(&wages.join("notes/new.md")), "");
        // A file is there where the window knew of none: another program made it.
        let refused = write_over(&folder, SCRIPT, &Disk::Nothing, b"mine\n");
        assert_eq!(refused, Err(words::changed_outside(SCRIPT)));
        assert_eq!(read(&at), "again\n");
        // A file of no bytes is a file all the same.
        std::fs::write(wages.join("empty.md"), "").unwrap();
        assert_eq!(
            write_over(&folder, "empty.md", &Disk::Nothing, b"mine\n"),
            Err(words::changed_outside("empty.md"))
        );
        write_over(&folder, "empty.md", &Disk::holds(b""), b"mine\n").unwrap();
        assert_eq!(read(&wages.join("empty.md")), "mine\n");
    }

    #[test]
    fn what_another_program_does_while_a_file_is_being_written_is_not_written_over() {
        let (_dir, wages, folder) = project();
        let at = wages.join(SCRIPT);
        let read = |at: &std::path::Path| std::fs::read_to_string(at).unwrap();
        let as_read = Disk::holds(b"as read\n");
        let lying = || {
            let mut names: Vec<_> = std::fs::read_dir(at.parent().unwrap())
                .unwrap()
                .map(|entry| entry.unwrap().file_name())
                .collect();
            names.sort();
            names
        };
        let before = lying();

        // The file held what its window read when the writing began, and another program
        // changed it before the new file took its name: the change stays, the refusal says
        // so, and nothing is left beside the file.
        let refused = write_over_while(&folder, SCRIPT, &as_read, b"typed\n", || {
            std::fs::write(&at, "other\n").unwrap();
        });
        assert_eq!(refused, Err(words::changed_outside(SCRIPT)));
        assert_eq!(read(&at), "other\n");
        assert_eq!(lying(), before);
        // Whatever the change: text of the same length, and a file far larger.
        std::fs::write(&at, "as read\n").unwrap();
        let refused = write_over_while(&folder, SCRIPT, &as_read, b"typed\n", || {
            std::fs::write(&at, "as rEad\n").unwrap();
        });
        assert_eq!(refused, Err(words::changed_outside(SCRIPT)));
        assert_eq!(read(&at), "as rEad\n");
        std::fs::write(&at, "as read\n").unwrap();
        let refused = write_over_while(&folder, SCRIPT, &as_read, b"typed\n", || {
            let large = std::fs::File::create(&at).unwrap();
            large.set_len(crate::folder::LARGEST_READ + 1).unwrap();
        });
        assert_eq!(refused, Err(words::changed_outside(SCRIPT)));
        assert_eq!(
            std::fs::metadata(&at).unwrap().len(),
            crate::folder::LARGEST_READ + 1
        );
        assert_eq!(lying(), before);

        // Another program took the file away meanwhile: it is not written again.
        std::fs::write(&at, "as read\n").unwrap();
        let refused = write_over_while(&folder, SCRIPT, &as_read, b"typed\n", || {
            std::fs::remove_file(&at).unwrap();
        });
        assert_eq!(refused, Err(words::removed_outside(SCRIPT)));
        assert!(!at.exists());

        // Another program made a file meanwhile where the window knew of none: it stays.
        let refused = write_over_while(&folder, SCRIPT, &Disk::Nothing, b"typed\n", || {
            std::fs::write(&at, "theirs\n").unwrap();
        });
        assert_eq!(refused, Err(words::changed_outside(SCRIPT)));
        assert_eq!(read(&at), "theirs\n");
        // The same in folders that this write made for its file: the other program's file
        // stays in them.
        let new = wages.join("notes/2026/new.md");
        let refused = write_over_while(
            &folder,
            "notes/2026/new.md",
            &Disk::Nothing,
            b"mine\n",
            || {
                std::fs::create_dir_all(new.parent().unwrap()).unwrap();
                std::fs::write(&new, "theirs\n").unwrap();
            },
        );
        assert_eq!(refused, Err(words::changed_outside("notes/2026/new.md")));
        assert_eq!(read(&new), "theirs\n");

        // Another program wrote the very text meanwhile: there is nothing left to write, and
        // the file is left as that program wrote it.
        std::fs::write(&at, "as read\n").unwrap();
        let mut theirs = None;
        write_over_while(&folder, SCRIPT, &as_read, b"typed\n", || {
            std::fs::write(&at, "typed\n").unwrap();
            theirs = Some(which(&at));
        })
        .unwrap();
        assert_eq!(read(&at), "typed\n");
        assert_eq!(Some(which(&at)), theirs);
        assert_eq!(lying(), before);

        // Nothing happened meanwhile: the text is written, as ever.
        write_over_while(
            &folder,
            SCRIPT,
            &Disk::holds(b"typed\n"),
            b"typed more\n",
            || (),
        )
        .unwrap();
        assert_eq!(read(&at), "typed more\n");
        assert_eq!(lying(), before);
    }

    #[test]
    fn a_file_that_holds_the_very_text_to_be_written_is_left_as_it_lies() {
        let (_dir, wages, folder) = project();
        let at = wages.join(SCRIPT);
        let before = which(&at);
        // What was typed was taken back again: the text is what the file holds.
        write_over(&folder, SCRIPT, &Disk::holds(b"as read\n"), b"as read\n").unwrap();
        assert_eq!(which(&at), before);
        // Another program wrote the very text that was typed here: the two agree, and there
        // is nothing to ask and nothing to write.
        write_over(&folder, SCRIPT, &Disk::holds(b"long ago\n"), b"as read\n").unwrap();
        write_over(&folder, SCRIPT, &Disk::Nothing, b"as read\n").unwrap();
        assert_eq!(which(&at), before);
        assert_eq!(std::fs::read_to_string(&at).unwrap(), "as read\n");
        // A file marked read only that already holds the text is saved as it is.
        let mut marks = std::fs::metadata(&at).unwrap().permissions();
        marks.set_readonly(true);
        std::fs::set_permissions(&at, marks.clone()).unwrap();
        write_over(&folder, SCRIPT, &Disk::holds(b"as read\n"), b"as read\n").unwrap();
        // And is not written, as before, where the text is another.
        let refused = write_over(&folder, SCRIPT, &Disk::holds(b"as read\n"), b"typed\n");
        assert_eq!(refused.unwrap_err().code, "read-only");
        #[allow(clippy::permissions_set_readonly_false)]
        marks.set_readonly(false);
        std::fs::set_permissions(&at, marks).unwrap();

        // A file that another program wrote again with the same bytes holds what it held:
        // it is told by what it holds, not by when it was written.
        std::fs::write(&at, "as read\n").unwrap();
        write_over(&folder, SCRIPT, &Disk::holds(b"as read\n"), b"typed\n").unwrap();
        assert_eq!(std::fs::read_to_string(&at).unwrap(), "typed\n");
    }

    #[test]
    fn a_file_that_cannot_be_looked_at_is_not_written_over() {
        let (dir, wages, folder) = project();
        let outside = std::fs::canonicalize(dir.path())
            .unwrap()
            .join("secret.txt");
        std::fs::write(&outside, "not the project's").unwrap();
        let at = wages.join(SCRIPT);
        // Another program put a link in the file's place, which leads out of the project:
        // it is not followed, to be read or to be written.
        std::fs::remove_file(&at).unwrap();
        std::os::unix::fs::symlink(&outside, &at).unwrap();
        let refused = write_over(&folder, SCRIPT, &Disk::holds(b"as read\n"), b"typed\n");
        assert_eq!(refused.unwrap_err().code, "link-out");
        assert_eq!(
            std::fs::read_to_string(&outside).unwrap(),
            "not the project's"
        );
        // A path that leaves the folder, the folder itself, the engine's own folder and a
        // name the app keeps for itself are refused as ever, and said as what they are,
        // whatever lies there and whatever the window believes of it.
        std::fs::create_dir(wages.join(".zeff")).unwrap();
        std::fs::write(wages.join(".zeff/open.lock"), "held").unwrap();
        for over in [Disk::Nothing, Disk::holds(b"held"), Disk::holds(b"other")] {
            for (path, code) in [
                ("../secret.txt", "bad-path"),
                ("", "bad-path"),
                (".zeff/open.lock", "engines-own"),
                (".zeff/new.lock", "engines-own"),
                ("scripts/.notes.md.zemp-saving", "apps-own"),
            ] {
                assert_eq!(
                    write_over(&folder, path, &over, b"typed\n")
                        .unwrap_err()
                        .code,
                    code,
                    "{path} over {over:?}"
                );
            }
        }
        assert_eq!(
            std::fs::read_to_string(wages.join(".zeff/open.lock")).unwrap(),
            "held"
        );
    }

    #[test]
    fn a_saver_never_writes_what_was_typed_over_another_programs_change() {
        use crate::keeping::{File, Saver};
        use std::time::Duration;

        let (_dir, wages, _folder) = project();
        let mut desk = Desk::default();
        desk.arrive(
            &wages,
            &Holder::this_process(lock::PROGRAM, "2026-12-23 22:00"),
        )
        .expect("opened");
        let at = wages.join(SCRIPT);
        let file = File::of("project-1", SCRIPT);
        // A pause far longer than the test: each text is written when the test says so.
        let saver = Saver::paced(Duration::from_secs(3600), Duration::from_secs(3600));
        let write = |file: &File, over: &Disk, text: &[u8]| {
            write_over(&folder_of(&desk, &file.window)?, &file.path, over, text)
        };

        // What is typed is saved, text after text, with no word of what the window read
        // after the first.
        saver
            .keep(
                file.clone(),
                b"one\n".to_vec(),
                Some(Disk::holds(b"as read\n")),
            )
            .unwrap();
        assert!(saver.flush(None, &write).is_empty());
        saver
            .keep(file.clone(), b"one\ntwo\n".to_vec(), None)
            .unwrap();
        assert!(saver.flush(None, &write).is_empty());
        assert_eq!(std::fs::read_to_string(&at).unwrap(), "one\ntwo\n");

        // Another program changes the file, and more is typed here before the window has
        // seen the change. The text is kept and not written, however often it is tried:
        // when its time comes, when more is typed, and when the window closes.
        std::fs::write(&at, "one\ntwo\nfrom elsewhere\n").unwrap();
        saver
            .keep(file.clone(), b"one\ntwo\nthree\n".to_vec(), None)
            .unwrap();
        let changed = words::changed_outside(SCRIPT);
        assert_eq!(saver.flush(None, &write), [(file.clone(), changed.clone())]);
        assert_eq!(saver.kept(&file), Err(changed.clone()));
        saver
            .keep(file.clone(), b"one\ntwo\nthree\nfour\n".to_vec(), None)
            .unwrap();
        assert_eq!(
            saver.flush(Some("project-1"), &write),
            [(file.clone(), changed)]
        );
        assert_eq!(
            std::fs::read_to_string(&at).unwrap(),
            "one\ntwo\nfrom elsewhere\n"
        );

        // The reader keeps what was typed: the window says what the file holds now, and the
        // text is written over it.
        saver
            .keep(
                file.clone(),
                b"one\ntwo\nthree\nfour\n".to_vec(),
                Some(Disk::holds(b"one\ntwo\nfrom elsewhere\n")),
            )
            .unwrap();
        assert!(saver.flush(None, &write).is_empty());
        assert_eq!(
            std::fs::read_to_string(&at).unwrap(),
            "one\ntwo\nthree\nfour\n"
        );

        // The file is taken away while more is typed: it is not written again. The reader
        // takes that as it is, and the text is let go; nothing of it is written afterwards.
        std::fs::remove_file(&at).unwrap();
        saver.keep(file.clone(), b"five\n".to_vec(), None).unwrap();
        assert_eq!(
            saver.flush(None, &write),
            [(file.clone(), words::removed_outside(SCRIPT))]
        );
        saver.let_go(&file);
        assert!(saver.flush(None, &write).is_empty());
        assert!(!at.exists());
    }

    #[test]
    fn what_a_text_was_typed_over_travels_before_the_text_or_is_said_in_a_word() {
        // Nothing said: the text was typed over what the core already knows.
        assert_eq!(
            kept_of(None, b"let a = 1\n".to_vec()),
            Some((None, b"let a = 1\n".to_vec()))
        );
        // No file was there.
        assert_eq!(
            kept_of(Some(OVER_NOTHING), b"let a = 1\n".to_vec()),
            Some((Some(Disk::Nothing), b"let a = 1\n".to_vec()))
        );
        // A file of so many bytes, which are the first of the message.
        assert_eq!(
            kept_of(Some("8"), b"as read\nlet a = 1\n".to_vec()),
            Some((Some(Disk::holds(b"as read\n")), b"let a = 1\n".to_vec()))
        );
        // A file of no bytes, and a text of none.
        assert_eq!(
            kept_of(Some("0"), b"typed".to_vec()),
            Some((Some(Disk::holds(b"")), b"typed".to_vec()))
        );
        assert_eq!(
            kept_of(Some("5"), b"typed".to_vec()),
            Some((Some(Disk::holds(b"typed")), Vec::new()))
        );
        assert_eq!(
            kept_of(Some("0"), Vec::new()),
            Some((Some(Disk::holds(b"")), Vec::new()))
        );
        // Bytes that are no text are carried as they are.
        assert_eq!(
            kept_of(Some("2"), vec![0xff, 0x00, 0xfe]),
            Some((Some(Disk::holds(&[0xff, 0x00])), vec![0xfe]))
        );
        // What does not agree with the message is no message at all.
        for over in [
            "6",
            "-1",
            "+1",
            " 1",
            "1 ",
            "",
            "one",
            "1.0",
            "0x1",
            "Nothing",
            "99999999999999999999999",
        ] {
            assert_eq!(kept_of(Some(over), b"typed".to_vec()), None, "{over:?}");
        }
        assert_eq!(OVER_HEADER, "zemp-over");
    }

    #[test]
    fn a_path_crosses_in_hexadecimal_and_comes_back_the_same() {
        for path in [
            "scripts/main.zeff",
            "",
            "données/été 2026.csv",
            "数据/表.csv",
            "a b/c",
        ] {
            let hex = hex_of(path.as_bytes());
            assert!(hex.bytes().all(|digit| digit.is_ascii_hexdigit()));
            assert_eq!(path_of_hex(&hex).as_deref(), Some(path));
        }
        assert_eq!(hex_of(&[0, 15, 16, 255]), "000f10ff");
        assert_eq!(bytes_of_hex("000F10ff"), Some(vec![0, 15, 16, 255]));
        assert_eq!(bytes_of_hex(""), Some(Vec::new()));
        // Not digits in pairs, or no text.
        assert_eq!(bytes_of_hex("abc"), None);
        assert_eq!(bytes_of_hex("zz"), None);
        assert_eq!(bytes_of_hex("+1"), None);
        assert_eq!(path_of_hex("ff"), None);
        assert_eq!(path_of_hex("6"), None);
    }

    #[test]
    fn a_files_bytes_sent_as_numbers_are_taken_only_where_each_is_a_byte() {
        use serde_json::json;
        let numbers = |list: serde_json::Value| bytes_of_numbers(list.as_array().unwrap());
        assert_eq!(numbers(json!([0, 1, 254, 255])), Some(vec![0, 1, 254, 255]));
        assert_eq!(numbers(json!([])), Some(Vec::new()));
        assert_eq!(numbers(json!([256])), None);
        assert_eq!(numbers(json!([-1])), None);
        assert_eq!(numbers(json!([1.5])), None);
        assert_eq!(numbers(json!(["1"])), None);
        assert_eq!(numbers(json!([1, null])), None);
    }
}
