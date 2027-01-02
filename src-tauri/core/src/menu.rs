//! The Mac's own menu bar, as a list (the release's question 4; `docs/design/window.md`).
//!
//! The menus of the four places stay inside the window. The Mac's menu bar carries what every
//! Mac app has there, and the list below is all of it: the app builds the real menus from this
//! list and from nothing else, so that what is tested here is what is shown. A menu gains an
//! item at the step that builds what the item does, and a menu with nothing in it is not in
//! the list (rule 5 of the release).

/// What an entry of a menu is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    /// An item of the app's own, known by `id`, with its keys if it has any.
    Own {
        id: &'static str,
        keys: Option<&'static str>,
    },
    /// An item the system itself carries out.
    System(System),
    /// A thin line between groups.
    Line,
}

/// The items the system carries out, each of which every Mac app has under the same keys.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum System {
    About,
    Hide,
    HideOthers,
    ShowAll,
    Undo,
    Redo,
    Cut,
    Copy,
    Paste,
    SelectAll,
    Minimise,
    Zoom,
    CloseWindow,
}

/// One entry of a menu: its words and what it is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Entry {
    pub text: &'static str,
    pub kind: Kind,
}

/// One menu of the bar.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Menu {
    pub title: &'static str,
    pub entries: Vec<Entry>,
    /// Whether this is the menu in which the system lists the open windows, the one in front
    /// ticked.
    pub lists_windows: bool,
    /// Whether this is the menu the system knows as the app's Help, and puts its own search of
    /// the menus in.
    pub is_help: bool,
}

/// File, New project: the start window, with the form of a new project open in it.
pub const NEW_PROJECT: &str = "new-project";

/// File, Open folder: the system's own choice of a folder, then the project in its window.
pub const OPEN_FOLDER: &str = "open-folder";

/// File, Open a zip: the start window, and in it the system's own choice of a zip, which is
/// then opened as a new folder.
pub const OPEN_ZIP: &str = "open-zip";

/// File, the methods of **Data files**: each opens its box in the project's window in front.
/// The word of each is this, and the two letters of its code.
pub const BOX: &str = "box-";

/// The code of the method whose box an item opens; `None` for an item that opens none.
pub fn code_of(id: &str) -> Option<&str> {
    id.strip_prefix(BOX)
}

/// File and Window, Start window: the start window shown, or brought forward. It is in both
/// menus, as drawn, and carries its keys in the first.
pub const START_WINDOW: &str = "start-window";

/// Zemp Desktop, Quit: every project's window is closed as the reader closes one, so that
/// what was typed is written first, and then the app goes. It is the app's own item, under
/// the keys every Mac app quits by: the system's own would end the app without a word to it.
pub const QUIT: &str = "quit";

/// Help, Zemp Desktop Help: the Help of the project's window in front, which holds the pages
/// of the engine it carries. With no project open, a message says where Help is.
pub const HELP: &str = "help";

/// Help, Licences: the folder of the licences of everything the app carries, in the Finder.
pub const LICENCES: &str = "licences";

const fn own(text: &'static str, id: &'static str, keys: Option<&'static str>) -> Entry {
    Entry {
        text,
        kind: Kind::Own { id, keys },
    }
}

const fn system(text: &'static str, item: System) -> Entry {
    Entry {
        text,
        kind: Kind::System(item),
    }
}

const LINE: Entry = Entry {
    text: "",
    kind: Kind::Line,
};

/// The menu bar, from left to right.
pub fn bar() -> Vec<Menu> {
    vec![
        Menu {
            title: "Zemp Desktop",
            entries: vec![
                system("About Zemp Desktop", System::About),
                LINE,
                system("Hide Zemp Desktop", System::Hide),
                system("Hide Others", System::HideOthers),
                system("Show All", System::ShowAll),
                LINE,
                own("Quit Zemp Desktop", QUIT, Some("CmdOrCtrl+Q")),
            ],
            lists_windows: false,
            is_help: false,
        },
        Menu {
            title: "File",
            entries: vec![
                own("New project", NEW_PROJECT, Some("CmdOrCtrl+N")),
                own("Open folder", OPEN_FOLDER, Some("CmdOrCtrl+O")),
                own("Open a zip", OPEN_ZIP, Some("CmdOrCtrl+Shift+O")),
                own("Start window", START_WINDOW, Some("CmdOrCtrl+Shift+1")),
                LINE,
                own("Open a data file", "box-op", None),
                own("Open a shipped dataset", "box-ds", None),
                own("Type in a small table", "box-ty", None),
                own("Save a frame", "box-sv", None),
                LINE,
                system("Close window", System::CloseWindow),
            ],
            lists_windows: false,
            is_help: false,
        },
        Menu {
            title: "Edit",
            entries: vec![
                system("Undo", System::Undo),
                system("Redo", System::Redo),
                LINE,
                system("Cut", System::Cut),
                system("Copy", System::Copy),
                system("Paste", System::Paste),
                system("Select all", System::SelectAll),
            ],
            lists_windows: false,
            is_help: false,
        },
        Menu {
            title: "Window",
            entries: vec![
                system("Minimise", System::Minimise),
                system("Zoom", System::Zoom),
                LINE,
                own("Start window", START_WINDOW, None),
            ],
            lists_windows: true,
            is_help: false,
        },
        Menu {
            title: "Help",
            entries: vec![
                own("Zemp Desktop Help", HELP, None),
                LINE,
                own("Licences", LICENCES, None),
            ],
            lists_windows: false,
            is_help: true,
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn texts(menu: &Menu) -> Vec<&'static str> {
        menu.entries
            .iter()
            .filter(|entry| entry.kind != Kind::Line)
            .map(|entry| entry.text)
            .collect()
    }

    #[test]
    fn the_bar_carries_the_menus_every_mac_app_has_and_no_empty_one() {
        let bar = bar();
        let titles: Vec<_> = bar.iter().map(|menu| menu.title).collect();
        assert_eq!(
            titles,
            vec!["Zemp Desktop", "File", "Edit", "Window", "Help"]
        );
        for menu in &bar {
            assert!(!texts(menu).is_empty(), "{} is empty", menu.title);
        }
    }

    #[test]
    fn help_is_the_last_menu_and_the_only_one_the_system_knows_as_help() {
        let bar = bar();
        let help = bar.last().unwrap();
        assert_eq!(
            (help.title, texts(help)),
            ("Help", vec!["Zemp Desktop Help", "Licences"])
        );
        // The system has keys of its own for the search it puts in this menu: none is given.
        assert_eq!(
            help.entries[0].kind,
            Kind::Own {
                id: HELP,
                keys: None
            }
        );
        let known: Vec<_> = bar.iter().filter(|menu| menu.is_help).collect();
        assert_eq!(known, vec![help]);
    }

    #[test]
    fn cut_copy_and_paste_are_the_systems_own_so_that_they_work_in_the_page() {
        let bar = bar();
        let edit = bar.iter().find(|menu| menu.title == "Edit").unwrap();
        assert_eq!(
            texts(edit),
            vec!["Undo", "Redo", "Cut", "Copy", "Paste", "Select all"]
        );
        for wanted in [
            System::Undo,
            System::Redo,
            System::Cut,
            System::Copy,
            System::Paste,
            System::SelectAll,
        ] {
            assert!(
                edit.entries
                    .iter()
                    .any(|entry| entry.kind == Kind::System(wanted)),
                "{wanted:?}"
            );
        }
    }

    #[test]
    fn file_holds_what_is_built_and_no_two_items_share_their_keys() {
        let bar = bar();
        let file = bar.iter().find(|menu| menu.title == "File").unwrap();
        assert_eq!(
            texts(file),
            vec![
                "New project",
                "Open folder",
                "Open a zip",
                "Start window",
                "Open a data file",
                "Open a shipped dataset",
                "Type in a small table",
                "Save a frame",
                "Close window"
            ]
        );
        // The four methods of Data files, each by its code, and no other item has one.
        let codes: Vec<_> = bar
            .iter()
            .flat_map(|menu| &menu.entries)
            .filter_map(|entry| match entry.kind {
                Kind::Own { id, .. } => code_of(id),
                _ => None,
            })
            .collect();
        assert_eq!(codes, vec!["op", "ds", "ty", "sv"]);
        assert!(file
            .entries
            .contains(&own("New project", NEW_PROJECT, Some("CmdOrCtrl+N"))));
        assert!(file
            .entries
            .contains(&own("Open folder", OPEN_FOLDER, Some("CmdOrCtrl+O"))));
        // A zip is opened under the keys of Open folder with Shift, as a second way to open.
        assert!(file
            .entries
            .contains(&own("Open a zip", OPEN_ZIP, Some("CmdOrCtrl+Shift+O"))));
        assert!(file.entries.contains(&own(
            "Start window",
            START_WINDOW,
            Some("CmdOrCtrl+Shift+1")
        )));
        let mut keys = vec![];
        for menu in &bar {
            // An item of the app's own is in a menu once; it may be in two menus, as drawn.
            let mut ids = vec![];
            for entry in &menu.entries {
                if let Kind::Own { id, keys: pressed } = entry.kind {
                    ids.push(id);
                    keys.extend(pressed);
                }
            }
            let mut once = ids.clone();
            once.sort_unstable();
            once.dedup();
            assert_eq!(once.len(), ids.len(), "{}: {ids:?}", menu.title);
        }
        let mut pressed = keys.clone();
        pressed.sort_unstable();
        pressed.dedup();
        assert_eq!(pressed.len(), keys.len(), "two items share keys: {keys:?}");
    }

    #[test]
    fn the_app_is_named_where_a_mac_names_it_and_the_windows_are_listed_under_window() {
        let bar = bar();
        let app = &bar[0];
        assert_eq!(
            texts(app),
            vec![
                "About Zemp Desktop",
                "Hide Zemp Desktop",
                "Hide Others",
                "Show All",
                "Quit Zemp Desktop"
            ]
        );
        // Quit is the app's own, so that what was typed is written before the app goes.
        assert!(app
            .entries
            .contains(&own("Quit Zemp Desktop", QUIT, Some("CmdOrCtrl+Q"))));
        let listing: Vec<_> = bar
            .iter()
            .filter(|menu| menu.lists_windows)
            .map(|menu| menu.title)
            .collect();
        assert_eq!(listing, vec!["Window"]);
        assert_eq!(texts(&bar[3]), vec!["Minimise", "Zoom", "Start window"]);
        assert!(bar[3]
            .entries
            .contains(&own("Start window", START_WINDOW, None)));
    }

    /// The owner's rule, and Zemp Lite's: no menu item ends in an ellipsis. And the words are
    /// British, a line is only a line, and no menu begins or ends with one.
    #[test]
    fn no_item_ends_in_an_ellipsis_and_the_lines_only_divide() {
        for menu in bar() {
            for entry in &menu.entries {
                if entry.kind == Kind::Line {
                    assert_eq!(entry.text, "");
                    continue;
                }
                assert!(!entry.text.is_empty());
                assert!(
                    !entry.text.ends_with("...") && !entry.text.ends_with('…'),
                    "{}",
                    entry.text
                );
                assert!(!entry.text.contains("Minimize"), "{}", entry.text);
            }
            assert_ne!(menu.entries.first().unwrap().kind, Kind::Line);
            assert_ne!(menu.entries.last().unwrap().kind, Kind::Line);
            for pair in menu.entries.windows(2) {
                assert!(
                    !(pair[0].kind == Kind::Line && pair[1].kind == Kind::Line),
                    "two lines together in {}",
                    menu.title
                );
            }
        }
    }
}
