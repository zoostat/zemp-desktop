// The boxes of the plots against the real engine program (release 0.1, step 24a): the layers
// of a layered plot, put in, set and taken out, with the rest of the statement as it was; and
// what the table says a run refuses a layer without and with (`layers`), though the engine's
// check before a run passes it, each held to be so on the engine carried.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { callOf, readCalls } from "./calls";
import { methodOf, type Method } from "./methods";
import { asksOf, openedOn, openedUnder, type Asks, type OpenBox } from "./open.svelte";
import { readHashed } from "./parity";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
/** What each argument of a plot is given in these tests. */
const GIVEN: Record<string, string> = { x: "tenure", y: "productivity" };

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

const layered = (): Method => {
  const found = methodOf("ly");
  if (found === null) throw new Error("no method has the code ly");
  return found;
};
const rules = (): [string, { needs: string[]; without?: string[] }][] =>
  Object.entries(layered().layers ?? {});

async function settled(box: OpenBox): Promise<OpenBox> {
  await box.settled();
  await expect.poll(() => box.waiting, { timeout: 20_000 }).toBe(false);
  return box;
}

const opened = async (): Promise<OpenBox> =>
  settled(await openedUnder(asks, layered(), STAFF, "staff"));

/** The box of the call of `plot` in a statement already written, whatever follows the call. */
async function onLine(line: string): Promise<OpenBox> {
  const text = `${STAFF}${line}\n`;
  const read = readCalls(await asks.calls(text), text);
  const call = read.calls.find((one) => one.name === "plot");
  if (call === undefined) throw new Error("no call of plot in the line");
  return settled(await openedOn(asks, read, call));
}

const errors = (box: OpenBox): string[] =>
  box.verdict.kind === "read" ? box.verdict.errors.map((one) => one.raw.split("\n")[0] ?? "") : [];

async function ran(text: string): Promise<{ ok: boolean; said: string }> {
  const found = readHashed(await engines.hashed(SCRIPT, text));
  return { ok: found.exitCode === 0, said: /^error.*$/m.exec(found.stderr)?.[0] ?? "" };
}

describe("the layers of a plot", () => {
  it("begin with the design's own, and wait for what it needs", async () => {
    const box = await opened();
    expect(box.statement).toBe("staff.plot().points(alpha: 0.3)");
    expect(box.layers.map((one) => [one.name, one.settings])).toEqual([["points", "alpha: 0.3"]]);
    expect(box.lacking).toEqual(["x", "y"]);
    expect(box.unable).toBe("The engine refuses a run without `x:`.");
    await box.click("tenure");
    await settled(box);
    expect(box.lacking).toEqual(["y"]);
    await box.click("productivity");
    await settled(box);
    expect(box.unable).toBeNull();
    // The colour is next, as in the design's line; the rest stand under More options.
    expect(box.active).toBe("color");
    expect(box.layout.more.map((one) => one.name)).toEqual(["fill", "shape", "group", "label"]);
  });

  it("are put in on top, set and taken out, and the rest of the statement stays as written", async () => {
    const line =
      'staff.plot(x: tenure, y: productivity) .points( alpha: 0.3 ).facet(region).labels(title: "Pay")';
    const box = await onLine(line);
    expect(box.layers.map((one) => one.name)).toEqual(["points"]);
    await box.turnLayer("lines");
    expect(box.statement).toBe(line.replace("0.3 )", "0.3 ).lines()"));
    await box.setLayer(1, " width: 2 ");
    expect(box.statement).toBe(line.replace("0.3 )", "0.3 ).lines(width: 2)"));
    await box.turnLayer("points");
    expect(box.statement).toBe(
      'staff.plot(x: tenure, y: productivity).lines(width: 2).facet(region).labels(title: "Pay")',
    );
    // A change of the plot's own arguments leaves the layers; and the last may go too.
    await box.set("color", "training");
    await box.turnLayer("lines");
    expect(box.statement).toBe(
      'staff.plot(x: tenure, y: productivity, color: training).facet(region).labels(title: "Pay")',
    );
    expect(box.layers).toEqual([]);
  });

  it("of one name twice are set by their places, and the last is the one a press takes out", async () => {
    const box = await onLine("staff.plot(x: tenure, y: productivity).lines().points().lines()");
    await box.setLayer(2, 'color: "red"');
    expect(box.statement).toBe(
      'staff.plot(x: tenure, y: productivity).lines().points().lines(color: "red")',
    );
    await box.turnLayer("lines");
    expect(box.statement).toBe("staff.plot(x: tenure, y: productivity).lines().points()");
  });

  it("keep settings the engine cannot read out of the line, and say why", async () => {
    const box = await onLine("staff.plot(x: tenure, y: productivity).points()");
    await box.setLayer(0, "alpha: )");
    expect(box.statement).toBe("staff.plot(x: tenure, y: productivity).points()");
    expect(box.mistyped?.field).toBe("layers.0");
    expect(box.mistyped?.errors.length).toBeGreaterThan(0);
  });

  it("are the box's own calls: Change on a layered plot opens no box of a layer", async () => {
    const text = `${STAFF}staff.plot(x: tenure, y: productivity).points()\n`;
    const read = readCalls(await asks.calls(text), text);
    expect(callOf(read, 1)?.name).toBe("points");
  });
});

describe("what a run refuses of a layer and the check before a run passes", () => {
  it(
    "is a layer without an argument it needs, or with one it has of its own",
    async () => {
      const seen: string[] = [];
      for (const [name, { needs, without = [] }] of rules()) {
        const all = ["x", "y"];
        // Every pair of the two axes given or not: what the table says is what a run does.
        for (const given of [[], ["x"], ["y"], all]) {
          const args = given.map((one) => `${one}: ${GIVEN[one]}`).join(", ");
          const box = await onLine(`staff.plot(${args}).${name}()`);
          const where = `${name} with ${given.join(" and ") || "nothing"}`;
          const missing = needs.filter((one) => !given.includes(one));
          const clash = without.filter((one) => given.includes(one));
          const runs = missing.length === 0 && clash.length === 0;
          expect(errors(box), where).toEqual([]);
          expect(box.lacking, where).toEqual(missing);
          expect(
            box.clashing.map((one) => one.what),
            where,
          ).toEqual(clash);
          expect(box.unable === null, where).toBe(runs);
          const run = await ran(box.text);
          expect(run.ok, `${where}: ${run.said}`).toBe(runs);
          if (!runs) expect(run.said, where).toMatch(/^error\[Z0401\]/);
          if (runs) seen.push(where);
        }
      }
      expect(seen).toEqual([
        "points with x and y",
        "lines with x and y",
        "bars with x",
        "bars with x and y",
        "histogram with x",
        "density with x",
        "boxplot with y",
        "boxplot with x and y",
      ]);
    },
    LONG,
  );

  it("is no fault where the layer writes the argument itself", async () => {
    const box = await onLine("staff.plot(x: tenure).points(y: productivity)");
    expect(box.lacking).toEqual([]);
    expect(box.unable).toBeNull();
    expect((await ran(box.text)).ok).toBe(true);
  });
});
