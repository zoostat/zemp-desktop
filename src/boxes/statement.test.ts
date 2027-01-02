// The statement of a box: what needs no engine (release 0.1, step 14d). The numbering of a
// name, and the changes on the one line whose reading is the engine's, kept and held to it
// (`calls.cases.ts`). Every other line, and each of the 86 methods' boxes, is in
// `statement.node.test.ts`, where the engine reads each result.
import { describe, expect, it } from "vitest";
import { readArgument, type Argument, type FunctionRead } from "./arguments";
import { LINE, lineSaid } from "./calls.cases";
import { Misread, readCalls } from "./calls";
import { argumentSet, boxOn, nameOf, nameSet, namesOf, nextName, saidOf } from "./statement";

describe("a numbered name", () => {
  it("moves on to one more than the highest the script has of that name", () => {
    const cases: [name: string, taken: string[], gives: string][] = [
      // The design's own: a new regression is m3 when the script has m1 and m2.
      ["m2", ["m1", "m2"], "m3"],
      ["m2", ["m1"], "m2"],
      ["m2", [], "m1"],
      ["m1", ["staff", "m2", "m7"], "m8"],
      ["m1", ["m10", "m9"], "m11"],
      // Another name that begins alike is another name: `mm9`, `m`, `m2b`, `m_3`.
      ["m1", ["mm9", "m", "m2b", "m_3"], "m1"],
      ["p1", ["m1", "m2", "p1"], "p2"],
      ["staff_2", ["staff_2", "staff_10"], "staff_11"],
      // The figures are a number, whatever noughts stand before it.
      ["m01", ["m007"], "m8"],
      // A name that ends in no number is kept, and is numbered from 2 where it is taken.
      ["fit", ["fits", "m1"], "fit"],
      ["fit", ["fit"], "fit_2"],
      ["by_site", ["by_site", "by_site2", "by_site_2"], "by_site_3"],
      ["x2y", ["x2y"], "x2y_2"],
    ];
    for (const [name, taken, gives] of cases) {
      expect([name, taken, nextName(name, taken)]).toEqual([name, taken, gives]);
    }
  });
});

describe("the box of the kept line", () => {
  const argument = (
    type: string,
    name: string,
    option: boolean,
    value: string | null = null,
  ): Argument =>
    readArgument({ name, option, type, default: value, shared: false, text: "" }, "a test");
  const REG: FunctionRead = {
    name: "reg",
    on: null,
    asked: "reg",
    usage: "data.reg(formula, fe: Terms, se: classical | robust, level: Float = 0.95)",
    form: "method",
    receiver: argument("Frame", "data", false),
    arguments: [
      argument("Formula", "formula", false),
      argument("Terms", "fe", true),
      argument("classical | robust", "se", true),
      argument("Float", "level", true, "0.95"),
    ],
  };
  const reading = readCalls(lineSaid(), LINE);
  const box = boxOn(reading, LINE.indexOf("reg"), REG);

  it("says what the line writes for each argument, and the name it keeps its result under", () => {
    expect(["data", "formula", "fe", "se", "level"].map((name) => saidOf(box, name))).toEqual([
      "staff",
      "pay ~ tenure",
      null,
      "robust",
      null,
    ]);
    expect(nameOf(box)).toBe("m");
    expect(namesOf(reading)).toEqual(["m"]);
    expect(namesOf(reading, 5)).toEqual([]);
  });

  it("changes one argument, and says where the function's name now stands", () => {
    const at = LINE.indexOf("reg");
    const cases: [change: () => { text: string; at: number }, text: string, at: number][] = [
      [
        () => argumentSet(box, "se", "classical"),
        "let m = staff.reg(pay ~ tenure, se: classical)\n",
        at,
      ],
      [() => argumentSet(box, "se", null), "let m = staff.reg(pay ~ tenure)\n", at],
      [
        () => argumentSet(box, "fe", "firm"),
        "let m = staff.reg(pay ~ tenure, fe: firm, se: robust)\n",
        at,
      ],
      [
        () => argumentSet(box, "level", "0.9"),
        "let m = staff.reg(pay ~ tenure, se: robust, level: 0.9)\n",
        at,
      ],
      [() => argumentSet(box, "level", "0.95"), LINE, at],
      [() => argumentSet(box, "fe", ""), LINE, at],
      [() => argumentSet(box, "formula", null), "let m = staff.reg(se: robust)\n", at],
      [
        () => argumentSet(box, "data", "wages"),
        "let m = wages.reg(pay ~ tenure, se: robust)\n",
        at,
      ],
      [
        () => argumentSet(box, "data", "a.b"),
        "let m = a.b.reg(pay ~ tenure, se: robust)\n",
        at - 2,
      ],
      [() => nameSet(box, "fit2"), "let fit2 = staff.reg(pay ~ tenure, se: robust)\n", at + 3],
      [() => nameSet(box, null), "staff.reg(pay ~ tenure, se: robust)\n", at - 8],
      [() => nameSet(box, "m"), LINE, at],
    ];
    for (const [change, text, place] of cases) {
      const made = change();
      expect(made).toEqual({ text, at: place });
      expect(made.text.slice(made.at, made.at + 3)).toBe("reg");
    }
  });

  it("refuses a box on another call than the function's, and an argument the function has not", () => {
    expect(() => boxOn(reading, 0, REG)).toThrow("no call is written at place 0 of the text");
    expect(() => boxOn(reading, LINE.indexOf("reg"), { ...REG, name: "glm" })).toThrow(Misread);
    expect(() => argumentSet(box, "weights", "w")).toThrow("`reg` has no argument `weights`");
    expect(() => argumentSet(box, "data", " ")).toThrow(
      "what `reg` is called on cannot be taken out of the line",
    );
  });
});
