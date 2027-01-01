// A question mark taken out of a text, held to the text (release 0.1, step 16a): what the
// engine program gave is given here by hand; the real one is asked in `opened.node.test.ts`.
import { describe, expect, it } from "vitest";
import { callAround, givenPlace, readAsked, type Asked } from "./asked";
import type { Reading } from "./calls";

/** What the engine program gives for a text it read without its mark, with no call in it. */
const gave = (asked: unknown): unknown => ({
  type: "calls",
  statements: [],
  calls: [],
  faults: 0,
  asked,
});

const TYPED = "let m2 = staff.reg(pay ~ age, se: ?\nm2\n";
const AT = TYPED.indexOf("?");

describe("what the engine took out with a question mark", () => {
  it("is held to the text: the text read is the text given without it, to the letter", () => {
    const said = readAsked(
      gave({
        found: true,
        text: "let m2 = staff.reg(pay ~ age)\nm2\n",
        removed: { from: 28, to: 35 },
        closed: { at: 35, with: ")" },
        argument: "se",
      }),
      TYPED,
      AT,
    );
    expect(said).toMatchObject({
      given: TYPED,
      at: 28,
      removed: { from: 28, to: 35 },
      closed: { at: 35, with: ")" },
      argument: "se",
    });
    expect(said?.reading.text).toBe("let m2 = staff.reg(pay ~ age)\nm2\n");
  });

  it("is none where the engine found no mark of the language there", () => {
    expect(readAsked(gave({ found: false }), 'f("?")\n', 3)).toBeNull();
  });

  it("is refused where it does not fit the text", () => {
    const whole = {
      found: true,
      text: "let m2 = staff.reg(pay ~ age)\nm2\n",
      removed: { from: 28, to: 35 },
      closed: { at: 35, with: ")" },
      argument: "se",
    };
    const ill =
      (change: Record<string, unknown>, at = AT, text = TYPED): (() => unknown) =>
      () =>
        readAsked(gave({ ...whole, ...change }), text, at);
    expect(() => readAsked({ type: "calls" }, TYPED, AT)).toThrow("it says nothing of the mark");
    expect(() => readAsked(gave({ found: "yes" }), TYPED, AT)).toThrow("says nothing of the mark");
    // What was taken out must hold the mark, which must be a mark.
    expect(ill({ removed: { from: 28, to: 34 } })).toThrow("does not hold the mark");
    expect(ill({ removed: { from: 35, to: 36 } })).toThrow("does not hold the mark");
    expect(ill({ removed: null })).toThrow("does not hold the mark");
    expect(ill({}, AT - 1)).toThrow("does not hold the mark");
    // What was added is closing brackets, put after what was taken out.
    expect(ill({ closed: { at: 30, with: ")" } })).toThrow("no closing bracket after the mark");
    expect(ill({ closed: { at: 35, with: ");" } })).toThrow("no closing bracket after the mark");
    expect(ill({ closed: { at: 99, with: ")" } })).toThrow("no closing bracket after the mark");
    expect(ill({ argument: 3 })).toThrow("the option asked about is no name");
    // The text read is the text given, cut and closed as said: not one letter otherwise.
    expect(ill({ text: "let m2 = staff.reg(pay ~ age )\nm2\n" })).toThrow(
      "the text that was read is not the text without the mark",
    );
    expect(ill({ closed: null })).toThrow("is not the text without the mark");
  });
});

describe("a place of the text read, in the text given", () => {
  const asked = (removed: [number, number], closed: [number, string] | null): Asked => ({
    given: "",
    reading: { text: "", statements: [], calls: [], faults: 0 },
    at: removed[0],
    removed: { from: removed[0], to: removed[1] },
    closed: closed === null ? null : { at: closed[0], with: closed[1] },
    argument: null,
  });

  it("is the same before the mark, and moved by what was taken out after it", () => {
    // `f(a, ?) + 1` read as `f(a) + 1`: 3 characters taken out at 3.
    const one = asked([3, 6], null);
    expect([0, 3, 4, 8].map((place) => givenPlace(one, place))).toEqual([0, 3, 7, 11]);
  });

  it("is moved back by what was added, and a place inside it is where it was put", () => {
    // `g(f(a, ?` read as `g(f(a))`: 3 taken out at 5, two brackets put at 8 of the given text.
    const two = asked([5, 8], [8, "))"]);
    expect([0, 5, 6, 7].map((place) => givenPlace(two, place))).toEqual([0, 5, 8, 8]);
    // `f(?, b` + ` // c` read as `f(b) // c`: what stands after the brackets keeps its place.
    const after = asked([2, 5], [6, ")"]);
    expect([2, 3, 4, 5, 9].map((place) => givenPlace(after, place))).toEqual([2, 6, 6, 7, 11]);
  });
});

describe("the call whose brackets hold a place", () => {
  const call = (name: string, open: number, close: number): Reading["calls"][number] =>
    ({ name, open, close }) as Reading["calls"][number];
  // `print(staff.mean(), 2)`
  const reading: Reading = {
    text: "print(staff.mean(), 2)\n",
    statements: [],
    calls: [call("print", 5, 21), call("mean", 16, 17)],
    faults: 0,
  };

  it("is the innermost, and none outside every call's brackets", () => {
    expect(callAround(reading, 17)?.name).toBe("mean");
    expect(callAround(reading, 6)?.name).toBe("print");
    expect(callAround(reading, 19)?.name).toBe("print");
    expect(callAround(reading, 21)?.name).toBe("print");
    // Before the opening bracket and after the closing one.
    expect(callAround(reading, 5)).toBeNull();
    expect(callAround(reading, 22)).toBeNull();
    expect(callAround(reading, 16)?.name).toBe("print");
  });
});
