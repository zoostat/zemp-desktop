// Running a part of a script, and the count of the lines written into Code from elsewhere
// (release 0.1, step 10).
import { describe, expect, it } from "vitest";
import type { Needs, Ranged } from "$lite/engine/messages";
import { ALL_SEEN, blanked, fromLine, linesIn, unseenWith } from "./part";

const TEXT = `use tables
let a = 1
let b = a
  + 1

// The last part.
print(a)
print(b)
`;
const at = (line: number, end: number, kind: Ranged["kind"] = "statement"): Ranged => ({
  line,
  end,
  kind,
});
const RANGES = [at(1, 1, "use"), at(2, 2), at(3, 4), at(7, 7), at(8, 8)];
const need = (line: number, needs: number[]): Needs => ({
  line,
  makes: null,
  reads: [],
  seeds: false,
  draws: false,
  writes: false,
  needs,
  runs: needs,
});
const NEEDS = [need(2, [2]), need(3, [2, 3]), need(7, [2, 7]), need(8, [2, 3, 8])];

describe("a run from a line", () => {
  it("keeps the line's statement, all after it and what they need, each line where it was", () => {
    // From line 7: both prints, and the two names they read.
    expect(fromLine(TEXT, RANGES, NEEDS, 7)).toEqual({ text: TEXT, from: 7 });
    // From line 8: the print of `a` is not asked for, and nothing asked for needs it.
    expect(fromLine(TEXT, RANGES, NEEDS, 8)).toEqual({
      text: TEXT.replace("print(a)", ""),
      from: 8,
    });
  });

  it("begins at the statement the line is inside, and under a blank line or a comment at the next", () => {
    expect(fromLine(TEXT, RANGES, NEEDS, 4)?.from).toBe(3);
    expect(fromLine(TEXT, RANGES, NEEDS, 5)?.from).toBe(7);
    expect(fromLine(TEXT, RANGES, NEEDS, 6)?.from).toBe(7);
    expect(fromLine(TEXT, RANGES, NEEDS, 1)).toEqual({ text: TEXT, from: 2 });
  });

  it("takes with it what draws before it, where it draws itself", () => {
    // The engine gives the lines a run of a statement alone runs: for one that draws, those
    // above it that draw too, which it does not read.
    const drawn = NEEDS.map((one) => (one.line === 8 ? { ...one, runs: [2, 3, 7, 8] } : one));
    expect(fromLine(TEXT, RANGES, drawn, 8)?.text).toBe(TEXT);
  });

  it("is nothing where no statement stands there or under it", () => {
    expect(fromLine(TEXT, RANGES, NEEDS, 9)).toBeNull();
    expect(fromLine("", [], [], 1)).toBeNull();
  });

  it("blanks a statement of several lines whole, and never a line that another stands on", () => {
    expect(blanked(TEXT, RANGES, new Set([2]))).toBe(
      "use tables\nlet a = 1\n\n\n\n// The last part.\n\n\n",
    );
    expect(blanked("a\nb\nc", [at(1, 2), at(2, 3)], new Set([2]))).toBe("\nb\nc");
  });
});

describe("the lines written into Code from elsewhere", () => {
  it("are counted over the statements, whatever ends them", () => {
    expect(linesIn('pay.label(wage: "Hourly wage")')).toBe(1);
    expect(linesIn("pay\n  .where(wage > 10)\n")).toBe(2);
    const one = unseenWith(ALL_SEEN, "scripts/main.zeff", 4, "pay\n  .where(wage > 10)");
    expect(one).toEqual({ lines: 2, last: { script: "scripts/main.zeff", line: 5 } });
    const two = unseenWith(one, "scripts/main.zeff", 6, "print(1)");
    expect(two).toEqual({ lines: 3, last: { script: "scripts/main.zeff", line: 7 } });
    expect(ALL_SEEN).toEqual({ lines: 0, last: null });
  });
});
