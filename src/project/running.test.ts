// What a project's window says of a run and of the engine's notes (release 0.1, steps 5b and 5c).
import { describe, expect, it } from "vitest";
import type { Outcome } from "$lite/engine/messages";
import type { Left } from "../engine/carried";
import type { Ran } from "../engine/engines";
import {
  BEGUN,
  goingSaid,
  LEFT_NAMED,
  leftSaid,
  notRun,
  resultsOf,
  runs,
  stepped,
  underlined,
} from "./running";

const outcome = (over: Partial<Outcome> = {}): Outcome => ({
  exitCode: 0,
  stdout: "",
  stderr: "",
  statements: [],
  frames: [],
  written: [],
  stopped: false,
  ...over,
});
const ran = (over: Partial<Outcome> = {}, kept: Ran["kept"] = null, unkept: string | null = null) =>
  ({ outcome: outcome(over), kept, unkept }) satisfies Ran;
const left = (path: string, why: string, said: string): Left => ({ path, why, said });

describe("which file Run runs", () => {
  it("is a script of Zeff, as Zemp Lite takes one", () => {
    expect(runs("scripts/main.zeff")).toBe(true);
    expect(runs("main.zeff")).toBe(true);
    expect(runs("zeff.toml")).toBe(false);
    expect(runs("notes/main.zeff.txt")).toBe(false);
    expect(runs(null)).toBe(false);
  });
});

describe("what the window shows of a run", () => {
  it("is what the engine printed and said, as they are", () => {
    const shown = resultsOf(
      "scripts/main.zeff",
      ran({ stdout: "  a   b\n  1   2\n", stderr: "note: 2 rows\n", exitCode: 0 }),
      [],
    );
    expect(shown).toEqual({
      script: "scripts/main.zeff",
      from: null,
      printed: "  a   b\n  1   2\n",
      said: "note: 2 rows\n",
      exit: 0,
      failed: null,
      how: "ran",
      kept: [],
      unkept: [],
      beside: [],
    });
  });

  it("names what was kept in the folder, and says of each file that was not, why", () => {
    const shown = resultsOf(
      "scripts/main.zeff",
      ran(
        { written: ["output/a.svg", "output/b.svg"] },
        {
          written: ["output/a.svg"],
          unwritten: [left("output/b.svg", "read-only", "the file may not be written")],
        },
      ),
      [],
    );
    expect(shown.kept).toEqual(["output/a.svg"]);
    expect(shown.unkept).toEqual([
      "The run wrote output/b.svg, and it could not be kept in the project's folder: the file may not be written.",
    ]);
  });

  it("says that the keeping itself could not be asked, of every file the run wrote", () => {
    const one = resultsOf(
      "scripts/main.zeff",
      ran({ written: ["output/a.svg"] }, null, "The Zeff engine ended: it gave the exit code 3."),
      [],
    );
    expect(one.unkept).toEqual([
      "The run wrote output/a.svg, and the engine could not be asked to keep it in the project's folder. The Zeff engine ended: it gave the exit code 3.",
    ]);
    const two = resultsOf(
      "scripts/main.zeff",
      ran({ written: ["output/a.svg", "output/b.svg"] }, null, "the engine program is not there"),
      [],
    );
    expect(two.unkept).toEqual([
      "The run wrote output/a.svg, output/b.svg, and the engine could not be asked to keep them in the project's folder. The engine program is not there.",
    ]);
    expect(two.kept).toEqual([]);
  });

  it("says beside the engine's no file why the engine was not given a file the script named", () => {
    const files = [
      left("data/big.csv", "too-large", "it is larger than a run may read"),
      left("data/other.csv", "link-out", "it is a link that leads out of the folder"),
    ];
    const shown = resultsOf(
      "scripts/main.zeff",
      ran({ exitCode: 1, stderr: "error[Z0715]: no file `data/big.csv` in the project\n" }),
      files,
    );
    expect(shown.beside).toEqual([
      "data/big.csv is in the project's folder, and the engine was not given it: it is larger than a run may read.",
    ]);
    expect(shown.exit).toBe(1);
  });

  it("says why there was no run, where there was none", () => {
    expect(notRun("scripts/main.zeff", "Zemp Desktop could not start the Zeff engine.")).toEqual({
      script: "scripts/main.zeff",
      from: null,
      printed: "",
      said: "",
      exit: null,
      failed: "Zemp Desktop could not start the Zeff engine.",
      how: "not run",
      kept: [],
      unkept: [],
      beside: [],
    });
  });
});

describe("how a run ended, in the window's word", () => {
  it("is that it ran, or was stopped by an error, by the engine's own code", () => {
    expect(resultsOf("s", ran(), []).how).toBe("ran");
    expect(resultsOf("s", ran({ exitCode: 1 }), []).how).toBe("stopped by an error");
    expect(notRun("s", "no engine").how).toBe("not run");
  });

  it("is that it was cancelled, where the reader asked and the run did not end well", () => {
    const said = "error[Z0705]: the run was cancelled before pass 12 of this loop\n";
    const cancelled = resultsOf("s", ran({ exitCode: 1, stderr: said }), [], true);
    expect(cancelled.how).toBe("cancelled");
    // Where it stopped is the engine's own sentence, shown as it is.
    expect(cancelled.said).toBe(said);
    // A run that ended well before the asking reached it ran.
    expect(resultsOf("s", ran(), [], true).how).toBe("ran");
  });

  it("is that it was stopped, where the engine was ended under it: what it printed stays", () => {
    const stopped = resultsOf(
      "s",
      ran({ exitCode: null, stdout: "started\n", stopped: true }),
      [],
      true,
    );
    expect([stopped.how, stopped.exit, stopped.printed, stopped.failed]).toEqual([
      "stopped",
      null,
      "started\n",
      null,
    ]);
  });
});

describe("where a run that is going has come to", () => {
  it("is nothing yet, then the statement it is at, then the pass of a loop in it", () => {
    let going = BEGUN;
    expect(goingSaid(going, null)).toBe("Starting");
    going = stepped(going, { type: "ranges", statements: [] });
    expect(going).toBe(BEGUN);
    going = stepped(going, { type: "started", statement: 2, of: 3, line: 14 });
    expect(goingSaid(going, null)).toBe("Statement 2 of 3, line 14");
    going = stepped(going, { type: "output", stdout: "x\n", stderr: "" });
    going = stepped(going, { type: "pass", pass: 1200, of: 200000, line: 15 });
    expect(goingSaid(going, null)).toBe("Statement 2 of 3, line 14, pass 1,200 of 200,000");
    going = stepped(going, { type: "pass", pass: 1201, of: null, line: 15 });
    expect(goingSaid(going, null)).toBe("Statement 2 of 3, line 14, pass 1,201");
    going = stepped(going, {
      type: "finished",
      statement: 2,
      of: 3,
      line: 14,
      failed: false,
    });
    // The next statement begins with no pass.
    going = stepped(going, { type: "started", statement: 3, of: 3, line: 20 });
    expect(goingSaid(going, null)).toBe("Statement 3 of 3, line 20");
  });

  it("is what the engine program says it is at, while it says so", () => {
    const going = stepped(BEGUN, { type: "started", statement: 1, of: 1, line: 1 });
    expect(goingSaid(BEGUN, { what: "folder", files: 0 })).toBe("Looking at the project's folder");
    expect(goingSaid(going, { what: "keep", files: 1 })).toBe(
      "Keeping the file the run wrote in the project's folder",
    );
    expect(goingSaid(going, { what: "keep", files: 1234 })).toBe(
      "Keeping the 1,234 files the run wrote in the project's folder",
    );
  });
});

describe("what the window says of what the engine left out of the folder", () => {
  it("is nothing where nothing is left out", () => {
    expect(leftSaid([])).toEqual([]);
  });

  it("names one file with its reason", () => {
    expect(leftSaid([left("data/out.csv", "link-out", "it is a link out of the folder")])).toEqual([
      "A file of the folder is not given to the engine, and a script cannot read it: data/out.csv (it is a link out of the folder).",
    ]);
  });

  it("names the first few of many, and counts the rest", () => {
    const many = Array.from({ length: LEFT_NAMED + 3 }, (_, at) =>
      left(`data/f${at}.csv`, "too-large", "too large"),
    );
    const said = leftSaid(many);
    expect(said).toHaveLength(1);
    expect(said[0]).toBe(
      `${LEFT_NAMED + 3} files of the folder are not given to the engine, and a script cannot read them: ` +
        `${many
          .slice(0, LEFT_NAMED)
          .map((file) => `${file.path} (too large)`)
          .join("; ")}; and 3 more.`,
    );
    // Five are named, in so many words.
    expect(LEFT_NAMED).toBe(5);
    expect(leftSaid(many.slice(0, 6))[0]).toBe(
      "6 files of the folder are not given to the engine, and a script cannot read them: data/f0.csv (too large); data/f1.csv (too large); data/f2.csv (too large); data/f3.csv (too large); data/f4.csv (too large); and 1 more.",
    );
    const few = leftSaid(many.slice(0, 2));
    expect(few[0]).toBe(
      "2 files of the folder are not given to the engine, and a script cannot read them: data/f0.csv (too large); data/f1.csv (too large).",
    );
  });

  it("says that the folder is no longer where it was opened, with what the reader can do", () => {
    const said = leftSaid([left("", "folder-moved", "the project's folder is no longer where")]);
    expect(said).toEqual([
      "The project's folder is no longer where it was opened. A run reads what was read of it before it went, and nothing a run writes is kept. Put the folder back where it was, or close this window and open the project where it now lies.",
    ]);
  });
});

describe("what a check found, as the editor underlines it", () => {
  const TEXT = 'let pay = import("data/pay.csv")\nprint(pay.nope)\n';
  const finding = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
    code: "Z0213",
    severity: "error",
    message: "`.nope` reads a record field, but this is a Frame",
    file: "scripts/main.zeff",
    span: { line: 2, column: 7, end_line: 2, end_column: 15 },
    help: ["a method call has parentheses: `.nope()`"],
    ...over,
  });

  it("is each error and warning at the engine's place, with its code, sentence and advice", () => {
    expect(underlined([finding()], "scripts/main.zeff", TEXT)).toEqual([
      {
        range: { start: { line: 1, character: 6 }, end: { line: 1, character: 14 } },
        severity: 1,
        code: "Z0213",
        message:
          "`.nope` reads a record field, but this is a Frame\nhelp: a method call has parentheses: `.nope()`",
      },
    ]);
    const warned = underlined(
      [finding({ severity: "warning", code: undefined, help: undefined })],
      "scripts/main.zeff",
      TEXT,
    );
    expect(warned).toEqual([
      {
        range: { start: { line: 1, character: 6 }, end: { line: 1, character: 14 } },
        severity: 2,
        message: "`.nope` reads a record field, but this is a Frame",
      },
    ]);
  });

  it("leaves out a note, and what is found in another file", () => {
    expect(underlined([finding({ severity: "note" })], "scripts/main.zeff", TEXT)).toEqual([]);
    expect(
      underlined([finding({ file: "scripts/other.zeff" })], "scripts/main.zeff", TEXT),
    ).toEqual([]);
  });

  it("counts a place in the editor's units, where a character before it is two", () => {
    const text = 'print("😀", pay.nope)\n';
    const marks = underlined(
      [finding({ span: { line: 1, column: 12, end_line: 1, end_column: 20 } })],
      "scripts/main.zeff",
      text,
    );
    expect(marks[0]?.range).toEqual({
      start: { line: 0, character: 12 },
      end: { line: 0, character: 20 },
    });
    expect(text.slice(12, 20)).toBe("pay.nope");
  });
});
