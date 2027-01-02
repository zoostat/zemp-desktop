// How a ready-made equation goes into a paper (release 0.1, step 11b): as Zemp Lite's Paper
// writes a piece of notation that is set apart, on lines of its own after the cursor's
// paragraph, in one edit that ⌘Z takes back. The change is worked out by Lite's `notationAt`,
// tried on the page by Lite's own trial, and written into the editor that Lite's Paper has on
// the screen, which is found there as Code's is (`project/anew.ts`).
import { EditorView } from "@codemirror/view";
import { changeOf, triedChange, writeChange, type Makes, type TriedText } from "$lite/editor/paper";
import { equationAt } from "$lite/paper/math/equations";
import { notationAt } from "$lite/paper/math/write";
import type { Equation } from "./equations";

/** What is said where the cursor is in an equation, into which no whole equation goes. */
export const IN_EQUATION = "The cursor is in an equation. Put it in the text, and press again.";

/** The change that writes an equation where the cursor is; none where that is in an equation. */
export const putting =
  (one: Equation): Makes =>
  (text, from, to) =>
    equationAt(text, from) !== null || equationAt(text, to) !== null
      ? null
      : notationAt(text, from, to, { writes: one.writes, over: null, round: null, apart: true });

/** The editor of the paper's source, in what is drawn. */
function editorIn(within: ParentNode): EditorView | null {
  const drawn = within.querySelector<HTMLElement>(".cm-editor");
  return drawn === null ? null : EditorView.findFromDOM(drawn);
}

/** The paper as it would be with an equation written; `null` where it cannot be. */
export function triedIn(within: ParentNode, one: Equation): TriedText | null {
  const view = editorIn(within);
  return view === null ? null : triedChange(view.state, putting(one));
}

/** Write an equation into the paper: whether it was written. */
export function putIn(within: ParentNode, one: Equation): boolean {
  const view = editorIn(within);
  const change = view === null ? null : changeOf(view.state, putting(one));
  if (view === null || change === null) return false;
  writeChange(view, change);
  return true;
}
