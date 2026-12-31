// The results of a run (release 0.1, step 9a): one for each statement that printed or was
// spoken of, in the script's order, each with its statement; and what they hold, end to end,
// is what the run printed and what the engine said, to the byte.
import { describe, expect, it } from "vitest";
import type { Outcome, RunEvent } from "$lite/engine/messages";
import { begin, end, hear, type Run } from "$lite/output/run";
import {
  copiedSaid,
  copyOf,
  digestOf,
  digestShown,
  exportedSaid,
  exportName,
  reportable,
  reportName,
  reportSaid,
  resultsIn,
  toldOf,
  whereSaid,
  wholeOf,
} from "./results";

const TEXT = `let wages = read("wages.csv")
wages
  .filter(wage > 10)
  .summary([wage])
print("after")
`;
const TABLE = "summary · wages\n\n  variable   N    mean\n  wage       4   12.500\n";
const NOTE = "note: 2 rows were left out\n";
const WARNING =
  "warning[Z0412]: `wage` has 1 missing value\n  --> main.zeff:2:1\n  = help: drop it first\n";

const ranges: RunEvent = {
  type: "ranges",
  statements: [
    { line: 1, end: 1, kind: "statement" },
    { line: 2, end: 4, kind: "statement" },
    { line: 5, end: 5, kind: "statement" },
  ],
};
const started = (statement: number, line: number): RunEvent => ({
  type: "started",
  statement,
  of: 3,
  line,
});
const finished = (statement: number, line: number, failed = false): RunEvent => ({
  type: "finished",
  statement,
  of: 3,
  line,
  failed,
});
const output = (stdout: string, stderr = ""): RunEvent => ({ type: "output", stdout, stderr });

/** A run as the window hears one: its events in order; ended, where an outcome is given. */
function heard(events: RunEvent[], outcome?: Partial<Outcome>): { run: Run; whole: Outcome } {
  const run = begin("main.zeff", TEXT, 0, "9:05");
  let [stdout, stderr] = ["", ""];
  for (const event of events) {
    hear(run, event, 1);
    if (event.type === "output") [stdout, stderr] = [stdout + event.stdout, stderr + event.stderr];
  }
  const whole: Outcome = {
    exitCode: 0,
    stdout,
    stderr,
    statements: [],
    frames: [],
    written: [],
    stopped: false,
    ...outcome,
  };
  if (outcome !== undefined) end(run, whole, 2);
  return { run, whole };
}

const WHOLE = [
  ranges,
  started(1, 1),
  finished(1, 1),
  started(2, 2),
  // A print comes in pieces, as the engine writes it.
  output(TABLE.slice(0, 20)),
  output(TABLE.slice(20), WARNING),
  output("", NOTE),
  finished(2, 2),
  started(3, 5),
  output("after\n"),
  finished(3, 5),
];

describe("the results of a run", () => {
  it("are one for each statement that printed or was spoken of, in order, under its text", () => {
    const { run, whole } = heard(WHOLE, {});
    const results = resultsIn(run, whole);
    expect(results.map((one) => [one.id, one.line, one.end, one.of])).toEqual([
      ["2", 2, 4, "statement"],
      ["5", 5, 5, "statement"],
    ]);
    expect(results[0]?.statement).toBe("wages\n  .filter(wage > 10)\n  .summary([wage])");
    expect(results[1]?.statement).toBe('print("after")');
    expect(results[0]?.printed).toBe(TABLE);
    expect(results[0]?.said).toBe(WARNING + NOTE);
    expect(results[0]?.told).toEqual([
      { kind: "warning", code: "Z0412", raw: WARNING },
      { kind: "note", code: null, raw: NOTE },
    ]);
    expect(results.map((one) => [one.running, one.failed, one.stopped])).toEqual([
      [false, false, false],
      [false, false, false],
    ]);
  });

  it("hold what the run printed and what the engine said, to the byte", () => {
    const { run, whole } = heard(WHOLE, {});
    expect(wholeOf(resultsIn(run, whole))).toEqual({ printed: whole.stdout, said: whole.stderr });
    expect(whole.stdout).toBe(`${TABLE}after\n`);
  });

  it("are there while the run goes: the statement it is at is said to be running", () => {
    const { run } = heard(WHOLE.slice(0, 5));
    const results = resultsIn(run);
    expect(results.map((one) => [one.id, one.running, one.printed])).toEqual([
      ["2", true, TABLE.slice(0, 20)],
    ]);
  });

  it("show the statement that stopped the run as failed, with the engine's own message", () => {
    const error = "error[Z0301]: `wagess` is not defined\n  --> main.zeff:2:1\n";
    const { run, whole } = heard(
      [
        ranges,
        started(1, 1),
        finished(1, 1),
        started(2, 2),
        output("", error),
        finished(2, 2, true),
      ],
      { exitCode: 1 },
    );
    const results = resultsIn(run, whole);
    expect(results).toHaveLength(1);
    expect([results[0]?.failed, results[0]?.said, results[0]?.printed]).toEqual([true, error, ""]);
    expect(results[0]?.told).toEqual([{ kind: "error", code: "Z0301", raw: error }]);
  });

  it("show what the engine's check found before the run as a result of no statement", () => {
    const error = "error[Z0101]: expected `)`\n  --> main.zeff:1:30\n";
    const { run, whole } = heard([ranges, output("", error)], { exitCode: 1 });
    const results = resultsIn(run, whole);
    expect(results.map((one) => [one.id, one.of, one.line, one.failed, one.said])).toEqual([
      ["check", "check", null, true, error],
    ]);
    expect(whereSaid(results[0]!)).toBe("before the run");
  });

  it("say of the statement a run was stopped under that it was stopped, not that it failed", () => {
    const { run, whole } = heard([ranges, started(1, 1), output("started\n")], {
      exitCode: null,
      stopped: true,
    });
    const results = resultsIn(run, whole);
    expect(results.map((one) => [one.failed, one.stopped, one.printed])).toEqual([
      [false, true, "started\n"],
    ]);
  });

  it("are the run as one result, where its statements do not hold all it printed", () => {
    const { run, whole } = heard(WHOLE, {});
    // The outcome holds a line the window did not hear.
    const more = { stdout: `${whole.stdout}unheard\n`, stderr: whole.stderr };
    const results = resultsIn(run, more);
    expect(results.map((one) => [one.id, one.of, one.line, one.printed, one.said])).toEqual([
      ["run", "run", null, more.stdout, more.stderr],
    ]);
    expect(whereSaid(results[0]!)).toBe("the whole run");
    // And none, where the run printed and was told nothing at all.
    expect(resultsIn(run, { stdout: "", stderr: "" })).toEqual([]);
  });

  it("count a statement that drew a plot, though it printed nothing and nothing was said of it", () => {
    const { run, whole } = heard(
      [ranges, started(1, 1), finished(1, 1), started(2, 2), finished(2, 2)],
      {},
    );
    expect(resultsIn(run, whole)).toEqual([]);
    const results = resultsIn(run, whole, new Set([2]));
    expect(results.map((one) => [one.id, one.line, one.end, one.printed, one.said])).toEqual([
      ["2", 2, 4, "", ""],
    ]);
    // It holds nothing of the engine's text, so the whole is as it was.
    expect(wholeOf(results)).toEqual({ printed: "", said: "" });
  });

  it("is no result for a run that printed nothing", () => {
    const { run, whole } = heard([ranges, started(1, 1), finished(1, 1)], {});
    expect(resultsIn(run, whole)).toEqual([]);
  });
});

describe("what the engine said, message by message", () => {
  it("is all of it, and one piece where it cannot be cut without a letter lost", () => {
    for (const raw of [WARNING + NOTE, NOTE, "something the engine wrote\nwith no kind\n", " \n"]) {
      expect(
        toldOf(raw, false)
          .map((one) => one.raw)
          .join(""),
      ).toBe(raw);
    }
    expect(toldOf("", true)).toEqual([]);
  });
});

describe("what is said of a result", () => {
  it("is where it stands, by its lines", () => {
    expect(whereSaid({ line: 3, end: 3, of: "statement" })).toBe("line 3");
    expect(whereSaid({ line: 3, end: 5, of: "statement" })).toBe("lines 3 to 5");
    expect(whereSaid({ line: null, end: null, of: "after" })).toBe("after the script");
  });

  it("is what Copy took: the print, or what the engine said where nothing was printed", () => {
    expect(copyOf({ printed: TABLE, said: NOTE })).toBe(TABLE);
    expect(copyOf({ printed: "", said: NOTE })).toBe(NOTE);
    expect(copiedSaid({ line: 2, end: 4, of: "statement", printed: TABLE })).toBe(
      "Copied what it printed, lines 2 to 4",
    );
    expect(copiedSaid({ line: 2, end: 2, of: "statement", printed: "" })).toBe(
      "Copied what the engine said, line 2",
    );
    expect(exportedSaid("~/Downloads/main-line-2.txt")).toBe(
      "Exported as `~/Downloads/main-line-2.txt`",
    );
  });

  it("is the name it is exported under: its script and its line", () => {
    expect(exportName("main.zeff", { line: 2, of: "statement" })).toBe("main-line-2.txt");
    expect(exportName("scripts/wages.panel.zeff", { line: 12, of: "statement" })).toBe(
      "wages.panel-line-12.txt",
    );
    expect(exportName("main.zeff", { line: null, of: "check" })).toBe("main-check.txt");
    expect(exportName("main.zeff", { line: null, of: "run" })).toBe("main-run.txt");
    // A plot is exported as the engine writes it.
    expect(exportName("main.zeff", { line: 17, of: "statement" }, "svg")).toBe("main-line-17.svg");
  });
});

describe("the report of a problem", () => {
  it("is offered of a result in which the engine names an error of its own making", () => {
    const internal = "error[Z9001]: the engine met a state it should never reach\n";
    expect(reportable({ told: toldOf(internal, true) })).toBe(true);
    expect(reportable({ told: toldOf("error[Z0301]: `x` is not defined\n", true) })).toBe(false);
    expect(reportable({ told: toldOf(WARNING + NOTE, false) })).toBe(false);
    expect(reportable({ told: [] })).toBe(false);
  });

  it("says what it keeps, and that nothing is sent", () => {
    expect(reportSaid(1, 3)).toBe(
      "The report keeps 1 of the script's 3 statements. Nothing is sent.",
    );
    expect(reportSaid(1, 1)).toBe(
      "The report keeps 1 of the script's 1 statement. Nothing is sent.",
    );
  });

  it("is saved under the engine's own name for it, as a Markdown file in no folder", () => {
    expect(reportName("zeff-bug-Z9001-1a2b3c.md")).toBe("zeff-bug-Z9001-1a2b3c.md");
    expect(reportName("zeff-bug-Z9001")).toBe("zeff-bug-Z9001.md");
    expect(reportName("../../etc/report.md")).toBe("report.md");
    expect(reportName(".hidden")).toBe("hidden.md");
    expect(reportName("")).toBe("zeff-bug-report.md");
  });
});

describe("the digest of a printed text", () => {
  it("is SHA-256 of its bytes as UTF-8, as `shasum -a 256` gives it", async () => {
    // The digests of the empty text and of "abc", as the standard gives them.
    expect(await digestOf("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(await digestOf("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    // A text beyond ASCII is summed as its UTF-8 bytes: "·" is C2 B7.
    expect(await digestOf("summary \u00b7 wages\n")).toBe(
      "c17b88f003dba3e1de25c019957589783bb27209bac43ca304c9e60c8a4fc7a1",
    );
    expect(await digestOf("a\n")).not.toBe(await digestOf("a"));
  });

  it("is shown by its first eight digits, in two fours", () => {
    expect(digestShown("ba7816bf8f01cfea")).toBe("ba78 16bf");
  });
});
