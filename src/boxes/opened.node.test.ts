// A box opened on what is already written, on the real engine program (release 0.1, step
// 16a; `docs/design/boxes.md`, "The four ways a box opens"): in place of a line that asks
// for it by its code, on the call a question mark was typed in, and on the call of a
// statement, as **Change** opens it. The line and the call are found; only the call is
// rewritten, and the rest of the script stays byte for byte.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { callAround, givenPlace, readAsked, type Asked } from "./asked";
import { callOf, readCalls, type Reading } from "./calls";
import { METHODS, methodOf, pagesOf, type Method } from "./methods";
import {
  asksOf,
  methodOfCall,
  NotOpened,
  openedAt,
  openedOn,
  pageOf,
  type Asks,
  type OpenBox,
} from "./open.svelte";
import { writtenName } from "./opening";
import { writtenOf } from "./which";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";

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

async function settled(box: OpenBox): Promise<void> {
  await box.settled();
  await expect.poll(() => box.waiting, { timeout: 20_000 }).toBe(false);
}

const reading = async (text: string): Promise<Reading> => readCalls(await asks.calls(text), text);

/** The text with a question mark typed where `^` stands, and what the engine says of it. */
async function typed(marked: string): Promise<{ text: string; asked: Asked | null }> {
  const at = marked.indexOf("^");
  const text = marked.replace("^", "?");
  return { text, asked: readAsked(await asks.asked(text, at), text, at) };
}

/** The box of the call a question mark was typed in. */
async function asking(marked: string): Promise<{ text: string; asked: Asked; open: OpenBox }> {
  const { text, asked } = await typed(marked);
  if (asked === null) throw new Error(`no mark was found in ${marked}`);
  const call = callAround(asked.reading, asked.at);
  if (call === null) throw new Error(`the mark stands in no call of ${marked}`);
  const open = await openedOn(asks, asked.reading, call, text, (place) => givenPlace(asked, place));
  await settled(open);
  return { text, asked, open };
}

/** The script once the box's lines are written: the stretch it names, and nothing else, changed. */
function inserted(open: OpenBox): string {
  const put = open.put;
  if (put === null) throw new Error("the box writes under the script");
  return open.script.slice(0, put.from) + put.lines + put.ends + open.script.slice(put.to);
}

const STAFF = "let staff = dataset(staff)\n";

describe("the method of a call", () => {
  it(
    "is named by its page: the first word of every method's page is its function's name",
    async () => {
      for (const one of METHODS) {
        if (one.page === null || one.special !== undefined) continue;
        for (const page of pagesOf(one)) {
          const read = await pageOf(asks, one, page);
          expect(writtenOf(page), one.code).toEqual(writtenName(read));
          expect(read.asked, one.code).toBe(page);
        }
      }
    },
    LONG,
  );

  it(
    "is the one the engine finds the call to be of, by what the call is made on",
    async () => {
      const text =
        `${STAFF}let m1 = staff.reg(productivity ~ age)\n` +
        "staff.summary(age)\nm1.summary()\nstaff.where(age > 30).summary()\n" +
        "let older = staff.add(decade = age / 10)\nstaff.kruskal_test(productivity, region)\n" +
        "print(staff.mean(age))\n";
      const read = await reading(text);
      expect(read.faults).toBe(0);
      const found: string[] = [];
      for (const call of read.calls) {
        const one = await methodOfCall(asks, read, call).then(
          (of) => `${of.method.code} ${of.read.asked}`,
          (why: unknown) => (why instanceof NotOpened ? why.message : String(why)),
        );
        found.push(`${call.name}: ${one}`);
      }
      expect(found).toEqual([
        "dataset: ds dataset",
        "reg: lg reg",
        "summary: su summary of a frame",
        "summary: ft summary of a result",
        "summary: su summary of a frame",
        "where: wh where",
        // Four codes share `add`: the first in the table's order.
        "add: nv add",
        "kruskal_test: kw kruskal_test",
        "print: No box is made for `print`.",
        "mean: No box is made for `mean`.",
      ]);
    },
    LONG,
  );
});

describe("a box opened by a question mark typed inside a call", () => {
  it(
    "is the box of that call, filled from what the brackets hold, and rewrites only the call",
    async () => {
      const marked =
        `// Étude: who? where?\n${STAFF}` +
        "let s1 = staff.summary(age, ^, stats: [mean])  // why?\nprint(s1)\n";
      const { text, asked, open } = await asking(marked);
      expect(open.method.code).toBe("su");
      expect(open.line).toBe(3);
      expect(open.statement).toBe("let s1 = staff.summary(age, stats: [mean])");
      expect(open.verdict).toEqual({ kind: "read", errors: [], warnings: [] });
      // The text the box is open on is the text without the mark.
      expect(open.text).toBe(marked.replace(", ^", ""));
      expect(asked.argument).toBeNull();
      // What it writes stands in place of the statement, and gives that text to the letter.
      expect(text.slice(open.put?.from, open.put?.to)).toBe(
        "let s1 = staff.summary(age, ?, stats: [mean])",
      );
      expect(inserted(open)).toBe(open.text);
      // The cursor is left at the end of the statement, before what follows it on its line.
      expect(inserted(open).slice(open.put?.cursor)).toBe("  // why?\nprint(s1)\n");
      // The box is filled from what the brackets hold.
      const slots = open.slots.map((one) => `${one.id}: ${one.holds.map((h) => h.text).join(" ")}`);
      expect(slots[0]).toBe("vars: age");

      // A variable chosen for the slot that holds one: the call changes, and every other
      // character is as it was typed. (A click goes to the first slot that is empty, `by`.)
      open.chosen = "vars";
      await open.click("tenure");
      await settled(open);
      expect(open.statement).toBe("let s1 = staff.summary([age, tenure], stats: [mean])");
      const after = inserted(open);
      expect(after).toBe(
        `// Étude: who? where?\n${STAFF}` +
          "let s1 = staff.summary([age, tenure], stats: [mean])  // why?\nprint(s1)\n",
      );
    },
    LONG,
  );

  it(
    "finds the inner call, adds a missing bracket, and says the option the mark stood for",
    async () => {
      // Inside a call inside a call: the inner one, and only it, is the box's.
      const inner = await asking(`${STAFF}print(staff.summary(^), 2)\n`);
      expect(inner.open.method.code).toBe("su");
      expect(inner.open.statement).toBe("print(staff.summary(), 2)");
      expect(inserted(inner.open)).toBe(`${STAFF}print(staff.summary(), 2)\n`);
      await inner.open.click("age");
      await settled(inner.open);
      expect(inserted(inner.open)).toBe(`${STAFF}print(staff.summary(vars: age), 2)\n`);

      // No closing bracket on the line: it is added, and what follows the line is kept.
      const open = await asking(`${STAFF}staff.summary(age, by: ^\nprint(1)\n`);
      expect(open.asked.argument).toBe("by");
      expect(open.asked.closed).toEqual({ at: open.text.indexOf("?") + 1, with: ")" });
      expect(open.open.statement).toBe("staff.summary(age)");
      expect(inserted(open.open)).toBe(`${STAFF}staff.summary(age)\nprint(1)\n`);
      // The stretch written over is the statement as it was typed, to its end.
      expect(open.text.slice(open.open.put?.from, open.open.put?.to)).toBe(
        "staff.summary(age, by: ?",
      );

      // Made on a chain: what the call is made on stays as it is written.
      const chain = await asking(`${STAFF}staff.where(age > 30).summary(^)\n`);
      expect(chain.open.method.code).toBe("su");
      await chain.open.click("tenure");
      await settled(chain.open);
      expect(inserted(chain.open)).toBe(`${STAFF}staff.where(age > 30).summary(vars: tenure)\n`);
    },
    LONG,
  );

  it(
    "is none where the mark is in quotes or a comment, and is refused where no box is made",
    async () => {
      for (const marked of [
        `${STAFF}staff.where(region == "north^")\n`,
        `${STAFF}staff.summary(age) // why^\n`,
        `${STAFF}^\n`,
      ]) {
        expect((await typed(marked)).asked, marked).toBeNull();
      }
      // A function with no method, and a script the engine cannot read.
      await expect(asking(`${STAFF}print(^)\n`)).rejects.toThrow("No box is made for `print`.");
      await expect(asking(`let = 3\n${STAFF}staff.summary(^)\n`)).rejects.toThrow(
        "The engine cannot read the script as it stands. Mend it in Code first.",
      );
      // A mark in brackets that are no call's: it stands in no call.
      const list = await typed(`${STAFF}let a = [1, ^]\n`);
      expect(list.asked === null ? null : callAround(list.asked.reading, list.asked.at)).toBeNull();
    },
    LONG,
  );
});

describe("a box opened in place of a line that asks for it by its code", () => {
  it(
    "stands where the line stood, with an empty line under it",
    async () => {
      const script = `${STAFF}?su\nstaff.head(3)\n`;
      const open = await openedAt(asks, method("su"), script, 2, "staff");
      await settled(open);
      expect(open.line).toBe(2);
      expect(open.statement).toBe("staff.summary()");
      expect(open.verdict).toEqual({ kind: "read", errors: [], warnings: [] });
      expect(script.slice(open.put?.from, open.put?.to)).toBe("?su");
      // A line is written under the box's, for the cursor: the next line holds something.
      expect(open.put?.ends).toBe("\n");
      expect(inserted(open)).toBe(`${STAFF}staff.summary()\n\nstaff.head(3)\n`);
      expect(inserted(open)).toBe(open.text);
      // The cursor is left at the start of the line under the box's lines (rule 5).
      expect(inserted(open).slice(0, open.put?.cursor)).toBe(`${STAFF}staff.summary()\n`);
      await open.click("age");
      await settled(open);
      expect(inserted(open)).toBe(`${STAFF}staff.summary(vars: age)\n\nstaff.head(3)\n`);

      // An empty line stands under it already, or it is the last line: none is added twice.
      const over = await openedAt(
        asks,
        method("su"),
        `${STAFF}  ?su  \n\nstaff.head(3)\n`,
        2,
        "staff",
      );
      expect(inserted(over)).toBe(`${STAFF}staff.summary()\n\nstaff.head(3)\n`);
      const last = await openedAt(asks, method("su"), `${STAFF}?su`, 2, "staff");
      expect(inserted(last)).toBe(`${STAFF}staff.summary()\n`);
      const ended = await openedAt(asks, method("su"), `${STAFF}?su\n`, 2, "staff");
      expect(inserted(ended)).toBe(`${STAFF}staff.summary()\n`);
    },
    LONG,
  );

  it(
    "moves a numbered name on past those of the whole script, and is refused in a script unread",
    async () => {
      const script = `${STAFF}let m1 = staff.reg(productivity ~ age)\n?lg\nlet m2 = staff.reg(productivity ~ tenure)\n`;
      const open = await openedAt(asks, method("lg"), script, 3, "staff");
      expect(open.kept).toBe("m3");
      expect(script.slice(open.put?.from, open.put?.to)).toBe("?lg");
      await expect(openedAt(asks, method("su"), `let = 3\n?su\n`, 2, "staff")).rejects.toThrow(
        "The engine cannot read the script as it stands. Mend it in Code first.",
      );
    },
    LONG,
  );
});

describe("a box opened on the call of a statement, as Change opens it", () => {
  it(
    "written unchanged leaves the script as it was, byte for byte",
    async () => {
      const script =
        `// Étude\n${STAFF}` +
        "let s1 = staff.summary( [age ,tenure],stats:[mean,sd] )  // as typed\n\n" +
        "staff.where(age > 30)\n  .summary(tenure,\n    by: region)\nprint(s1)\n";
      const read = await reading(script);
      for (const [statement, code, line] of [
        [1, "su", 3],
        [2, "su", 5],
      ] as const) {
        const call = callOf(read, statement);
        if (call === null) throw new Error(`statement ${statement} is no call`);
        const open = await openedOn(asks, read, call);
        await settled(open);
        expect(open.method.code).toBe(code);
        expect(open.line).toBe(line);
        expect(open.verdict).toEqual({ kind: "read", errors: [], warnings: [] });
        expect(open.text).toBe(script);
        expect(inserted(open)).toBe(script);
      }
      // A change, and the change alone: the spaces and the comment stay as they were typed.
      const first = callOf(read, 1);
      if (first === null) throw new Error("no call");
      const open = await openedOn(asks, read, first);
      await settled(open);
      await open.tick("stats", ["n", "missing", "mean", "sd", "min", "max"], ["mean", "sd"], "sd");
      await settled(open);
      expect(inserted(open)).toBe(script.replace("stats:[mean,sd]", "stats:[mean]"));
    },
    LONG,
  );
});
