// In a check of the app by itself (`--check`): a line typed in the file a project's window
// shows. A Mac's own web view cannot be driven by a test tool, so the app asks the page to
// type (`CHECK_TYPE`), and holds what is then on the disk to what was typed
// (`tools/check-app.mjs`). The line goes into Zemp Lite's editor as a typed one does: as a
// change of the editor's own, which the window hears and gives to the core. Outside a check
// nothing here runs.
import { EditorView } from "@codemirror/view";

/** The event by which the app asks a window, in a check, to type a line (`src-tauri/src/checking.rs`). */
export const CHECK_TYPE = "zemp-desktop:check-type";

/** Type at the end of what the editor shows. Whether there was an editor to type in. */
export function typeAtEnd(text: string): boolean {
  const drawn = document.querySelector<HTMLElement>(".cm-editor");
  const view = drawn === null ? null : EditorView.findFromDOM(drawn);
  if (view === null) return false;
  const end = view.state.doc.length;
  view.dispatch({
    changes: { from: end, insert: text },
    selection: { anchor: end + text.length },
    userEvent: "input.type",
  });
  return true;
}
