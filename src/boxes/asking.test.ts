// A box asked for from Code (release 0.1, step 16b): the list of codes, and the state of a
// line that asks, with no editor drawn. What is drawn, and the writing into the editor, are
// held by the browser tests (`tests/browser/asking.spec.ts`).
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { CodeAsks, noCode, offered } from "./asking";
import { METHODS } from "./methods";

/** Type `text` at `at`, as a keyboard does. */
function type(state: EditorState, at: number, text: string): EditorState {
  return state.update({
    changes: { from: at, insert: text },
    selection: { anchor: at + text.length },
    userEvent: "input.type",
  }).state;
}

function made(doc: string): { asks: CodeAsks; state: EditorState } {
  const asks = new CodeAsks({ code: () => undefined, mark: () => undefined, built: () => ["su"] });
  return { asks, state: EditorState.create({ doc, extensions: asks.extension }) };
}

describe("the codes under a question mark", () => {
  it("are those that begin with the letters typed, in the table's order", () => {
    expect(offered("", ["su"])).toHaveLength(METHODS.length);
    expect(offered("", ["su"]).filter((one) => one.built)).toEqual([
      { code: "su", title: "Summary", built: true },
    ]);
    expect(offered("s", []).map((one) => one.code)).toEqual([
      "sv",
      "so",
      "sa",
      "sc",
      "su",
      "st",
      "sw",
      "sp",
      "sd",
    ]);
    expect(offered("S", []).map((one) => one.code)).toContain("su");
    expect(offered("su", ["su"])).toEqual([{ code: "su", title: "Summary", built: true }]);
    expect(offered("zq", ["su"])).toEqual([]);
    // Every code is found by its two letters, and by its first.
    for (const one of METHODS) {
      expect(offered(one.code, []).map((found) => found.code)).toEqual([one.code]);
      expect(offered(one.code.slice(0, 1), []).map((found) => found.code)).toContain(one.code);
    }
  });

  it("are said to be none where none matches", () => {
    expect(noCode("zq")).toBe("No method has the code zq.");
    expect(noCode("z")).toBe("No code begins with z.");
  });
});

describe("a line that asks for a box by its code", () => {
  const SCRIPT = "let staff = dataset(staff)\n\nstaff.head(3)\n";
  const EMPTY = SCRIPT.indexOf("\n\n") + 1;

  it("asks from the mark typed on an empty line, and gives the code once it is whole", () => {
    const { asks, state } = made(SCRIPT);
    expect(asks.asking(state)).toBeNull();
    const marked = type(state, EMPTY, "?");
    expect(asks.asking(marked)).toEqual({ at: EMPTY, code: null });
    const one = type(marked, EMPTY + 1, "s");
    expect(asks.asking(one)).toEqual({ at: EMPTY, code: null });
    const two = type(one, EMPTY + 2, "u");
    expect(asks.asking(two)).toEqual({ at: EMPTY, code: "su" });
    expect(two.doc.toString()).toBe("let staff = dataset(staff)\n?su\nstaff.head(3)\n");
    // The box was asked for: whatever comes next, the line asks no more.
    const moved = two.update({ selection: { anchor: 0 } }).state;
    expect(asks.asking(moved)).toBeNull();
  });

  it("takes capitals as the code, and letters that are no code as none", () => {
    const { asks, state } = made(SCRIPT);
    const typed = type(type(type(state, EMPTY, "?"), EMPTY + 1, "S"), EMPTY + 2, "U");
    expect(asks.asking(typed)).toEqual({ at: EMPTY, code: "su" });
    const none = type(type(type(state, EMPTY, "?"), EMPTY + 1, "z"), EMPTY + 2, "q");
    expect(asks.asking(none)).toEqual({ at: EMPTY, code: null });
    // A letter taken back, and another typed: it asks still.
    const back = none.update({
      changes: { from: EMPTY + 1, to: EMPTY + 3 },
      selection: { anchor: EMPTY + 1 },
      userEvent: "delete.backward",
    }).state;
    expect(asks.asking(back)).toEqual({ at: EMPTY, code: null });
    expect(asks.asking(type(type(back, EMPTY + 1, "s"), EMPTY + 2, "u"))?.code).toBe("su");
  });

  it("moves with the text above it, and asks no more once the cursor leaves or more is typed", () => {
    const { asks, state } = made(SCRIPT);
    const marked = type(state, EMPTY, "?");
    // A change above, made by the app: the mark is where it now stands.
    const above = marked.update({ changes: { from: 0, insert: "// note\n" } }).state;
    expect(asks.asking(above)).toEqual({ at: EMPTY + 8, code: null });
    // The cursor moved away.
    expect(asks.asking(marked.update({ selection: { anchor: 0 } }).state)).toBeNull();
    // A third letter, a space, a digit: no code.
    const sum = type(type(type(marked, EMPTY + 1, "s"), EMPTY + 2, "x"), EMPTY + 3, "m");
    expect(asks.asking(sum)).toBeNull();
    expect(asks.asking(type(marked, EMPTY + 1, " "))).toBeNull();
    expect(asks.asking(type(marked, EMPTY + 1, "1"))).toBeNull();
    // The mark taken back.
    const gone = marked.update({
      changes: { from: EMPTY, to: EMPTY + 1 },
      selection: { anchor: EMPTY },
      userEvent: "delete.backward",
    }).state;
    expect(asks.asking(gone)).toBeNull();
  });

  it("does not ask from a mark typed on a line that holds something, or pasted", () => {
    const { asks, state } = made(SCRIPT);
    const inCall = SCRIPT.indexOf("3)");
    expect(asks.asking(type(state, inCall, "?"))).toBeNull();
    expect(asks.asking(type(state, SCRIPT.length - 1, "?"))).toBeNull();
    const pasted = state.update({
      changes: { from: EMPTY, insert: "?" },
      selection: { anchor: EMPTY + 1 },
      userEvent: "input.paste",
    }).state;
    expect(asks.asking(pasted)).toBeNull();
    expect(asks.asking(type(pasted, EMPTY + 1, "s"))).toBeNull();
    // A line of spaces alone is an empty line.
    const spaced = made("  \n");
    expect(spaced.asks.asking(type(spaced.state, 2, "?"))).toEqual({ at: 2, code: null });
  });
});
