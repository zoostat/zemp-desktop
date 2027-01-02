// The boxes of Model against the real engine program (release 0.1, step 22): a formula, its
// fixed effects and its instruments set by clicks and by typed terms; the first tab as the
// table orders it; and the options a run needs, which the engine's check before a run does
// not yet say and the table therefore names (`required`).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { callOf, madeAbove, readCalls, type Call } from "./calls";
import { METHODS, methodOf, needOf, type Method } from "./methods";
import {
  asksOf,
  FURTHER_FIELD,
  openedOn,
  openedUnder,
  type Asks,
  type OpenBox,
} from "./open.svelte";
import { readHashed } from "./parity";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";

let disk: OnDisk;
let engines: WindowEngines;
let asks: Asks;
beforeAll(async () => {
  disk = await OnDisk.make({ [SCRIPT]: STAFF });
  engines = new WindowEngines(engineOver(disk.bridge), disk.bridge.name, {});
  asks = asksOf(engines, SCRIPT);
});
afterAll(async () => {
  engines.close();
  await disk.close();
});

const method = (code: string): Method => {
  const found = methodOf(code);
  if (found === null) throw new Error(`no method has the code ${code}`);
  return found;
};

async function settled(box: OpenBox): Promise<void> {
  await box.settled();
  await expect.poll(() => box.waiting, { timeout: 20_000 }).toBe(false);
}

/** A new box of a code under the script, once the engine has checked its line. */
async function opened(code: string): Promise<OpenBox> {
  const box = await openedUnder(asks, method(code), STAFF, "staff");
  await settled(box);
  return box;
}

/** The box of the last statement of a script, as **Change** opens it. */
async function changing(script: string): Promise<OpenBox> {
  const reading = readCalls(await asks.calls(script), script);
  const call = callOf(reading, reading.statements.length - 1);
  if (call === null) throw new Error("the last line is no call");
  const box = await openedOn(asks, reading, call);
  await settled(box);
  return box;
}

const errors = (box: OpenBox): string[] =>
  box.verdict.kind === "read" ? box.verdict.errors.map((one) => one.raw.split("\n")[0] ?? "") : [];
const front = (box: OpenBox): string[] => box.layout.front.map((one) => one.name);
const under = (box: OpenBox): string[] => box.layout.more.map((one) => one.name);

describe("the first tab of a model", () => {
  it(
    "holds the standard errors in sight, and the instruments under the formula",
    async () => {
      const lg = await opened("lg");
      expect([front(lg), under(lg)]).toEqual([
        ["formula", "fe", "se", "cluster", "weights"],
        ["weight_type", "level"],
      ]);
      const iv = await opened("iv");
      expect([front(iv), under(iv)]).toEqual([
        ["formula", "instruments", "fe", "se", "cluster", "weights", "first"],
        ["weight_type", "level"],
      ]);
      // Fixed effects come to `glm` with a later Zeff: the box has no control for them.
      const lp = await opened("lp");
      expect([front(lp), under(lp)]).toEqual([
        ["formula", "family", "link", "se", "cluster", "weights"],
        ["weight_type", "level"],
      ]);
      // An option the line wrote is on the first tab, after those the table names.
      const written = await changing(`${STAFF}staff.reg(age ~ tenure, level: 0.9)\n`);
      expect(front(written)).toEqual(["formula", "fe", "se", "cluster", "weights", "level"]);
    },
    LONG,
  );
});

describe("a term typed into a slot", () => {
  it(
    "stands after what the slot holds, once, and the engine reads the line",
    async () => {
      const box = await opened("lg");
      await box.click("productivity");
      await box.click("training");
      await box.typeInto("formula.right", "log(distance)");
      await box.typeInto("formula.right", " age * tenure ");
      expect(box.statement).toBe(
        "let m1 = staff.reg(productivity ~ training + log(distance) + age * tenure)",
      );
      // The terms stay the slot a click fills.
      expect(box.active).toBe("formula.right");
      const held = (): string[] =>
        box.slots.find((one) => one.id === "formula.right")?.holds.map((one) => one.text) ?? [];
      expect(held()).toEqual(["training", "log(distance)", "age * tenure"]);
      // One it holds is not put in twice, and is not taken out as a click takes it.
      await box.typeInto("formula.right", "log(distance)");
      expect(held()).toEqual(["training", "log(distance)", "age * tenure"]);
      // The constant is taken out by its sign.
      await box.typeInto("formula.right", "- 1");
      expect(box.statement).toBe(
        "let m1 = staff.reg(productivity ~ training + log(distance) + age * tenure - 1)",
      );
      // An outcome typed stands instead of the one before it.
      await box.typeInto("formula.left", "log(productivity)");
      expect(box.statement).toBe(
        "let m1 = staff.reg(log(productivity) ~ training + log(distance) + age * tenure - 1)",
      );
      // Nothing typed is nothing done.
      await box.typeInto("formula.right", "   ");
      expect(box.mistyped).toBeNull();
      // Fixed effects: a variable clicked, and an interacted effect typed.
      box.chosen = "fe";
      await box.click("site");
      await box.typeInto("fe", "region:offer");
      expect(box.statement).toContain(", fe: site + region:offer)");
      await settled(box);
      expect([errors(box), box.unable]).toEqual([[], null]);
    },
    LONG,
  );

  it(
    "is kept where it is typed while it is no Zeff, in the engine's words, and the line stays",
    async () => {
      const box = await opened("lg");
      await box.click("productivity");
      await box.click("age");
      const line = box.statement;
      await box.typeInto("formula.right", "log(distance");
      expect(box.statement).toBe(line);
      expect(box.mistyped).toMatchObject({ field: "formula, terms", typed: "log(distance" });
      expect(box.mistyped?.errors[0]?.raw).toMatch(/^error\[Z\d{4}\]/);
      // Mended, it is taken.
      await box.typeInto("formula.right", "log(distance)");
      expect(box.mistyped).toBeNull();
      expect(box.statement).toBe("let m1 = staff.reg(productivity ~ age + log(distance))");
    },
    LONG,
  );

  it(
    "fills the two sides of the instruments",
    async () => {
      const box = await opened("iv");
      await box.click("productivity");
      await box.click("training");
      await box.click("age");
      box.chosen = "instruments.left";
      await box.click("training");
      box.chosen = "instruments.right";
      await box.click("offer");
      await box.typeInto("instruments.right", "log(distance)");
      expect(box.statement).toBe(
        "let m1 = staff.ivreg(productivity ~ training + age, instruments: training ~ offer + log(distance))",
      );
      await settled(box);
      expect([errors(box), box.lacking, box.unable]).toEqual([[], [], null]);
    },
    LONG,
  );
});

describe("an option a run refuses as yet", () => {
  /** Something each such option may be set to, that the engine's check takes. */
  const SET: Record<string, string> = { fe: "site" };
  const early = METHODS.filter((one) => one.not_yet !== undefined);

  it("is named by the table for the fixed effects of a logit, and for no other", () => {
    expect(early.map((one) => [one.code, one.not_yet])).toEqual([["lp", ["fe"]]]);
  });

  it(
    "is refused by a run with it and passed by the check before a run, as the table says",
    async () => {
      // Should a later Zeff fit it, or its check say so, this fails, and the entry goes.
      for (const one of early) {
        for (const name of one.not_yet ?? []) {
          const script = `${[...needOf(one), ...one.lines].join("\n")}\n`;
          const reading = readCalls(await asks.calls(script), script);
          const call = callOf(reading, reading.statements.length - one.lines.length);
          if (call === null) throw new Error(`${one.code}: its line is no call`);
          const box = await openedOn(asks, reading, call);
          const where = `${one.code}, with ${name}`;
          // The line does not write it: the box has no control for it.
          expect([...front(box), ...under(box)], where).not.toContain(name);
          expect(box.early, where).toEqual([]);
          // Written by hand, it has its control, and the box says what a run would say.
          const [line = ""] = one.lines;
          const written = line.replace(/\)$/, `, ${name}: ${SET[name] ?? ""})`);
          expect(written, where).toContain(`, ${name}: `);
          const with_ = await changing(`${[...needOf(one), written].join("\n")}\n`);
          expect(front(with_), where).toContain(name);
          expect([errors(with_), with_.early], where).toEqual([[], [name]]);
          expect(with_.unable, where).toBe(`The engine refuses a run with \`${name}:\` as yet.`);
          const ran = readHashed(await engines.hashed(SCRIPT, with_.text));
          expect(ran.exitCode, where).not.toBe(0);
          expect(ran.stderr, where).toMatch(
            new RegExp(`^error\\[Z0304\\]: \`${name}:\` on \`\\w+\` is not available`, "m"),
          );
          // Taken out, the line is one a run takes.
          await with_.set(name, null);
          await settled(with_);
          expect([with_.early, with_.unable], where).toEqual([[], null]);
        }
      }
    },
    LONG,
  );
});

describe("the slot a click passes to", () => {
  /** The box once the click is under way: the engine is reading its line. */
  const underWay = async (): Promise<void> => {
    for (let turn = 0; turn < 4; turn += 1) await Promise.resolve();
  };

  it(
    "is the next one, whether or not the keyboard stood in the slot filled",
    async () => {
      // The keyboard arrives in the slot a moment after the click, when the window is busy.
      const box = await opened("lg");
      expect([box.chosen, box.active]).toEqual([null, "formula.left"]);
      const first = box.click("productivity");
      await underWay();
      box.chosen = "formula.left";
      await first;
      expect(box.active).toBe("formula.right");
      await box.click("training");
      expect(box.statement).toBe("let m1 = staff.reg(productivity ~ training)");
    },
    LONG,
  );

  it(
    "is the one the reader went to while the engine read the line",
    async () => {
      const box = await opened("lg");
      const first = box.click("productivity");
      await underWay();
      box.chosen = "fe";
      await first;
      expect(box.active).toBe("fe");
      const typed = box.typeInto("fe", "site");
      await underWay();
      box.chosen = "cluster";
      await typed;
      expect(box.active).toBe("cluster");
      expect(box.statement).toBe("let m1 = staff.reg(productivity ~ 1, fe: site)");
    },
    LONG,
  );
});

describe("an option a run needs", () => {
  const needing = METHODS.filter((one) => one.required !== undefined);

  it("is named by the table for these, and for no other", () => {
    // `...` is what is written between the brackets after the function's own arguments.
    expect(needing.map((one) => [one.code, one.required])).toEqual([
      ["iv", ["instruments"]],
      ["lp", ["family"]],
      ["te", ["..."]],
      ["pd", ["newdata"]],
      // Of a causal graph, held in `graphs.node.test.ts`.
      ["aj", ["exposure", "outcome"]],
      ["ig", ["exposure", "outcome"]],
      ["cg", ["exposure"]],
      ["ci", ["instrument"]],
      ["ot", ["title", "columns"]],
    ]);
  });

  it(
    "is written from the start where it can be one word only, and else holds the box until set",
    async () => {
      const lp = await opened("lp");
      expect(lp.statement).toBe("let m1 = staff.glm(family: binomial)");
      expect(lp.lacking).toEqual([]);
      const iv = await opened("iv");
      expect(iv.statement).toBe("let m1 = staff.ivreg()");
      await iv.click("productivity");
      await iv.click("training");
      await settled(iv);
      // The engine's check has nothing against the line; the table has.
      expect([errors(iv), iv.lacking]).toEqual([[], ["instruments"]]);
      expect(iv.unable).toBe("The engine refuses a run without `instruments:`.");
      iv.chosen = "instruments.left";
      await iv.click("training");
      iv.chosen = "instruments.right";
      await iv.click("offer");
      await settled(iv);
      expect(iv.statement).toBe(
        "let m1 = staff.ivreg(productivity ~ training, instruments: training ~ offer)",
      );
      expect([errors(iv), iv.lacking, iv.unable]).toEqual([[], [], null]);
    },
    LONG,
  );

  it(
    "is refused by a run without it and passed by the check before a run, as the table says",
    async () => {
      // Should a later Zeff's check say it, this fails, and `required` has done its work.
      for (const one of needing) {
        for (const name of one.required ?? []) {
          const script = `${[...needOf(one), ...one.lines].join("\n")}\n`;
          const reading = readCalls(await asks.calls(script), script);
          const first = reading.statements.length - one.lines.length;
          const call = callOf(reading, first);
          if (call === null) throw new Error(`${one.code}: its line is no call`);
          const box = await openedOn(asks, reading, call);
          const all = name === FURTHER_FIELD;
          await (all ? box.setFurther("") : box.set(name, null));
          await settled(box);
          const where = `${one.code}, without ${name}`;
          if (all) expect(box.statement, where).toMatch(/\(\)$/);
          else expect(box.statement, where).not.toContain(`${name}:`);
          expect(errors(box), where).toEqual([]);
          expect(box.lacking, where).toEqual([name]);
          const ran = readHashed(await engines.hashed(SCRIPT, box.text));
          expect(ran.exitCode, where).not.toBe(0);
          expect(ran.stderr, where).toMatch(
            all
              ? /^error\[Z0406\]: `\w+` needs at least one/m
              : new RegExp(`^error\\[Z0406\\]: \`\\w+\` needs \`${name}:\``, "m"),
          );
        }
      }
    },
    LONG,
  );
});

describe("a fit shown by its name", () => {
  it(
    "is of the statement above that made it, whose box Change opens",
    async () => {
      const script = `${STAFF}let m1 = staff.reg(age ~ tenure)\nm1\nlet m1 = staff.glm(offer ~ age, family: binomial)\nlet n = 2\nm1\nn\nstaff\nm1.summary()\nm9\n`;
      const reading = readCalls(await asks.calls(script), script);
      expect(reading.faults).toBe(0);
      // Each statement, and the statement above it that made what it shows.
      expect(reading.statements.map((_, at) => madeAbove(reading, at))).toEqual([
        null, // a frame is made
        null, // a fit is made
        1, // `m1`: the regression
        null,
        null,
        3, // `m1` again: the fit that now has the name
        null, // `n` is made by no call
        0, // `staff`: the dataset opened
        null, // a call of its own
        null, // a name nothing made
      ]);
      const box = await openedOn(asks, reading, callOf(reading, 3) as Call);
      expect(box.method.code).toBe("lp");
    },
    LONG,
  );
});
