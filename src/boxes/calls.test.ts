// A line read into its calls and changed in one place (release 0.1, step 14a): what needs no
// engine. The reading of one line is the engine's, kept (`calls.cases.ts`); the changes on
// lines written several ways, each read by the engine again, are in `calls.node.test.ts`.
import { describe, expect, it } from "vitest";
import { LINE, lineSaid, REG } from "./calls.cases";
import {
  argumentPut,
  argumentTaken,
  callOf,
  changed,
  Misread,
  optionOf,
  optionSet,
  optionTaken,
  readCalls,
  valueSet,
  writtenAt,
  type Call,
  type Reading,
} from "./calls";

const read = (): { reading: Reading; reg: Call } => {
  const reading = readCalls(lineSaid(), LINE);
  return { reading, reg: reading.calls[0] as Call };
};

describe("a reading that fits its text", () => {
  it("is given with each place of it, and the two brackets of each call", () => {
    const { reading, reg } = read();
    expect(reading.text).toBe(LINE);
    expect(reading.faults).toBe(0);
    const [statement] = reading.statements;
    expect(statement?.binds?.name).toBe("m");
    expect(writtenAt(reading, statement?.binds ?? { from: 0, to: 0 })).toBe("m");
    expect(writtenAt(reading, statement?.value ?? { from: 0, to: 0 })).toBe(
      "staff.reg(pay ~ tenure, se: robust)",
    );
    expect(reg.name).toBe("reg");
    expect(writtenAt(reading, reg.receiver ?? { from: 0, to: 0 })).toBe("staff");
    expect([LINE[reg.open], LINE[reg.close]]).toEqual(["(", ")"]);
    expect(reg.args.map((arg) => [arg.kind, arg.name, writtenAt(reading, arg)])).toEqual([
      ["place", null, "pay ~ tenure"],
      ["option", "se", "se: robust"],
    ]);
    expect(reg.args.map((arg) => writtenAt(reading, arg.value))).toEqual([
      "pay ~ tenure",
      "robust",
    ]);
    // What each value is written as, by the engine's parser.
    expect(reg.receiver?.shape).toEqual({ kind: "name", name: "staff" });
    expect(reg.args[1]?.shape).toEqual({ kind: "name", name: "robust" });
    const formula = reg.args[0]?.shape;
    if (formula?.kind !== "formula") throw new Error("the first argument is no formula");
    expect(formula.left.map((term) => [writtenAt(reading, term), term.minus])).toEqual([
      ["pay", false],
    ]);
    expect(formula.right.map((term) => [writtenAt(reading, term), term.minus])).toEqual([
      ["tenure", false],
    ]);
    // The statement is the call of `reg`, and its option is found by its name.
    expect(callOf(reading, 0)).toBe(reg);
    expect(callOf(reading, 1)).toBe(null);
    expect(optionOf(reg, "se")).toBe(reg.args[1]);
    expect(optionOf(reg, "level")).toBe(undefined);
    expect(optionOf(reg, "pay")).toBe(undefined);
  });

  it("is refused where a part of it does not fit the text, with what did not fit", () => {
    type Said = ReturnType<typeof lineSaid> & {
      statements: Record<string, unknown>[];
      calls: (Record<string, unknown> & { args: Record<string, unknown>[] })[];
    };
    const spoiled: [string, (said: Said) => void, string][] = [
      ["another message", (said) => (said.type = "helpData"), "no reading of the calls"],
      ["a count of faults below nought", (said) => (said.faults = -1), "no reading of the calls"],
      ["no list of calls", (said) => (said.calls = null as never), "no reading of the calls"],
      [
        "a statement past the end of the text",
        (said) => (said.statements[0]!.to = LINE.length + 1),
        "statement 1 lies from 0 to 45",
      ],
      [
        "a statement that ends before it begins",
        (said) => (said.statements[0]!.from = 44),
        "statement 1 lies from 44 to 43",
      ],
      [
        "a name that is not written where it is said to be",
        (said) => ((said.statements[0]!.binds as Record<string, unknown>).name = "fit"),
        "does not write the name `fit` there",
      ],
      [
        "a value that begins inside the name",
        (said) => ((said.statements[0]!.value as Record<string, unknown>).from = 4),
        "begins before its name ends",
      ],
      [
        "a call in a statement there is not",
        (said) => (said.calls[0]!.statement = 3),
        "stands in a statement there is not",
      ],
      [
        "a call outside its statement",
        (said) => {
          said.statements[0]!.to = 20;
          (said.statements[0]!.value as Record<string, unknown>).to = 20;
        },
        "the call of `reg` (call 1) lies from 8 to 43",
      ],
      [
        "a name written elsewhere",
        (said) => (said.calls[0]!.name = "glm"),
        "does not write its name there, but `reg`",
      ],
      [
        "what it is made on after its name",
        (said) => ((said.calls[0]!.receiver as Record<string, unknown>).to = 18),
        "does not stand before its name",
      ],
      [
        "a function that does not begin with its name",
        (said) => (said.calls[0]!.receiver = null),
        "does not begin with its name",
      ],
      [
        "no bracket at its end",
        (said) => (said.calls[0]!.to = 42),
        "does not hold its arguments between two brackets",
      ],
      [
        "an argument that does not end with its value",
        (said) => (said.calls[0]!.args[1]!.valueTo = 41),
        "does not end with its value",
      ],
      [
        "two arguments with no comma between them",
        (said) => {
          said.calls[0]!.args[0]!.to = 21;
          said.calls[0]!.args[0]!.valueTo = 21;
          said.calls[0]!.args[1]!.from = 22;
          said.calls[0]!.args[1]!.valueFrom = 22;
          said.calls[0]!.args[1]!.kind = "place";
          said.calls[0]!.args[1]!.name = null;
          said.calls[0]!.args[0]!.shape = { kind: "other" };
          said.calls[0]!.args[1]!.shape = { kind: "other" };
        },
        "is not set apart from what stands before it by one comma",
      ],
      [
        "an argument that begins before the one before it ends",
        (said) => (said.calls[0]!.args[1]!.from = 20),
        "is not set apart",
      ],
      [
        "an option under another name",
        (said) => (said.calls[0]!.args[1]!.name = "level"),
        "is not written `level: value`",
      ],
      [
        "a definition written with a colon",
        (said) => (said.calls[0]!.args[1]!.kind = "definition"),
        "is not written `se = value`",
      ],
      [
        "a name given to an argument written by its place",
        (said) => (said.calls[0]!.args[0]!.name = "formula"),
        "is not given by its place",
      ],
      [
        "what is spread without its two dots",
        (said) => (said.calls[0]!.args[0]!.kind = "spread"),
        "is not written after two dots",
      ],
      [
        "a kind of argument this app does not know",
        (said) => (said.calls[0]!.args[1]!.kind = "keyword"),
        "is of no kind this app knows",
      ],
      [
        "a value under another name than is written",
        (said) => (said.calls[0]!.args[1]!.shape = { kind: "name", name: "hc3" }),
        "the value of argument 2 of the call of `reg` (call 1) is not the name `hc3`",
      ],
      [
        "a name said of what is no name",
        (said) => (said.calls[0]!.args[0]!.shape = { kind: "name", name: "pay" }),
        "is not the name `pay`",
      ],
      [
        "true said of what is not written so",
        (said) => (said.calls[0]!.args[1]!.shape = { kind: "bool", value: true }),
        "is not written `true`",
      ],
      [
        "a list where no brackets are",
        (said) => (said.calls[0]!.args[1]!.shape = { kind: "list", items: [] }),
        "is no list between two brackets",
      ],
      [
        "a term outside its formula",
        (said) =>
          ((
            said.calls[0]!.args[0]!.shape as { right: { from: number; to: number }[] }
          ).right[0]!.to = 31),
        "a term of the value of argument 1 of the call of `reg` (call 1) lies from 24 to 31",
      ],
      [
        "two terms in the wrong order",
        (said) => {
          const formula = said.calls[0]!.args[0]!.shape as { left: unknown[]; right: unknown[] };
          [formula.left, formula.right] = [formula.right, formula.left];
        },
        "a term of the value of argument 1",
      ],
      [
        "a formula with nothing after its sign",
        (said) => ((said.calls[0]!.args[0]!.shape as { right: unknown[] }).right = []),
        "is a formula with nothing after its sign",
      ],
      [
        "a sum with no list of terms",
        (said) => (said.calls[0]!.args[0]!.shape = { kind: "sum" }),
        "has no list of terms",
      ],
      [
        "a shape this app does not know",
        (said) => (said.calls[0]!.args[0]!.shape = { kind: "record" }),
        "is of a shape this app does not know (record)",
      ],
      [
        "no shape",
        (said) => delete said.calls[0]!.args[1]!.shape,
        "the value of argument 2 of the call of `reg` (call 1) is of no shape",
      ],
      [
        "what the call is made on under another name",
        (said) =>
          ((said.calls[0]!.receiver as Record<string, unknown>).shape = {
            kind: "name",
            name: "crew",
          }),
        "what the call of `reg` (call 1) is made on is not the name `crew`",
      ],
      [
        "an argument left out of the list",
        (said) => said.calls[0]!.args.pop(),
        "does not end with its last argument and a bracket",
      ],
    ];
    for (const [what, spoil, said] of spoiled) {
      const given = lineSaid() as Said;
      spoil(given);
      let thrown: unknown = null;
      try {
        readCalls(given, LINE);
      } catch (why) {
        thrown = why;
      }
      expect(thrown, what).toBeInstanceOf(Misread);
      expect((thrown as Misread).message, what).toContain(said);
    }
    // And the reading of another text is not this text's.
    expect(() => readCalls(lineSaid(), LINE.replace("staff", "crew"))).toThrow(Misread);
    expect(() => readCalls(lineSaid(), "")).toThrow(Misread);
    expect(() => readCalls(null, LINE)).toThrow("no reading of the calls");
  });
});

describe("a text with stretches of it written anew", () => {
  it("is changed at each stretch, in whatever order they are given", () => {
    const cuts = [
      { from: 6, to: 11, put: "there" },
      { from: 0, to: 5, put: "HELLO" },
      { from: 11, to: 11, put: "!" },
    ];
    expect(changed("hello world", cuts)).toBe("HELLO there!");
    expect(changed("hello world", [...cuts].reverse())).toBe("HELLO there!");
    expect(changed("hello", [])).toBe("hello");
    // Two things put in at one place stand in the order given.
    expect(
      changed("ab", [
        { from: 1, to: 1, put: "1" },
        { from: 1, to: 1, put: "2" },
      ]),
    ).toBe("a12b");
  });

  it("is refused where two stretches meet or one lies outside", () => {
    for (const cuts of [
      [
        { from: 0, to: 3, put: "" },
        { from: 2, to: 4, put: "" },
      ],
      [{ from: 3, to: 9, put: "" }],
      [{ from: 3, to: 2, put: "" }],
    ]) {
      expect(() => changed("hello", cuts)).toThrow("two changes of a line meet");
    }
  });
});

describe("one argument of a call changed", () => {
  it("leaves every other character of the line as it was written", () => {
    const { reading, reg } = read();
    // Its own value written again is the line.
    expect(valueSet(reading, reg, 0, "pay ~ tenure")).toBe(LINE);
    expect(optionSet(reading, reg, "se", "robust", REG)).toBe(LINE);
    expect(optionTaken(reading, reg, "level")).toBe(LINE);
    // An option the line has is changed in place.
    expect(optionSet(reading, reg, "se", "hc3", REG)).toBe(
      "let m = staff.reg(pay ~ tenure, se: hc3)\n",
    );
    expect(valueSet(reading, reg, 0, "log(pay) ~ tenure + age")).toBe(
      "let m = staff.reg(log(pay) ~ tenure + age, se: robust)\n",
    );
    // One it lacks is put where the order of the function's arguments puts it.
    expect(optionSet(reading, reg, "level", "0.9", REG)).toBe(
      "let m = staff.reg(pay ~ tenure, se: robust, level: 0.9)\n",
    );
    expect(optionSet(reading, reg, "fe", "firm", REG)).toBe(
      "let m = staff.reg(pay ~ tenure, fe: firm, se: robust)\n",
    );
    // One set back to its default is taken out with its comma.
    expect(optionTaken(reading, reg, "se")).toBe("let m = staff.reg(pay ~ tenure)\n");
    expect(argumentTaken(reading, reg, 0)).toBe("let m = staff.reg(se: robust)\n");
    expect(argumentPut(reading, reg, 0, "..shared")).toBe(
      "let m = staff.reg(..shared, pay ~ tenure, se: robust)\n",
    );
    expect(argumentPut(reading, reg, 2, "level: 0.9")).toBe(
      "let m = staff.reg(pay ~ tenure, se: robust, level: 0.9)\n",
    );
  });

  it("is refused where it cannot be made, and never guessed at", () => {
    const { reading, reg } = read();
    expect(() => valueSet(reading, reg, 2, "1")).toThrow("`reg` has no argument 3 written");
    expect(() => argumentTaken(reading, reg, 2)).toThrow("`reg` has no argument 3 written");
    for (const before of [-1, 3, 0.5]) {
      expect(() => argumentPut(reading, reg, before, "level: 0.9")).toThrow(
        `\`reg\` has no place ${before + 1} for an argument`,
      );
    }
    for (const nothing of ["", "  ", "\n"]) {
      expect(() => valueSet(reading, reg, 0, nothing)).toThrow("with nothing in it");
      expect(() => argumentPut(reading, reg, 0, nothing)).toThrow("with nothing in it");
      expect(() => optionSet(reading, reg, "level", nothing, REG)).toThrow("with nothing in it");
      expect(() => optionSet(reading, reg, "se", nothing, REG)).toThrow("with nothing in it");
    }
    // An option the function does not have, and an argument it takes by its place alone.
    expect(() => optionSet(reading, reg, "colour", "red", REG)).toThrow(
      "`reg` has no option `colour`",
    );
    expect(() => optionSet(reading, reg, "formula", "pay ~ age", REG)).toThrow(
      "`reg` has no option `formula`",
    );
    // A call of another reading, though it be written the same.
    const other = read();
    for (const change of [
      () => valueSet(reading, other.reg, 0, "1"),
      () => argumentPut(reading, other.reg, 0, "1"),
      () => argumentTaken(reading, other.reg, 0),
      () => optionSet(reading, other.reg, "se", "hc3", REG),
      () => optionTaken(reading, other.reg, "se"),
    ]) {
      expect(change).toThrow("a call that is not of the reading given with it");
    }
  });
});
