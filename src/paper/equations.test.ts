// The sixteen ready-made equations (release 0.1, step 11b), and how each goes into a paper. That
// Typst sets each without a word is held by the build of the Paper module and by
// `tools/build-paper.test.mjs`.
import { describe, expect, it } from "vitest";
import { equationsOf } from "$lite/paper/math/equations";
import { applied } from "$lite/paper/math/write";
import { EQUATIONS, wanted } from "./equations";
import { putting } from "./writes";

describe("the ready-made equations", () => {
  it("are the sixteen of the decision, each on one line", () => {
    expect(EQUATIONS.map((one) => one.name)).toEqual([
      "Linear model",
      "In matrices",
      "Least squares",
      "Its variance",
      "Robust variance",
      "Logit",
      "Probit",
      "Normal density",
      "Mean and variance",
      "t statistic",
      "Confidence interval",
      "Likelihood",
      "Bayes' rule",
      "R squared",
      "Two-stage least squares",
      "Two-way fixed effects",
    ]);
    for (const { writes } of EQUATIONS) expect(writes).toMatch(/^[^\n$]+$/);
    expect(new Set(wanted().map((one) => one.text)).size).toBe(16);
  });

  it("go set apart after the cursor's paragraph, and Lite reads each as an equation", () => {
    const text = "= Model\n\nWe fit the model.\n\nThen we ask.\n";
    const at = text.indexOf("fit");
    for (const one of EQUATIONS) {
      const change = putting(one)(text, at, at);
      if (change === null) throw new Error(one.name);
      const now = applied(text, change);
      expect(now).toBe(`= Model\n\nWe fit the model.\n\n$ ${one.writes} $\n\nThen we ask.\n`);
      const [found, ...more] = equationsOf(now);
      expect(more).toEqual([]);
      expect(found).toMatchObject({ apart: true, closed: true });
      // Inside the equation just written, another is not written.
      expect(putting(one)(now, change.anchor - 3, change.anchor - 3)).toBeNull();
    }
  });
});
