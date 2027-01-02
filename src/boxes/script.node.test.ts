// The boxes of Report and Script against the real engine program (release 0.1, step 25): a
// function of the reader's own written in its box, part by part; the fits of a regression
// table put in and taken out; what the table says a run refuses though the engine's check
// before a run passes it, held to be so on the engine carried; and the codes, all of which
// have their box.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { said as messagesIn } from "$lite/output/run";
import { ASKED, BUILT, NEW_PAPER } from "./boxes.svelte";
import { FunctionBox, functionAt, functionUnder } from "./function.svelte";
import { KEEP_AS } from "./lines.svelte";
import { METHODS, methodOf, type Method } from "./methods";
import { asksOf, openedUnder, type Asks, type OpenBox } from "./open.svelte";
import { readHashed } from "./parity";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const FITS = `${STAFF}let m1 = staff.reg(productivity ~ training)
let m2 = staff.reg(productivity ~ training + age, se: robust)
`;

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
async function settled<One extends OpenBox | FunctionBox>(box: One): Promise<One> {
  await box.settled();
  await expect.poll(() => box.waiting, { timeout: 20_000 }).toBe(false);
  return box;
}
const opened = async (code: string, script: string): Promise<OpenBox> =>
  settled(await openedUnder(asks, method(code), script, null));
const making = async (script: string): Promise<FunctionBox> =>
  settled(await functionUnder(asks, script));
const errors = (box: OpenBox | FunctionBox): string[] =>
  box.verdict.kind === "read" ? box.verdict.errors.map((one) => one.raw.split("\n")[0] ?? "") : [];
const ran = async (text: string): Promise<{ code: number; said: string }> => {
  const run = readHashed(await engines.hashed(SCRIPT, text));
  return { code: run.exitCode, said: run.stderr };
};

describe("the 86 codes", () => {
  it("have each their box, but for a new paper, which Paper asks the name of", () => {
    expect([...ASKED].sort()).toEqual(METHODS.map((one) => one.code).sort());
    expect(new Set(ASKED).size).toBe(86);
    expect(BUILT).toHaveLength(85);
    expect(BUILT).not.toContain(NEW_PAPER);
  });
});

describe("a function of the reader's own", () => {
  it(
    "is written part by part, each read by the engine",
    async () => {
      const box = await making(STAFF);
      expect(box.statement).toBe("fn f() -> Float {\n}");
      // With no body it is no function yet: the engine says so, and it is not handed over.
      expect(errors(box).join()).toContain("Z0225");
      await box.set("says", "The mean of two numbers.");
      await box.setParameter(null, "name", "a");
      expect(box.chosen).toBe(0);
      await box.setType("Int");
      // A new argument takes the type of the one before it.
      await box.setParameter(null, "name", "b");
      await box.setParameter(1, "otherwise", "4");
      await box.set("body", "(a + b) / 2");
      await box.set("tried", "f(2)");
      await box.keepAs("middle");
      await settled(box);
      expect(errors(box)).toEqual([]);
      expect(box.text).toBe(
        `${STAFF}/// The mean of two numbers.
fn middle(a: Int, b: Int = 4) -> Float {
    (a + b) / 2
}
middle(2)
`,
      );
      expect((await ran(box.text)).code).toBe(0);
      // An argument whose name is taken away is taken out.
      await box.setParameter(0, "name", "");
      expect(box.statement).toBe("fn middle(b: Int = 4) -> Float {\n    (a + b) / 2\n}");
      expect(box.chosen).toBe("gives");
      await settled(box);
      expect(errors(box).length).toBeGreaterThan(0);
    },
    LONG,
  );

  it(
    "takes nothing that would end it before its time, or that is not Zeff",
    async () => {
      const box = await making(STAFF);
      await box.set("body", "1.0");
      const before = box.text;
      for (const [part, typed] of [
        ["body", "1.0\n}\nstaff.summary()\nfn g() -> Float {\n    2.0"],
        ["body", "1.0 }"],
        ["gives", "Float |"],
        ["tried", "f("],
        ["tried", "f()\nf()"],
      ] as const) {
        await box.set(part, typed);
        expect(box.mistyped, typed).not.toBeNull();
        expect(box.mistyped?.typed).toBe(typed);
        expect(box.text, typed).toBe(before);
      }
      await box.keepAs("2f");
      expect(box.mistyped?.field).toBe(KEEP_AS);
      await box.keepAs(" ");
      expect(box.mistyped?.why).not.toBeNull();
      expect(box.text).toBe(before);
      await box.keepAs("g");
      expect(box.mistyped).toBeNull();
      expect(box.text).toContain("fn g() -> Float");
    },
    LONG,
  );

  it(
    "has a name the script has not, and stands where it was asked for",
    async () => {
      const first = "fn f() -> Float {\n    1.0\n}\n";
      expect((await making(`${STAFF}${first}`)).kept).toBe("f_2");
      const at = await settled(await functionAt(asks, `${STAFF}?fn\nstaff.summary()\n`, 2));
      await at.set("body", "1.0");
      expect(at.text).toBe(`${STAFF}fn f() -> Float {\n    1.0\n}\n\nstaff.summary()\n`);
      expect(at.line).toBe(2);
    },
    LONG,
  );
});

describe("the fits of a regression table", () => {
  it(
    "begin with the last of the script, and are put in and taken out in the order pressed",
    async () => {
      const box = await opened("rt", FITS);
      expect(box.statement).toBe("report([m2])");
      await box.turnFit("fits", "m1");
      expect(box.statement).toBe("report([m2, m1])");
      await box.turnFit("fits", "m2");
      await box.turnFit("fits", "m2");
      expect(box.statement).toBe("report([m1, m2])");
      for (const fit of ["m1", "m2"]) await box.turnFit("fits", fit);
      await settled(box);
      // A run refuses a table of no fit, and so does the check before it, of the box's line.
      expect(box.statement).toBe("report()");
      expect(errors(box).length).toBeGreaterThan(0);
      expect((await ran(`${FITS}report([])\n`)).said).toContain("Z0406");
    },
    LONG,
  );

  it(
    "are the design's own, written first, where the script has none",
    async () => {
      const box = await opened("rt", STAFF);
      expect(box.statement).toBe("report([m1, m0])");
      expect(errors(box)).toEqual([]);
      expect((await ran(box.text)).code).toBe(0);
    },
    LONG,
  );
});

describe("what a run refuses and the check before it passes", () => {
  const passes = async (text: string): Promise<boolean> => {
    const check = await asks.check(text);
    if (!("checked" in check)) throw new Error(check.unchecked);
    return !messagesIn(check.checked.found).some((one) => one.kind === "error");
  };

  it(
    "is a second seed: the box of Seed says so, and hands none over",
    async () => {
      const script = `${STAFF}seed(1)\n`;
      expect(await passes(`${script}seed(2)\n`)).toBe(true);
      expect((await ran(`${script}seed(2)\n`)).said).toContain("Z0111");
      const box = await opened("sd", script);
      await box.type("n", "2");
      await settled(box);
      expect(box.again).toBe(true);
      expect(box.unable).toBe("The script has `seed` already. A run takes it once.");
      // Its other tasks may stand as often as the reader likes.
      await box.turnTo("attempt");
      await box.type("expr", "staff.mean(age)");
      await settled(box);
      expect(box.again).toBe(false);
      expect(box.unable).toBeNull();
      const alone = await opened("sd", STAFF);
      await alone.type("n", "2");
      await settled(alone);
      expect(alone.unable).toBeNull();
    },
    LONG,
  );

  it(
    "is a table of the reader's own without its title or its columns",
    async () => {
      for (const line of ['table(title: "T")', "table(columns: {a: [1]})"]) {
        expect(await passes(`${STAFF}${line}\n`), line).toBe(true);
        expect((await ran(`${STAFF}${line}\n`)).said, line).toContain("Z0406");
      }
      const box = await opened("ot", STAFF);
      expect(box.unable).not.toBeNull();
      await box.type("title", "T");
      await settled(box);
      expect(box.unable).not.toBeNull();
      await box.type("columns", "{a: [1]}");
      await settled(box);
      expect(box.unable).toBeNull();
      expect((await ran(box.text)).code).toBe(0);
    },
    LONG,
  );
});
