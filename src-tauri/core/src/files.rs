//! A window's six actions on its project's files, as they are answered.
//!
//! The app's commands and the bridge of the browser tests both come through here, so that a
//! page tested in a browser is answered by the very code that answers it in the app: the
//! folder is given only to the window that holds it (`desk`), every action is held inside it
//! (`folder`), and what is refused is told in the same words (`words`).

use std::sync::Mutex;

use crate::desk::Desk;
use crate::folder::{Entry, Folder, Kind};
use crate::words::Refusal;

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
