// Which methods a call may be of (release 0.1, step 16a).
import { describe, expect, it } from "vitest";
import type { Call, Reading } from "./calls";
import { METHODS, pagesOf } from "./methods";
import { candidates, lineAndCharacter, writtenOf } from "./which";

/** A reading of one call, with what it is made on where it is made on something. */
function one(
  on: string | null,
  name: string,
  options: string[] = [],
): { reading: Reading; call: Call } {
  const text = on === null ? `${name}()` : `${on}.${name}()`;
  const call = {
    name,
    args: options.map((each) => ({ kind: "option", name: each })),
    receiver: on === null ? null : { from: 0, to: on.length, shape: { kind: "name", name: on } },
  } as Call;
  return { reading: { text, statements: [], calls: [call], faults: 0 }, call };
}

const codes = (on: string | null, name: string, options: string[] = []): string[] => {
  const { reading, call } = one(on, name, options);
  return candidates(reading, call).map(({ method }) => method.code);
};

describe("the name a page's function is written by", () => {
  it("is the page's first word, without its family", () => {
    expect(writtenOf("reg")).toEqual({ name: "reg", family: null });
    expect(writtenOf("summary of a frame")).toEqual({ name: "summary", family: null });
    expect(writtenOf("dist.normal")).toEqual({ name: "normal", family: "dist" });
    for (const method of METHODS) {
      for (const page of pagesOf(method)) {
        expect(writtenOf(page).name, method.code).toMatch(/^[a-z][a-z0-9_]*$/);
      }
    }
  });
});

describe("the methods a call may be of", () => {
  it("are those whose function has its name, in the table's order", () => {
    expect(codes("staff", "summary")).toEqual(["su", "ta", "ft"]);
    expect(codes("staff", "summary", ["by"])).toEqual(["su", "ta", "ft"]);
    expect(codes("m1", "summary")).toEqual(["su", "ta", "ft"]);
    expect(codes("staff", "add")).toEqual(["nv", "wg"]);
    // Of two that share a function, the one the table says is told by an option it writes.
    expect(codes("staff", "add", ["by"])).toEqual(["wg", "nv"]);
    expect(codes("staff", "kruskal_test")).toEqual(["kw"]);
    // A function that is another task of a method's box opens that box.
    expect(codes("staff", "head")).toEqual(["hd"]);
    expect(codes("staff", "tail")).toEqual(["hd"]);
    expect(codes("staff", "drop")).toEqual(["kv"]);
    // A box that is no function's call is found by no call.
    expect(codes(null, "dag")).toEqual([]);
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
