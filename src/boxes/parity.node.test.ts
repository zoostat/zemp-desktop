// Parity on the real engine program (release 0.1, step 15; open decision #443, rule 4;
// Engine and Project Specification, section 13): for each case of `parity.cases.ts` the box
// is opened under its lines as a window opens it, its choices are made by the dialog's own
// calls, and its lines are run; the same line typed by hand is run; and the two results are
// held to be the same exactly, by the engine's hash of each and by what each printed.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import type { AnyBox } from "./boxes.svelte";
import { callOf, readCalls, type Call } from "./calls";
import { functionUnder } from "./function.svelte";
import { graphOn, graphShown, graphUnder, type GraphBox } from "./graph.svelte";
import { methodOf } from "./methods";
import { asksOf, openedOn, openedUnder, type Asks, type OpenBox } from "./open.svelte";
import { placedUnder } from "./opening";
import { CASES } from "./parity.cases";
import { candidates } from "./which";
import {
  choose,
  define,
  differing,
  draw,
  NotChosen,
  readHashed,
  type Hashed,
  type ParityCase,
} from "./parity";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
/** Two files alike but for one figure, which no print of a mean or of a fit shows. */
const PAY = "id,wage\n1,12\n2,20\n3,30\n4,37\n";
/** A file as some programs write it: a line before the names, `;` between, `,` for decimals. */
const MARKS = "Marks of the spring\nPerson Id;Mark Given\n1;12,5\n2;-99\n3;9,25\n";
const PAY_BY_A_HAIR = "id,wage\n1,12\n2,20\n3,30.0000003\n4,37\n";

let disk: OnDisk;
let engines: WindowEngines;
let asks: Asks;
beforeAll(async () => {
  disk = await OnDisk.make({
    [SCRIPT]: "",
    "data/pay.csv": PAY,
    "data/hair.csv": PAY_BY_A_HAIR,
    "data/marks.txt": MARKS,
  });
  engines = new WindowEngines(engineOver(disk.bridge), disk.bridge.name, {});
  asks = asksOf(engines, SCRIPT);
});
afterAll(async () => {
  engines.close();
  await disk.close();
});

const hashed = async (text: string): Promise<Hashed> =>
  readHashed(await engines.hashed(SCRIPT, text));

/** The script a case's box is opened under. */
const scriptOf = (one: ParityCase): string => `${one.above.join("\n")}\n`;

/** A case's box, opened as a window opens it and with its choices made. */
async function boxOf(one: ParityCase): Promise<AnyBox> {
  const method = methodOf(one.code);
  if (method?.special === "fn") {
    const open = await functionUnder(asks, scriptOf(one));
    for (const choice of one.choices) await define(open, choice);
    await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
    return open;
  }
  if (method?.special === "dag") {
    const open = await graphUnder(asks, scriptOf(one));
    for (const choice of one.choices) await draw(open, choice);
    await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
    return open;
  }
  if (method === null) throw new Error(`no method has the code ${one.code}`);
  const open = await openedUnder(asks, method, scriptOf(one), one.on);
  await open.settled();
  for (const choice of one.choices) await choose(open, choice);
  await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
  return open;
}

/** The functions that give nothing: what one does is seen in what the run says. */
const GIVES_NOTHING = /^(assert|note|warn|seed)\(/;
const givesNothing = (one: ParityCase): boolean => GIVES_NOTHING.test(one.typed[0] ?? "");
/** A draw under the box's lines, which a seed decides. */
const DRAWN = "draw(dist.normal(), n: 3)\n";
/** A run without the time `timer` measured, which no two runs share. */
const untimed = (run: Hashed): Hashed =>
  JSON.parse(JSON.stringify(run).replace(/elapsed time [\d.]+ m?s/g, "elapsed time")) as Hashed;

describe("parity: a box's statement and the same line typed by hand", () => {
  for (const one of CASES) {
    it(
      `${one.code}, ${one.what}: the same results exactly`,
      async () => {
        const open = await boxOf(one);
        // The engine has checked the box's lines and refuses nothing of them: Insert and
        // Run are there to be pressed.
        expect(open.verdict, open.statement).toEqual({ kind: "read", errors: [], warnings: [] });
        expect(open.unable).toBeNull();
        // The typed line stands where the box's lines stand.
        const typed = placedUnder(scriptOf(one), one.typed.join("\n"));
        expect(typed.line).toBe(open.line);
        // Under a seed a draw stands, which it decides; under what else gives nothing, a figure,
        // so that a result is compared.
        const more = !givesNothing(one) ? "" : one.typed[0]?.startsWith("seed") ? DRAWN : "1 + 1\n";
        const box = untimed(await hashed(open.text + more));
        const hand = untimed(await hashed(typed.text + more));
        expect(differing(box, hand, open.line), open.statement).toBeNull();
        // Something was compared: the box's statement has a hash, and printed a result.
        const own = box.statements.filter((each) => each.line >= open.line);
        // or, of a statement that writes a file, the file.
        if (box.files.length === 0 && !givesNothing(one)) {
          expect(own[0]?.hash).toMatch(/^[0-9a-f]{64}$/);
        }
        const seen = own.map((each) => each.stdout + each.stderr).join("");
        expect(seen !== "" || box.files.length > 0 || own[0]?.hash != null).toBe(true);
        expect(box.files.length, one.what).toBe(["sv", "ex"].includes(one.code) ? 1 : 0);
      },
      LONG,
    );
  }

  it(
    "writes, for the cases of Summary statistics, the lines a reader would expect",
    async () => {
      // What the box wrote for each case, read by eye and kept: the typed lines differ from
      // these in their writing, and not in their results.
      const written: string[] = [];
      for (const one of CASES.filter((each) => each.code === "su")) {
        written.push((await boxOf(one)).statement);
      }
      expect(written).toEqual([
        "staff.summary()",
        "staff.summary(vars: [age, tenure], stats: [mean, sd])",
        "staff.summary(vars: productivity, by: region, weights: tenure, weight_type: analytic)",
        "few.summary(vars: age, stats: [n, max])",
      ]);
    },
    LONG,
  );
});

describe("parity: a box opened by Change and inserted unchanged", () => {
  /**
   * The box of the statement that begins on a line of a script, as **Change** opens it; or,
   * where the method's call stands inside that statement's (`add(region = base(…))`, whose
   * own box is another), as `?` typed inside the call opens it.
   */
  async function changing(script: string, line: number, code: string): Promise<OpenBox | GraphBox> {
    const reading = readCalls(await asks.calls(script), script);
    const at = reading.statements.findIndex(
      (one) => script.slice(0, one.from).split("\n").length === line,
    );
    const graph = code === "da" ? graphShown(reading, at) : null;
    if (graph !== null) {
      const open = graphOn(asks, reading, graph);
      await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
      return open;
    }
    const of = (one: Call): boolean =>
      candidates(reading, one).some(({ method }) => method.code === code);
    const outer = at < 0 ? null : callOf(reading, at);
    const call =
      outer === null || of(outer)
        ? outer
        : (reading.calls.find((one) => one.statement === at && of(one)) ?? null);
    if (call === null) throw new Error(`line ${line} is no call`);
    const open = await openedOn(asks, reading, call);
    await open.settled();
    await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
    return open;
  }

  // The box of a function makes a new one; one the script has is changed in Code.
  for (const one of CASES.filter((each) => methodOf(each.code)?.special !== "fn")) {
    it(
      `${one.code}, ${one.what}: leaves the script as it was`,
      async () => {
        // The line as the box wrote it, and the same line as a person typed it.
        const written = (await boxOf(one)).text;
        const typed = placedUnder(scriptOf(one), one.typed.join("\n")).text;
        for (const script of [written, typed]) {
          const line = scriptOf(one).split("\n").length;
          const open = await changing(script, line, one.code);
          expect(open.method.code).toBe(one.changed ?? one.code);
          expect(open.line).toBe(line);
          expect(open.verdict, open.statement).toEqual({ kind: "read", errors: [], warnings: [] });
          // The text the box is open on, and the text once its lines are written where the
          // statement stood, are the script: byte for byte. The same text is the same run.
          const put = open.put;
          expect(put).not.toBeNull();
          if (put === null) continue;
          expect(open.text).toBe(script);
          const after = script.slice(0, put.from) + put.lines + put.ends + script.slice(put.to);
          expect(after).toBe(script);
          // And its run gives the same results, from the first line, by the engine's hash.
          const [was, now] = [untimed(await hashed(script)), untimed(await hashed(after))];
          expect(differing(was, now, 1), open.statement).toBeNull();
          if (now.files.length === 0 && !givesNothing(one)) {
            const made = now.statements.find((each) => each.line === line);
            expect(made?.hash).toMatch(/^[0-9a-f]{64}$/);
          }
        }
      },
      LONG,
    );
  }
});

describe("parity: what the check tells apart, on the real engine", () => {
  const STAFF = "let staff = dataset(staff)\n";
  const line = 2;

  it(
    "a typed line of another result",
    async () => {
      const box = await hashed(`${STAFF}staff.summary(vars: [age, tenure], stats: [mean, sd])\n`);
      // Another variable, another statistic, another order of the variables.
      for (const other of [
        "staff.summary(vars: [age, distance], stats: [mean, sd])",
        "staff.summary(vars: [age, tenure], stats: [mean])",
        "staff.summary(vars: [tenure, age], stats: [mean, sd])",
      ]) {
        const said = differing(box, await hashed(`${STAFF}${other}\n`), line);
        expect(said, other).toMatch(
          /^statement 1 of 1 \(line 2\): the results differ, by their hashes /,
        );
      }
      // The same result in another writing is the same result.
      const same = await hashed(`${STAFF}staff.summary([age, tenure], stats: [mean, sd])\n`);
      expect(differing(box, same, line)).toBeNull();
    },
    LONG,
  );

  it(
    "a number and a fit that print alike and differ in a figure the print rounds away",
    async () => {
      // What the engine's hash holds of a number and of a fit is more than they print.
      for (const [what, lines, printed] of [
        ["a number", "pay.mean(wage)\n", "24.75\n"],
        ["a fit", "pay.reg(wage ~ id)\n", "(intercept)     3.5000"],
      ] as const) {
        const one = await hashed(`let pay = import("data/pay.csv")\n${lines}`);
        const other = await hashed(`let pay = import("data/hair.csv")\n${lines}`);
        expect(one.exitCode, what).toBe(0);
        expect(other.exitCode, what).toBe(0);
        // The two are printed alike, to the last character.
        expect(one.statements[1]?.stdout, what).toContain(printed);
        expect(other.statements[1]?.stdout, what).toBe(one.statements[1]?.stdout);
        // And are told apart, by their hashes.
        expect(differing(one, other, line), what).toMatch(
          /^statement 1 of 1 \(line 2\): the results differ, by their hashes [0-9a-f]{64} and [0-9a-f]{64}$/,
        );
      }
    },
    LONG,
  );

  it(
    "a summary by what it prints, and no further: the engine keeps a table as its printed cells",
    async () => {
      // Held as the carried engine has it, so that an engine which keeps more says so here.
      // The two means are 24.75 and 24.750000075, and both are printed as 24.750.
      const mean = "pay.summary(vars: wage, stats: [mean])\n";
      const one = await hashed(`let pay = import("data/pay.csv")\n${mean}`);
      const other = await hashed(`let pay = import("data/hair.csv")\n${mean}`);
      expect(one.statements[1]?.stdout).toBe(
        "summary: pay\n\n  variable     mean\n  wage       24.750\n",
      );
      expect(other.statements[1]?.stdout).toBe(one.statements[1]?.stdout);
      // The frames have two hashes; the two tables, printed alike, have one.
      expect(other.statements[0]?.hash).not.toBe(one.statements[0]?.hash);
      expect(other.statements[1]?.hash).toBe(one.statements[1]?.hash);
      expect(differing(one, other, line)).toBeNull();
      // A difference the table prints is told apart.
      const sd = await hashed(
        `let pay = import("data/pay.csv")\npay.summary(vars: wage, stats: [sd])\n`,
      );
      expect(differing(one, sd, line)).toMatch(/the results differ, by their hashes/);
    },
    LONG,
  );

  it(
    "a line that does not run",
    async () => {
      const box = await hashed(`${STAFF}staff.summary(vars: age)\n`);
      const refused = await hashed(`${STAFF}staff.summary(vars: nothing_of_the_kind)\n`);
      expect(differing(box, refused, line)).toBe(
        "the typed lines did not run to their end (exit code 1): " +
          "error[Z0101]: no variable `nothing_of_the_kind` in `staff`",
      );
    },
    LONG,
  );

  it(
    "leaves the window's last run as it was, and writes nothing",
    async () => {
      // A run of the window, whose frame Data then shows.
      const ran = await engines.run(SCRIPT, 'let pay = import("data/pay.csv")\n', () => undefined);
      expect(ran.outcome.exitCode).toBe(0);
      const before = await engines.rows("pay", 0, 5, { where: "", sort: null, search: "" });
      // A hashed run of another text, which makes another frame and writes a file.
      const apart = await hashed(`${STAFF}staff.save("output/staff.csv")\n`);
      expect(apart.exitCode).toBe(0);
      // The window's frame is still there, and the file was written nowhere.
      expect(await engines.rows("pay", 0, 5, { where: "", sort: null, search: "" })).toEqual(
        before,
      );
      expect(disk.text("output/staff.csv")).toBeNull();
    },
    LONG,
  );
});

describe("parity: a choice that cannot be made", () => {
  const su = (choices: ParityCase["choices"]): ParityCase => ({
    code: "su",
    what: "a wrong case",
    above: ["let staff = dataset(staff)"],
    on: "staff",
    choices,
    typed: ["staff.summary()"],
  });

  it(
    "is refused, and not passed over: a case that asks for it is a wrong case",
    async () => {
      const refusals: [ParityCase["choices"], string][] = [
        [[{ tick: ["stats", "median_of_all"] }], "`stats` has no word `median_of_all`"],
        [[{ tick: ["by", "mean"] }], "`by` is no list of words"],
        [[{ set: ["no_such_field", "1"] }], "the tab in front has no field `no_such_field`"],
        [[{ slot: "formula.left" }], "the tab in front has no slot `formula.left`"],
        [[{ takeOut: ["vars", 0] }], "the slot holds nothing at place 0"],
        [[{ set: ["weight_type", "analytic"] }], "the tab in front has no field `weight_type`"],
        [[{ further: "age == 0" }], "the box takes no further values"],
        [[{ keepAs: "s1" }], "the box keeps its result under no name"],
        // The same variable twice in one slot takes it out again: the second click is a
        // choice, and the third, of a value the engine does not read, is not taken.
        [[{ tab: "more" }, { set: ["weight_type", "1 +"] }], "`weight_type` did not take `1 +`"],
      ];
      for (const [choices, why] of refusals) {
        const failed = await boxOf(su(choices)).then(
          () => null,
          (thrown: unknown) => thrown,
        );
        expect(failed, why).toBeInstanceOf(NotChosen);
        expect((failed as NotChosen).message, why).toContain(why);
      }
    },
    LONG,
  );
});
