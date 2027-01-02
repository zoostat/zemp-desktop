// The statement of a box against the engine the app carries (release 0.1, step 14d;
// `docs/design/boxes.md`, rules 6 and 7, and "A line read into a box and written back").
//
// - Lines written by eye, each with a change and the text it must give; the engine reads
//   every result, and the box opened on it anew says what was set.
// - Each of the 86 methods' boxes opened on its own lines (`docs/design/methods.json`), and
//   every control of it set and set back: the engine reads each line without a fault, the
//   argument set says what it was given and no other argument says anything else, and a
//   control set and set back leaves the lines as they were, byte for byte.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pageBy, readBy } from "../../tests/boxes";
import { engineWorker, type Held } from "../../tests/engine";
import type { Argument, FunctionRead } from "./arguments";
import { Misread, type Reading } from "./calls";
import { controlNamed, type Control } from "./controls";
import {
  argumentSet,
  boxOn,
  definitionPut,
  definitionSet,
  definitionTaken,
  furtherOf,
  furtherSet,
  lacking,
  movedOn,
  nameOf,
  nameSet,
  namesOf,
  needed,
  saidOf,
  type Box,
  type Change,
  type Own,
} from "./statement";

const LONG = 240_000;

let program: Held;
beforeAll(() => {
  program = engineWorker();
});
afterAll(() => program.worker.terminate());

const read = (text: string): Promise<Reading> => readBy(program, text);

/** The pages asked for, each once. */
const pages = new Map<string, FunctionRead>();
async function page(name: string): Promise<FunctionRead> {
  const kept = pages.get(name) ?? (await pageBy(program, name)).read;
  pages.set(name, kept);
  return kept;
}

/** A box on the one call of a function in a text, the function's page asked by a name. */
async function open(text: string, asked: string, own?: Own): Promise<Box> {
  const reading = await read(text);
  expect(reading.faults, text).toBe(0);
  const of = await page(asked);
  const family = of.name.includes(".");
  const name = family ? of.name.slice(of.name.indexOf(".") + 1) : of.name;
  const calls = reading.calls.filter((one) => one.name === name);
  expect([text, calls.length]).toEqual([text, 1]);
  return boxOn(reading, calls[0]?.written.from ?? -1, of, family, own);
}

/** The box after a change: the engine reads the text without a fault, and the call is found. */
async function after(box: Box, change: Change): Promise<Box> {
  const reading = await read(change.text);
  expect(reading.faults, change.text).toBe(0);
  return boxOn(reading, change.at, box.read, box.family, box.own);
}

describe("a change of a box's line, written by eye", () => {
  /** A line, the page of its function, a change, and the text the change must give. */
  type Case = [line: string, asked: string, change: (box: Box) => Change, gives: string];
  const set =
    (name: string, value: string | null) =>
    (box: Box): Change =>
      argumentSet(box, name, value);
  const REG = "let m = staff.reg(pay ~ tenure, se: robust)\n";
  const SCATTER = "staff.scatter(age, pay, alpha: 0.5)\n";
  const LINES = "let m = staff.reg(\n    pay ~ tenure,\n    se: robust, // why\n)\n";

  const CASES: Case[] = [
    // An option the line has: changed in place; given nothing or its default, taken out.
    [REG, "reg", set("se", "hc3"), "let m = staff.reg(pay ~ tenure, se: hc3)\n"],
    [REG, "reg", set("se", null), "let m = staff.reg(pay ~ tenure)\n"],
    [REG, "reg", set("se", "  "), "let m = staff.reg(pay ~ tenure)\n"],
    [
      "staff.reg(pay ~ tenure, weight_type: analytic, level: 0.9)\n",
      "reg",
      set("weight_type", "sampling"),
      "staff.reg(pay ~ tenure, level: 0.9)\n",
    ],
    // An option the line lacks: put where the function's order puts it; at its default, not written.
    [REG, "reg", set("level", "0.9"), "let m = staff.reg(pay ~ tenure, se: robust, level: 0.9)\n"],
    [REG, "reg", set("level", "0.95"), REG],
    [REG, "reg", set("level", " 0.95 "), REG],
    [REG, "reg", set("cluster", null), REG],
    [
      REG,
      "reg",
      set("fe", "firm + year"),
      "let m = staff.reg(pay ~ tenure, fe: firm + year, se: robust)\n",
    ],
    [
      LINES,
      "reg",
      set("cluster", "firm"),
      "let m = staff.reg(\n    pay ~ tenure,\n    se: robust,\n    cluster: firm, // why\n)\n",
    ],
    // A value given by its place: changed in place.
    [
      REG,
      "reg",
      set("formula", "log(pay) ~ age"),
      "let m = staff.reg(log(pay) ~ age, se: robust)\n",
    ],
    [REG, "reg", set("formula", null), "let m = staff.reg(se: robust)\n"],
    // Taken out, the values given by place after it are given their names.
    [SCATTER, "scatter", set("x", null), "staff.scatter(y: pay, alpha: 0.5)\n"],
    [SCATTER, "scatter", set("y", null), "staff.scatter(age, alpha: 0.5)\n"],
    ['replace(s, "a", "b")\n', "replace", set("from", null), 'replace(s, to: "b")\n'],
    ['replace(s, "a", "b")\n', "replace", set("s", null), 'replace(from: "a", to: "b")\n'],
    // Put back: by its place where that is the next one free, and else by its name.
    ["staff.scatter(age, alpha: 0.5)\n", "scatter", set("y", "pay"), SCATTER],
    [
      "staff.scatter(y: pay, alpha: 0.5)\n",
      "scatter",
      set("x", "age"),
      "staff.scatter(age, y: pay, alpha: 0.5)\n",
    ],
    [
      "staff.scatter(alpha: 0.5)\n",
      "scatter",
      set("y", "pay"),
      "staff.scatter(y: pay, alpha: 0.5)\n",
    ],
    ["staff.scatter(x: age)\n", "scatter", set("y", "pay"), "staff.scatter(x: age, y: pay)\n"],
    ["staff.scatter()\n", "scatter", set("x", "age"), "staff.scatter(age)\n"],
    // An option given by its place is the function's argument at that place.
    ["raw.head(5)\n", "head", set("n", "20"), "raw.head(20)\n"],
    ["raw.head(5)\n", "head", set("n", "10"), "raw.head()\n"],
    ["raw.head()\n", "head", set("n", "5"), "raw.head(n: 5)\n"],
    // What the call is made on: changed in place.
    [REG, "reg", set("data", "crew"), "let m = crew.reg(pay ~ tenure, se: robust)\n"],
    [
      REG,
      "reg",
      set("data", "staff.where(age > 30)"),
      "let m = staff.where(age > 30).reg(pay ~ tenure, se: robust)\n",
    ],
    // A family of functions before the dot is no argument.
    ["dist.normal(sd: 2)\n", "dist.normal", set("mean", "1"), "dist.normal(mean: 1, sd: 2)\n"],
    [
      "dist.normal(sd: 2).quantile(0.975)\n",
      "dist.normal",
      set("sd", "1"),
      "dist.normal().quantile(0.975)\n",
    ],
    // A function of any number of values: its options are set by name.
    ['print("a", "b")\n', "print", set("sep", '"-"'), 'print("a", "b", sep: "-")\n'],
    ['print("a", "b", sep: "-")\n', "print", set("sep", '" "'), 'print("a", "b")\n'],
    // Definitions.
    [
      "staff.add(bonus = pay * 0.1)\n",
      "add",
      (box) => definitionPut(box, "senior", "tenure > 10"),
      "staff.add(bonus = pay * 0.1, senior = tenure > 10)\n",
    ],
    ["staff.add()\n", "add", (box) => definitionPut(box, " bonus ", "1"), "staff.add(bonus = 1)\n"],
    [
      "staff.aggregate(by: region)\n",
      "aggregate",
      (box) => definitionPut(box, "n", "n()"),
      "staff.aggregate(n = n(), by: region)\n",
    ],
    [
      "staff.aggregate(n = n(), by: region)\n",
      "aggregate",
      (box) => definitionPut(box, "mean_pay", "mean(pay)"),
      "staff.aggregate(n = n(), mean_pay = mean(pay), by: region)\n",
    ],
    [
      "staff.summary([age, pay])\n",
      "summary of a frame",
      set("by", "region"),
      "staff.summary([age, pay], by: region)\n",
    ],
    [
      "staff.add(bonus  =  pay * 0.1, by: region)\n",
      "add",
      (box) => definitionSet(box, 0, "extra", "pay * 0.1"),
      "staff.add(extra  =  pay * 0.1, by: region)\n",
    ],
    [
      "staff.add(bonus  =  pay * 0.1, by: region)\n",
      "add",
      (box) => definitionSet(box, 0, "bonus", "pay / 10"),
      "staff.add(bonus  =  pay / 10, by: region)\n",
    ],
    [
      "staff.add(bonus = pay * 0.1, senior = tenure > 10)\n",
      "add",
      (box) => definitionSet(box, 1, "old", "age > 50"),
      "staff.add(bonus = pay * 0.1, old = age > 50)\n",
    ],
    [
      "staff.add(bonus = pay * 0.1, senior = tenure > 10)\n",
      "add",
      (box) => definitionTaken(box, 0),
      "staff.add(senior = tenure > 10)\n",
    ],
    ["staff.add(bonus = 1)\n", "add", (box) => definitionTaken(box, 0), "staff.add()\n"],
    // Any number of values after the function's own: one text, written anew or taken out.
    [
      "m.test(age == 0, distance == 0)\n",
      "test",
      (box) => furtherSet(box, "age == 0"),
      "m.test(age == 0)\n",
    ],
    ["m.test(age == 0, distance == 0)\n", "test", (box) => furtherSet(box, null), "m.test()\n"],
    ["m.test()\n", "test", (box) => furtherSet(box, "a == 0, b == 0"), "m.test(a == 0, b == 0)\n"],
    ["m.test()\n", "test", (box) => furtherSet(box, " "), "m.test()\n"],
    [
      'print("a", "b", "c", sep: "-")\n',
      "print",
      (box) => furtherSet(box, '"z"'),
      'print("a", "z", sep: "-")\n',
    ],
    [
      'print("a", "b", "c", sep: "-")\n',
      "print",
      (box) => furtherSet(box, null),
      'print("a", sep: "-")\n',
    ],
    [
      'print("a", sep: "-")\n',
      "print",
      (box) => furtherSet(box, '"b", "c"'),
      'print("a", "b", "c", sep: "-")\n',
    ],
    // The name to keep the result under.
    ["staff.head()\n", "head", (box) => nameSet(box, "top"), "let top = staff.head()\n"],
    ["  staff.head()\n", "head", (box) => nameSet(box, " top "), "  let top = staff.head()\n"],
    ["staff.head()\n", "head", (box) => nameSet(box, null), "staff.head()\n"],
    [REG, "reg", (box) => nameSet(box, "fit"), "let fit = staff.reg(pay ~ tenure, se: robust)\n"],
    [REG, "reg", (box) => nameSet(box, "m"), REG],
    [REG, "reg", (box) => nameSet(box, ""), "staff.reg(pay ~ tenure, se: robust)\n"],
    // A call inside another: the name is the statement's.
    [
      "let w = staff.add(q = bin(pay, 4))\n",
      "bin",
      (box) => nameSet(box, "w2"),
      "let w2 = staff.add(q = bin(pay, 4))\n",
    ],
  ];

  it(
    "gives the text written by eye, which the engine reads without a fault",
    async () => {
      for (const [line, asked, change, gives] of CASES) {
        const box = await open(line, asked);
        const made = change(box);
        expect([line, made.text]).toEqual([line, gives]);
        const next = await after(box, made);
        // The name of the function stands where the change says.
        expect(next.reading.text.slice(made.at, made.at + next.call.name.length)).toBe(
          next.call.name,
        );
      }
    },
    LONG,
  );

  it("says, opened anew on the line, what was set", async () => {
    const box = await open("let m = staff.reg(pay ~ tenure, se: robust)\n", "reg");
    expect(["data", "formula", "fe", "se"].map((name) => saidOf(box, name))).toEqual([
      "staff",
      "pay ~ tenure",
      null,
      "robust",
    ]);
    expect(nameOf(box)).toBe("m");
    const next = await after(box, argumentSet(box, "data", "staff.where(age > 30)"));
    expect(saidOf(next, "data")).toBe("staff.where(age > 30)");
    const scatter = await open("staff.scatter(age, pay, alpha: 0.5)\n", "scatter");
    const without = await after(scatter, argumentSet(scatter, "x", null));
    expect(["x", "y", "alpha"].map((name) => saidOf(without, name))).toEqual([null, "pay", "0.5"]);
    expect(nameOf(scatter)).toBe(null);
    const test = await open("m.test(age == 0,  distance == 0)\n", "test");
    expect([furtherOf(test), furtherOf(box)]).toEqual(["age == 0,  distance == 0", null]);
    // What is written otherwise than it reads is found out so: a sum is not what is called on.
    const sum = await after(box, argumentSet(box, "data", "a + b"));
    expect(saidOf(sum, "data")).toBe("b");
  });

  it("refuses what cannot be done", async () => {
    const reg = await open("let m = staff.reg(pay ~ tenure, se: robust)\n", "reg");
    const refused: [() => unknown, string][] = [
      [
        () => argumentSet(reg, "data", null),
        "what `reg` is called on cannot be taken out of the line",
      ],
      [() => argumentSet(reg, "colour", "red"), "`reg` has no argument `colour`"],
      [() => saidOf(reg, "colour"), "`reg` has no argument `colour`"],
      [() => definitionPut(reg, "x", "1"), "`reg` takes no definitions"],
      [() => definitionTaken(reg, 0), "`reg` has no definition 1"],
      [() => boxOn(reg.reading, 3, reg.read), "no call is written at place 3 of the text"],
    ];
    const print = await open('print("a", "b")\n', "print");
    refused.push([
      () => argumentSet(print, "x", null),
      "argument 1 of `print` cannot be taken out: a value after it is given by its place and has no name",
    ]);
    refused.push([() => furtherSet(reg, "1"), "`reg` takes no values beside its own"]);
    const unsaid = await open('print(sep: "-")\n', "print");
    refused.push([
      () => furtherSet(unsaid, '"b"'),
      "`print` is not given `x`, which stands before its further values",
    ]);
    const add = await open("staff.add(bonus = 1)\n", "add");
    refused.push(
      [
        () => definitionPut(add, "", "1"),
        "a definition was to be written without its name or without its value",
      ],
      [
        () => definitionSet(add, 0, "bonus", " "),
        "a definition was to be written without its name or without its value",
      ],
      [() => boxOn(add.reading, add.call.written.from, reg.read), "is of `add` and not of `reg`"],
    );
    const loop = await open("for i in 1..3 {\n    print(i)\n}\n", "print");
    refused.push([() => nameSet(loop, "x"), "is a loop, and keeps no result"]);
    const inner = await open("fn f(x: Float) -> Float {\n    print(x)\n    x\n}\n", "print");
    refused.push([() => nameSet(inner, "x"), "stands in no statement of the script"]);
    for (const [change, said] of refused) {
      expect(change, said).toThrow(Misread);
      expect(change, said).toThrow(said);
    }
  });

  it(
    "changes a name in the box's own lines after it, and in no other",
    async () => {
      const LINES = "let m2 = staff.reg(y ~ x)\nm2\nm2.vif()\nlet m2 = 1\nm2\n";
      const alone = await open(LINES, "reg");
      expect(nameSet(alone, "m5").text).toBe(
        "let m5 = staff.reg(y ~ x)\nm2\nm2.vif()\nlet m2 = 1\nm2\n",
      );
      const one = await open(LINES, "reg", { before: 0, after: 1 });
      expect(nameSet(one, "m5").text).toBe(
        "let m5 = staff.reg(y ~ x)\nm5\nm2.vif()\nlet m2 = 1\nm2\n",
      );
      // A statement that makes the name anew ends its uses.
      const all = await open(LINES, "reg", { before: 0, after: 4 });
      const made = nameSet(all, "m5");
      expect(made.text).toBe("let m5 = staff.reg(y ~ x)\nm5\nm5.vif()\nlet m2 = 1\nm2\n");
      const next = await after(all, made);
      expect(nameOf(next)).toBe("m5");
      // And back.
      expect(nameSet(next, "m2").text).toBe(LINES);
      // A use before the box's statement moves the name's place.
      const second = await open("m2\nlet top = m2.head()\ntop\n", "head", { before: 0, after: 1 });
      const renamed = nameSet(second, "first_rows");
      expect(renamed.text).toBe("m2\nlet first_rows = m2.head()\nfirst_rows\n");
      expect((await after(second, renamed)).call.name).toBe("head");
    },
    LONG,
  );
});

describe("a numbered name and the lines a box needs", () => {
  it("moves the numbered names of a box's own lines on past the script's", async () => {
    const own = await read(
      "let m2 = staff.reg(y ~ x)\nm2\nm2.vif()\nlet p1 = m2.residual_plot()\nlet fit = 1\n",
    );
    expect(movedOn(own, ["m1", "m2", "p1", "fit"])).toBe(
      "let m3 = staff.reg(y ~ x)\nm3\nm3.vif()\nlet p2 = m3.residual_plot()\nlet fit_2 = 1\n",
    );
    expect(movedOn(own, [])).toBe(
      "let m1 = staff.reg(y ~ x)\nm1\nm1.vif()\nlet p1 = m1.residual_plot()\nlet fit = 1\n",
    );
    expect(movedOn(own, ["m1"])).toBe(own.text);
    expect(namesOf(own)).toEqual(["m2", "p1", "fit"]);
    // Two of one name in the lines: each moves on past the one before.
    const two = await read("let m1 = a.reg(y ~ x)\nlet m1 = b.reg(y ~ x)\n");
    expect(movedOn(two, ["m4"])).toBe("let m5 = a.reg(y ~ x)\nlet m6 = b.reg(y ~ x)\n");
  });

  it("writes the lines the script lacks above the box's own, and makes no name again", async () => {
    const need = await read(
      [
        "let staff = dataset(staff)",
        "let m1 = staff.glm(training ~ offer, family: binomial)",
        "let g = dag {\n    a -> b\n}",
        "let m2 = staff.reg(productivity ~ training, se: robust)",
        "",
      ].join("\n"),
    );
    expect(need.faults).toBe(0);
    const SCRIPT =
      "let wages = dataset(wages)\nlet m1 = wages.reg(y ~ x)\n\n// The check.\nm2.vif()\nlet staff = 1\n";
    const box = await open(SCRIPT, "vif");
    // `m1` is made already, by another line; `staff` is made only after the box.
    expect(lacking(box.reading, box.call.from, need)).toEqual([
      "let staff = dataset(staff)",
      "let g = dag {\n    a -> b\n}",
      "let m2 = staff.reg(productivity ~ training, se: robust)",
    ]);
    const made = needed(box, need);
    expect(made.text).toBe(
      "let wages = dataset(wages)\nlet m1 = wages.reg(y ~ x)\n\n// The check.\n" +
        "let staff = dataset(staff)\nlet g = dag {\n    a -> b\n}\n" +
        "let m2 = staff.reg(productivity ~ training, se: robust)\nm2.vif()\nlet staff = 1\n",
    );
    const next = await after(box, made);
    expect(next.call.name).toBe("vif");
    // Nothing is lacking now, and the text stays as it is.
    expect(needed(next, need)).toEqual({ text: made.text, at: made.at });
    // Above the first of the box's own lines, where it has several; an indent stays with the line.
    const own = await open("  let m9 = staff.reg(y ~ x)\n  m9.vif()\n", "vif", {
      before: 1,
      after: 0,
    });
    const one = await read("let staff = dataset(staff)\n");
    expect(needed(own, one).text).toBe(
      "let staff = dataset(staff)\n  let m9 = staff.reg(y ~ x)\n  m9.vif()\n",
    );
    // A line that makes no name is lacking where the script does not say it.
    const said = await read("set_seed(1)\nprint(1) // once\n");
    const script = await open("print(1)\nstaff.head()\n", "head");
    expect(lacking(script.reading, script.call.from, said)).toEqual(["set_seed(1)"]);
  });
});

const root = fileURLToPath(new URL("../../", import.meta.url));
interface Method {
  code: string;
  page: string | null;
  special?: string;
  need?: string[];
  lines: string[];
}
const design = JSON.parse(fs.readFileSync(path.join(root, "docs/design/methods.json"), "utf8")) as {
  prelude: string[];
  families: { family: string; methods: Method[] }[];
};
const METHODS = design.families.flatMap((family) => family.methods);

/** A value a control may give that is neither what the line has nor the default. */
function sample(control: Control, argument: Argument, now: string | null): string | null {
  const other = (among: string[]): string | null =>
    among.find((one) => one !== now && one !== argument.default) ?? null;
  switch (control.kind) {
    case "tick":
      return other(["true", "false"]);
    case "choice":
      return other(control.words);
    case "choiceOr":
      return other([...control.words, control.other === "number" ? "7" : '["zz"]']);
    case "ticks":
      return other(control.words.map((word) => `[${word}]`));
    case "distribution":
      return other(["dist.t(df: 24)"]);
    case "variable":
      return other(["zz_var"]);
    case "variables":
      return other(["[zz_a, zz_b]"]);
    case "formula":
      return other(["zz_y ~ zz_a + log(zz_b) - 1"]);
    case "terms":
      return other(["zz_a + zz_b"]);
    case "instruments":
      return other(["zz_a ~ zz_z"]);
    case "frame":
      return other(["zz_frame"]);
    case "fit":
      return other(["zz_fit"]);
    case "graph":
      return other(["zz_graph"]);
    case "fits":
      return other(["[zz_fit, zz_other]"]);
    case "number":
      return other(control.whole ? ["7", "8"] : ["0.25", "0.5"]);
    case "text":
      return other(["zz_text"]);
    case "definitions":
      return null;
  }
}

describe("each of the 86 methods' boxes, opened on its own lines", () => {
  it(
    "has every control set and set back, the engine reading each line without a fault",
    async () => {
      const counted = {
        boxes: 0,
        set: 0,
        changed: 0,
        taken: 0,
        back: 0,
        backSame: 0,
        fixed: 0,
        noOther: 0,
        definitions: 0,
        named: 0,
      };
      const kinds: string[] = [];
      for (const method of METHODS) {
        if (method.page === null || method.special !== undefined) continue;
        const text = `${method.lines.join("\n")}\n`;
        const reading = await read(text);
        const of = await page(method.page);
        const [call] = reading.calls.filter((one) => one.name === of.name);
        if (call === undefined) throw new Error(`${method.code} has no call of its function`);
        const own: Own = {
          before: call.statement ?? 0,
          after: reading.statements.length - 1 - (call.statement ?? 0),
        };
        const box = boxOn(reading, call.written.from, of, false, own);
        counted.boxes += 1;
        const names = box.match.given.map((one) => one.argument.name);
        const all = (one: Box): (string | null)[] => names.map((name) => saidOf(one, name));
        const was = all(box);
        /** After a change of one argument: it says what it was given, and no other says anything else. */
        const held = async (change: Change, at: number, value: string | null): Promise<Box> => {
          const where = `${method.code}, ${names[at]} set to ${value}: ${change.text}`;
          const next = await after(box, change);
          expect(all(next), where).toEqual(was.map((one, place) => (place === at ? value : one)));
          expect(
            [next.match.definitions.length, next.match.further.length, next.match.kept.length],
            where,
          ).toEqual([
            box.match.definitions.length,
            box.match.further.length,
            box.match.kept.length,
          ]);
          expect(nameOf(next), where).toBe(nameOf(box));
          return next;
        };
        for (let at = 0; at < box.match.given.length; at += 1) {
          const given = box.match.given[at];
          const name = names[at];
          if (given === undefined || name === undefined) continue;
          if (given.control.kind === "definitions") continue;
          const now = was[at] ?? null;
          const value = sample(given.control, given.argument, now);
          if (value === null) {
            // A choice of one word, which the line has or which is the default.
            counted.noOther += 1;
          } else {
            kinds.push(controlNamed(given.control));
            const next = await held(argumentSet(box, name, value), at, value);
            if (now === null) {
              // Set, and set back to nothing and to its default: the lines as they were.
              counted.set += 1;
              expect(argumentSet(next, name, null).text, `${method.code} ${name}`).toBe(text);
              if (given.argument.default !== null) {
                expect(argumentSet(next, name, given.argument.default).text).toBe(text);
              }
            } else {
              // Changed, and changed back: the lines as they were.
              counted.changed += 1;
              expect(argumentSet(next, name, now).text, `${method.code} ${name}`).toBe(text);
            }
          }
          if (now === null) {
            expect(argumentSet(box, name, null).text).toBe(text);
            continue;
          }
          if (given.written === null) {
            // What the method is called on cannot be taken out.
            counted.fixed += 1;
            expect(() => argumentSet(box, name, null)).toThrow(Misread);
            continue;
          }
          // Taken out, and put back: the engine reads the call it was.
          counted.taken += 1;
          const without = await held(argumentSet(box, name, null), at, null);
          const again = argumentSet(without, name, now);
          const back = await after(without, again);
          expect(all(back), `${method.code} ${name} put back: ${again.text}`).toEqual(was);
          counted.back += 1;
          if (again.text === text) counted.backSame += 1;
        }
        if (of.arguments.some((one) => one.further && one.type.definition)) {
          counted.definitions += 1;
          const put = await after(box, definitionPut(box, "zz_new", "1"));
          const last = put.match.definitions.length - 1;
          expect(last).toBe(box.match.definitions.length);
          expect(put.match.definitions[last]?.name).toBe("zz_new");
          const set = await after(put, definitionSet(put, last, "zz_other", "2"));
          expect(set.match.definitions[last]?.name).toBe("zz_other");
          expect(definitionTaken(set, last).text, method.code).toBe(text);
          expect(definitionTaken(put, last).text, method.code).toBe(text);
        }
        // The name: set, and set back.
        counted.named += 1;
        const name = nameOf(box);
        const named = await after(box, nameSet(box, "zz_name"));
        expect(nameOf(named)).toBe("zz_name");
        expect(all(named), method.code).toEqual(was);
        expect(nameSet(named, name).text, method.code).toBe(text);
      }
      // 83 boxes; of their 364 controls, 6 have no other value to give (a choice of one word,
      // a tick the line sets against its default). Of the 197
      // values the lines write, 70 are what a method is called on. The other 127 are each
      // taken out and put back: 112 give the very lines again, and 15 give the same call
      // written otherwise, each read by eye: a value given by place was taken out, so the
      // value after it got its name, and keeps it (`chi2_test(training, b: offer)`); or an
      // option the line gave by its place comes back by its name.
      expect(counted).toEqual({
        boxes: 83,
        set: 165,
        changed: 190,
        taken: 128,
        back: 128,
        backSame: 113,
        fixed: 68,
        noOther: 6,
        definitions: 6,
        named: 83,
      });
      const tally: Record<string, number> = {};
      for (const kind of kinds.sort()) tally[kind] = (tally[kind] ?? 0) + 1;
      expect(tally).toEqual({
        choice: 47,
        "choice or text": 2,
        "choice or whole number": 1,
        distribution: 3,
        fit: 13,
        fits: 1,
        formula: 3,
        frame: 55,
        instruments: 1,
        number: 18,
        terms: 3,
        graph: 6,
        text: 47,
        "text with names": 23,
        tick: 23,
        ticks: 3,
        variable: 61,
        variables: 32,
        "whole number": 13,
      });
    },
    LONG,
  );

  it(
    "is given the lines it needs above its own, once, and its numbered names moved on",
    async () => {
      const counted = { boxes: 0, needing: 0, lines: 0, numbered: 0 };
      for (const method of METHODS) {
        if (method.page === null || method.special !== undefined) continue;
        counted.boxes += 1;
        const text = `${method.lines.join("\n")}\n`;
        const of = await page(method.page);
        const reading = await read(text);
        const [call] = reading.calls.filter((one) => one.name === of.name);
        if (call === undefined) throw new Error(`${method.code} has no call of its function`);
        const own: Own = {
          before: call.statement ?? 0,
          after: reading.statements.length - 1 - (call.statement ?? 0),
        };
        const box = boxOn(reading, call.written.from, of, false, own);
        // What the method needs: the first project's frame, and the lines of its own.
        const need = await read(`${[...design.prelude, ...(method.need ?? [])].join("\n")}\n`);
        expect(need.faults, method.code).toBe(0);
        // Each is a line that makes a name, so that it is told whether the script has it.
        expect(
          need.statements.every((one) => one.binds !== null),
          method.code,
        ).toBe(true);
        if ((method.need ?? []).length > 0) counted.needing += 1;
        const made = needed(box, need);
        expect(made.text, method.code).toBe(need.text + text);
        counted.lines += need.statements.length;
        const next = await after(box, made);
        expect(next.call.name).toBe(of.name);
        // Once: nothing is lacking now.
        expect(needed(next, need).text, method.code).toBe(made.text);
        // The names its lines make, moved on past a script that has them already.
        const names = namesOf(reading);
        const moved = movedOn(reading, names);
        const again = await read(moved);
        expect(again.faults, moved).toBe(0);
        for (const [at, name] of namesOf(again).entries()) {
          const was = names[at] as string;
          if (/\d$/.test(was)) {
            counted.numbered += 1;
            expect(name, moved).toBe(was.replace(/\d+$/, (number) => String(Number(number) + 1)));
          } else expect(name, moved).toBe(`${was}_2`);
        }
      }
      // 28 methods need lines of their own besides the frame: 116 lines in all, 33 of them theirs.
      expect(counted).toEqual({ boxes: 83, needing: 28, lines: 116, numbered: 4 });
      // The regression's two lines, on a script that has m1, m2 and m3.
      const regression = METHODS.find((one) => one.code === "lg");
      const lines = await read(`${regression?.lines.join("\n") ?? ""}\n`);
      expect(movedOn(lines, ["m1", "m2", "m3"])).toBe(
        "let m4 = staff.reg(productivity ~ training + age + tenure + region, se: robust)\nm4\n",
      );
    },
    LONG,
  );
});
