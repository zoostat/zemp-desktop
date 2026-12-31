// The choices of the View menu, as the table of menus names them (release 0.1, step 7d;
// `menus.ts`): the themes and the sizes of the text, by the words the core keeps them under
// (`src-tauri/core/src/view.rs`), which are Zemp Lite's own.
import type { View } from "../core/core";

/** The themes, in the menu's order. */
export const THEMES: readonly View["theme"][] = ["computer", "light", "dark"];
/** The sizes of the text, in the menu's order. */
export const TEXTS: readonly View["text"][] = ["standard", "large", "larger"];

/** The name the table gives the item of a theme, and of a size. */
export const themeItem = (theme: View["theme"]): string => `theme-${theme}`;
export const textItem = (text: View["text"]): string => `text-${text}`;

/** What the items say when the pointer rests on them. */
export const THEME_DOES = "Shows every window of Zemp Desktop in this theme.";
export const COMPUTER_DOES =
  "Shows every window light or dark as the computer is, and changes when it does.";
export const TEXT_DOES =
  "Sets the size of the text in every window of Zemp Desktop. The code keeps its own size.";
export const FILES_DOES = "Shows or hides the list of the project's files, at the left of Code.";
