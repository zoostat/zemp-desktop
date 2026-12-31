// The reader's view in this window's page (release 0.1, step 7d; `docs/design/window.md`,
// "Share, View and Help"): the theme and the size of the text, as the core says the reader
// chose them, shown by Zemp Lite's own switches. The choice is the whole app's and the
// core's to keep (`src-tauri/core/src/view.rs`): a page shows what it is told, when its
// window opens and each time the core says there is news.
import { chooseTextSize, textSize } from "$lite/theme/textsize.svelte";
import { chooseTheme, theme } from "$lite/theme/theme.svelte";
import type { View } from "../core/core";

/**
 * As the page starts, before the core has been asked: the theme is the computer's, which in
 * the app is the app's own (the core has dressed the app in the reader's choice), so the
 * first thing drawn is in the right colours whatever this page's own storage last held.
 */
export function startView(): void {
  chooseTheme("computer");
}

/** Show the view the core gives. What is shown already is left as it is. */
export function wear(view: View): void {
  if (theme.choice !== view.theme) chooseTheme(view.theme);
  if (textSize.size !== view.text) chooseTextSize(view.text);
}

/** The view this page shows now. */
export const worn = (): View => ({ theme: theme.choice, text: textSize.size });
