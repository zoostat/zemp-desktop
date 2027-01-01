// Which methods a call may be of (release 0.1, step 16a).
import { describe, expect, it } from "vitest";
import type { Call, Reading } from "./calls";
import { METHODS, methodOf, type Method } from "./methods";
import { candidates, lineAndCharacter, writtenOf } from "./which";

const code = (one: string): Method => {
  const found = methodOf(one);
  if (found === null) throw new Error(`no method ${one}`);
  return found;
};

/** A reading of one call, with what it is made on where it is made on something. */
function one(on: string | null, name: string): { reading: Reading; call: Call } {
  const text = on === null ? `${name}()` : `${on}.${name}()`;
  const call = {
    name,
    receiver: on === null ? null : { from: 0, to: on.length, shape: { kind: "name", name: on } },
  } as Call;
  return { reading: { text, statements: [], calls: [call], faults: 0 }, call };
}

const codes = (on: string | null, name: string): string[] => {
  const { reading, call } = one(on, name);
  return candidates(reading, call).map((method) => method.code);
};

describe("the name a method's function is written by", () => {
  it("is the first word of its page, and none for a box that is no function's call", () => {
    expect(writtenOf(code("lg"))).toEqual({ name: "reg", family: null });
    expect(writtenOf(code("su"))).toEqual({ name: "summary", family: null });
    expect(writtenOf(code("ft"))).toEqual({ name: "summary", family: null });
    expect(writtenOf(code("df"))).toEqual({ name: "plot", family: null });
    expect(writtenOf(code("pp"))).toBeNull();
    expect(writtenOf(code("fn"))).toBeNull();
    // Every method but the boxes that are no function's call has one, of one word.
    const without = METHODS.filter((method) => writtenOf(method) === null).map((m) => m.code);
    expect(without).toEqual(["da", "pp", "fn"]);
    expect(without).toEqual(
      METHODS.filter((m) => m.page === null || m.special !== undefined).map((m) => m.code),
    );
    for (const method of METHODS) {
      const written = writtenOf(method);
      if (written !== null) expect(written.name, method.code).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });
});

describe("the methods a call may be of", () => {
  it("are those whose function has its name, in the table's order", () => {
    expect(codes("staff", "summary")).toEqual(["su", "ta", "ft"]);
    expect(codes("m1", "summary")).toEqual(["su", "ta", "ft"]);
    expect(codes("staff", "add")).toEqual(["nv", "wg", "ld", "dt"]);
    expect(codes("staff", "kruskal_test")).toEqual(["kw"]);
    expect(codes(null, "report")).toEqual(["rt"]);
    expect(codes("staff", "no_such_function")).toEqual([]);
    // A family's word before the dot names no value: such a call is of no method here.
    expect(codes("dist", "summary")).toEqual([]);
  });
});

describe("a place as the language server counts it", () => {
  it("is its line and its place in the line, from nought", () => {
    const text = "let a = 1\nstaff.summary()\n";
    expect(lineAndCharacter(text, 0)).toEqual({ line: 0, character: 0 });
    expect(lineAndCharacter(text, 9)).toEqual({ line: 0, character: 9 });
    expect(lineAndCharacter(text, 10)).toEqual({ line: 1, character: 0 });
    expect(lineAndCharacter(text, 24)).toEqual({ line: 1, character: 14 });
  });
});
