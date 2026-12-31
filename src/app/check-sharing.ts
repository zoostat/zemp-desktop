// The app's check of Share (release 0.1, step 7b): what the core asks of a project's window
// while the app checks itself, where nobody is at the screen to open a menu.

/**
 * The event by which the core asks a project's window to do what **Export project** of its
 * Share menu does (`src-tauri/src/checking.rs` knows it by the same word). The window writes
 * the zip of its project; the core, in a check, saves it beside the check's settings.
 */
export const CHECK_EXPORT = "zemp-desktop:check-export";
