// The names a piece of Zeff names (release 0.1, step 16d; the owner's rule 7): what tells a
// box which of the lines its method may need are needed now. What the engine reads is in
// `needs.node.test.ts`.
import { describe, expect, it } from "vitest";
import { METHODS, needOf, PRELUDE } from "./methods";
import { namedIn } from "./statement";

const named = (piece: string): string[] => [...namedIn(piece)].sort();

describe("the names a piece of Zeff names", () => {
  it("are its words that stand for values", () => {
    expect(named("m1.summary()")).toEqual(["m1"]);
    expect(named("report([m0, m1])")).toEqual(["m0", "m1", "report"]);
    expect(named("staff.glm(training ~ offer + age, family: binomial)")).toEqual([
      "age",
      "binomial",
      "offer",
      "staff",
      "training",
    ]);
  });

  it("are not what stands after a dot, nor the name of an option", () => {
    expect(named("g.implied_independencies(data: staff)")).toEqual(["g", "staff"]);
    expect(named("m2.check(g, exposure: training)")).toEqual(["g", "m2", "training"]);
    // A name that is a member of another is not named by itself.
    expect(named("fits.m1.summary()")).toEqual(["fits"]);
    // An option's name is not, whatever stands before the colon.
    expect(named("f(m1 : 2, staff  :3)")).toEqual(["f"]);
  });

  it("are not what stands in quotes or in a comment", () => {
    expect(named('p1.export("output/m1.svg")  // as staff asked')).toEqual(["p1"]);
    expect(named('f("a \\" m1", g)')).toEqual(["f", "g"]);
    expect(named("// m1\nm2.vif()")).toEqual(["m2"]);
  });

  it("are whole words: a figure's letters and a longer name are not a name", () => {
    expect(named("x1 + 1e3 + m10 + _m1")).toEqual(["_m1", "m10", "x1"]);
    expect(named("")).toEqual([]);
  });
});

describe("the lines a method may need", () => {
  it("are the example project's first line and then the method's own", () => {
    expect(PRELUDE).toEqual(["let staff = dataset(staff)"]);
    const of = (code: string): string[] => {
      const method = METHODS.find((one) => one.code === code);
      return method === undefined ? [] : needOf(method);
    };
    expect(of("su")).toEqual(["let staff = dataset(staff)"]);
    expect(of("ex")).toEqual(["let staff = dataset(staff)", "let p1 = staff.histogram(distance)"]);
    expect(of("cf")).toHaveLength(3);
  });

  it("each make a name, so that a name the script makes is not made again", () => {
    for (const method of METHODS) {
      for (const line of needOf(method)) {
        // A line of a graph's arrows stands inside its `dag { }`, which begins with `let`.
        if (/^( {4}|\})/.test(line)) continue;
        expect(line, method.code).toMatch(/^let [A-Za-z_][A-Za-z0-9_]* = /);
      }
    }
  });
});
