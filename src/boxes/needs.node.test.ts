// The lines a box needs above its own, on the real engine program (release 0.1, step 16d;
// the owner's rule 7; `docs/design/boxes.md`): a frame, a fit or a graph the box's lines
// name and the script lacks is written first, with the box's lines, and said in the box; a
// name the script already makes is not made again; and the lines follow what the box
// writes. And the variables chosen in Data, put into their slots as a box opens from a menu.
import { render } from "svelte/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import BoxDialog from "./BoxDialog.svelte";
import { Boxes, type Around } from "./boxes.svelte";
import { methodOf, type Method } from "./methods";
import { asksOf, openedAt, openedUnder, type Asks, OpenBox } from "./open.svelte";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const M1 = "let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)";
const M0 = "let m0 = staff.glm(training ~ age + distance + region, family: binomial)";
const GRAPH = [
  "let g = dag {",
  "    ability -> training -> productivity",
  "    ability -> productivity",
  "    training -> tenure -> productivity",
  "    [age, region] -> training",
  "    offer -> training",
  "    latent ability",
  "}",
].join("\n");
const READ = { kind: "read", errors: [], warnings: [] };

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

async function settled(open: OpenBox): Promise<OpenBox> {
  await open.settled();
  await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
  return open;
}

const under = async (code: string, script: string, on: string | null = null): Promise<OpenBox> =>
  settled(await openedUnder(asks, method(code), script, on));

describe("the lines a new box needs above its own", () => {
  it(
    "are written first where the script lacks them, and the engine takes the whole",
    async () => {
      const open = await under("ft", STAFF);
      expect(open.needs).toEqual([M1]);
      expect(open.statement).toBe("m1.summary()");
      // The box's lines are the line it needs and its own; the script then holds both.
      expect(open.lines).toBe(`${M1}\nm1.summary()`);
      expect(open.text).toBe(`${STAFF}${M1}\nm1.summary()\n`);
      // Under the script's last line, and the cursor is left on the line under them both.
      expect(open.written).toEqual({ after: 1, lines: open.lines, ends: "", below: 4 });
      // The engine checked the script with them: it refuses nothing.
      expect(open.verdict).toEqual(READ);
      expect(open.unable).toBeNull();
    },
    LONG,
  );

  it(
    "bring the line they build on, where the script lacks that too",
    async () => {
      const open = await under("ft", "// Nothing yet.\n");
      expect(open.needs).toEqual([STAFF.trimEnd(), M1]);
      expect(open.text).toBe(`// Nothing yet.\n${STAFF}${M1}\nm1.summary()\n`);
      expect(open.verdict).toEqual(READ);
      // A graph is written as its lines stand, and a plot after the frame it is of.
      const graph = await under("aj", "");
      expect(graph.needs).toEqual([GRAPH]);
      expect(graph.lines).toBe(`${GRAPH}\ng.adjustment_sets()`);
      const plot = await under("ex", "");
      expect(plot.needs).toEqual([STAFF.trimEnd(), "let p1 = staff.histogram(distance)"]);
    },
    LONG,
  );

  it(
    "do not make again a name the script already makes, whatever makes it there",
    async () => {
      const made = `${STAFF}let m1 = staff.reg(productivity ~ age)\n`;
      const open = await under("ft", made);
      expect(open.needs).toEqual([]);
      expect(open.lines).toBe("m1.summary()");
      expect(open.text).toBe(`${made}m1.summary()\n`);
      expect(open.verdict).toEqual(READ);
      // A name made only under the box's lines is not made above them.
      const later = await openedAt(asks, method("ft"), `${STAFF}?ft\nlet m1 = 1\n`, 2, null);
      expect((await settled(later)).needs).toEqual([M1]);
    },
    LONG,
  );

  it(
    "are those of what the box's own lines name, and follow what the box writes",
    async () => {
      // A box made on the frame in front needs no other frame; it names none.
      const merge = await under("mg", STAFF, "staff");
      expect(merge.statement).toBe("let staff_merged = staff.merge()");
      expect(merge.needs).toEqual([]);
      // The frame it is given is needed once it is named.
      await merge.set("frame", "firms");
      expect(merge.statement).toBe("let staff_merged = staff.merge(firms)");
      expect(merge.needs).toEqual(["let firms = dataset(firms)"]);
      expect(merge.lines).toBe("let firms = dataset(firms)\nlet staff_merged = staff.merge(firms)");
      await merge.set("frame", null);
      expect(merge.needs).toEqual([]);

      // Two fits compared: the second is needed when the box names it.
      const compare = await under("cf", STAFF);
      expect(compare.needs).toEqual([M1]);
      await compare.set("other", "m0");
      expect(compare.statement).toBe("m1.compare(m0)");
      expect(compare.needs).toEqual([M1, M0]);
      expect(compare.text).toBe(`${STAFF}${M1}\n${M0}\nm1.compare(m0)\n`);
      await settled(compare);
      expect(compare.verdict).toEqual(READ);
      // Made on another fit, which the script lacks: the engine says so, and no line is
      // written for a name the method's lines do not make.
      const on = compare.layout.on?.name ?? "";
      await compare.set(on, "m7");
      expect(compare.statement).toBe("m7.compare(m0)");
      expect(compare.needs).toEqual([M0]);
      await settled(compare);
      expect(compare.verdict.kind === "read" && compare.verdict.errors[0]?.raw).toContain("m7");
      expect(compare.unable).toBe("The engine refuses the line as it stands.");
    },
    LONG,
  );

  it(
    "stand in place of a line that asked for the box, and the cursor is left under them all",
    async () => {
      const script = `${STAFF}  ?ft\nprint(1)\n`;
      const open = await settled(await openedAt(asks, method("ft"), script, 2, null));
      expect(open.needs).toEqual([M1]);
      const put = open.put;
      expect(put).not.toBeNull();
      if (put === null) return;
      // The whole of the line that asked goes, with the blanks before its mark.
      expect(script.slice(put.from, put.to)).toBe("  ?ft");
      expect(put.lines).toBe(`${M1}\nm1.summary()`);
      const after = script.slice(0, put.from) + put.lines + put.ends + script.slice(put.to);
      expect(after).toBe(open.text);
      // An empty line is written under them, since the next line holds something, and the
      // cursor is left on it.
      expect(after).toBe(`${STAFF}${M1}\nm1.summary()\n\nprint(1)\n`);
      expect(after.slice(put.cursor)).toBe("\nprint(1)\n");
      expect(open.verdict).toEqual(READ);
    },
    LONG,
  );

  it(
    "are said in the box, above its statement",
    async () => {
      const draw = (open: OpenBox): string => {
        const nothing = (): void => undefined;
        const { body } = render(BoxDialog, {
          props: {
            open,
            frames: ["staff"],
            variables: [],
            onhelp: nothing,
            oncancel: nothing,
            oninsert: nothing,
            onrun: nothing,
          },
        });
        return body
          .replace(/<style[\s\S]*?<\/style>/g, "")
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<[^<>]*>/g, "")
          .replace(/&quot;/g, '"')
          .replace(/\s+/g, "");
      };
      const tight = (text: string): string => text.replace(/\s+/g, "");
      // A statement of several lines is said on one, before the box's statement.
      const graph = draw(await under("aj", ""));
      const first = tight(`Writes first${GRAPH}`);
      expect(graph).toContain(first);
      expect(graph.indexOf(first)).toBeLessThan(graph.lastIndexOf(tight("g.adjustment_sets()")));
      // Several, in the order they are written.
      const plot = draw(await under("ex", ""));
      expect(plot).toContain(tight(`Writes first${STAFF}let p1 = staff.histogram(distance)`));
      // A box that needs nothing says nothing of it.
      expect(draw(await under("su", STAFF, "staff"))).not.toContain("Writesfirst");
    },
    LONG,
  );
});

describe("a box opened from a menu", () => {
  /** The boxes of a window whose script ran and whose Data has some variables chosen. */
  function boxesOver(text: string, picked: string[], said: string[]): Boxes {
    const around: Around = {
      asks: () => asks,
      script: () => SCRIPT,
      text: () => Promise.resolve(text),
      frames: () => ({ names: ["staff", "few"], front: "staff" }),
      variables: () => Promise.resolve([]),
      busy: () => null,
      write: () => Promise.resolve(true),
      picked: () => picked,
      datasets: () => Promise.resolve([]),
      chosen: () => null,
      editor: () => null,
      show: () => Promise.resolve(null),
      run: () => Promise.resolve(),
      help: () => undefined,
      newPaper: () => undefined,
      note: (sentence) => void said.push(sentence),
    };
    return new Boxes(around);
  }

  it(
    "holds the variables chosen in Data in their slots, as clicks in its list would put them",
    async () => {
      const said: string[] = [];
      const one = boxesOver(STAFF, ["age"], said);
      await one.open("su");
      const open = one.shown?.open;
      if (!(open instanceof OpenBox)) throw new Error("no box of a call is open");
      expect(open.statement).toBe("staff.summary(vars: age)");
      // The slot that took it is still the one a click goes to: it takes several.
      expect(open.active).toBe("vars");
      expect(open.mistyped).toBeNull();
      one.cancel();

      const two = boxesOver(STAFF, ["age", "tenure"], said);
      await two.open("su");
      expect(two.shown?.open.statement).toBe("staff.summary(vars: [age, tenure])");
      two.cancel();

      const none = boxesOver(STAFF, [], said);
      await none.open("su");
      expect(none.shown?.open.statement).toBe("staff.summary()");
      expect(said).toEqual([]);
    },
    LONG,
  );
});
