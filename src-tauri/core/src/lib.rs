//! What Zemp Desktop's core decides, apart from its windows.
//!
//! The app's core makes the windows, keeps each open project's lock and answers the page. What
//! it decides in doing so is here, as plain Rust with no window in it: whether a folder is a
//! project, who holds it, which window has it, what a window may do with its project's files,
//! when what is typed in a window is written, how a window closes, how a new project is made,
//! how a zip is made a folder, how a project's zip is saved, how a text is copied, how a window's engine programs are started, spoken to and
//! ended, which projects were opened last, what is said when something is refused, what the
//! Mac's menu bar holds, where a window goes on the screen, and what a window may load. The
//! app (`../src`) does what this says and adds nothing to it.

pub mod check;
pub mod copied;
pub mod desk;
pub mod engine;
pub mod exported;
pub mod files;
pub mod flush;
pub mod folder;
pub mod keeping;
pub mod leaving;
pub mod lock;
pub mod making;
pub mod menu;
pub mod place;
pub mod programs;
pub mod project;
pub mod reach;
pub mod recent;
pub mod view;
pub mod words;
pub mod zipped;
