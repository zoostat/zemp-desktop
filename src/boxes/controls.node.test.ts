// The control of each argument, the matching of a call to its function and a value read
// into its control, each against the engine the app carries (release 0.1, step 14b;
// `docs/design/boxes.md`, "The control for each type of argument").
//
// - Every argument of the 86 methods' functions is given the control chosen by eye for its
//   type (`controls.cases.ts`), and none is left without one.
// - In each method's own lines (`docs/design/methods.json`) the call of its function is
//   found, everything it writes is matched to an argument of the function, and each value is
//   shown by its control and written back as it was.
// - So is every argument of every call of an engine's function in the texts the engine ships
//   to read: its sample projects, the specification's sample script, and the examples of
//   every function's help page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { functionsOf, pageBy, readBy, shipped } from "../../tests/boxes";
import { engineWorker, type Held } from "../../tests/engine";
import { writtenAt } from "./calls";
import { CONTROL_BY_EYE } from "./controls.cases";
import { controlNamed, controlOf, matched, shownOf, writtenOf } from "./controls";

const LONG = 240_000;

const root = fileURLToPath(new URL("../../", import.meta.url));
interface Method {
  code: string;
  page: string | null;
  special?: string;
  lines: string[];
  tasks?: { page: string }[];
}
const design = JSON.parse(fs.readFileSync(path.join(root, "docs/design/methods.json"), "utf8")) as {
  families: { family: string; methods: Method[] }[];
};
const METHODS = design.families.flatMap((family) => family.methods);

let program: Held;
beforeAll(() => {
  program = engineWorker();
});
afterAll(() => program.worker.terminate());

/** How many of each. */
const tally = (all: readonly string[]): Record<string, number> => {
  const counted: Record<string, number> = {};
  for (const one of [...all].sort()) counted[one] = (counted[one] ?? 0) + 1;
  return counted;
};

describe("the 86 methods, each with the page of its function", () => {
  it(
    "give every argument the control chosen by eye for its type, and leave none without one",
    async () => {
      const byEye = new Map(CONTROL_BY_EYE);
      const controls: string[] = [];
      const types = new Set<string>();
      // Of every tab: a method's own function, and those of its other tasks.
      const tabs = METHODS.flatMap(({ code, page, tasks = [] }) =>
        [page, ...tasks.map((task) => task.page)].flatMap((one) =>
          one === null ? [] : [{ code, page: one }],
        ),
      );
      for (const method of tabs) {
        const { read } = await pageBy(program, method.page);
        const all = read.receiver === null ? read.arguments : [read.receiver, ...read.arguments];
        for (const argument of all) {
          const named = controlNamed(controlOf(argument));
          expect([method.code, argument.name, argument.typeText, named]).toEqual([
            method.code,
            argument.name,
            argument.typeText,
            // The condition of `assert` must be given, and is an expression and never a tick.
            method.page === "assert" && argument.name === "condition"
              ? "text"
              : byEye.get(argument.typeText),
          ]);
          controls.push(named);
          types.add(argument.typeText);
        }
      }
      // The table by eye holds the types the engine writes for them, and no other.
      expect([...types].sort()).toEqual([...byEye.keys()].sort());
      // 465 arguments, what a method is called on among them.
      expect(tally(controls)).toEqual({
        choice: 58,
        "choice or text": 2,
        "choice or whole number": 1,
        definitions: 6,
        distribution: 5,
        fit: 13,
        fits: 1,
        formula: 3,
        frame: 69,
        instruments: 1,
        number: 22,
        terms: 3,
        graph: 6,
        text: 74,
        "text with names": 30,
        tick: 30,
        ticks: 3,
        variable: 79,
        variables: 41,
        "whole number": 18,
      });
    },
    LONG,
  );

  it(
    "find the call of the function in the method's own lines, and show each value of it by its control",
    async () => {
      const found: string[] = [];
      const kinds: string[] = [];
      const asWritten: string[] = [];
      for (const method of METHODS) {
        if (method.page === null || method.special !== undefined) continue;
        const { read } = await pageBy(program, method.page);
        const reading = await readBy(program, `${method.lines.join("\n")}\n`);
        expect(reading.faults, method.code).toBe(0);
        const calls = reading.calls.filter((one) => one.name === read.name);
        expect([method.code, calls.length]).toEqual([method.code, 1]);
        const [call] = calls;
        if (call === undefined) continue;
        found.push(method.code);
        const match = matched(call, read);
        // Everything the call writes is an argument of the function.
        expect([method.code, match.kept.map((one) => writtenAt(reading, one))]).toEqual([
          method.code,
          [],
        ]);
        for (const one of match.given) {
          if (one.value === null) continue;
          const shown = shownOf(one.control, reading, one.value);
          const text = writtenAt(reading, one.value);
          expect([method.code, one.argument.name, writtenOf(shown)]).toEqual([
            method.code,
            one.argument.name,
            text,
          ]);
          kinds.push(controlNamed(one.control));
          if (shown.kind === "written") {
            asWritten.push(`${method.code} ${one.argument.name}: ${text}`);
          }
        }
      }
      expect(found).toHaveLength(83);
      expect(tally(kinds)).toEqual({
        choice: 9,
        distribution: 3,
        fit: 13,
        fits: 1,
        formula: 3,
        frame: 54,
        instruments: 1,
        number: 1,
        graph: 6,
        text: 21,
        "text with names": 19,
        tick: 3,
        variable: 39,
        variables: 19,
        "whole number": 4,
      });
      // The values no control shows, which a box keeps as written: each read by eye.
      // A frame that is itself a call, three times.
      expect(asWritten).toEqual([
        'ap data: staff.where(region == "North")',
        'ap frame: staff.where(region == "South")',
        "pd newdata: staff.head()",
      ]);
    },
    LONG,
  );
});

describe("every argument of the texts the engine ships to read", () => {
  it(
    "is matched to its function's, shown by its control, and written back as it was",
    async () => {
      const all = await shipped(program);
      const counted = { calls: 0, values: 0, same: 0, respaced: 0 };
      const shown: string[] = [];
      const asWritten: string[] = [];
      const respaced: string[] = [];
      for (const { from, mistake, text } of all.texts) {
        if (mistake) continue;
        const reading = await readBy(program, text);
        expect(reading.faults, from).toBe(0);
        for (const call of reading.calls) {
          const { found, family } = functionsOf(all, reading, call);
          const match = found
            ?.map((one) => matched(call, one, family))
            .find((one) => one.kept.every((arg) => arg.kind === "spread"));
          if (found === undefined) continue;
          // Outside the examples of a mistake, every call of an engine's function fits it.
          expect(match, `${from}: ${writtenAt(reading, call)}`).not.toBe(undefined);
          if (match === undefined) continue;
          counted.calls += 1;
          for (const one of match.given) {
            if (one.value === null) continue;
            counted.values += 1;
            const value = shownOf(one.control, reading, one.value);
            const written = writtenAt(reading, one.value);
            const named = controlNamed(one.control);
            if (value.kind === "written") asWritten.push(named);
            else shown.push(named);
            const back = writtenOf(value);
            if (back === written) counted.same += 1;
            else {
              // Written anew, a value differs from the line in its white space alone.
              counted.respaced += 1;
              respaced.push(`${named}: ${written}`);
              expect(back.replace(/\s/g, ""), `${from}: ${written}`).toBe(
                written.replace(/\s/g, ""),
              );
            }
          }
        }
      }
      expect(counted).toEqual({ calls: 3728, values: 6638, same: 6638, respaced: 0 });
      expect(tally(shown)).toEqual({
        choice: 324,
        "choice or text": 39,
        "choice or whole number": 8,
        distribution: 94,
        fit: 163,
        fits: 11,
        formula: 136,
        frame: 967,
        graph: 43,
        instruments: 20,
        number: 361,
        terms: 29,
        text: 1355,
        "text with names": 916,
        tick: 96,
        ticks: 10,
        variable: 687,
        variables: 313,
        "whole number": 229,
      });
      // Kept as written, each kind read by eye: a frame that is itself a call, in a chain
      // (`wages.where(…).reg(…)`); a number given as a column or an expression inside a verb
      // (`log(wage)`, `sqrt(n())`); a formula held under a name (`wages.reg(f)`); the
      // condition of `assert`; several variables given as a range (`industry..founded`).
      // And where one name is of several functions (`quantile` of a column and of a
      // distribution, `min` of a column and of values), which only the types of the values
      // tell apart, this test takes the first that fits: a box is opened on one function,
      // and does not meet the question.
      // And a fit the call is made on without a name of its own (`wages.reg(…).summary()`).
      expect(tally(asWritten)).toEqual({
        fit: 37,
        // Fits beside one that has no name (`[m1, m1.margins()]`).
        fits: 8,
        formula: 20,
        frame: 548,
        // A graph drawn with no name of its own, as `dag { … }.plot()`.
        graph: 6,
        number: 163,
        variable: 42,
        variables: 5,
        "whole number": 8,
      });
      expect(respaced).toEqual([]);
    },
    LONG,
  );
});
