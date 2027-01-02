// The boxes for after a fit against the real engine program (release 0.1, step 23): the
// fits a script makes, the fit a new box is made on, the companions a box writes with its
// line, and what the table says a run refuses though the engine's check before a run passes
// it (`only_for`, `goes_with`, `of_model`, and the two kinds `compare` keeps apart), each
// held to be so on the engine carried.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { callOf, readCalls, type Reading } from "./calls";
import { controlOf, type FitKind } from "./controls";
import { comparable, fitsOf, FITTING, namedAfter } from "./fits";
import { METHODS, methodOf, type Method } from "./methods";
import { asksOf, openedAt, openedOn, openedUnder, type Asks, type OpenBox } from "./open.svelte";
import { readHashed } from "./parity";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
/** A fit of each kind: by maximum likelihood, by least squares, with instruments. */
const FITS = `${STAFF}let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)
let m2 = staff.reg(productivity ~ training + age + log(tenure) + region, se: robust)
let m3 = staff.ivreg(productivity ~ training + age + tenure + region, instruments: training ~ offer, se: robust)
`;
/** A smaller model of each kind, nested in the one above of its kind. */
const SMALLER = `let m0 = staff.glm(training ~ age + distance, family: binomial)
let r0 = staff.reg(productivity ~ age)
let i0 = staff.ivreg(productivity ~ training + age, instruments: training ~ offer)
`;
const OF_KIND: Record<FitKind, string> = { binary: "m1", linear: "m2", iv: "m3" };
const KINDS: readonly FitKind[] = ["linear", "binary", "iv"];
const VARIABLES = "employee site region age offer distance training tenure productivity".split(" ");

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

const reading = async (script: string): Promise<Reading> =>
  readCalls(await asks.calls(script), script);

/** A new box of a code under a script, as the menu opens it: on no fit named. */
async function opened(code: string, script: string): Promise<OpenBox> {
  const box = await openedUnder(asks, method(code), script, null);
  await settled(box);
  return box;
}

/** The box of the last statement of a script, as **Change** opens it. */
async function changing(script: string): Promise<OpenBox> {
  const read = await reading(script);
  const call = callOf(read, read.statements.length - 1);
  if (call === null) throw new Error("the last line is no call");
  const box = await openedOn(asks, read, call);
  await settled(box);
  return box;
}

const errors = (box: OpenBox): string[] =>
  box.verdict.kind === "read" ? box.verdict.errors.map((one) => one.raw.split("\n")[0] ?? "") : [];
const front = (box: OpenBox): string[] => box.layout.front.map((one) => one.name);
const names = (box: OpenBox): string[] => box.fits.map((one) => one.name);

/** A script run by the engine: whether it ran, and the first line of what it said if not. */
async function ran(text: string): Promise<{ ok: boolean; said: string }> {
  const found = readHashed(await engines.hashed(SCRIPT, text));
  return { ok: found.exitCode === 0, said: /^error.*$/m.exec(found.stderr)?.[0] ?? "" };
}

/** The kinds of fit the function of a box can be called on, by its page. */
function taken(box: OpenBox): readonly FitKind[] {
  const control = box.read.receiver === null ? null : controlOf(box.read.receiver);
  if (control?.kind !== "fit") throw new Error(`${box.method.code} is not called on a fit`);
  return control.kinds ?? KINDS;
}

/** The function a method's page is of: `summary`, of `summary of a result`. */
const functionOf = (one: Method): string => (one.page ?? "").split(" ")[0] ?? "";

describe("the fits of a script", () => {
  it("are made by the three functions the table says make one", () => {
    expect(
      METHODS.flatMap((one) => (one.makes === undefined ? [] : [[one.code, one.makes]])),
    ).toEqual([
      ["lg", "linear"],
      ["iv", "iv"],
      ["lp", "binary"],
    ]);
    expect([...FITTING]).toEqual([
      ["reg", "linear"],
      ["ivreg", "iv"],
      ["glm", "binary"],
    ]);
  });

  it("are the names kept of such a call, each as it was last bound", async () => {
    const script = `${STAFF}let a = staff.reg(productivity ~ age + log(tenure))
let b = staff.where(age > 30).glm(training ~ offer + age:region, family: binomial)
let c = staff.ivreg(productivity ~ training, instruments: training ~ offer)
let a = staff.head()
let d = staff.reg(age ~ tenure)
let d = staff.glm(offer ~ age * distance + tenure^2, family: binomial)
let f = productivity ~ age
let e = staff.reg(f)
staff.reg(age ~ tenure)
`;
    const read = await reading(script);
    expect(read.faults).toBe(0);
    expect(fitsOf(read)).toEqual([
      {
        name: "b",
        kind: "binary",
        by: "glm",
        frame: "staff",
        variables: ["offer", "age", "region"],
        regressors: ["offer", "age", "region"],
        instruments: null,
      },
      {
        name: "c",
        kind: "iv",
        by: "ivreg",
        frame: "staff",
        variables: ["training"],
        regressors: ["training"],
        instruments: ["offer"],
      },
      {
        name: "d",
        kind: "binary",
        by: "glm",
        frame: "staff",
        variables: ["age", "distance", "tenure"],
        regressors: ["age", "distance", "tenure"],
        instruments: null,
      },
      // A formula kept under a name: the variables of the model are not read.
      {
        name: "e",
        kind: "linear",
        by: "reg",
        frame: "staff",
        variables: null,
        regressors: null,
        instruments: null,
      },
    ]);
    // Before the fourth statement `a` is still a fit, and `d` is none yet.
    const fourth = read.statements[4]?.from ?? 0;
    expect(fitsOf(read, fourth).map((one) => [one.name, one.kind])).toEqual([
      ["a", "linear"],
      ["b", "binary"],
      ["c", "iv"],
    ]);
    expect(fitsOf(read, fourth)[0]?.variables).toEqual(["age", "tenure"]);
  });

  it("name the variables after the `~` of a formula, and no function", () => {
    expect(namedAfter("y ~ a + log(b) + c:d + e * f + g^2 + i(h)")).toEqual(
      "a b c d e f g h".split(" "),
    );
    expect(namedAfter("f")).toBeNull();
  });
});

describe("a new box for after a fit", () => {
  it(
    "is made on the last fit above it that its function takes, and lists every fit",
    async () => {
      const made: [string, string][] = [];
      for (const code of ["ft", "te", "cf", "me", "pd", "dg", "ro", "wk"]) {
        const box = await opened(code, FITS);
        expect(box.needs, code).toEqual([]);
        expect(names(box), code).toEqual(["m1", "m2", "m3"]);
        expect(box.fitOn?.name, code).toBe(box.onName);
        made.push([code, box.statement]);
      }
      expect(made).toEqual([
        ["ft", "m3.summary()"],
        ["te", "m3.test()"],
        ["cf", "m3.compare()"],
        // Marginal effects and the residual plots are of a fit by `reg` or `glm`; the table
        // keeps the diagnostics to a linear one.
        ["me", "m2.margins()"],
        ["pd", "m3.predict()"],
        ["dg", "m2.residual_plot()"],
        ["ro", "m1.curve()"],
        ["wk", "m3.first_stage()"],
      ]);
    },
    LONG,
  );

  it(
    "is made on the design's own fit, written first, where the script has none it takes",
    async () => {
      const need =
        "let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)";
      for (const above of [STAFF, `${STAFF}let a = staff.reg(age ~ tenure)\n`]) {
        const box = await opened("ro", above);
        expect([box.statement, box.needs]).toEqual(["m1.curve()", [need]]);
        expect(box.fitOn).toMatchObject({ name: "m1", kind: "binary", frame: "staff" });
        expect(names(box)).toEqual(above === STAFF ? ["m1"] : ["a", "m1"]);
      }
    },
    LONG,
  );

  it(
    "counts the fits above its own line only, where it is asked for inside a script",
    async () => {
      const lines = FITS.split("\n");
      // Asked for on a line of its own under the first fit.
      const script = [...lines.slice(0, 2), "?ro", ...lines.slice(2)].join("\n");
      const box = await openedAt(asks, method("ro"), script, 3, null);
      await settled(box);
      expect([box.statement, names(box), box.needs]).toEqual(["m1.curve()", ["m1"], []]);
      const table = await openedAt(asks, method("ft"), script.replace("?ro", "?ft"), 3, null);
      await settled(table);
      expect([table.statement, names(table)]).toEqual(["m1.summary()", ["m1"]]);
    },
    LONG,
  );

  it(
    "is refused by the engine's check where the design's name is a fit of another kind",
    async () => {
      // Known and left: the name is not changed, and the check says why.
      const box = await opened("ro", `${STAFF}let m1 = staff.reg(age ~ tenure)\n`);
      expect([box.statement, box.needs]).toEqual(["m1.curve()", []]);
      expect(box.fitOn?.kind).toBe("linear");
      expect(errors(box).join("\n")).toMatch(/cannot be called on a `?RegFit/);
    },
    LONG,
  );
});

describe("the companions of a line", () => {
  it(
    "are written under it where ticked, on the fit the box is made on, and run",
    async () => {
      const box = await opened("ro", FITS + SMALLER);
      expect(box.statement).toBe("m0.curve()");
      await box.set("type", "roc");
      expect(box.companions).toEqual([
        { line: "m1.confusion()", written: "m0.confusion()", ticked: false },
        { line: "m1.calibration()", written: "m0.calibration()", ticked: false },
      ]);
      await box.accompany("m1.calibration()", true);
      expect(box.lines).toBe("m0.curve(type: roc)\nm0.calibration()");
      // In the table's order, whichever is ticked first.
      await box.accompany("m1.confusion()", true);
      expect(box.lines).toBe("m0.curve(type: roc)\nm0.confusion()\nm0.calibration()");
      expect(box.text).toBe(`${FITS}${SMALLER}${box.lines}\n`);
      const fit = box.layout.on?.name ?? "";
      await box.set(fit, "m1");
      await settled(box);
      expect(box.lines).toBe("m1.curve(type: roc)\nm1.confusion()\nm1.calibration()");
      expect([errors(box), box.unable, (await ran(box.text)).ok]).toEqual([[], null, true]);
      await box.accompany("m1.confusion()", false);
      expect(box.lines).toBe("m1.curve(type: roc)\nm1.calibration()");
    },
    LONG,
  );

  it(
    "are those of the table, each read and run by the engine with its line",
    async () => {
      const written: [string, string][] = [];
      // The line that draws a graph is the box of a graph's own (`graphs.node.test.ts`).
      for (const one of METHODS.filter(
        (each) => each.also !== undefined && each.special === undefined,
      )) {
        const box = await opened(one.code, FITS);
        if (one.code === "ro") await box.set("type", "roc");
        for (const line of one.also ?? []) await box.accompany(line, true);
        await settled(box);
        expect([one.code, errors(box), (await ran(box.text)).said]).toEqual([one.code, [], ""]);
        written.push([one.code, box.lines]);
      }
      expect(written).toEqual([
        ["dg", "m2.residual_plot()\nm2.vif()"],
        ["ro", "m1.curve(type: roc)\nm1.confusion()\nm1.calibration()"],
        ["wk", "m3.first_stage()\nm3.ar_test()"],
      ]);
    },
    LONG,
  );

  it(
    "are not offered for a line that is already written",
    async () => {
      const box = await changing(`${FITS}m1.curve(type: roc)\n`);
      expect(box.companions).toEqual([]);
    },
    LONG,
  );
});

describe("what a run refuses on a fit and the check before a run passes", () => {
  it(
    "is an option, or a word of one, on a fit of another kind, as the table says",
    async () => {
      // Should a later Zeff's check say it, this fails, and `only_for` has done its work.
      const seen: string[] = [];
      for (const one of METHODS.filter((each) => each.only_for !== undefined)) {
        for (const [key, kinds] of Object.entries(one.only_for ?? {})) {
          const [name = key, word] = key.split(": ");
          for (const kind of KINDS) {
            const fit = OF_KIND[kind];
            const bare = await changing(`${FITS}${fit}.${functionOf(one)}()\n`);
            if (!taken(bare).includes(kind)) continue;
            const control = bare.fields.find((each) => each.name === name)?.control;
            const value =
              word ??
              (control?.kind === "tick"
                ? "true"
                : control?.kind === "choice"
                  ? control.words.find((each) => each !== "response")
                  : undefined);
            const where = `${one.code}, ${key} on a ${kind} fit`;
            const offered = kinds.includes(kind);
            // Offered on a fit it is for, and on no other.
            if (word === undefined) expect(control !== undefined, where).toBe(offered);
            else expect(bare.wordsOut(name).includes(word), where).toBe(!offered);
            if (value === undefined) {
              // No control to read a value from: the option is not drawn on this fit.
              expect(offered, where).toBe(false);
            }
            const written = value ?? (name === "type" ? "pearson" : "true");
            const box = await changing(`${FITS}${fit}.${functionOf(one)}(${name}: ${written})\n`);
            expect(errors(box), where).toEqual([]);
            expect(box.misplaced, where).toEqual(
              offered ? [] : [{ what: word === undefined ? `${name}:` : key, with: [] }],
            );
            expect(box.unable === null, where).toBe(offered);
            const run = await ran(box.text);
            expect(run.ok, `${where}: ${run.said}`).toBe(offered);
            if (!offered) expect(run.said, where).toMatch(/^error\[Z0401\]/);
            seen.push(`${where}: ${offered ? "runs" : "refused"}`);
          }
        }
      }
      expect(seen).toEqual([
        "ft, exponentiate on a linear fit: refused",
        "ft, exponentiate on a binary fit: runs",
        "ft, exponentiate on a iv fit: refused",
        "ft, standardized on a linear fit: runs",
        "ft, standardized on a binary fit: refused",
        "ft, standardized on a iv fit: runs",
        "dg, type on a linear fit: refused",
        "dg, type on a binary fit: runs",
        "dg, kind: binned on a linear fit: refused",
        "dg, kind: binned on a binary fit: runs",
        "cp, exponentiate on a linear fit: refused",
        "cp, exponentiate on a binary fit: runs",
        "cp, exponentiate on a iv fit: refused",
      ]);
    },
    LONG,
  );

  it(
    "is an option without the word of another that it goes with, as the table says",
    async () => {
      const seen: string[] = [];
      for (const one of METHODS.filter((each) => each.goes_with !== undefined)) {
        for (const [name, others] of Object.entries(one.goes_with ?? {})) {
          for (const [other, words] of Object.entries(others)) {
            const bare = await changing(`${FITS}m1.${functionOf(one)}()\n`);
            const control = bare.fields.find((each) => each.name === other)?.control;
            if (control?.kind !== "choice") throw new Error(`${other} is no choice of words`);
            // Not drawn until the other is set to a word it goes with.
            expect(bare.fields.map((each) => each.name)).not.toContain(name);
            for (const word of [null, ...control.words]) {
              const set = word === null ? "" : `${other}: ${word}, `;
              const box = await changing(`${FITS}m1.${functionOf(one)}(${set}${name}: 12)\n`);
              const goes = word !== null && words.includes(word);
              const where = `${one.code}, ${name} with ${word === null ? "nothing" : `${other}: ${word}`}`;
              expect(errors(box), where).toEqual([]);
              expect(box.misplaced, where).toEqual(
                goes ? [] : [{ what: `${name}:`, with: words.map((each) => `${other}: ${each}`) }],
              );
              const run = await ran(box.text);
              expect(run.ok, `${where}: ${run.said}`).toBe(goes);
              seen.push(`${where}: ${goes ? "runs" : "refused"}`);
            }
          }
        }
      }
      expect(seen).toEqual([
        "dg, bins with nothing: refused",
        "dg, bins with kind: all: refused",
        "dg, bins with kind: fitted: refused",
        "dg, bins with kind: qq: refused",
        "dg, bins with kind: scale_location: refused",
        "dg, bins with kind: histogram: runs",
        "dg, bins with kind: binned: runs",
      ]);
    },
    LONG,
  );

  it(
    "is a variable the model does not have, where marginal effects are asked of it",
    async () => {
      expect(
        METHODS.flatMap((one) => (one.of_model === undefined ? [] : [[one.code, one.of_model]])),
      ).toEqual([
        ["me", { vars: "variables" }],
        // These two are held in `graphs.node.test.ts`.
        ["cg", { exposure: "regressors" }],
        ["ci", { instrument: "instruments" }],
      ]);
      const greyed: Record<string, string[]> = {};
      for (const fit of ["m1", "m2"]) {
        const bare = await changing(`${FITS}${fit}.margins()\n`);
        const slot = bare.slots.find((one) => one.field === "vars")?.id ?? "";
        greyed[fit] = VARIABLES.filter((one) => bare.refuses(slot, one));
        for (const variable of VARIABLES) {
          const box = await changing(`${FITS}${fit}.margins(${variable})\n`);
          const where = `${fit}, ${variable}`;
          expect(errors(box), where).toEqual([]);
          const run = await ran(box.text);
          expect(run.ok, `${where}: ${run.said}`).toBe(!bare.refuses(slot, variable));
          if (!run.ok) expect(run.said, where).toMatch(/^error\[Z0414\]/);
        }
        // A click on a greyed variable writes nothing.
        bare.chosen = slot;
        await bare.click(greyed[fit]?.[0] ?? "");
        expect(bare.statement).toBe(`${fit}.margins()`);
        await bare.click("age");
        expect(bare.statement).toBe(`${fit}.margins(age)`);
      }
      expect(greyed).toEqual({
        m1: ["employee", "site", "training", "tenure", "productivity"],
        m2: ["employee", "site", "offer", "distance", "productivity"],
      });
    },
    LONG,
  );

  it(
    "is a comparison of a regression with a fit by maximum likelihood",
    async () => {
      const script = FITS + SMALLER;
      const kinds = new Map(fitsOf(await reading(script)).map((one) => [one.name, one.kind]));
      const seen: string[] = [];
      for (const [one, other] of [
        ["m2", "r0"],
        ["m3", "r0"],
        ["m3", "i0"],
        ["m1", "m0"],
        ["m1", "r0"],
        ["m2", "m0"],
        ["m3", "m0"],
        ["m1", "i0"],
      ] as const) {
        const box = await changing(`${script}${one}.compare(${other})\n`);
        const where = `${one} with ${other}`;
        expect(errors(box), where).toEqual([]);
        const [a, b] = [kinds.get(one), kinds.get(other)];
        if (a === undefined || b === undefined) throw new Error(`${where}: not both are fits`);
        const run = await ran(box.text);
        expect(run.ok, `${where}: ${run.said}`).toBe(comparable(a, b));
        if (!run.ok) expect(run.said, where).toMatch(/needs two models of one kind/);
        seen.push(`${a} with ${b}: ${run.ok ? "runs" : "refused"}`);
      }
      expect(seen).toEqual([
        "linear with linear: runs",
        "iv with linear: runs",
        "iv with iv: runs",
        "binary with binary: runs",
        "binary with linear: refused",
        "linear with binary: refused",
        "iv with binary: refused",
        "binary with iv: refused",
      ]);
    },
    LONG,
  );
});

describe("a box for after a fit, on what its line writes", () => {
  it(
    "draws the options of the fit's kind, and every option on what is no fit of the script",
    async () => {
      const shown = async (line: string): Promise<string[]> =>
        front(await changing(`${FITS}${line}\n`));
      expect(await shown("m1.summary()")).toEqual(["fit_measures", "exponentiate"]);
      expect(await shown("m2.summary()")).toEqual(["standardized", "fit_measures"]);
      expect(await shown("m3.summary()")).toEqual(["standardized", "fit_measures"]);
      expect(await shown("staff.reg(age ~ tenure).summary()")).toEqual([
        "standardized",
        "fit_measures",
        "exponentiate",
      ]);
    },
    LONG,
  );

  it(
    "says what a run refuses on this fit, holds its buttons, and lets it be taken out",
    async () => {
      const box = await changing(`${FITS}m2.summary(exponentiate: true)\n`);
      // Written, it is drawn, so that its tick can be taken away.
      expect(front(box)).toContain("exponentiate");
      expect(box.misplaced).toEqual([{ what: "exponentiate:", with: [] }]);
      expect(box.unable).toBe("The engine refuses a run with `exponentiate:` on this fit.");
      await box.set("exponentiate", null);
      await settled(box);
      expect([box.statement, box.misplaced, box.unable]).toEqual(["m2.summary()", [], null]);
      expect(front(box)).not.toContain("exponentiate");
    },
    LONG,
  );

  it(
    "follows the fit it is made on as another is chosen",
    async () => {
      const box = await opened("dg", FITS);
      expect([box.statement, front(box), box.wordsOut("kind")]).toEqual([
        "m2.residual_plot()",
        ["kind"],
        ["binned"],
      ]);
      await box.set("kind", "histogram");
      await box.set("bins", "12");
      await settled(box);
      expect([box.statement, front(box), box.unable]).toEqual([
        "m2.residual_plot(kind: histogram, bins: 12)",
        ["kind", "bins"],
        null,
      ]);
      await box.set("kind", "qq");
      await settled(box);
      expect(box.misplaced).toEqual([{ what: "bins:", with: ["kind: histogram", "kind: binned"] }]);
      expect(box.unable).toBe("The engine refuses a run with `bins:` as the line stands.");
    },
    LONG,
  );

  it(
    "holds a test of restrictions until one is typed",
    async () => {
      const box = await opened("te", FITS);
      expect([box.statement, errors(box), box.lacking]).toEqual(["m3.test()", [], ["..."]]);
      expect(box.unable).toBe("The engine refuses a run with nothing set.");
      await box.setFurther("age == 0, tenure == 0");
      await settled(box);
      expect([box.statement, box.lacking, box.unable]).toEqual([
        "m3.test(age == 0, tenure == 0)",
        [],
        null,
      ]);
      expect((await ran(box.text)).said).toBe("");
    },
    LONG,
  );
});
