// A box asked for from Code (release 0.1, step 16b; `docs/design/boxes.md`, "The four ways a
// box opens", 2 and 3): what Zemp Desktop gives Lite's editor through the hook it has for
// the app around it (`added` of `$lite/editor/Editor.svelte`, and `typed` of
// `$lite/editor/typed.ts`).
//
// - `?` typed on an empty line asks for a box by its code. Under it a short list shows the
//   codes that match the letters typed after it; once two letters are a code, the window is
//   told, and opens the box. Two letters that are no code are said to be none.
// - `?` typed anywhere else is told to the window with its place, once it stands in the
//   text: the engine says whether it stands in a call (`asked.ts`). Where it does not, it is
//   a character typed like any other.
// - What a box writes in place of what was typed goes into the editor as one edit, which
//   Undo takes back by itself.
//
// Only a `?` that is typed asks: one that is pasted, or written by the app, does not
// (`typed.ts`).
import { isolateHistory } from "@codemirror/commands";
import { Prec, StateEffect, StateField, type Extension } from "@codemirror/state";
import { EditorView, keymap, showTooltip, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { typed } from "$lite/editor/typed";
import "./codes.css";
import { METHODS } from "./methods";
import { ASKING } from "./opening";

/** A code in the list under the question mark. */
export interface Offered {
  code: string;
  title: string;
  /** Whether its box can be opened; a code without a box yet is shown greyed. */
  built: boolean;
}

/** The codes that begin with the letters typed so far, in the table's order. */
export function offered(letters: string, built: readonly string[]): Offered[] {
  const begun = letters.toLowerCase();
  return METHODS.filter((one) => one.code.startsWith(begun)).map((one) => ({
    code: one.code,
    title: one.short ?? one.title,
    built: built.includes(one.code),
  }));
}

/** What is said under letters no code begins with. */
export const noCode = (letters: string): string =>
  letters.length === 2 ? `No method has the code ${letters}.` : `No code begins with ${letters}.`;

/** What the window is told. */
export interface Asked {
  /** A code was typed whole after `?` on a line of its own: the line, from 1. */
  code(code: string, line: number): void;
  /** `?` was typed elsewhere: its place in the text, where it now stands. */
  mark(at: number): void;
  /** The codes whose boxes are built. */
  built(): readonly string[];
}

/** A line that asks by a code: where its `?` stands, and the code once it is typed whole. */
interface Asking {
  at: number;
  code: string | null;
}

const stop = StateEffect.define<null>();

export class CodeAsks {
  /** What the editor is given (`added`). */
  readonly extension: Extension;
  #view: EditorView | null = null;
  readonly #asking: StateField<Asking | null>;
  /** A `?` the hook was told of, until the change that types it is made. */
  #typed: { at: number; alone: boolean } | null = null;

  constructor(asked: Asked) {
    const take = (): { at: number; alone: boolean } | null => {
      const typed = this.#typed;
      this.#typed = null;
      return typed;
    };
    const asking = StateField.define<Asking | null>({
      create: () => null,
      update: (value, change) => {
        // A box was asked for by the change before: the list has done its work.
        let now = value !== null && value.code === null ? value : null;
        if (change.effects.some((effect) => effect.is(stop))) now = null;
        if (now !== null && change.docChanged)
          now = { ...now, at: change.changes.mapPos(now.at, 1) };
        // A mark typed alone on its line is this list's; any other is the window's to hear of.
        const typed = this.#typed?.alone === true ? take() : null;
        if (
          typed !== null &&
          change.docChanged &&
          change.newDoc.sliceString(typed.at, typed.at + 1) === "?"
        ) {
          now = { at: typed.at, code: null };
        }
        if (now === null) return null;
        // It asks while the cursor stands after what was typed on its line, and no longer.
        const line = change.newDoc.lineAt(Math.min(now.at, change.newDoc.length));
        const letters = ASKING.exec(line.text)?.[1];
        const cursor = change.newSelection.main;
        const after = now.at + 1 + (letters?.length ?? 0);
        if (letters === undefined || !cursor.empty || cursor.head !== after) return null;
        const code = letters.toLowerCase();
        return letters.length === 2 && METHODS.some((one) => one.code === code)
          ? { at: now.at, code }
          : now;
      },
      provide: (field) =>
        showTooltip.from(field, (value) =>
          value === null || value.code !== null
            ? null
            : {
                pos: value.at,
                above: false,
                create: (view) => {
                  const dom = document.createElement("div");
                  dom.className = "codes-menu";
                  const draw = (state: EditorView["state"]): void => {
                    const at = state.field(field);
                    if (at === null) return;
                    const letters = ASKING.exec(state.doc.lineAt(at.at).text)?.[1] ?? "";
                    dom.replaceChildren(...rows(view, at.at, letters, asked.built()));
                  };
                  draw(view.state);
                  return { dom, update: (update) => draw(update.state) };
                },
              },
        ),
    });
    /** The list's rows, or the one line that says no code matches. */
    const rows = (
      view: EditorView,
      at: number,
      letters: string,
      built: readonly string[],
    ): HTMLElement[] => {
      const found = offered(letters, built);
      if (found.length === 0) {
        const none = document.createElement("p");
        none.className = "none";
        none.setAttribute("role", "status");
        none.textContent = noCode(letters);
        return [none];
      }
      return found.map((one) => {
        const row = document.createElement("div");
        row.setAttribute("role", "option");
        row.dataset.code = one.code;
        if (!one.built) row.setAttribute("aria-disabled", "true");
        const code = document.createElement("span");
        code.className = "mono";
        code.textContent = one.code;
        const title = document.createElement("span");
        title.textContent = one.title;
        row.append(code, title);
        // A click writes the rest of the code, as typing it does: the box then opens.
        row.addEventListener("mousedown", (event) => {
          event.preventDefault();
          if (!one.built) return;
          const from = at + 1;
          view.dispatch({
            changes: { from, to: from + letters.length, insert: one.code },
            selection: { anchor: from + one.code.length },
            userEvent: "input.type",
          });
          view.focus();
        });
        return row;
      });
    };
    this.#asking = asking;
    const told = (update: ViewUpdate): void => {
      const now = update.state.field(asking);
      if (now !== null && now.code !== null && update.startState.field(asking)?.code === null) {
        const { code } = now;
        const line = update.state.doc.lineAt(now.at).number;
        queueMicrotask(() => asked.code(code, line));
      }
    };
    this.extension = [
      // The hook is asked before the change is made: it notes the mark, and the change that
      // follows is what arms the list, or tells the window, once the mark is in the text.
      typed("?", (one) => {
        this.#typed = { at: one.at, alone: one.before.trim() === "" && one.after.trim() === "" };
        return false;
      }),
      asking,
      EditorView.updateListener.of((update) => {
        told(update);
        const typed = take();
        if (typed === null || typed.alone || !update.docChanged) return;
        if (update.state.doc.sliceString(typed.at, typed.at + 1) !== "?") return;
        queueMicrotask(() => asked.mark(typed.at));
      }),
      ViewPlugin.define((view) => {
        this.#view = view;
        return {
          destroy: () => {
            if (this.#view === view) this.#view = null;
          },
        };
      }),
      // Esc closes the list, and what was typed stays.
      Prec.highest(
        keymap.of([
          {
            key: "Escape",
            run: (view) => {
              if (view.state.field(asking) === null) return false;
              view.dispatch({ effects: stop.of(null) });
              return true;
            },
          },
        ]),
      ),
    ];
  }

  /** Where a line of a text asks by a code, and the code once it is typed whole; else `null`. */
  asking(state: EditorView["state"]): { at: number; code: string | null } | null {
    return state.field(this.#asking);
  }

  /** The text the editor holds; `null` where no editor is drawn. */
  text(): string | null {
    return this.#view?.state.doc.toString() ?? null;
  }

  /**
   * Write `insert` in place of a stretch of the text, which must be `was`, and leave the
   * cursor at `cursor` of the text so made: one edit, which Undo takes back by itself.
   * Whether it was written: not where the editor holds another text than `was`.
   */
  put(was: string, from: number, to: number, insert: string, cursor: number): boolean {
    const view = this.#view;
    if (view === null || view.state.doc.toString() !== was) return false;
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: cursor },
      annotations: isolateHistory.of("full"),
      userEvent: "input.box",
      scrollIntoView: true,
    });
    view.focus();
    return true;
  }
}
