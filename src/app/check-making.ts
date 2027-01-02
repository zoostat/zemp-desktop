// In a check of the app by itself: a project made through the start window's own form
// (`--check-new`), and a zip opened through its form (`--check-zip`), where the app asks the
// page to press Open (`CHECK_ZIP`) once the page's reader has proved the zip, and the example
// projects (`--check-examples`). Of the first: a Mac's own web view cannot be driven by a test tool, so the app asks the page to
// type a name in the form and press Create (`CHECK_NEW`), and holds the folder that is then
// on the disk to what the engine's command line makes (`tools/check-app.mjs`). The name goes
// into the field as a typed one does: as the field's own change, which the form hears and
// writes as it writes any name. Outside a check nothing here runs.

/** The event by which the app asks the start window, in a check, to make a project (`src-tauri/src/checking.rs`). */
export const CHECK_NEW = "zemp-desktop:check-new";

/** The event by which the app asks the start window, in a check, to press Open in the form of a zip. */
export const CHECK_ZIP = "zemp-desktop:check-zip";

/**
 * The event by which the app asks the start window, in a check (`--check-examples`), to open
 * the example project whose name it gives, as a press on its row does.
 */
export const CHECK_EXAMPLE = "zemp-desktop:check-example";

/**
 * What the check types as the project's name: the name of the project the engine's command
 * line was asked for (`tools/zeff-new.mjs`), with capitals, so that the field is seen to
 * write it as the engine advises.
 */
export const CHECK_NAME = "Wages-Panel";

/** Type in a field: what it holds becomes `text`, and the field says so as it does of a key. */
export function typeIn(field: HTMLInputElement, text: string): void {
  field.focus();
  field.value = text;
  field.setSelectionRange(text.length, text.length);
  field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText" }));
}
