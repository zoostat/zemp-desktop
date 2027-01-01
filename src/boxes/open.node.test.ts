// An open box against the real engine program, as a window's engines ask it (release 0.1,
// step 14c): a new box opened under a script, what a click does to its line, what the engine
// says of the line in its own words, and what is typed and is not Zeff.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { METHODS, methodOf, type Method } from "./methods";
import { NotOpened, openedUnder, type Asks, type OpenBox } from "./open.svelte";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";

let disk: OnDisk;
let engines: WindowEngines;
let asks: Asks;
beforeAll(async () => {
  disk = await OnDisk.make({ [SCRIPT]: STAFF });
  engines = new WindowEngines(engineOver(disk.bridge), disk.bridge.name, {});
  asks = {
    calls: (text) => engines.calls(text),
    helpData: (name) => engines.helpData(name),
    check: (text) => engines.check(SCRIPT, text),
  };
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

/** A new box of a code under a script, once the engine has checked its line. */
async function opened(code: string, script = STAFF, on: string | null = "staff"): Promise<OpenBox> {
  const box = await openedUnder(asks, method(code), script, on);
  await settled(box);
  return box;
}

/** Everything asked of a box is over, and the engine has checked its line. */
async function settled(box: OpenBox): Promise<void> {
  await box.settled();
  await expect.poll(() => box.waiting, { timeout: 20_000 }).toBe(false);
}

const TRAINING = `// Taking up training
let staff = dataset(staff)

staff.summary([age, distance])

let m1 = staff.glm(training ~ offer + age, family: binomial)
m1
`;

/** The first line of each error the engine has of a box's line. */
const errors = (box: OpenBox): string[] =>
  box.verdict.kind === "read" ? box.verdict.errors.map((one) => one.raw.split("\n")[0] ?? "") : [];

describe("a new box under a script", () => {
  it("begins with its method's call with nothing set, under the last line that holds anything", async () => {
    const box = await opened("su", TRAINING);
    expect(box.lines).toBe("staff.summary()");
    expect(box.statement).toBe("staff.summary()");
    expect(box.text).toBe(`${TRAINING}staff.summary()\n`);
    expect(box.line).toBe(8);
    expect(box.script).toBe(TRAINING);
    expect(box.kept).toBe(null);
    // The engine has checked the script with the line, and has nothing against the line.
    expect(box.verdict).toEqual({ kind: "read", errors: [], warnings: [] });
    expect(box.unable).toBe(null);
    expect(box.mistyped).toBe(null);
    expect(box.layout.on?.shown).toEqual({ kind: "frame", name: "staff" });
    expect(box.layout.front.map((one) => one.name)).toEqual(["vars", "stats", "by", "weights"]);
    expect(box.layout.more.map((one) => one.name)).toEqual(["weight_type"]);
  });

  it("stands under a script that ends with no line break, and leaves a line below", async () => {
    const box = await opened("su", "let staff = dataset(staff)");
    expect(box.text).toBe("let staff = dataset(staff)\nstaff.summary()\n");
    expect([box.lines, box.line]).toEqual(["staff.summary()", 2]);
    const spaced = await opened("su", "let staff = dataset(staff)\n\n\n");
    expect(spaced.text).toBe("let staff = dataset(staff)\nstaff.summary()\n\n\n");
  });

  it("moves a numbered name on past those the script has, in each of its lines", async () => {
    const first = await opened("lg");
    expect(first.lines).toBe("let m1 = staff.reg()\nm1");
    const next = await opened("lg", TRAINING);
    expect(next.lines).toBe("let m2 = staff.reg()\nm2");
    expect(next.statement).toBe("let m2 = staff.reg()");
    expect(next.kept).toBe("m2");
    // The engine says what the line lacks, and the line cannot be written.
    expect(errors(next)).toEqual(["error[Z0406]: `reg` needs `formula`"]);
    expect(next.unable).toBe("The engine refuses the line as it stands.");
  });

  it("is not opened on a script the engine cannot read, and says so", async () => {
    await expect(openedUnder(asks, method("su"), "let staff = \n", "staff")).rejects.toThrow(
      new NotOpened("The engine cannot read the script as it stands. Mend it in Code first."),
    );
    await expect(openedUnder(asks, method("da"), STAFF, null)).rejects.toThrow(
      new NotOpened("Draw the graph has no box yet."),
    );
  });

  it(
    "opens for each of the 83 methods that are one function's call",
    async () => {
      const begun: string[] = [];
      for (const one of METHODS) {
        if (one.page === null || one.special !== undefined) continue;
        const on =
          one.on === "frame" ? "staff" : one.on === "none" || one.on === "dist" ? null : "m1";
        const box = await openedUnder(asks, one, TRAINING, on);
        begun.push(`${one.code}: ${box.lines.replace(/\n/g, " / ")}`);
        expect(box.text, one.code).toBe(`${TRAINING}${box.lines}\n`);
      }
      expect(begun.length).toBe(83);
      // Read by eye: the call with nothing set, made on what is in front; the name and the
      // lines after it as the design writes them, a numbered name moved on.
      expect(
        begun.filter((one) => /^(su|hd|lg|iv|lp|ft|nv|tt|sp|pa|pr|op|ly|ca): /.test(one)),
      ).toEqual([
        "op: let staff_csv = import()",
        "hd: staff.head()",
        "ca: let staff_base = staff.add(region = base())",
        "nv: let staff_log = staff.add()",
        "su: staff.summary()",
        "tt: staff.t_test()",
        "pa: p_adjust()",
        "pr: dist.normal().cdf()",
        "lg: let m2 = staff.reg() / m2",
        "iv: let m2 = staff.ivreg() / m2",
        "lp: let m2 = staff.glm() / m2",
        "ft: m1.summary()",
        "sp: staff.scatter()",
        "ly: staff.plot().points(alpha: 0.3)",
      ]);
    },
    LONG,
  );
});

describe("what a click does to the line of an open box", () => {
  it("puts a variable into the active slot, and passes on", async () => {
    const box = await opened("lg", TRAINING);
    expect(box.slots.map((one) => one.id)).toEqual([
      "formula.left",
      "formula.right",
      "fe",
      "cluster",
      "weights",
    ]);
    expect(box.active).toBe("formula.left");
    await box.click("productivity");
    expect(box.statement).toBe("let m2 = staff.reg(productivity ~ 1)");
    // The outcome filled, the terms are next; they stay active for each term.
    expect(box.active).toBe("formula.right");
    await box.click("training");
    await box.click("age");
    expect(box.statement).toBe("let m2 = staff.reg(productivity ~ training + age)");
    expect(box.active).toBe("formula.right");
    // The other side of the formula is refused: nothing is done.
    await box.click("productivity");
    expect(box.statement).toBe("let m2 = staff.reg(productivity ~ training + age)");
    // A term clicked again is taken out.
    await box.click("age");
    expect(box.statement).toBe("let m2 = staff.reg(productivity ~ training)");
    // The reader chooses a slot; a slot of one passes on to the next empty one.
    box.chosen = "cluster";
    await box.click("site");
    expect(box.statement).toBe("let m2 = staff.reg(productivity ~ training, cluster: site)");
    expect(box.active).toBe("weights");
    await box.takeOut("cluster", 0);
    expect(box.statement).toBe("let m2 = staff.reg(productivity ~ training)");
    expect(box.active).toBe("cluster");
    await settled(box);
    expect(errors(box)).toEqual([]);
    expect(box.unable).toBe(null);
    expect(box.lines).toBe("let m2 = staff.reg(productivity ~ training)\nm2");
    expect(box.text).toBe(`${TRAINING}let m2 = staff.reg(productivity ~ training)\nm2\n`);
  });

  it("does clicks made one upon another in their order", async () => {
    const box = await opened("su", TRAINING);
    void box.click("age");
    void box.click("tenure");
    void box.click("distance");
    await box.settled();
    expect(box.statement).toBe("staff.summary(vars: [age, tenure, distance])");
  });

  it("sets an option, ticks words in the engine's order, and keeps an option set under More options there", async () => {
    const box = await opened("su", TRAINING);
    const stats = ["n", "missing", "mean", "sd", "min", "max"];
    await box.tick("stats", stats, [], "sd");
    await box.tick("stats", stats, ["sd"], "n");
    expect(box.statement).toBe("staff.summary(stats: [n, sd])");
    await box.tick("stats", stats, ["n", "sd"], "n");
    await box.tick("stats", stats, ["sd"], "sd");
    expect(box.statement).toBe("staff.summary()");
    box.tab = "more";
    expect(box.fields.map((one) => one.name)).toEqual(["weight_type"]);
    expect(box.slots).toEqual([]);
    expect(box.active).toBe(null);
    await box.set("weight_type", "frequency");
    expect(box.statement).toBe("staff.summary(weight_type: frequency)");
    expect(box.fields.map((one) => one.name)).toEqual(["weight_type"]);
    // Its default takes it out of the line.
    await box.set("weight_type", "sampling");
    expect(box.statement).toBe("staff.summary()");
  });

  it("keeps the result under another name, in each of its own lines", async () => {
    const box = await opened("lg", TRAINING);
    await box.keepAs("wage_fit");
    expect(box.lines).toBe("let wage_fit = staff.reg()\nwage_fit");
    expect(box.kept).toBe("wage_fit");
    await box.keepAs("  ");
    expect(box.mistyped).toEqual({
      field: "Keep as",
      typed: "  ",
      errors: [],
      why: "A name is needed here.",
    });
    expect(box.lines).toBe("let wage_fit = staff.reg()\nwage_fit");
    await box.keepAs("m9");
    expect([box.lines, box.mistyped]).toEqual(["let m9 = staff.reg()\nm9", null]);
  });

  it("writes definitions, and the values after a function's own", async () => {
    const box = await opened("nv", TRAINING);
    expect(box.layout.definitions).toEqual([]);
    await box.define(null, "log_distance", "log(distance)");
    await box.define(null, "older", "age > 40");
    expect(box.statement).toBe(
      "let staff_log = staff.add(log_distance = log(distance), older = age > 40)",
    );
    await box.define(0, "ld", "log(distance + 1)");
    await box.define(1, "", "");
    expect(box.statement).toBe("let staff_log = staff.add(ld = log(distance + 1))");
    await box.define(null, " ", "");
    expect(box.statement).toBe("let staff_log = staff.add(ld = log(distance + 1))");
    const test = await opened("te", TRAINING, "m1");
    await test.setFurther("age == 0, offer == 0");
    expect(test.statement).toBe("m1.test(age == 0, offer == 0)");
    await test.setFurther("");
    expect(test.statement).toBe("m1.test()");
  });
});

describe("what the engine says of the line of an open box", () => {
  it("is of the box's lines alone, and stops the line being written while it is an error", async () => {
    // The script has an error of its own above: it is not the box's.
    const above = `${STAFF}staff.ks_test()\n`;
    const all = await engines.check(SCRIPT, above);
    expect("checked" in all ? all.checked.summary : "").toBe(`${SCRIPT}: 2 errors, 0 warnings`);
    const box = await opened("tt", above);
    expect(errors(box)).toEqual(["error[Z0406]: `t_test` needs `var`"]);
    expect(box.unable).not.toBe(null);
    await box.click("productivity");
    await settled(box);
    expect(box.statement).toBe("staff.t_test(productivity)");
    expect([errors(box), box.unable]).toEqual([[], null]);
    // A name the frame has not: the engine knows the frame's variables, and says so.
    box.chosen = "group";
    await box.click("no_such_variable");
    await settled(box);
    expect(box.statement).toBe("staff.t_test(productivity, group: no_such_variable)");
    expect(errors(box)).toEqual(["error[Z0101]: no variable `no_such_variable` in `staff`"]);
    expect(box.unable).toBe("The engine refuses the line as it stands.");
    // What the engine has against the lines above is the script's affair, not the box's.
    const other = await opened("su", above);
    expect([errors(other), other.unable]).toEqual([[], null]);
  });

  it("keeps what is typed and is no Zeff out of the line, with the engine's words for it", async () => {
    const box = await opened("tt", TRAINING);
    await box.click("productivity");
    await box.set("mu", "1 +");
    expect(box.statement).toBe("staff.t_test(productivity)");
    expect(box.mistyped).toMatchObject({ field: "mu", typed: "1 +", why: null });
    expect(box.mistyped?.errors.map((one) => one.raw.split("\n")[0])).toEqual([
      "error[Z0301]: expected an expression, found `)`",
    ]);
    // What is typed next and is Zeff is taken, and nothing is held against the field.
    await box.set("mu", "50");
    expect([box.statement, box.mistyped]).toEqual(["staff.t_test(productivity, mu: 50)", null]);
    // A value the box cannot write: the box's own words.
    await box.set("no_such_argument", "1").catch((why: unknown) => why);
    expect(box.mistyped).toMatchObject({ field: "no_such_argument", errors: [] });
  });
});
