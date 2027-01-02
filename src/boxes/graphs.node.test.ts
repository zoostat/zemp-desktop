// The boxes of causal graphs against the real engine program (release 0.1, step 24b): the
// variables this app reads in a graph held to what the engine prints of the same graph; the
// graph written in its box, line by line, with every line that is not touched as it was; the
// graph a new box is made on; and what the table says a run refuses of a graph though the
// engine's check before a run passes it, each held to be so on the engine carried.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import { callOf, readCalls } from "./calls";
import { GraphBox, graphAt, graphOn, graphShown, graphUnder } from "./graph.svelte";
import { graphsOf, nodesIn } from "./graphs";
import { METHODS, methodOf, type Method } from "./methods";
import { asksOf, openedOn, openedUnder, type Asks, type OpenBox } from "./open.svelte";
import { readHashed } from "./parity";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const GRAPH = `let g = dag {
    ability -> training -> productivity
    ability -> productivity
    training -> tenure -> productivity
    [age, region] -> training
    offer -> training
    latent ability
}
`;
/** The fits of the design, and one with a fixed effect. */
const FITS = `let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)
let m2 = staff.reg(productivity ~ training + age + tenure + region, se: robust)
let m3 = staff.ivreg(productivity ~ training + age + tenure + region, instruments: training ~ offer, se: robust)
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
const reading = async (script: string) => readCalls(await asks.calls(script), script);

async function settled<One extends OpenBox | GraphBox>(box: One): Promise<One> {
  await box.settled();
  await expect.poll(() => box.waiting, { timeout: 20_000 }).toBe(false);
  return box;
}
const opened = async (code: string, script: string): Promise<OpenBox> =>
  settled(await openedUnder(asks, method(code), script, null));
const drawing = async (script: string): Promise<GraphBox> =>
  settled(await graphUnder(asks, script));
/** The box of the last statement of a script, as **Change** opens it. */
async function changing(script: string): Promise<OpenBox> {
  const read = await reading(script);
  const call = callOf(read, read.statements.length - 1);
  if (call === null) throw new Error("the last line is no call");
  return settled(await openedOn(asks, read, call));
}
/** The box of the first graph of a script, as **Change** opens it. */
async function ofGraph(script: string): Promise<GraphBox> {
  const read = await reading(script);
  const at = read.statements.findIndex((_, place) => graphShown(read, place) === place);
  return settled(graphOn(asks, read, at));
}

const errors = (box: OpenBox | GraphBox): string[] =>
  box.verdict.kind === "read" ? box.verdict.errors.map((one) => one.raw.split("\n")[0] ?? "") : [];

async function ran(text: string): Promise<{ ok: boolean; said: string; printed: string }> {
  const found = readHashed(await engines.hashed(SCRIPT, text));
  const said = /^error.*$/m.exec(found.stderr)?.[0] ?? "";
  return { ok: found.exitCode === 0, said, printed: found.stdout };
}

describe("the variables of a graph", () => {
  it(
    "are those the engine prints of it, with the same of them not measured",
    async () => {
      for (const block of [
        GRAPH.slice(GRAPH.indexOf("{") + 1, GRAPH.lastIndexOf("}")),
        "\n    a -> b // c -> d\n    // e -> f\n    b <-> g -- h\n    alone\n",
        "\n    latent u, v\n    u -> a\n    v -> b\n    selected a\n    a -> b\n",
        // A variable may itself be called `latent`, and a name may hold blanks.
        "\n    latent -> b\n    `gross sales` -> b\n    latent `gross sales`\n",
        "\n    [a, b] -> [c, d] -> e\n    x1 -> `Ünit 2`\n",
        " a -> b ",
        "\n",
      ]) {
        const { ok, said, printed } = await ran(`let g = dag {${block}}\ng\n`);
        expect(ok, `${block}: ${said}`).toBe(true);
        // The engine prints an arrow to a line, and then those not measured.
        const lines = printed.split("\n").filter((one) => one.startsWith("    "));
        const names = new Set(
          lines
            .filter((one) => !/^\s*(latent|selected) (?![-<])/.test(one))
            .flatMap((one) => one.trim().split(/\s+(?:->|<->|--)\s+/)),
        );
        const latent = lines
          .filter((one) => /^\s*latent (?![-<])/.test(one))
          .flatMap((one) => one.trim().slice("latent ".length).split(", "));
        for (const one of latent) names.add(one);
        const read = nodesIn(block);
        expect(read.map((one) => one.name).sort(), block).toEqual([...names].sort());
        expect(read.flatMap((one) => (one.latent ? [one.name] : [])).sort(), block).toEqual(
          latent.sort(),
        );
      }
    },
    LONG,
  );

  it("are of the graphs the script makes above a place, each as it was last made", async () => {
    const script = `${STAFF}let g = dag { a -> b }\nlet h = dag {\n    c -> d\n}\nlet g = 3\nlet h = dag { e -> f }\n`;
    const read = await reading(script);
    expect(graphsOf(read, script.indexOf("let h")).map((one) => one.name)).toEqual(["g"]);
    expect(graphsOf(read).map((one) => [one.name, one.nodes.map((node) => node.name)])).toEqual([
      ["h", ["e", "f"]],
    ]);
  });
});

describe("a graph drawn in its box", () => {
  it("is made of clicks and typed lines, and writes the design's graph", async () => {
    const box = await drawing(STAFF);
    expect(box.statement).toBe("let g = dag {\n}");
    // An arrow is a cause and then its effect.
    await box.click("offer");
    expect(box.rows).toEqual([]);
    expect([box.chosen, box.refuses("offer")]).toEqual(["effect", true]);
    await box.click("offer");
    expect(box.arrow).toEqual({ cause: "offer", effect: null });
    await box.click("training");
    expect(box.rows).toEqual(["    offer -> training"]);
    expect([box.chosen, box.arrow]).toEqual(["cause", { cause: null, effect: null }]);
    await box.setRow(null, " ability -> training -> productivity ");
    await box.nameLatent("ability");
    await settled(box);
    expect(box.nodes).toEqual([
      { name: "offer", latent: false },
      { name: "training", latent: false },
      { name: "ability", latent: true },
      { name: "productivity", latent: false },
    ]);
    // The line under it draws it, until its tick is taken away.
    expect(box.lines).toBe(
      "let g = dag {\n    offer -> training\n    ability -> training -> productivity\n    latent ability\n}\ng.plot()",
    );
    expect(box.unable).toBeNull();
    expect((await ran(box.text)).ok).toBe(true);
    await box.accompany("g.plot()", false);
    expect(box.lines.endsWith("latent ability\n}")).toBe(true);
  });

  it("takes the other kind of arrow, and a name that its drawing follows", async () => {
    const box = await drawing(`${STAFF}let g = dag { a -> b }\n`);
    // `g` is taken: another is made beside it.
    expect(box.kept).toBe("g_2");
    box.link = "<->";
    await box.click("age");
    await box.click("tenure");
    await box.keepAs("causes");
    await settled(box);
    expect(box.lines).toBe("let causes = dag {\n    age <-> tenure\n}\ncauses.plot()");
    expect((await ran(box.text)).ok).toBe(true);
    await box.keepAs(" ");
    expect(box.mistyped?.why).toBe("A name is needed here.");
  });

  it("does not take what is no line of a graph, and says what the engine says", async () => {
    const box = await drawing(STAFF);
    await box.setRow(null, "a -> b");
    for (const typed of ["a ->", "a -> b; b -> c", "} x", "a -> b }\nlet z = dag { c -> d"]) {
      await box.setRow(null, typed);
      expect(box.rows, typed).toEqual(["    a -> b"]);
      expect(box.mistyped?.field, typed).toBe("line");
      expect(box.mistyped?.typed, typed).toBe(typed);
    }
    await box.setRow(0, "a -> b ->");
    expect([box.mistyped?.field, box.rows]).toEqual(["line 1", ["    a -> b"]]);
    // Two that cause one another are Zeff, and no graph: the line is taken, and held.
    await box.setRow(null, "b -> a");
    await settled(box);
    expect(box.mistyped).toBeNull();
    expect(errors(box)[0]).toMatch(/^error\[Z0508\]/);
    expect(box.unable).toBe("The engine refuses the line as it stands.");
    await box.setRow(1, "");
    await settled(box);
    expect([box.rows, box.unable]).toEqual([["    a -> b"], null]);
  });

  it("opens on a graph already written, and leaves what is not touched as it was", async () => {
    const block =
      "let g = dag {\n  // What is known.\n  a   ->  b   // by design\n\n      c -> b\n  latent  c\n}";
    const script = `${STAFF}${block}\n\n// The end.\ng\n`;
    const box = await ofGraph(script);
    expect(box.text).toBe(script);
    expect(box.companions).toEqual([]);
    expect(box.rows.length).toBe(5);
    await box.setRow(3, "c -> a");
    await box.setRow(null, "a -> d");
    expect(box.statement).toBe(
      "let g = dag {\n  // What is known.\n  a   ->  b   // by design\n\n      c -> a\n  latent  c\n    a -> d\n}",
    );
    const put = box.put;
    expect(put === null ? "" : script.slice(0, put.from) + put.lines + script.slice(put.to)).toBe(
      box.text,
    );
    // A block on one line is opened out once something is changed in it, and not before.
    const short = await ofGraph("let g = dag { a -> b }\n");
    expect(short.statement).toBe("let g = dag { a -> b }");
    await short.setRow(0, "a -> b");
    expect(short.statement).toBe("let g = dag { a -> b }");
    await short.setRow(null, "b -> c");
    expect(short.statement).toBe("let g = dag {\n a -> b\n    b -> c\n}");
  });

  it("is found from a line that shows it, and written where a line asked for it", async () => {
    const read = await reading(`${STAFF}let g = dag { a -> b }\ng\ng.plot()\nstaff\n`);
    expect([0, 1, 2, 3, 4].map((at) => graphShown(read, at))).toEqual([null, 1, 1, null, null]);
    const box = await settled(await graphAt(asks, `${STAFF}?da\n`, 2));
    await box.setRow(null, "a -> b");
    expect(box.text).toBe(`${STAFF}let g = dag {\n    a -> b\n}\ng.plot()\n`);
  });
});

describe("a box of a graph", () => {
  it("is made on the last graph above, or else on the design's, written first", async () => {
    const two = `${STAFF}${GRAPH}let h = dag { age -> tenure }\n`;
    expect((await opened("aj", two)).statement).toBe("h.adjustment_sets()");
    expect((await opened("df", two)).graphs.map((one) => one.name)).toEqual(["g", "h"]);
    const bare = await opened("aj", STAFF);
    expect([bare.statement, bare.needs.length]).toEqual(["g.adjustment_sets()", 1]);
    expect(bare.graphOn?.nodes.length).toBe(7);
    // A check of a fit is given the graph, and is made on a fit.
    const check = await opened("cg", `${STAFF}${GRAPH}${FITS}`);
    expect(check.statement).toBe("m3.check(g)");
    const both = await opened("cg", STAFF);
    expect([both.statement, both.needs.length]).toEqual(["m2.check(g)", 2]);
    await both.click("training");
    await settled(both);
    expect(both.unable).toBeNull();
    expect((await ran(both.text)).ok).toBe(true);
  });

  it("greys a variable nobody measured, and one that stands at the other place", async () => {
    const box = await opened("aj", `${STAFF}${GRAPH}`);
    expect(box.active).toBe("exposure");
    expect([box.refuses("exposure", "ability"), box.refuses("exposure", "training")]).toEqual([
      true,
      false,
    ]);
    await box.click("ability");
    expect(box.statement).toBe("g.adjustment_sets()");
    await box.click("training");
    expect([box.active, box.refuses("outcome", "training")]).toEqual(["outcome", true]);
    await box.click("productivity");
    await settled(box);
    expect(box.statement).toBe("g.adjustment_sets(exposure: training, outcome: productivity)");
    expect(box.unable).toBeNull();
    // A figure may show one that nobody measured.
    const figure = await opened("df", `${STAFF}${GRAPH}`);
    expect(figure.refuses("exposure", "ability")).toBe(false);
  });
});

describe("what a run refuses of a graph and the check before a run passes", () => {
  const NODES = nodesIn(GRAPH.slice(GRAPH.indexOf("{") + 1, GRAPH.lastIndexOf("}")));
  /** Each name of the graph in an argument, the others given: what the box greys a run refuses. */
  async function held(line: (name: string) => string, code: string, field: string) {
    const refused: string[] = [];
    for (const { name } of NODES) {
      const script = `${STAFF}${GRAPH}${FITS}${line(name)}\n`;
      const box = await changing(script);
      expect(box.method.code).toBe(code);
      expect(errors(box), script).toEqual([]);
      const run = await ran(script);
      const greyed = box.refuses(box.slots.find((one) => one.field === field)?.id ?? "", name);
      expect(run.ok, `${line(name)}: ${run.said}`).toBe(!greyed);
      if (greyed) refused.push(name);
    }
    return refused;
  }

  it(
    "is a variable not measured, and the same one twice",
    async () => {
      const named = METHODS.filter((one) => one.measured !== undefined);
      expect(named.map((one) => [one.code, one.measured])).toEqual([
        ["aj", ["exposure", "outcome"]],
        ["ig", ["exposure", "outcome"]],
      ]);
      for (const one of named) {
        const say = (name: string): string =>
          `g.${one.page}(exposure: ${name}, outcome: productivity)`;
        expect(await held(say, one.code, "exposure"), one.code).toEqual([
          "ability",
          "productivity",
        ]);
      }
    },
    LONG,
  );

  it(
    "is a name the fit has not",
    async () => {
      expect(await held((name) => `m2.check(g, exposure: ${name})`, "cg", "exposure")).toEqual([
        "ability",
        "productivity",
        "offer",
      ]);
      expect(
        await held((name) => `m3.exclusion_check(g, instrument: ${name})`, "ci", "instrument"),
      ).toEqual(["ability", "training", "productivity", "tenure", "age", "region"]);
    },
    LONG,
  );

  it("is no fixed effect of the fit: the check takes one as an exposure", async () => {
    const box = await changing(
      `${STAFF}let g = dag { site -> productivity }\nlet f = staff.reg(productivity ~ training, fe: site)\nf.check(g, exposure: site)\n`,
    );
    expect(box.fitOn?.regressors).toEqual(["training", "site"]);
    expect(box.refuses("exposure", "site")).toBe(false);
    expect((await ran(box.text)).ok).toBe(true);
  });
});
