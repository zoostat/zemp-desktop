// The app's check of View (release 0.1, step 7d): what the core asks of a project's window
// while the app checks itself, where nobody is at the screen to open a menu.
import type { View } from "../core/core";

/**
 * The event by which the core asks a project's window to choose the next of `CHECK_VIEWS`, as
 * the items of its View menu choose a theme and a size (`src-tauri/src/checking.rs` knows it
 * by the same word).
 */
export const CHECK_VIEW = "zemp-desktop:check-view";

/**
 * The views the check chooses, in turn: each theme and each size once. The last is the one
 * the check starts in (`tools/check-app.mjs` keeps it in the check's settings before the app
 * is started), so that the app ends as it began. `src-tauri/src/checking.rs` holds the same
 * three, and `tools/check-app.mjs` holds both to each other.
 */
export const CHECK_VIEWS: readonly View[] = [
  { theme: "light", text: "standard" },
  { theme: "computer", text: "large" },
  { theme: "dark", text: "larger" },
];
