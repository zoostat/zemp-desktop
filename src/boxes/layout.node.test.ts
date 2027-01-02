// The box laid out, against the engine the app carries (release 0.1, step 14e;
// `docs/design/boxes.md`, the owner's rules 2 and 3). Each of the 86 methods' boxes is laid
// out on its own lines (`docs/design/methods.json`): what stands on its first tab and what
// under More options is read by eye; every slot of it is filled from the list of variables
// and emptied again, the engine reading each line without a fault.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pageBy, readBy } from "../../tests/boxes";
import { engineWorker, type Held } from "../../tests/engine";
import type { FunctionRead } from "./arguments";
import { controlNamed } from "./controls";
import {
  firstSlot,
  inUse,
  layoutOf,
  put,
  refusedBy,
  slotAfter,
  slotsAmong,
  taken,
  writtenIn,
  type Layout,
  type Slot,
} from "./layout";
import { boxOn, type Box, type Change } from "./statement";

const LONG = 240_000;

let program: Held;
beforeAll(() => {
  program = engineWorker();
});
afterAll(() => program.worker.terminate());

const pages = new Map<string, FunctionRead>();
async function page(name: string): Promise<FunctionRead> {
  const kept = pages.get(name) ?? (await pageBy(program, name)).read;
  pages.set(name, kept);
  return kept;
}

/** A box on the one call of a function in a text. */
async function open(text: string, asked: string): Promise<Box> {
  const reading = await readBy(program, text);
  expect(reading.faults, text).toBe(0);
  const of = await page(asked);
  const calls = reading.calls.filter((one) => one.name === of.name);
  expect([text, calls.length]).toEqual([text, 1]);
  return boxOn(reading, calls[0]?.written.from ?? -1, of);
}

/** The box after a change, read by the engine without a fault. */
async function after(box: Box, change: Change): Promise<Box> {
  const reading = await readBy(program, change.text);
  expect(reading.faults, change.text).toBe(0);
  return boxOn(reading, change.at, box.read, box.family, box.own);
}

const root = fileURLToPath(new URL("../../", import.meta.url));
interface Method {
  code: string;
  page: string | null;
  special?: string;
  first?: string[];
  not_yet?: string[];
  list?: "datasets" | "none";
  lines: string[];
}
const design = JSON.parse(fs.readFileSync(path.join(root, "docs/design/methods.json"), "utf8")) as {
  families: { family: string; methods: Method[] }[];
};
const METHODS = design.families.flatMap((family) => family.methods);

const all = (layout: Layout): Slot[] => slotsAmong([...layout.front, ...layout.more]);
const held = (slot: Slot | undefined): string[] =>
  (slot?.holds ?? []).map((one) => `${one.minus ? "-" : ""}${one.text}`);

describe("a box laid out on a line written by eye", () => {
  it("has its arguments on the first tab or under More options, by the rule", async () => {
    const box = await open("let m = staff.reg(pay ~ tenure, level: 0.9)\n", "reg");
    const first = writtenIn(box);
    expect([...first]).toEqual(["data", "formula", "level"]);
    const layout = layoutOf(box, first);
    expect(layout.on?.name).toBe("data");
    // The formula, by its place; `fe`, `cluster` and `weights`, which a variable is put into;
    // `level`, which the line wrote.
    expect(layout.front.map((one) => [one.name, controlNamed(one.control)])).toEqual([
      ["formula", "formula"],
      ["fe", "terms"],
      ["cluster", "variable"],
      ["weights", "variable"],
      ["level", "number"],
    ]);
    // The options `reg` shares with other functions, which the line did not write.
    expect(layout.more.map((one) => [one.name, controlNamed(one.control)])).toEqual([
      ["se", "choice"],
      ["weight_type", "choice"],
    ]);
    expect(layout.variables).toBe(true);
    expect(layout.definitions).toBe(null);
    expect(layout.kept).toEqual([]);
    // An option set under More options stays there while the box is open.
    const set = await after(box, {
      text: "let m = staff.reg(pay ~ tenure, se: hc3, level: 0.9)\n",
      at: box.call.written.from,
    });
    expect(layoutOf(set, first).more.map((one) => one.name)).toEqual(["se", "weight_type"]);
    // Opened anew on that line, it stands on the first tab.
    expect(layoutOf(set, writtenIn(set)).more.map((one) => one.name)).toEqual(["weight_type"]);
  });

  it("draws a field that takes a variable or an expression as a slot, whatever it holds", async () => {
    const drawn = async (line: string): Promise<[string, string, string[]][]> => {
      const box = await open(line, "scatter");
      const layout = layoutOf(box, writtenIn(box));
      return layout.front.map((one) => [
        one.name,
        controlNamed(one.control),
        held(all(layout).find((slot) => slot.field === one.name)),
      ]);
    };
    // `x` and `y` are `Var | Expr`.
    expect((await drawn("staff.scatter(age, pay)\n")).slice(0, 2)).toEqual([
      ["x", "variable", ["age"]],
      ["y", "variable", ["pay"]],
    ]);
    expect((await drawn("staff.scatter(log(age), pay)\n")).slice(0, 2)).toEqual([
      ["x", "variable", []],
      ["y", "variable", ["pay"]],
    ]);
    // The expression stands in the slot as written, which is no longer one still to fill.
    const box = await open("staff.scatter(log(age))\n", "scatter");
    const slots = all(layoutOf(box, writtenIn(box)));
    expect(slots.find((slot) => slot.field === "x")?.written).toBe("log(age)");
    expect(firstSlot(slots)).toBe("y");
    expect((await drawn("staff.scatter()\n")).slice(0, 2)).toEqual([
      ["x", "variable", []],
      ["y", "variable", []],
    ]);
  });

  it("names at its foot what it has no control for, and lists the definitions where it takes them", async () => {
    // Any number of values after the function's own are one field, as written.
    const print = await open('print("a", "b",  "c", sep: "-")\n', "print");
    expect(layoutOf(print, writtenIn(print))).toMatchObject({ further: '"b",  "c"', kept: [] });
    const alone = await open('print("a")\n', "print");
    expect(layoutOf(alone, writtenIn(alone)).further).toBe("");
    const reg = await open("staff.reg(pay ~ tenure, colour: red, x = 1, ..more)\n", "reg");
    const layout = layoutOf(reg, writtenIn(reg));
    expect(layout.kept).toEqual(["colour: red", "x = 1", "..more"]);
    expect([layout.definitions, layout.further]).toEqual([null, null]);
    const add = await open("staff.add(bonus = pay * 0.1, senior = tenure > 10, by: site)\n", "add");
    const added = layoutOf(add, writtenIn(add));
    expect(added.definitions).toEqual([
      { name: "bonus", value: "pay * 0.1" },
      { name: "senior", value: "tenure > 10" },
    ]);
    expect(added.kept).toEqual([]);
    expect(layoutOf(await open("staff.add()\n", "add"), new Set()).definitions).toEqual([]);
  });

  it(
    "changes the line by a click on a variable, slot by slot",
    async () => {
      /** The line after clicks, each a slot and a variable, or a slot and the place of what to take out. */
      const clicked = async (
        line: string,
        asked: string,
        clicks: [slot: string, what: string | number][],
      ): Promise<string> => {
        let box = await open(line, asked);
        const first = writtenIn(box);
        for (const [id, what] of clicks) {
          const layout = layoutOf(box, first);
          const slot = all(layout).find((one) => one.id === id);
          const field = [...layout.front, ...layout.more].find((one) => one.name === slot?.field);
          if (slot === undefined || field === undefined)
            throw new Error(`${line} has no slot ${id}`);
          box = await after(
            box,
            typeof what === "number" ? taken(box, field, slot, what) : put(box, field, slot, what),
          );
        }
        return box.reading.text;
      };
      const REG = "staff.reg(pay ~ tenure + age)\n";
      const cases: [
        line: string,
        asked: string,
        clicks: [string, string | number][],
        gives: string,
      ][] = [
        // A slot of one: the variable stands instead of the one it held.
        [REG, "reg", [["formula.left", "bonus"]], "staff.reg(bonus ~ tenure + age)\n"],
        [REG, "reg", [["cluster", "firm"]], "staff.reg(pay ~ tenure + age, cluster: firm)\n"],
        [
          REG,
          "reg",
          [
            ["cluster", "firm"],
            ["cluster", "site"],
          ],
          "staff.reg(pay ~ tenure + age, cluster: site)\n",
        ],
        [
          REG,
          "reg",
          [
            ["cluster", "firm"],
            ["cluster", 0],
          ],
          REG,
        ],
        // A slot of several: in at the end, and out again.
        [REG, "reg", [["formula.right", "region"]], "staff.reg(pay ~ tenure + age + region)\n"],
        [REG, "reg", [["formula.right", "tenure"]], "staff.reg(pay ~ age)\n"],
        [REG, "reg", [["formula.right", 1]], "staff.reg(pay ~ tenure)\n"],
        [
          REG,
          "reg",
          [
            ["fe", "firm"],
            ["fe", "year"],
          ],
          "staff.reg(pay ~ tenure + age, fe: firm + year)\n",
        ],
        [
          REG,
          "reg",
          [
            ["fe", "firm"],
            ["fe", "year"],
            ["fe", "firm"],
          ],
          "staff.reg(pay ~ tenure + age, fe: year)\n",
        ],
        [
          REG,
          "reg",
          [
            ["fe", "firm"],
            ["fe", 0],
          ],
          REG,
        ],
        // A formula with no terms yet is written with the constant alone, which the first term replaces.
        [
          REG,
          "reg",
          [
            ["formula.right", 0],
            ["formula.right", 0],
          ],
          "staff.reg(pay ~ 1)\n",
        ],
        ["staff.reg(pay ~ 1)\n", "reg", [["formula.right", "age"]], "staff.reg(pay ~ age)\n"],
        // With no outcome the terms stay, and the engine says what is missing.
        [REG, "reg", [["formula.left", 0]], "staff.reg(~ tenure + age)\n"],
        [
          REG,
          "reg",
          [
            ["formula.left", 0],
            ["formula.left", "bonus"],
          ],
          "staff.reg(bonus ~ tenure + age)\n",
        ],
        // With nothing on either side the argument is taken out; the outcome alone writes it again.
        ["staff.reg(pay ~ 1)\n", "reg", [["formula.left", 0]], "staff.reg()\n"],
        ["staff.reg()\n", "reg", [["formula.left", "pay"]], "staff.reg(pay ~ 1)\n"],
        ["staff.reg()\n", "reg", [["formula.right", "age"]], "staff.reg(~ age)\n"],
        // What is not a variable's name stays a term: it is taken out like one.
        [
          "staff.reg(pay ~ log(age) + tenure - 1)\n",
          "reg",
          [["formula.right", "site"]],
          "staff.reg(pay ~ log(age) + tenure - 1 + site)\n",
        ],
        [
          "staff.reg(pay ~ log(age) + tenure - 1)\n",
          "reg",
          [["formula.right", 0]],
          "staff.reg(pay ~ tenure - 1)\n",
        ],
        [
          "staff.reg(pay ~ log(age) + tenure - 1)\n",
          "reg",
          [["formula.right", 2]],
          "staff.reg(pay ~ log(age) + tenure)\n",
        ],
        // One variable is written bare, several between brackets; brackets written stay.
        [
          "staff.summary()\n",
          "summary of a frame",
          [["vars", "age"]],
          "staff.summary(vars: age)\n",
        ],
        [
          "staff.summary()\n",
          "summary of a frame",
          [
            ["vars", "age"],
            ["vars", "pay"],
          ],
          "staff.summary(vars: [age, pay])\n",
        ],
        [
          "staff.summary([age, pay])\n",
          "summary of a frame",
          [["vars", 0]],
          "staff.summary(pay)\n",
        ],
        [
          "staff.summary([age, pay], by: site)\n",
          "summary of a frame",
          [
            ["vars", 0],
            ["vars", 0],
          ],
          "staff.summary(by: site)\n",
        ],
        [
          "staff.summary(age, by: site)\n",
          "summary of a frame",
          [["by", "region"]],
          "staff.summary(age, by: [site, region])\n",
        ],
        // A field that takes a variable or an expression.
        ["staff.scatter(age, pay)\n", "scatter", [["x", "tenure"]], "staff.scatter(tenure, pay)\n"],
        // The two sides of instruments.
        [
          "staff.ivreg(y ~ x + w, instruments: x ~ z)\n",
          "ivreg",
          [["instruments.right", "z2"]],
          "staff.ivreg(y ~ x + w, instruments: x ~ z + z2)\n",
        ],
        [
          "staff.ivreg(y ~ x + w, instruments: x ~ z)\n",
          "ivreg",
          [["instruments.left", "w"]],
          "staff.ivreg(y ~ x + w, instruments: x + w ~ z)\n",
        ],
        [
          "staff.ivreg(y ~ x + w)\n",
          "ivreg",
          [
            ["instruments.left", "x"],
            ["instruments.right", "z"],
          ],
          "staff.ivreg(y ~ x + w, instruments: x ~ z)\n",
        ],
      ];
      for (const [line, asked, clicks, gives] of cases) {
        expect([line, clicks, await clicked(line, asked, clicks)]).toEqual([line, clicks, gives]);
      }
    },
    LONG,
  );

  it("says which slot a click goes to, which is next, and which names a slot holds or cannot take", async () => {
    const slots = async (line: string): Promise<Slot[]> => {
      const box = await open(line, "reg");
      return all(layoutOf(box, writtenIn(box)));
    };
    const empty = await slots("staff.reg()\n");
    expect(empty.map((one) => [one.id, one.label, one.many])).toEqual([
      ["formula.left", "outcome", false],
      ["formula.right", "terms", true],
      ["fe", null, true],
      ["cluster", null, false],
      ["weights", null, false],
    ]);
    expect(firstSlot(empty)).toBe("formula.left");
    const begun = await slots("staff.reg(pay ~ 1, cluster: firm)\n");
    // The outcome filled passes on to the terms, which hold the constant alone and are
    // still to fill; a slot of several stays chosen.
    expect(firstSlot(begun)).toBe("formula.right");
    expect(slotAfter(begun, "formula.left")).toBe("formula.right");
    expect([...inUse(begun)].sort()).toEqual(["firm", "pay"]);
    expect(slotAfter(begun, "formula.right")).toBe("formula.right");
    expect(slotAfter(begun, "cluster")).toBe("weights");
    const full = await slots("staff.reg(pay ~ age + site, fe: firm, cluster: firm, weights: w)\n");
    // With none empty: the first of several to a click, and a slot of one stays.
    expect(firstSlot(full)).toBe("formula.right");
    expect(slotAfter(full, "weights")).toBe("weights");
    expect(slotAfter(full, "no such slot")).toBe("no such slot");
    // After the last, the empty one before it.
    const last = await slots("staff.reg(pay ~ age, weights: w)\n");
    expect(slotAfter(last, "weights")).toBe("fe");
    expect([...inUse(full)].sort()).toEqual(["age", "firm", "pay", "site", "w"]);
    // A variable is not on both sides of a formula.
    expect([...refusedBy(full, "formula.left")]).toEqual(["age", "site"]);
    expect([...refusedBy(full, "formula.right")]).toEqual(["pay"]);
    expect([...refusedBy(full, "cluster")]).toEqual([]);
    expect([...refusedBy(full, "no such slot")]).toEqual([]);
    expect(firstSlot([])).toBe(null);
  });
});

describe("each of the 86 methods' boxes, laid out on its own lines", () => {
  it(
    "has every slot filled from the list and emptied, the engine reading each line",
    async () => {
      const counted = {
        boxes: 0,
        withList: 0,
        withMore: 0,
        withDefinitions: 0,
        front: 0,
        more: 0,
        slots: 0,
        put: 0,
        same: 0,
        taken: 0,
        asWritten: 0,
      };
      const drawn: string[] = [];
      const under: string[] = [];
      const other: string[] = [];
      for (const method of METHODS) {
        if (method.page === null || method.special !== undefined) continue;
        const text = `${method.lines.join("\n")}\n`;
        const box = await open(text, method.page);
        const first = writtenIn(box);
        // As the box is drawn: with what the table says of its first tab and its list.
        const laid = (of: Box): Layout => layoutOf(of, first, method);
        const layout = laid(box);
        counted.boxes += 1;
        counted.front += layout.front.length;
        counted.more += layout.more.length;
        if (layout.variables) counted.withList += 1;
        if (layout.more.length > 0) counted.withMore += 1;
        if (layout.definitions !== null) counted.withDefinitions += 1;
        // Every argument stands in one place, and nothing of the line is without a control.
        const names = [layout.on, ...layout.front, ...layout.more].flatMap((one) =>
          one === null ? [] : [one.name],
        );
        // But for an option a run refuses as yet, which has none until a line writes it.
        const early = (name: string): boolean => method.not_yet?.includes(name) === true;
        expect(names.sort(), method.code).toEqual(
          box.match.given
            .filter((one) => one.value !== null || !early(one.argument.name))
            .map((one) => one.argument.name)
            .sort(),
        );
        expect(layout.kept, method.code).toEqual([]);
        for (const field of [...layout.front, ...layout.more]) {
          drawn.push(controlNamed(field.control));
          if (field.shown?.kind === "written") counted.asWritten += 1;
        }
        if (layout.more.length > 0)
          under.push(`${method.code}: ${layout.more.map((one) => one.name).join(" ")}`);
        const fields = [...layout.front, ...layout.more];
        for (const slot of all(layout)) {
          counted.slots += 1;
          const field = fields.find((one) => one.name === slot.field);
          if (field === undefined) throw new Error(`${method.code} has a slot of no field`);
          const where = `${method.code}, slot ${slot.id}`;
          const again = (of: Box): Slot => {
            const found = all(laid(of)).find((one) => one.id === slot.id);
            if (found === undefined) throw new Error(`${where} is gone from: ${of.reading.text}`);
            return found;
          };
          // A variable of the list is put in: the slot holds it, alone or after the others.
          counted.put += 1;
          const filled = await after(box, put(box, field, slot, "zz_var"));
          const was = held(slot).filter(
            (one) => !(slot.side === "right" && one === "1" && slot.holds.length === 1),
          );
          expect(held(again(filled)), where).toEqual(slot.many ? [...was, "zz_var"] : ["zz_var"]);
          // And out again: what it held before, and where it is a slot of several the very lines.
          const fieldNow = [...laid(filled).front, ...laid(filled).more].find(
            (one) => one.name === slot.field,
          );
          if (fieldNow === undefined) throw new Error(`${where} has lost its field`);
          const slotNow = again(filled);
          if (slot.many) {
            const back = put(filled, fieldNow, slotNow, "zz_var");
            expect(held(again(await after(filled, back))), where).toEqual(held(slot));
            if (back.text === text) counted.same += 1;
            else other.push(`${where}: ${back.text.trim()}`);
          } else if (slot.holds.length === 0) {
            const back = taken(filled, fieldNow, slotNow, 0);
            expect(back.text, where).toBe(text);
            counted.same += 1;
          } else {
            const back = put(filled, fieldNow, slotNow, slot.holds[0]?.text ?? "");
            expect(held(again(await after(filled, back))), where).toEqual(held(slot));
            if (back.text === text) counted.same += 1;
            else other.push(`${where}: ${back.text.trim()}`);
          }
          // Each thing it holds is taken out in its turn.
          for (let at = 0; at < slot.holds.length; at += 1) {
            counted.taken += 1;
            const less = await after(box, taken(box, field, slot, at));
            const left = all(laid(less)).find((one) => one.id === slot.id);
            const expected = held(slot).filter((_, place) => place !== at);
            // A formula left with its outcome alone is written with the constant.
            const constant =
              slot.side === "right" &&
              expected.length === 0 &&
              held(all(layout).find((one) => one.field === slot.field && one.side === "left"))
                .length > 0;
            expect(held(left), where).toEqual(constant ? ["1"] : expected);
          }
        }
      }
      expect(counted).toEqual({
        boxes: 83,
        withList: 58,
        withMore: 18,
        withDefinitions: 6,
        front: 251,
        more: 42,
        slots: 122,
        put: 122,
        same: 120,
        taken: 125,
        asWritten: 2,
      });
      const tally: Record<string, number> = {};
      for (const kind of drawn.sort()) tally[kind] = (tally[kind] ?? 0) + 1;
      // The fields of the boxes by what they are drawn as: 79 slots of one variable, 18 of them
      // fields that take a variable or an expression and hold a plain name or nothing.
      expect(tally).toEqual({
        choice: 50,
        "choice or text": 2,
        "choice or whole number": 1,
        distribution: 3,
        fit: 1,
        fits: 1,
        formula: 3,
        frame: 5,
        instruments: 1,
        number: 18,
        terms: 2,
        graph: 2,
        text: 46,
        "text with names": 4,
        tick: 26,
        ticks: 3,
        variable: 81,
        variables: 31,
        "whole number": 13,
      });
      // What stands under More options, read by eye: the options a method shares with others
      // and its lines do not write.
      expect(under).toEqual([
        "op: format file quote widths positions sheet range columns records encoding types thousands",
        "su: weight_type",
        "st: weight_type",
        "rl: level",
        "ta: weight_type",
        "tt: alternative level weight_type",
        "av: weight_type",
        "wx: alternative level weight_type",
        "kw: weight_type",
        "pt: alternative level weight_type",
        "ch: weight_type",
        "fi: alternative weight_type",
        "mn: weight_type",
        "lg: weight_type level",
        "iv: weight_type level",
        "lp: weight_type level",
        "im: level",
        "ly: fill shape group label",
      ]);
      // A variable put in and taken out again gives the very lines in 122 slots of 124. In
      // the two others the lines wrote one variable between brackets, and a box writes one
      // variable bare: the same call, as the real Zeff 0.11.0 was asked.
      expect(other).toEqual([
        "du, slot vars: staff.duplicates(employee)",
        "rl, slot reverse: engagement.reliability([eng1, eng2, eng3, eng4, eng5, eng6], reverse: eng4)",
      ]);
    },
    LONG,
  );
});
