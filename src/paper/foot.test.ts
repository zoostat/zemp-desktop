// The paper's parts of the status bar (`foot.ts`), from the lines Lite's place gives.
import { describe, expect, it } from "vitest";
import { comesFrom } from "$lite/paper/exports";
import { lengthWords } from "$lite/paper/bar";
import { typstWords } from "$lite/paper/place";
import { footParts, FROM_NAMES, LENGTH_COUNTS } from "./foot";

describe("the paper's parts of the status bar", () => {
  it("has none where no paper is shown", () => {
    expect(footParts(null)).toEqual([]);
  });

  it("makes a part of each fact Lite joins with a comma, in Lite's order", () => {
    const foot = {
      length: lengthWords(412, [{ kind: "table" }, { kind: "figure" }, { kind: "figure" }]),
      from: comesFrom([
        { script: "scripts/paper.zeff", files: ["output/returns.typ", "output/schooling.svg"] },
      ]),
      typst: typstWords({ state: "ready", typst: "0.14.2" }, 12.4, true),
    };
    expect(footParts(foot)).toEqual([
      { of: "length", said: "412 words", does: LENGTH_COUNTS },
      { of: "length", said: "1 table", does: LENGTH_COUNTS },
      { of: "length", said: "2 figures", does: LENGTH_COUNTS },
      { of: "from", said: "table and figure from scripts/paper.zeff", does: FROM_NAMES },
      { of: "typst", said: "Typst 0.14.2", does: null },
      { of: "typst", said: "set in 12 ms", does: null },
      { of: "typst", said: "setting again", does: null },
    ]);
    // What Typst is at is named, without the dots Lite's line ends with.
    expect(typstWords({ state: "ready", typst: "0.14.2" }, null, false)).toMatch(/\u2026$/);
    expect(
      footParts({
        length: "",
        from: "",
        typst: typstWords({ state: "ready", typst: "0.14.2" }, null, false),
      }),
    ).toEqual([
      { of: "typst", said: "Typst 0.14.2", does: null },
      { of: "typst", said: "setting the paper", does: null },
    ]);
  });

  it("keeps a number whole, and the scripts the tables and figures come from in one part", () => {
    const from = comesFrom(
      ["a", "b", "c"].map((name) => ({
        script: `scripts/${name}.zeff`,
        files: [`output/${name}.svg`],
      })),
    );
    expect(footParts({ length: lengthWords(1412, []), from, typst: "" })).toEqual([
      { of: "length", said: "1,412 words", does: LENGTH_COUNTS },
      {
        of: "from",
        said: "figures from scripts/a.zeff, scripts/b.zeff and scripts/c.zeff",
        does: FROM_NAMES,
      },
    ]);
  });

  it("leaves out a line that is empty: a paper not read yet, or one that uses no file", () => {
    const typst = typstWords({ state: "starting" }, null, false);
    expect(footParts({ length: "", from: "", typst })).toEqual([
      { of: "typst", said: "Starting Typst", does: null },
    ]);
  });
});
