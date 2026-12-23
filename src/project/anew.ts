// A file's text shown anew in the editor that already shows it (release 0.1, step 4d).
//
// When another program changes the file a window shows, the window shows it anew. Zemp Lite's
// editor takes a new text by putting it in the place of the whole of the old, which throws
// the place its reader is at back to the first line. So the window gives the editor what
// differs, and no more: the part of the text between what the two begin with alike and what
// they end with alike. The reader's place then stays where it is unless it lay in that very
// part, and the page does not move under their eyes. The change is a step of Undo by itself,
// never joined to what was typed just before it or just after: Undo takes back the other
// program's change and nothing else.
import { isolateHistory } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";

/** One change of a text: what lies from `from` up to `to` gives way to `insert`. */
export interface Change {
  from: number;
  to: number;
  insert: string;
}

/**
 * The one change that makes `old` into `text`, kept to what differs: what the two begin with
 * alike and what they end with alike is left alone. `null` where they are the same.
 */
export function changeOf(old: string, text: string): Change | null {
  if (old === text) return null;
  const most = Math.min(old.length, text.length);
  let from = 0;
  while (from < most && old.charCodeAt(from) === text.charCodeAt(from)) from += 1;
  let to = old.length;
  let end = text.length;
  while (to > from && end > from && old.charCodeAt(to - 1) === text.charCodeAt(end - 1)) {
    to -= 1;
    end -= 1;
  }
  return { from, to, insert: text.slice(from, end) };
}

/**
 * Give the editor drawn in `within` the text it is now to show, as the one change that makes
 * it so. Whether there was an editor to give it to: where there is none, the text is shown
 * when one is drawn.
 */
export function showAnew(within: ParentNode, text: string): boolean {
  const drawn = within.querySelector<HTMLElement>(".cm-editor");
  const view = drawn === null ? null : EditorView.findFromDOM(drawn);
  if (view === null) return false;
  const change = changeOf(view.state.doc.toString(), text);
  if (change !== null) {
    view.dispatch({ changes: change, annotations: isolateHistory.of("full") });
  }
  return true;
}
