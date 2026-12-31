//! How the reader chose to see the app: light or dark, and the size of the text.
//!
//! It is the reader's, not a project's (Zemp Specification, section 5, "Themes and access"):
//! kept in the app's own settings, in one small file, read when the app starts and written
//! whole each time a choice is made in View. A file that is missing or damaged is the usual
//! view, since nothing in it is worth stopping the app for; a word in it that this app does
//! not know is the usual one for that choice, and the other choice is kept.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

/// The file, in the app's own folder of settings.
pub const FILE: &str = "view.json";

/// The form of the file. A later form is read by a later app; this one reads its own.
const FORM: u32 = 1;

/// Light, dark, or as the computer is, which follows the computer as it changes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    #[default]
    Computer,
    Light,
    Dark,
}

/// The size of the interface's text: Zemp Lite's three (its `theme/textsize.ts`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Text {
    #[default]
    Standard,
    Large,
    Larger,
}

/// The reader's view, as every window of the app shows it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct View {
    pub theme: Theme,
    pub text: Text,
}

/// The file as it is read: each choice by its word, so that a word this app does not know
/// loses that choice alone.
#[derive(Deserialize)]
struct Read {
    form: u32,
    theme: Option<String>,
    text: Option<String>,
}

#[derive(Serialize)]
struct Kept {
    form: u32,
    theme: Theme,
    text: Text,
}

/// A choice by its word, or the usual one where the word is not one of them.
fn of_word<T: Default + for<'a> Deserialize<'a>>(word: Option<String>) -> T {
    word.and_then(|word| serde_json::from_value(serde_json::Value::String(word)).ok())
        .unwrap_or_default()
}

/// The view and the file it is kept in.
#[derive(Debug)]
pub struct Views {
    file: PathBuf,
    view: View,
}

impl Views {
    /// The view kept in `folder`, the app's folder of settings; the usual one where none is
    /// kept yet or the file cannot be read as one.
    pub fn read(folder: &Path) -> Views {
        let file = folder.join(FILE);
        let view = std::fs::read_to_string(&file)
            .ok()
            .and_then(|text| serde_json::from_str::<Read>(&text).ok())
            .filter(|read| read.form == FORM)
            .map(|read| View {
                theme: of_word(read.theme),
                text: of_word(read.text),
            })
            .unwrap_or_default();
        Views { file, view }
    }

    /// The view as it stands.
    pub fn view(&self) -> View {
        self.view
    }

    /// A choice was made: it is the view from now on, and the file is written. A file that
    /// cannot be written loses the choice when the app ends, and nothing else: the view
    /// holds for this run all the same.
    pub fn choose(&mut self, view: View) -> std::io::Result<()> {
        self.view = view;
        self.write()
    }

    /// The file written whole or not at all: beside itself first, then put in its place.
    fn write(&self) -> std::io::Result<()> {
        let kept = Kept {
            form: FORM,
            theme: self.view.theme,
            text: self.view.text,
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

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let folder =
            std::env::temp_dir().join(format!("zemp-desktop-view-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&folder);
        std::fs::create_dir_all(&folder).unwrap();
        folder
    }

    #[test]
    fn with_nothing_kept_the_view_is_the_computer_s_and_the_standard_size() {
        let folder = folder("none");
        let views = Views::read(&folder);
        assert_eq!(
            views.view(),
            View {
                theme: Theme::Computer,
                text: Text::Standard
            }
        );
        // Reading keeps nothing: the file is made by a choice.
        assert!(!folder.join(FILE).exists());
        std::fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn a_choice_is_kept_and_read_again_by_the_next_start() {
        let folder = folder("kept");
        let mut views = Views::read(&folder.join("not-yet-made"));
        let dark = View {
            theme: Theme::Dark,
            text: Text::Larger,
        };
        views.choose(dark).unwrap();
        assert_eq!(views.view(), dark);
        let file = folder.join("not-yet-made").join(FILE);
        assert_eq!(
            std::fs::read_to_string(&file).unwrap(),
            "{\n  \"form\": 1,\n  \"theme\": \"dark\",\n  \"text\": \"larger\"\n}\n"
        );
        assert_eq!(Views::read(&folder.join("not-yet-made")).view(), dark);
        // Nothing is left beside the file.
        let lying: Vec<_> = std::fs::read_dir(folder.join("not-yet-made"))
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(lying, vec![std::ffi::OsString::from(FILE)]);
        // Back to the computer's, which is a choice like the others.
        views.choose(View::default()).unwrap();
        assert_eq!(
            std::fs::read_to_string(&file).unwrap(),
            "{\n  \"form\": 1,\n  \"theme\": \"computer\",\n  \"text\": \"standard\"\n}\n"
        );
        std::fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn a_file_that_is_damaged_or_of_a_later_form_is_the_usual_view() {
        let folder = folder("damaged");
        for text in [
            "",
            "not json",
            "[]",
            "{\"theme\": \"dark\"}",
            "{\"form\": 2, \"theme\": \"dark\", \"text\": \"large\"}",
            "{\"form\": \"1\", \"theme\": \"dark\"}",
        ] {
            std::fs::write(folder.join(FILE), text).unwrap();
            assert_eq!(Views::read(&folder).view(), View::default(), "{text}");
        }
        std::fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn a_word_that_is_not_known_loses_that_choice_alone() {
        let folder = folder("words");
        for (text, wanted) in [
            (
                "{\"form\": 1, \"theme\": \"sepia\", \"text\": \"large\"}",
                View {
                    theme: Theme::Computer,
                    text: Text::Large,
                },
            ),
            (
                "{\"form\": 1, \"theme\": \"light\", \"text\": \"huge\"}",
                View {
                    theme: Theme::Light,
                    text: Text::Standard,
                },
            ),
            (
                "{\"form\": 1, \"theme\": \"Dark\"}",
                View {
                    theme: Theme::Computer,
                    text: Text::Standard,
                },
            ),
            (
                "{\"form\": 1, \"text\": \"larger\", \"more\": true}",
                View {
                    theme: Theme::Computer,
                    text: Text::Larger,
                },
            ),
        ] {
            std::fs::write(folder.join(FILE), text).unwrap();
            assert_eq!(Views::read(&folder).view(), wanted, "{text}");
        }
        std::fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn a_view_that_cannot_be_written_holds_for_this_run() {
        let folder = folder("refused");
        // The settings are a file, so no folder can be made there.
        std::fs::write(folder.join("settings"), "a file").unwrap();
        let mut views = Views::read(&folder.join("settings"));
        let dark = View {
            theme: Theme::Dark,
            text: Text::Standard,
        };
        assert!(views.choose(dark).is_err());
        assert_eq!(views.view(), dark);
        std::fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn the_words_are_those_the_page_uses() {
        let said = serde_json::to_string(&View {
            theme: Theme::Light,
            text: Text::Large,
        })
        .unwrap();
        assert_eq!(said, "{\"theme\":\"light\",\"text\":\"large\"}");
        let read: View =
            serde_json::from_str("{\"theme\":\"computer\",\"text\":\"larger\"}").unwrap();
        assert_eq!(
            read,
            View {
                theme: Theme::Computer,
                text: Text::Larger
            }
        );
        // What the page sends is held to the words: another is refused, not guessed at.
        assert!(serde_json::from_str::<View>("{\"theme\":\"sepia\",\"text\":\"large\"}").is_err());
    }
}
