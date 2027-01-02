// The fits a box may be made on (release 0.1, step 23): what needs no engine. The reading of
// a script's fits and the boxes themselves are in `fits.node.test.ts`.
import { describe, expect, it } from "vitest";
import { comparable, takesFit, type Fit } from "./fits";

const fit = (kind: Fit["kind"]): Fit => ({
  name: "m",
  kind,
  by: "reg",
  frame: "staff",
  variables: [],
  regressors: [],
  instruments: [],
});

describe("a fit a box may be made on", () => {
  it("is of the kind the table names for the method, where it names one", () => {
    expect(
      ["linear", "binary", "iv"].map((kind) => takesFit("any", null, fit(kind as Fit["kind"]))),
    ).toEqual([true, true, true]);
    expect(takesFit(undefined, null, fit("iv"))).toBe(true);
    expect(takesFit("linear", null, fit("linear"))).toBe(true);
    expect(takesFit("linear", null, fit("binary"))).toBe(false);
    expect(takesFit("iv", null, fit("linear"))).toBe(false);
  });

  it("is of a kind the function's page takes, whatever the table says", () => {
    // Marginal effects: any fit by the table, a fit by `reg` or `glm` by the page.
    expect(takesFit("any", ["linear", "binary"], fit("iv"))).toBe(false);
    expect(takesFit("any", ["linear", "binary"], fit("binary"))).toBe(true);
    // The diagnostics: a linear fit by the table, though the page takes a `glm` fit too.
    expect(takesFit("linear", ["linear", "binary"], fit("binary"))).toBe(false);
  });
});

describe("two fits compared", () => {
  it("are two regressions, or two fits by maximum likelihood", () => {
    expect(comparable("linear", "iv")).toBe(true);
    expect(comparable("iv", "linear")).toBe(true);
    expect(comparable("binary", "binary")).toBe(true);
    expect(comparable("binary", "linear")).toBe(false);
    expect(comparable("iv", "binary")).toBe(false);
  });
});
