// The frames of the last run, as Lite's viewer asks for them (release 0.1, step 8), over an
// engine that is scripted: when nothing is asked, what is asked together, and what is said
// once the engine that held the frames has gone. The real engine is behind the browser tests
// (`tests/browser/data.spec.ts`) and behind `engines.node.test.ts`.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Outcome, Rows, RunEvent, StatementInfo, View } from "$lite/engine/messages";
import { begin, end } from "$lite/output/run";
import { NOT_HELD } from "../engine/engines";
import { Frames, SAID_AFTER, textRan, viewSaid, type Around } from "./frames.svelte";

const SCRIPT = "scripts/main.zeff";
const TEXT = "let a = dataset(staff)\nlet b = dataset(wages)\n";

const info = (line: number, over: Partial<StatementInfo> = {}): StatementInfo => ({
  line,
  end: line,
  kind: "statement",
  name: null,
  type: null,
  ran: true,
  stdout: "",
  stderr: "",
  frame: null,
  memory: null,
  rows: null,
  columns: null,
  length: null,
  n: null,
  error: null,
  ...over,
});

const outcome = (names: string[], over: Partial<Outcome> = {}): Outcome => ({
  exitCode: 0,
  stdout: "",
  stderr: "",
  statements: names.map((name, at) =>
    info(at + 1, { name, frame: { rows: 3, variables: 2 }, type: "Frame" }),
  ),
  frames: names.map((name) => ({ name, rows: 3, variables: 2 })),
  written: [],
  stopped: false,
  ...over,
});

const rowsOf = (name: string, filter: Rows["filter"] = null): Rows => ({
  name,
  header: `${name}: 3 rows × 2 variables`,
  total: 3,
  kept: 3,
  offset: 0,
  variables: [{ name: "x", type: "Int" }] as unknown as Rows["variables"],
  rows: [],
  filter,
});

/** An engine that answers as it is told: each line after the script prints what it was asked. */
function scripted() {
  const after: string[] = [];
  const views: View[] = [];
  const state = { holding: true, fails: "", late: Promise.resolve(), cancelled: 0 };
  const copied: string[] = [];
  const around: Around = {
    engines: {
      get holding() {
        return state.holding;
      },
      rows: async (name, _offset, _limit, view) => {
        views.push(view);
        await state.late;
        if (!state.holding) throw new Error(NOT_HELD);
        return rowsOf(name, view.where === "" ? null : { ok: true, rows: 3, said: "" });
      },
      hasFilter: () => false,
      cancelFilter: () => (state.cancelled += 1),
      after: async (_script, text, listener, wanted) => {
        await state.late;
        if (!wanted()) throw new Error("not wanted");
        after.push(text);
        const lines = text.trimEnd().split("\n");
        const told = (event: RunEvent): void => listener(event);
        let failed = false;
        for (const [at, line] of lines.entries()) {
          const place = { statement: at + 1, of: lines.length, line: at + 1 };
          told({ type: "started", ...place });
          failed = state.fails !== "" && line.includes(state.fails);
          told({
            type: "output",
            stdout: failed ? "" : `${line}!\n`,
            stderr: failed ? `error[Z0401]: ${line}\n` : "",
          });
          told({ type: "finished", ...place, failed });
          if (failed) break;
        }
        return { ...outcome([]), exitCode: failed ? 1 : 0 };
      },
      statements: async () => [{ line: 1, end: 2, kind: "statement" as const }],
    },
    text: async () => TEXT,
    add: async () => true,
    show: async () => undefined,
    copy: async (text) => void copied.push(text),
  };
  const frames = new Frames(around);
  return { frames, after, views, state, copied, around };
}

const first = (frames: Frames) => {
  const frame = frames.shownFrame;
  if (frame === null) throw new Error("no frame is shown");
  return frame;
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the frames of a run", () => {
  it("are a tab each, in the order the run made them, and the first is shown", () => {
    const { frames } = scripted();
    expect(frames.tabs).toEqual([]);
    expect(frames.shownFrame).toBeNull();
    frames.ran(SCRIPT, TEXT, outcome(["a", "b"]));
    expect(frames.tabs.map((one) => [one.name, one.line])).toEqual([
      ["a", 1],
      ["b", 2],
    ]);
    expect(first(frames).name).toBe("a");
    frames.showFrame(frames.tabs[1]?.key ?? "");
    expect(first(frames).name).toBe("b");
    // The next run keeps the tab that was chosen, where it made that frame again.
    frames.ran(SCRIPT, TEXT, outcome(["a", "b"]));
    expect(first(frames).name).toBe("b");
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    expect(first(frames).name).toBe("a");
    // A run that made none leaves none: those of the run before are not this run's.
    frames.ran(SCRIPT, TEXT, outcome([]));
    expect(frames.tabs).toEqual([]);
    expect(frames.gone).toBeNull();
  });

  it("know the variable chosen once the rows are read, and the rows that are kept", async () => {
    const { frames } = scripted();
    frames.shown(true);
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    frames.selectVariable("x");
    expect(frames.chosen).toBeNull();
    await frames.rows(first(frames), 0, 10);
    expect(frames.chosen).toMatchObject({ variable: { name: "x" }, where: "" });
    frames.setView(first(frames), { where: " x > 1 " });
    await frames.rows(first(frames), 0, 10);
    expect(frames.chosen?.where).toBe("x > 1");
    frames.selectVariable("x");
    expect(frames.chosen).toBeNull();
  });

  it("are edited since where the script's text is another now", () => {
    const { frames } = scripted();
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    expect(frames.editedSince(SCRIPT)).toBe(false);
    frames.stands(SCRIPT, TEXT);
    expect(frames.editedSince(SCRIPT)).toBe(false);
    frames.stands(SCRIPT, `${TEXT}// more\n`);
    expect(frames.editedSince(SCRIPT)).toBe(true);
  });
});

describe("what is asked of the engine", () => {
  it("is asked once the place is in front, and not of a run that is past by then", async () => {
    const { frames, views, after } = scripted();
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    const past = frames.rows(first(frames), 0, 10).catch((why: Error) => why.message);
    const figures = frames.askAfter(["a.n_rows()"], SCRIPT).catch((why: Error) => why.message);
    await vi.advanceTimersByTimeAsync(5000);
    expect([views, after]).toEqual([[], []]);
    expect(frames.doing).toBeNull();
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    frames.shown(true);
    expect(await past).toMatch(/earlier run/);
    expect(await figures).toMatch(/earlier run/);
    expect([views, after]).toEqual([[], []]);
    expect((await frames.rows(first(frames), 0, 10)).name).toBe("a");
  });

  it("in one breath is asked by one run, each asking given its own prints", async () => {
    const { frames, after } = scripted();
    frames.shown(true);
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    const [one, two] = await Promise.all([
      frames.askAfter(["a.first()", "a.second()"], SCRIPT),
      frames.askAfter(["a.third()"], SCRIPT),
    ]);
    expect(after).toEqual([`${TEXT}a.first()\na.second()\na.third()\n`]);
    expect(one).toEqual({ printed: ["a.first()!\n", "a.second()!\n"], said: "" });
    expect(two).toEqual({ printed: ["a.third()!\n"], said: "" });
  });

  it("together, where one fails, is asked again each by itself: the others are not at fault", async () => {
    const { frames, after, state } = scripted();
    frames.shown(true);
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    state.fails = "bad";
    const [bad, good] = await Promise.all([
      frames.askAfter(["a.bad()"], SCRIPT),
      frames.askAfter(["a.good()"], SCRIPT),
    ]);
    expect(after).toHaveLength(3);
    expect(bad.said).toBe("error[Z0401]: a.bad()\n");
    expect(good).toEqual({ printed: ["a.good()!\n"], said: "" });
  });

  it("goes after the text as far as it ran, where an error stopped the run", () => {
    const run = begin(SCRIPT, "let a = 1\nlet b = nope\nprint(a)\n", 0, "");
    end(run, outcome([], { statements: [info(1), info(2, { error: { code: "Z0101" } })] }), 0);
    expect(textRan(run)).toBe("let a = 1");
    end(run, outcome([], { statements: [info(1), info(2), info(3)] }), 0);
    expect(textRan(run)).toBe("let a = 1\nlet b = nope\nprint(a)\n");
  });
});

describe("what lasts", () => {
  it("is said with the frame, what is done, and what ends it; and not before it has lasted", async () => {
    const { frames, state } = scripted();
    frames.shown(true);
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    let go = (): void => undefined;
    state.late = new Promise<void>((resolve) => (go = resolve));
    frames.setView(first(frames), { where: "x > 1" });
    const asked = frames.rows(first(frames), 0, 10);
    await vi.advanceTimersByTimeAsync(SAID_AFTER - 1);
    expect(frames.doing).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(frames.doing).toEqual({ frame: "a", said: "Keeping rows", ends: "stop" });
    // Lite's place counts what waits for the condition, and can end the waiting.
    expect(frames.filtering).toBe(1);
    frames.cancelFilter();
    expect(state.cancelled).toBe(1);
    go();
    await asked;
    expect(frames.filtering).toBe(0);
    expect(frames.doing).toBeNull();

    state.late = new Promise<void>((resolve) => (go = resolve));
    const figures = frames.askAfter(["a.n_rows()"], SCRIPT);
    await vi.advanceTimersByTimeAsync(SAID_AFTER);
    expect(frames.doing).toEqual({ frame: "a", said: "Reading figures", ends: "cancel" });
    go();
    await figures;
    expect(frames.doing).toBeNull();
  });

  it("is named by what the view does", () => {
    const view: View = { where: "", sort: null, search: "" };
    expect(viewSaid(view)).toBe("Reading rows");
    expect(viewSaid({ ...view, sort: { variable: "x", desc: true } })).toBe("Sorting");
    expect(viewSaid({ ...view, search: "a" })).toBe("Searching the cells");
    expect(viewSaid({ ...view, search: "a", where: "x > 1" })).toBe("Keeping rows");
  });

  it("leaves no frames once the engine was ended, says so, and does not begin again by itself", async () => {
    const { frames, state } = scripted();
    frames.shown(true);
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    // The engine is there: nothing has gone.
    frames.ended();
    expect(frames.tabs).toHaveLength(1);
    frames.setView(first(frames), { where: "slow(x)" });
    const asked = frames.rows(first(frames), 0, 10).catch((why: Error) => why.message);
    state.holding = false;
    expect(await asked).toBe(NOT_HELD);
    expect(frames.tabs).toEqual([]);
    expect(frames.gone).toBe(NOT_HELD);
    // The next run's frame is shown whole.
    state.holding = true;
    frames.ran(SCRIPT, TEXT, outcome(["a"]));
    expect(frames.gone).toBeNull();
    expect(frames.viewOf(first(frames)).where).toBe("");
  });
});

describe("copying", () => {
  it("is the window's, and says what was copied or why nothing was", async () => {
    const { frames, copied, around } = scripted();
    await frames.copyFromData("1\t2\n", "copied 1 row");
    expect(copied).toEqual(["1\t2\n"]);
    expect(frames.copied).toBe("copied 1 row");
    // A refusal of the core's, with its sentence.
    around.copy = () => Promise.reject({ code: "not-copied", said: "It was not copied." });
    await frames.copyFromData("1", "copied 1 row");
    expect(frames.copied).toBe("It was not copied.");
  });
});
