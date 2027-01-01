// The list of variables of a box (release 0.1, step 14c; the owner's rule 3): the short word
// for each type, what is said where the pointer rests, and the search.
import { describe, expect, it } from "vitest";
import { foundBy, levelsOf, MOST_LEVELS, saidOf, typeWord, type Listed } from "./variables";

const variable = (name: string, type: string, more: Partial<Listed> = {}): Listed => ({
  name,
  type,
  label: "",
  missing: 0,
  codes: null,
  bars: null,
  ...more,
});
const codes = (...shown: string[]): Listed["codes"] =>
  shown.map((one, code) => ({ code, shown: one }));
const bars = (levels: string[]): Listed["bars"] =>
  ({ levels, counts: levels.map(() => 1) }) as Listed["bars"];

describe("the short word for a variable's type", () => {
  it("is one of the seven of rule 3", () => {
    expect(typeWord(variable("took", "Bool"))).toBe("0/1");
    // A whole number of the two values 0 and 1 is a yes or no, whatever it prints for them.
    expect(typeWord(variable("training", "Int", { codes: codes("no", "yes") }))).toBe("0/1");
    expect(typeWord(variable("offer", "Int", { codes: codes("0", "1") }))).toBe("0/1");
    // A number with labels for its values.
    expect(typeWord(variable("grade", "Int", { codes: codes("low", "middle", "high") }))).toBe(
      "lab",
    );
    // A whole number of a few values with no labels is a whole number.
    expect(typeWord(variable("site", "Int", { codes: codes("0", "1", "2") }))).toBe("int");
    expect(typeWord(variable("region", "Category"))).toBe("cat");
    expect(typeWord(variable("region", "Category[4]"))).toBe("cat");
    expect(typeWord(variable("age", "Int"))).toBe("int");
    expect(typeWord(variable("pay", "Float"))).toBe("num");
    expect(typeWord(variable("joined", "Date"))).toBe("date");
    expect(typeWord(variable("seen", "DateTime"))).toBe("date");
    expect(typeWord(variable("name", "Str"))).toBe("text");
  });

  it("is the engine's own word for a type that is none of these", () => {
    expect(typeWord(variable("spell", "Duration"))).toBe("duration");
  });
});

describe("what is said of a variable where the pointer rests", () => {
  it("is its label, its levels and its missing values, each on its line", () => {
    const training = variable("training", "Int", {
      label: "Took the course",
      codes: codes("no", "yes"),
    });
    expect(levelsOf(training)).toEqual(["0 = no", "1 = yes"]);
    expect(saidOf(training)).toBe("Took the course\n0 = no, 1 = yes\nnone missing");
    const region = variable("region", "Category", {
      label: "Region of the site",
      missing: 1234,
      bars: bars(["north", "south"]),
    });
    expect(saidOf(region)).toBe("Region of the site\nnorth, south\n1,234 missing");
  });

  it("leaves out a line with nothing to say, and counts the levels past the eighth", () => {
    expect(saidOf(variable("age", "Int"))).toBe("none missing");
    expect(saidOf(variable("pay", "Float", { missing: 3 }))).toBe("3 missing");
    // A number's values that print as themselves are no levels.
    expect(levelsOf(variable("site", "Int", { codes: codes("0", "1", "2") }))).toEqual([]);
    const letters = "abcdefghijk".split("");
    expect(MOST_LEVELS).toBe(8);
    expect(saidOf(variable("letter", "Category", { bars: bars(letters) }))).toBe(
      "a, b, c, d, e, f, g, h, and 3 more\nnone missing",
    );
  });
});

describe("the search of the list", () => {
  const ALL = [
    variable("age", "Int", { label: "Age in years" }),
    variable("distance", "Float", { label: "Distance from home" }),
    variable("training", "Int", { label: "Took the course" }),
  ];

  it("finds by a name or a label, in any case, and all where nothing is typed", () => {
    expect(foundBy(ALL, "")).toEqual(ALL);
    expect(foundBy(ALL, "  ")).toEqual(ALL);
    expect(foundBy(ALL, "DIST").map((one) => one.name)).toEqual(["distance"]);
    expect(foundBy(ALL, "course").map((one) => one.name)).toEqual(["training"]);
    expect(foundBy(ALL, "a").map((one) => one.name)).toEqual(["age", "distance", "training"]);
    expect(foundBy(ALL, "wage")).toEqual([]);
  });
});
