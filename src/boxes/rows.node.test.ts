// The boxes of Rows and Variables on the real engine program (release 0.1, step 18): a box of
// two tasks, a tab each; the name a result has on another frame; the list beside a condition
// and beside new names; a call that stands inside another. That each gives what the typed
// line gives is in `parity.node.test.ts`.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { readCalls } from "./calls";
import { METHODS, methodOf, pagesOf, type Method } from "./methods";
import { asksOf, openedOn, openedUnder, type Asks, type OpenBox } from "./open.svelte";
import { BUILT } from "./boxes.svelte";
import { CASES } from "./parity.cases";
import { onFrame } from "./statement";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";

let disk: OnDisk;
let engines: WindowEngines;
let asks: Asks;
beforeAll(async () => {
  disk = await OnDisk.make({ [SCRIPT]: "" });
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
async function under(code: string, script = STAFF, on = "staff"): Promise<OpenBox> {
  const open = await openedUnder(asks, method(code), script, on);
  await settled(open);
  return open;
}
async function settled(open: OpenBox): Promise<void> {
  await open.settled();
  await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
}

describe("the name a result has on the frame it is made of", () => {
  it("is the design's, with the frame's in place of the design's own", () => {
    expect(onFrame("staff_sorted", "staff", "pay")).toBe("pay_sorted");
    expect(onFrame("staff_sorted", "staff", "staff_few")).toBe("staff_few_sorted");
    // A numbered one counts on from the frame's own number.
    expect(onFrame("staff_30", "staff", "pay")).toBe("pay_30");
    expect(onFrame("staff_30", "staff", "staff_2")).toBe("staff_30");
    // Any other name is the method's own, and a frame that is no plain name names nothing.
    expect(onFrame("m2", "staff", "pay")).toBe("m2");
    expect(onFrame("by_site", "staff", "pay")).toBe("by_site");
    expect(onFrame("staff_sorted", "staff", "staff.head()")).toBe("staff_sorted");
    expect(onFrame("staff_appended", 'staff.where(region == "North")', "pay")).toBe("pay_appended");
    expect(onFrame("staff_sorted", null, "pay")).toBe("staff_sorted");
  });

  it(
    "follows the frame chosen in the head, until the reader types one",
    async () => {
      const script = `${STAFF}let few = staff.head(3)\nlet staff_sorted = staff.sort(age)\n`;
      const open = await under("so", script);
      // The script has the name already, and its result is not written over.
      expect(open.statement).toBe("let staff_sorted_2 = staff.sort()");
      await open.makeOn("few");
      expect(open.statement).toBe("let few_sorted = few.sort()");
      await open.keepAs("mine");
      await open.makeOn("staff");
      expect(open.statement).toBe("let mine = staff.sort()");
    },
    LONG,
  );
});

describe("a box of two tasks", () => {
  it("has a parity case for each of its tasks", () => {
    const without = METHODS.filter((one) => BUILT.includes(one.code)).flatMap((one) =>
      pagesOf(one)
        .slice(1)
        .filter(
          (page) =>
            !CASES.some(
              (each) =>
                each.code === one.code &&
                each.choices.some((choice) => "task" in choice && choice.task === page),
            ),
        ),
    );
    expect(without).toEqual([]);
  });

  it(
    "keeps what the two have in common, and the name as the design's line has it",
    async () => {
      const open = await under("du");
      expect(open.tasks).toEqual(["duplicates", "distinct"]);
      await open.click("site");
      expect([open.statement, open.kept]).toEqual(["staff.duplicates(site)", null]);
      await open.turnTo("distinct");
      expect(open.statement).toBe("let staff_distinct = staff.distinct(site)");
      expect(open.read.asked).toBe("distinct");
      await open.turnTo("duplicates");
      expect(open.statement).toBe("staff.duplicates(site)");
      // A name the reader typed is kept from one task to the other.
      const kept = await under("kv");
      await kept.click("age");
      await kept.keepAs("narrow");
      await kept.turnTo("drop");
      expect(kept.statement).toBe("let narrow = staff.drop(age)");
      await settled(kept);
      expect(kept.unable).toBeNull();
    },
    LONG,
  );

  it(
    "takes out what the other task has no argument for",
    async () => {
      const open = await under("ca");
      await open.click("region");
      await open.type("level", "South");
      expect(open.statement).toBe('let staff_levels = staff.add(region = base(region, "South"))');
      await open.turnTo("category");
      expect(open.statement).toBe("let staff_levels = staff.add(region = category(region))");
      await open.set("ordered", "true");
      await open.turnTo("base");
      expect(open.statement).toBe("let staff_levels = staff.add(region = base(region))");
    },
    LONG,
  );

  it(
    "on a line already written changes the function's name and nothing else",
    async () => {
      const text = `${STAFF}let last = staff.head( 5 )  // as typed\n`;
      const reading = readCalls(await asks.calls(text), text);
      const call = reading.calls.find((one) => one.name === "head");
      if (call === undefined) throw new Error("no call of head");
      const open = await openedOn(asks, reading, call);
      expect(open.method.code).toBe("hd");
      await open.turnTo("tail");
      expect(open.text).toBe(text.replace("head( 5 )", "tail( 5 )"));
      // And a call of the other task opens the same box, on that task.
      const again = readCalls(await asks.calls(open.text), open.text);
      const tail = again.calls.find((one) => one.name === "tail");
      if (tail === undefined) throw new Error("no call of tail");
      const other = await openedOn(asks, again, tail);
      expect([other.method.code, other.read.asked]).toEqual(["hd", "tail"]);
    },
    LONG,
  );
});

describe("the list of variables", () => {
  it(
    "stands beside a condition and beside new names, which have no slot",
    async () => {
      const where = await under("wh");
      expect(where.layout.variables).toBe(true);
      expect(where.slots).toEqual([]);
      // What Data has chosen begins the condition. The engine's check knows no types before a
      // run, and takes the name alone.
      await where.click("age");
      expect(where.statement).toBe("let staff_1 = staff.where(age)");
      await where.type("condition", "age >= 30");
      await settled(where);
      expect(where.unable).toBeNull();
      // A second click on a condition begun is the dialog's, at its cursor.
      await where.click("tenure");
      expect(where.statement).toBe("let staff_1 = staff.where(age >= 30)");
      expect((await under("rn")).layout.variables).toBe(true);
      expect((await under("hd")).layout.variables).toBe(false);
    },
    LONG,
  );
});

describe("a call that stands inside another", () => {
  it(
    "is made on the frame of the one around it, and names the variable it makes anew",
    async () => {
      const script = `${STAFF}let few = staff.select([site, region])\n`;
      const open = await under("ca", script, "few");
      expect(open.madeOn).toBe("few");
      expect(open.layout.on).toBeNull();
      await open.click("region");
      expect(open.statement).toBe("let few_levels = few.add(region = base(region))");
      await open.makeOn("staff");
      expect(open.statement).toBe("let staff_levels = staff.add(region = base(region))");
      // Another variable clicked is another variable made anew.
      open.chosen = "var";
      await open.click("site");
      expect(open.statement).toBe("let staff_levels = staff.add(site = base(site))");
      // It still lacks its level, and the engine says so.
      await settled(open);
      expect(open.unable).not.toBeNull();
    },
    LONG,
  );
});
