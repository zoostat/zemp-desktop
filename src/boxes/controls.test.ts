// The control of each type, and a value read into its control and written back (release 0.1,
// step 14b): what needs no engine. The arguments of the 86 methods' functions, the matching
// of real calls and the values of real lines are in `controls.node.test.ts`.
import { describe, expect, it } from "vitest";
import { readArgument, type Argument, type FunctionRead } from "./arguments";
import { READ_BY_EYE } from "./arguments.cases";
import { LINE, lineSaid } from "./calls.cases";
import { readCalls, type Call, type Shape, type Span } from "./calls";
import { CONTROL_BY_EYE } from "./controls.cases";
import {
  controlNamed,
  controlOf,
  DISTRIBUTIONS,
  familyOf,
  matched,
  shownOf,
  writtenOf,
  type Control,
  type Shown,
} from "./controls";

/** An argument of a type, as the engine would give it. */
const argument = (type: string, name = "x", option = true): Argument =>
  readArgument({ name, option, type, default: null, shared: false, text: "" }, "a test");

describe("the control of an argument", () => {
  it("is the one chosen by eye, for every type the 86 methods' arguments have", () => {
    const byEye = new Map(CONTROL_BY_EYE);
    expect(byEye.size).toBe(CONTROL_BY_EYE.length);
    // The types are those read by eye at step 13b, each once, and no other.
    expect([...byEye.keys()].sort()).toEqual([...READ_BY_EYE].sort());
    for (const [type, control] of CONTROL_BY_EYE) {
      expect([type, controlNamed(controlOf(argument(type)))]).toEqual([type, control]);
    }
    // Each control of the design's table is met, but the two slots of instruments' own kind.
    expect([...new Set(CONTROL_BY_EYE.map(([, control]) => control))].sort()).toEqual([
      "choice",
      "choice or text",
      "choice or whole number",
      "definitions",
      "distribution",
      "fit",
      "fits",
      "formula",
      "frame",
      "graph",
      "instruments",
      "number",
      "terms",
      "text",
      "text with names",
      "tick",
      "ticks",
      "variable",
      "variables",
      "whole number",
    ]);
  });

  it("carries what it is drawn from: its words in the engine's order, and whether a number is whole", () => {
    expect(controlOf(argument("classical | robust | hc2 | hc3"))).toEqual({
      kind: "choice",
      words: ["classical", "robust", "hc2", "hc3"],
    });
    expect(controlOf(argument("binomial"))).toEqual({ kind: "choice", words: ["binomial"] });
    expect(controlOf(argument("Int | sturges | scott | fd"))).toEqual({
      kind: "choiceOr",
      words: ["sturges", "scott", "fd"],
      other: "number",
      whole: true,
    });
    expect(controlOf(argument("auto | Float"))).toEqual({
      kind: "choiceOr",
      words: ["auto"],
      other: "number",
      whole: false,
    });
    expect(controlOf(argument("keep | snake | List<Str>"))).toEqual({
      kind: "choiceOr",
      words: ["keep", "snake"],
      other: "text",
      whole: false,
    });
    // Words beside two types: the field is a text, which the engine checks.
    expect(controlOf(argument("auto | Int | Float"))).toMatchObject({ other: "text" });
    expect(controlOf(argument("List<n | missing | mean>"))).toEqual({
      kind: "ticks",
      words: ["n", "missing", "mean"],
    });
    expect(controlOf(argument("Int"))).toEqual({ kind: "number", whole: true });
    expect(controlOf(argument("Float"))).toEqual({ kind: "number", whole: false });
    expect(controlOf(argument("name = Var"))).toEqual({ kind: "definitions" });
  });

  it("is a fit for a result and for the kinds of fit, with the kinds its type names", () => {
    expect(controlOf(argument("Result"))).toEqual({ kind: "fit", kinds: null });
    expect(controlOf(argument("IvFit"))).toEqual({ kind: "fit", kinds: ["iv"] });
    expect(controlOf(argument("RegFit | GlmFit"))).toEqual({
      kind: "fit",
      kinds: ["linear", "binary"],
    });
    expect(controlOf(argument("RegFit | IvFit | GlmFit"))).toEqual({
      kind: "fit",
      kinds: ["linear", "iv", "binary"],
    });
    // Where several may be given too, one is chosen, and a list is written.
    expect(controlOf(argument("Result | List<Result>"))).toEqual({ kind: "fit", kinds: null });
    // What is cited is a fit, or a bare name in its place.
    expect(controlOf(argument("Result | Var"))).toEqual({ kind: "fit", kinds: null });
    // A list alone is of several, each put in and taken out.
    expect(controlOf(argument("List<Result>"))).toEqual({ kind: "fits" });
    expect(writtenOf({ kind: "fits", names: ["m1", "m2"] })).toBe("[m1, m2]");
    // Beside another type it is no fit alone, and stays a text.
    for (const type of ["Result | List<Var>", "Table | Result | Plot | Record"]) {
      expect(controlOf(argument(type)).kind, type).toBe("text");
    }
    // A fit is written by its name.
    expect(writtenOf({ kind: "fit", name: "m1" })).toBe("m1");
  });

  it("is a text field for a type the table does not name, whatever its shape", () => {
    for (const [type, names] of [
      ["Duration", false],
      ["List<Var>", true],
      ["List<Int | auto>", false],
      ["Mapping<Str, Var>", false],
      ["Fn(Var, ..) -> Float", false],
      ["Vars | Str", true],
      ["Frame | Result", false],
      ["Bool | Int", false],
    ] as const) {
      expect([type, controlOf(argument(type))]).toEqual([type, { kind: "text", names }]);
    }
  });
});

/** A reading of one text, for values that are the whole of it. */
const whole = (
  text: string,
  shape: Shape,
): [ReturnType<typeof readCalls>, Span & { shape: Shape }] => [
  { text, statements: [], calls: [], faults: 0 },
  { from: 0, to: text.length, shape },
];
const name = (text: string): Shape => ({ kind: "name", name: text });
/** A shape whose terms or items are the pieces of the text, each written once in it. */
const at = (text: string, piece: string, minus = false): Span & { minus: boolean } => ({
  from: text.indexOf(piece),
  to: text.indexOf(piece) + piece.length,
  minus,
});

describe("a value read into its control and written back", () => {
  const CHOICE: Control = { kind: "choice", words: ["classical", "robust"] };
  const BINS: Control = {
    kind: "choiceOr",
    words: ["sturges", "fd"],
    other: "number",
    whole: true,
  };
  const NAMES: Control = {
    kind: "choiceOr",
    words: ["keep", "snake"],
    other: "text",
    whole: false,
  };
  const STATS: Control = { kind: "ticks", words: ["n", "mean", "sd"] };

  /** The value shown, and that writing it back gives the text. */
  const shown = (control: Control, text: string, shape: Shape): Shown => {
    const found = shownOf(control, ...whole(text, shape));
    expect(writtenOf(found), text).toBe(text);
    return found;
  };

  it("is shown by its control where the engine's shape of it fits", () => {
    expect(shown({ kind: "tick" }, "true", { kind: "bool", value: true })).toEqual({
      kind: "tick",
      on: true,
    });
    expect(shown({ kind: "tick" }, "false", { kind: "bool", value: false })).toEqual({
      kind: "tick",
      on: false,
    });
    expect(shown(CHOICE, "robust", name("robust"))).toEqual({ kind: "choice", word: "robust" });
    expect(shown(BINS, "fd", name("fd"))).toEqual({ kind: "choiceOr", word: "fd", other: null });
    expect(shown(BINS, "30", { kind: "number" })).toEqual({
      kind: "choiceOr",
      word: null,
      other: "30",
    });
    expect(shown(NAMES, '["a", "b"]', { kind: "list", items: [] })).toMatchObject({
      word: null,
      other: '["a", "b"]',
    });
    const list = "[n, sd]";
    expect(
      shown(STATS, list, {
        kind: "list",
        items: [
          { ...at(list, "n"), shape: name("n") },
          { ...at(list, "sd"), shape: name("sd") },
        ],
      }),
    ).toEqual({ kind: "ticks", words: ["n", "sd"] });
    expect(shown(STATS, "[]", { kind: "list", items: [] })).toEqual({ kind: "ticks", words: [] });
    expect(shown({ kind: "variable" }, "age", name("age"))).toEqual({
      kind: "variable",
      name: "age",
    });
    // A name between backticks is kept with them.
    expect(shown({ kind: "variable" }, "`été`", name("été"))).toEqual({
      kind: "variable",
      name: "`été`",
    });
    expect(shown({ kind: "variables" }, "site", name("site"))).toEqual({
      kind: "variables",
      names: ["site"],
      listed: false,
    });
    const several = "[age, x1..x9]";
    expect(
      shown({ kind: "variables" }, several, {
        kind: "list",
        items: [
          { ...at(several, "age"), shape: name("age") },
          { ...at(several, "x1..x9"), shape: { kind: "other" } },
        ],
      }),
    ).toEqual({ kind: "variables", names: ["age", "x1..x9"], listed: true });
    // One variable written between brackets stays between them.
    const one = "[employee]";
    expect(
      shown({ kind: "variables" }, one, {
        kind: "list",
        items: [{ ...at(one, "employee"), shape: name("employee") }],
      }),
    ).toEqual({ kind: "variables", names: ["employee"], listed: true });
    const formula = "pay ~ tenure + log(age) - 1";
    expect(
      shown({ kind: "formula" }, formula, {
        kind: "formula",
        left: [at(formula, "pay")],
        right: [at(formula, "tenure"), at(formula, "log(age)"), at(formula, "1", true)],
      }),
    ).toEqual({
      kind: "formula",
      outcome: [{ text: "pay", minus: false }],
      terms: [
        { text: "tenure", minus: false },
        { text: "log(age)", minus: false },
        { text: "1", minus: true },
      ],
    });
    const sum = "firm + year";
    expect(
      shown({ kind: "terms" }, sum, { kind: "sum", terms: [at(sum, "firm"), at(sum, "year")] }),
    ).toEqual({
      kind: "terms",
      terms: [
        { text: "firm", minus: false },
        { text: "year", minus: false },
      ],
    });
    expect(shown({ kind: "terms" }, "firm", name("firm"))).toMatchObject({
      terms: [{ text: "firm", minus: false }],
    });
    // Two variables taken together are one term.
    expect(shown({ kind: "terms" }, "industry:year", { kind: "other" })).toMatchObject({
      terms: [{ text: "industry:year", minus: false }],
    });
    const two = "training + hours ~ offer";
    expect(
      shown({ kind: "instruments" }, two, {
        kind: "formula",
        left: [at(two, "training"), at(two, "hours")],
        right: [at(two, "offer")],
      }),
    ).toEqual({
      kind: "instruments",
      instrumented: [
        { text: "training", minus: false },
        { text: "hours", minus: false },
      ],
      instruments: [{ text: "offer", minus: false }],
    });
    expect(shown({ kind: "frame" }, "staff", name("staff"))).toEqual({
      kind: "frame",
      name: "staff",
    });
    expect(shown({ kind: "number", whole: false }, "-2.5", { kind: "number" })).toEqual({
      kind: "number",
      text: "-2.5",
    });
    // A text field shows anything, as it is written.
    for (const shape of [name("age"), { kind: "other" }, { kind: "text" }] as Shape[]) {
      expect(shown({ kind: "text", names: true }, "log(age)", shape)).toEqual({
        kind: "text",
        text: "log(age)",
      });
    }
  });

  it("is kept as it is written where its control cannot show it", () => {
    const kept: [Control, string, Shape][] = [
      [{ kind: "tick" }, "ready", name("ready")],
      [{ kind: "tick" }, "n > 3", { kind: "other" }],
      [CHOICE, "hc3", name("hc3")],
      [CHOICE, '"robust"', { kind: "text" }],
      [BINS, "bins", name("bins")],
      [BINS, "n / 2", { kind: "other" }],
      [STATS, "mean", name("mean")],
      [STATS, "all_stats()", { kind: "other" }],
      [{ kind: "variable" }, "log(age)", { kind: "other" }],
      [{ kind: "variable" }, "[age]", { kind: "list", items: [] }],
      [{ kind: "variables" }, "vars(age, tenure)", { kind: "other" }],
      [{ kind: "formula" }, "f", name("f")],
      [{ kind: "terms" }, "[firm]", { kind: "list", items: [] }],
      [{ kind: "instruments" }, "z", name("z")],
      [{ kind: "frame" }, "staff.head()", { kind: "other" }],
      [{ kind: "number", whole: true }, "n", name("n")],
      [{ kind: "number", whole: true }, "2 * n", { kind: "other" }],
      [{ kind: "definitions" }, "x", name("x")],
    ];
    for (const [control, text, shape] of kept) {
      const found = shownOf(control, ...whole(text, shape));
      expect([control.kind, found]).toEqual([control.kind, { kind: "written", text }]);
      expect(writtenOf(found)).toBe(text);
    }
    // A word among the ticks that is none of theirs.
    const list = "[n, median]";
    expect(
      shownOf(
        STATS,
        ...whole(list, {
          kind: "list",
          items: [
            { ...at(list, "n"), shape: name("n") },
            { ...at(list, "median"), shape: name("median") },
          ],
        }),
      ).kind,
    ).toBe("written");
  });

  it("shows a formula with nothing before its sign, and writes an empty side so that it is Zeff", () => {
    const side = "~ x";
    const sided: Shape = { kind: "formula", left: [], right: [at(side, "x")] };
    const formula = shownOf({ kind: "formula" }, ...whole(side, sided));
    expect(formula).toEqual({ kind: "formula", outcome: [], terms: [{ text: "x", minus: false }] });
    expect(writtenOf(formula)).toBe(side);
    const instruments = shownOf({ kind: "instruments" }, ...whole(side, sided));
    expect(instruments).toMatchObject({ kind: "instruments", instrumented: [] });
    expect(writtenOf(instruments)).toBe(side);
    // Nothing after the sign is not Zeff: the constant alone stands there.
    const pay = [{ text: "pay", minus: false }];
    expect(writtenOf({ kind: "formula", outcome: pay, terms: [] })).toBe("pay ~ 1");
    expect(writtenOf({ kind: "instruments", instrumented: pay, instruments: [] })).toBe("pay ~ 1");
    expect(writtenOf({ kind: "formula", outcome: [], terms: [] })).toBe("~ 1");
  });

  it("is written as a person would write it, where a box writes it anew", () => {
    expect(writtenOf({ kind: "ticks", words: ["n", "mean"] })).toBe("[n, mean]");
    expect(writtenOf({ kind: "variables", names: ["age"], listed: false })).toBe("age");
    expect(writtenOf({ kind: "variables", names: ["age", "tenure"], listed: false })).toBe(
      "[age, tenure]",
    );
    expect(writtenOf({ kind: "variables", names: [], listed: false })).toBe("[]");
    expect(
      writtenOf({
        kind: "formula",
        outcome: [{ text: "pay", minus: false }],
        terms: [
          { text: "tenure", minus: false },
          { text: "1", minus: true },
        ],
      }),
    ).toBe("pay ~ tenure - 1");
    expect(writtenOf({ kind: "terms", terms: [{ text: "1", minus: true }] })).toBe("-1");
    expect(writtenOf({ kind: "choiceOr", word: null, other: null })).toBe("");
  });
});

describe("what a call writes, matched to its function's arguments", () => {
  const REG: FunctionRead = {
    name: "reg",
    on: null,
    asked: "reg",
    usage: "data.reg(formula, fe: Terms, se: classical | robust)",
    form: "method",
    receiver: argument("Frame", "data", false),
    arguments: [
      argument("Formula", "formula", false),
      argument("Terms", "fe"),
      argument("classical | robust", "se"),
    ],
  };
  const reading = readCalls(lineSaid(), LINE);
  const reg = reading.calls[0] as Call;

  it("gives each argument of the function what the call writes for it, or nothing", () => {
    const found = matched(reg, REG);
    expect(
      found.given.map((one) => [
        one.argument.name,
        one.control.kind,
        one.on,
        one.value === null ? null : reading.text.slice(one.value.from, one.value.to),
        one.written?.kind ?? null,
      ]),
    ).toEqual([
      ["data", "frame", true, "staff", null],
      ["formula", "formula", false, "pay ~ tenure", "place"],
      ["fe", "terms", false, null, null],
      ["se", "choice", false, "robust", "option"],
    ]);
    expect([found.definitions, found.further, found.kept]).toEqual([[], [], []]);
    // And each is shown by its control, and written back as it was.
    for (const one of found.given) {
      if (one.value === null) continue;
      const shown = shownOf(one.control, reading, one.value);
      expect(shown.kind).toBe(one.control.kind);
      expect(writtenOf(shown)).toBe(reading.text.slice(one.value.from, one.value.to));
    }
  });

  it("follows the language: by place in the function's order, what the call is made on first", () => {
    const arg = (kind: string, text: string, label: string | null = null): Call["args"][number] =>
      ({
        kind,
        name: label,
        from: 0,
        to: 0,
        value: { from: 0, to: 0 },
        shape: name(text),
      }) as Call["args"][number];
    const call = (receiver: boolean, args: Call["args"]): Call => ({
      ...reg,
      receiver: receiver ? reg.receiver : null,
      args,
    });
    const names = (found: ReturnType<typeof matched>): (string | null)[] =>
      found.given.map((one) => (one.value?.shape.kind === "name" ? one.value.shape.name : null));
    // An option given by its place, as `raw.head(5)` gives `n`.
    expect(names(matched(call(true, [arg("place", "f"), arg("place", "firm")]), REG))).toEqual([
      "staff",
      "f",
      "firm",
      null,
    ]);
    // A method written as a function: what it is made on is its first value.
    expect(names(matched(call(false, [arg("place", "wages"), arg("place", "f")]), REG))).toEqual([
      "wages",
      "f",
      null,
      null,
    ]);
    // An argument given by its name, though the page writes it by its place.
    expect(names(matched(call(true, [arg("option", "f", "formula")]), REG))).toEqual([
      "staff",
      "f",
      null,
      null,
    ]);
    // What fits no argument is kept: a value too many, an option the function has not, one
    // written twice or given by place too, a definition it does not take, what is spread.
    const odd = matched(
      call(true, [
        arg("place", "f"),
        arg("place", "firm"),
        arg("place", "robust"),
        arg("place", "extra"),
        arg("option", "red", "colour"),
        arg("option", "hc3", "se"),
        arg("definition", "y", "x"),
        arg("spread", "more"),
      ]),
      REG,
    );
    expect(names(odd)).toEqual(["staff", "f", "firm", "robust"]);
    expect(odd.kept.map((one) => [one.kind, one.name])).toEqual([
      ["place", null],
      ["option", "colour"],
      ["option", "se"],
      ["definition", "x"],
      ["spread", null],
    ]);
    // A function that takes any number of values, and one that takes definitions.
    const PRINT: FunctionRead = {
      ...REG,
      name: "print",
      form: "function",
      receiver: null,
      arguments: [
        argument("Any", "x", false),
        argument("Str", "sep"),
        argument("Any", "...", false),
      ],
    };
    const printed = matched(
      call(false, [arg("place", "a"), arg("place", "b"), arg("place", "c")]),
      PRINT,
    );
    // Its values by place are `x` and then the further ones: `sep` is given by its name alone.
    expect(names(printed)).toEqual(["a", null]);
    expect(printed.further).toHaveLength(2);
    const parted = matched(
      call(false, [arg("place", "a"), arg("place", "b"), arg("option", "s", "sep")]),
      PRINT,
    );
    expect(names(parted)).toEqual(["a", "s"]);
    expect([parted.further.length, parted.kept.length]).toEqual([1, 0]);
    const ADD: FunctionRead = {
      ...REG,
      name: "add",
      arguments: [argument("Vars", "by"), argument("name = Column | Int", "...", false)],
    };
    const added = matched(call(true, [arg("definition", "y", "x"), arg("option", "g", "by")]), ADD);
    expect(names(added)).toEqual(["staff", "g"]);
    expect(added.definitions.map((one) => one.name)).toEqual(["x"]);
    // A family of functions before the dot is no value.
    const NORMAL: FunctionRead = {
      ...REG,
      name: "dist.normal",
      form: "function",
      receiver: null,
      arguments: [argument("Float", "mean"), argument("Float", "sd")],
    };
    expect(names(matched(call(true, [arg("place", "m")]), NORMAL, true))).toEqual(["m", null]);
    expect(names(matched(call(true, [arg("place", "m")]), NORMAL))).toEqual(["staff", "m"]);
  });
});

describe("a distribution", () => {
  it("is known by its family, as it is written", () => {
    expect(familyOf("dist.t(df: 24)")).toBe("t");
    expect(familyOf(" dist.normal ()")).toBe("normal");
    expect(familyOf("dist.truncated(dist.normal(), lower: 0)")).toBe("truncated");
    for (const other of ["", "normal()", "d", "my.dist.t(1)"]) expect(familyOf(other)).toBe(null);
  });

  it("is offered by sixteen families, each once and named in words", () => {
    expect(DISTRIBUTIONS).toHaveLength(16);
    expect(new Set(DISTRIBUTIONS.map((one) => one.name)).size).toBe(16);
    expect(DISTRIBUTIONS.every((one) => one.title !== "")).toBe(true);
  });
});
