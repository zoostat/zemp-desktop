// How a new box is placed under a script: what needs no engine (release 0.1, step 14c). The
// lines a box begins with, which are read by the engine, are in `open.node.test.ts`.
import { describe, expect, it } from "vitest";
import { withLine } from "../project/command";
import type { FunctionRead } from "./arguments";
import { ASKING, FAMILIES, placedAt, placedUnder, writtenName } from "./opening";

const named = (name: string): FunctionRead => ({
  name,
  on: null,
  asked: name,
  usage: `${name}()`,
  form: "function",
  receiver: null,
  arguments: [],
});

describe("the name a call writes", () => {
  it("is the function's own, with the family before its dot apart", () => {
    expect(FAMILIES).toEqual(["dist", "power", "spec"]);
    expect(writtenName(named("reg"))).toEqual({ name: "reg", family: null });
    expect(writtenName(named("dist.normal"))).toEqual({ name: "normal", family: "dist" });
    expect(writtenName(named("power.t_test"))).toEqual({ name: "t_test", family: "power" });
    // A dot after a word that names no family is part of the name.
    expect(writtenName(named("model.summary"))).toEqual({ name: "model.summary", family: null });
  });
});

describe("a box's lines under a script", () => {
  const LINES = "let m1 = staff.reg()\nm1";
  const SCRIPTS = [
    "",
    "\n",
    "let staff = dataset(staff)",
    "let staff = dataset(staff)\n",
    "let staff = dataset(staff)\n\n\n",
    "let staff = dataset(staff)\n  \n",
    "// one\n\nlet staff = dataset(staff)\nprint(1)\n",
  ];

  it("stand where the command line writes its own, to the letter", () => {
    for (const script of SCRIPTS) {
      const placed = placedUnder(script, LINES);
      const made = withLine(script, LINES);
      // Where no line stands under them, an empty one is written with them.
      const ends = script.split("\n").length === made.line - 1 ? "\n" : "";
      expect(placed.text, JSON.stringify(script)).toBe(`${made.text}${ends}`);
      expect(placed.line, JSON.stringify(script)).toBe(made.line);
      expect(placed.text.slice(placed.from, placed.to), JSON.stringify(script)).toBe(LINES);
      expect(placed.written, JSON.stringify(script)).toBe(`${LINES}${ends}`);
      // The line they begin on is the one the text before them ends.
      expect(placed.text.slice(0, placed.from).split("\n").length).toBe(placed.line);
      // An empty line stands under them, whatever the script ended with.
      expect(placed.text.slice(placed.to).startsWith("\n"), JSON.stringify(script)).toBe(true);
    }
  });

  it("are what the editor writes under the line before them", () => {
    // The editor writes a line break and what it is given at the end of a line of the script.
    for (const script of SCRIPTS) {
      const placed = placedUnder(script, LINES);
      const lines = script.split("\n");
      const under = lines.slice(0, placed.line - 1).join("\n");
      const rest = script.slice(under.length);
      expect(`${under}\n${placed.written}${rest}`, JSON.stringify(script)).toBe(placed.text);
    }
  });

  it("begin on the second line of a script that holds nothing", () => {
    // The editor writes under a line, and an empty script has one: it stays above the box.
    expect(placedUnder("", "print(1)")).toEqual({
      text: "\nprint(1)\n",
      from: 1,
      to: 9,
      line: 2,
      written: "print(1)\n",
    });
    expect(placedUnder("print(0)\n", "print(1)")).toEqual({
      text: "print(0)\nprint(1)\n",
      from: 9,
      to: 17,
      line: 2,
      written: "print(1)",
    });
  });
});

describe("a line that asks for a box by its code", () => {
  it("is a question mark and the letters of a code so far, alone on its line", () => {
    for (const [line, letters] of [
      ["?", ""],
      ["?s", "s"],
      ["?su", "su"],
      ["  ?lg\t", "lg"],
      ["?SU", "SU"],
    ] as const) {
      expect(ASKING.exec(line)?.[1], line).toBe(letters);
    }
    for (const line of [
      "",
      "su",
      "?sum",
      "? su",
      "x ?su",
      "?su x",
      "// ?su",
      "?s1",
      "??",
      "?su\n",
    ]) {
      expect(ASKING.test(line), line).toBe(false);
    }
  });
});

describe("lines written in place of a line of a script", () => {
  const LINES = "let m1 = staff.reg()\nm1";

  it("stand where the line stood, and what is written is said by its places", () => {
    const script = "let staff = dataset(staff)\n  ?lg\nprint(1)\n";
    expect(placedAt(script, 2, LINES)).toEqual({
      text: `let staff = dataset(staff)\n${LINES}\n\nprint(1)\n`,
      from: 27,
      to: 27 + LINES.length,
      line: 2,
      // A line is written under them, for the cursor: the next line holds something.
      written: `${LINES}\n`,
      replaces: { from: 27, to: 32 },
      above: "let staff = dataset(staff)\n\nprint(1)\n",
    });
  });

  it("are given no second empty line where one stands under them", () => {
    const placed = placedAt("?lg\n\nprint(1)\n", 1, LINES);
    expect(placed.written).toBe(LINES);
    expect(placed.text).toBe(`${LINES}\n\nprint(1)\n`);
    expect(placed.replaces).toEqual({ from: 0, to: 3 });
    // The last line of the script, with a line break after it and without.
    expect(placedAt("print(0)\n?lg\n", 2, LINES).text).toBe(`print(0)\n${LINES}\n`);
    expect(placedAt("print(0)\n?lg", 2, LINES).text).toBe(`print(0)\n${LINES}\n`);
    expect(placedAt("print(0)\n?lg", 2, LINES).written).toBe(`${LINES}\n`);
  });

  it("are refused on a line the script has not", () => {
    expect(() => placedAt("?lg\n", 3, LINES)).toThrow("the script has no line 3");
    expect(() => placedAt("?lg\n", 0, LINES)).toThrow("the script has no line 0");
  });
});
