// The plots of a run as Output holds them (release 0.1, step 9b): what is asked of the engine
// for each, in which order, and what is kept of the answers. The engine here is a stand-in
// that notes what it was asked; the real one is asked in `../engine/engines.node.test.ts`.
import { describe, expect, it } from "vitest";
import type { LaidOut, ScreenForm } from "$lite/engine/messages";
import {
  draw,
  drawAll,
  drawingSaid,
  ENDED_BEFORE,
  linesOf,
  PAGE,
  type Drawn,
  type Lays,
} from "./plots";

type Asked = [number, number, number, ScreenForm | undefined];
const laid = (svg: string | null, over: Partial<LaidOut> = {}): LaidOut => ({
  ran: true,
  held: true,
  svg,
  message: "",
  theme: "screen",
  dark: false,
  themed: false,
  ...over,
});
/** An engine that draws each plot as a word naming what was asked. */
function engine(answer: (line: number, screen?: ScreenForm) => LaidOut | Error) {
  const asked: Asked[] = [];
  const lays: Lays = (line, width, height, screen) => {
    asked.push([line, width, height, screen]);
    const given = answer(line, screen);
    return given instanceof Error ? Promise.reject(given) : Promise.resolve(given);
  };
  return { asked, lays };
}
const PLOT = { line: 7, title: "w2010 · log(wage) against educ" };

describe("a plot of a run", () => {
  it("is laid out on the two columns of a journal, as `export` has them", () => {
    expect([PAGE.width, PAGE.height]).toEqual([183, 110]);
  });

  it("is drawn in the window's form first, then in the other, then as `export` writes it", async () => {
    const { asked, lays } = engine((line, screen) => laid(`<svg ${line} ${screen ?? "file"}/>`));
    expect(await draw(PLOT, lays, "dark")).toEqual({
      ...PLOT,
      light: "<svg 7 light/>",
      dark: "<svg 7 dark/>",
      file: "<svg 7 file/>",
      said: "",
    });
    expect(asked).toEqual([
      [7, 183, 110, "dark"],
      [7, 183, 110, "light"],
      [7, 183, 110, undefined],
    ]);
  });

  it("is drawn once where its script names a theme: that drawing is every form of it", async () => {
    const { asked, lays } = engine(() =>
      laid("<svg journal/>", { theme: "journal", themed: true }),
    );
    expect(await draw(PLOT, lays, "light")).toEqual({
      ...PLOT,
      light: "<svg journal/>",
      dark: "<svg journal/>",
      file: "<svg journal/>",
      said: "",
    });
    expect(asked).toEqual([[7, 183, 110, "light"]]);
  });

  it("has the engine's own words where the engine will not draw it at this size", async () => {
    const { asked, lays } = engine(() => laid(null, { message: "the labels do not fit" }));
    expect(await draw(PLOT, lays, "light")).toEqual({
      ...PLOT,
      light: null,
      dark: null,
      file: null,
      said: "the labels do not fit",
    });
    expect(asked).toHaveLength(1);
  });

  it("is nothing where the engine holds no plot of its own for the statement", async () => {
    const { lays } = engine(() => laid(null, { held: false }));
    expect(await draw(PLOT, lays, "light")).toBeNull();
  });
});

describe("the plots of a run, drawn one after another", () => {
  const THREE = [
    { line: 3, title: "a" },
    { line: 5, title: "b" },
    { line: 9, title: "c" },
  ];

  it("are told of in the script's order, each as it is drawn", async () => {
    const { lays } = engine((line, screen) => laid(`${line}-${screen ?? "file"}`));
    const told: [number, number][] = [];
    const drawn: Record<number, Drawn> = {};
    await drawAll(THREE, lays, "light", (one, at) => {
      told.push([one.line, at]);
      drawn[one.line] = one;
    });
    expect(told).toEqual([
      [3, 0],
      [5, 1],
      [9, 2],
    ]);
    expect(drawn[5]).toEqual({
      line: 5,
      title: "b",
      light: "5-light",
      dark: "5-dark",
      file: "5-file",
      said: "",
    });
    expect([...linesOf(drawn)]).toEqual([3, 5, 9]);
  });

  it("leave out a statement the engine holds no plot for, and go on to the next", async () => {
    const { lays } = engine((line) => laid(line === 5 ? null : "svg", { held: line !== 5 }));
    const lines: number[] = [];
    await drawAll(THREE, lays, "light", (one) => lines.push(one.line));
    expect(lines).toEqual([3, 9]);
  });

  it("say of each plot the engine was ended before, that it was, and ask the engine no more", async () => {
    const { asked, lays } = engine((line) =>
      line === 3 ? laid("svg") : new Error("The Zeff engine ended."),
    );
    const said: [number, string | null, string][] = [];
    await drawAll(THREE, lays, "light", (one) => said.push([one.line, one.light, one.said]));
    expect(said).toEqual([
      [3, "svg", ""],
      [5, null, ENDED_BEFORE],
      [9, null, ENDED_BEFORE],
    ]);
    // Three of the first plot, one of the second, which failed, and none of the third.
    expect(asked.map(([line]) => line)).toEqual([3, 3, 3, 5]);
  });
});

describe("what the foot says while plots are drawn", () => {
  it("is which of how many, counted from one", () => {
    expect(drawingSaid(0, 1)).toBe("Drawing its plot");
    expect(drawingSaid(0, 3)).toBe("Drawing plot 1 of 3");
    expect(drawingSaid(2, 3)).toBe("Drawing plot 3 of 3");
  });
});
