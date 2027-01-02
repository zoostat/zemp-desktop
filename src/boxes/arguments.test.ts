// The reading of a function's arguments from its help page as data (`arguments.ts`): the
// rule that tells words from the names of types, held to a list read by eye and to each of
// its cases; and a page read, with what is refused.
import { describe, expect, it } from "vitest";
import {
  DEFINITIONS,
  LISTS_OF_WORDS,
  NO_WORDS,
  READ_BY_EYE,
  WORDS_BESIDE,
  WORDS_ONLY,
} from "./arguments.cases";
import {
  FORMAT,
  readArgument,
  readFunction,
  readRecord,
  readType,
  Unread,
  usageOf,
  usagePieces,
  writtenType,
  type ArgumentData,
} from "./arguments";

const argument = (type: string, more: Partial<ArgumentData> = {}): ArgumentData => ({
  name: "x",
  option: true,
  type,
  default: null,
  shared: false,
  text: "What it is.",
  ...more,
});

const read = (type: string) => readArgument(argument(type), "f");

describe("the words an argument allows are told from the names of types", () => {
  it("as the list read by eye has each type of the 86 methods' functions", () => {
    expect(new Set(READ_BY_EYE).size).toBe(READ_BY_EYE.length);
    expect(READ_BY_EYE).toHaveLength(84);
    for (const type of NO_WORDS) {
      const one = read(type);
      expect([type, one.words, one.wordsOnly, one.listWords, one.type.definition]).toEqual([
        type,
        [],
        false,
        [],
        false,
      ]);
    }
    for (const type of DEFINITIONS) {
      const one = read(type);
      expect([type, one.words, one.wordsOnly, one.listWords, one.type.definition]).toEqual([
        type,
        [],
        false,
        [],
        true,
      ]);
    }
    for (const [type, words] of WORDS_ONLY) {
      const one = read(type);
      expect([type, one.words, one.wordsOnly, one.listWords, one.type.definition]).toEqual([
        type,
        words,
        true,
        [],
        false,
      ]);
    }
    for (const [type, words] of WORDS_BESIDE) {
      const one = read(type);
      expect([type, one.words, one.wordsOnly, one.listWords, one.type.definition]).toEqual([
        type,
        words,
        false,
        [],
        false,
      ]);
    }
    for (const [type, words] of LISTS_OF_WORDS) {
      const one = read(type);
      expect([type, one.words, one.wordsOnly, one.listWords, one.type.definition]).toEqual([
        type,
        [],
        false,
        words,
        false,
      ]);
    }
  });

  it("and a type read is written back to the letter, so nothing of it was passed over", () => {
    for (const type of READ_BY_EYE) expect(writtenType(readType(type))).toBe(type);
  });

  it("case by case, as the rule is recorded", () => {
    // 1. One letter, figures and underscores.
    expect(read("d | g").words).toEqual(["d", "g"]);
    expect(read("classical | robust | hc2 | hc3").words).toEqual([
      "classical",
      "robust",
      "hc2",
      "hc3",
    ]);
    expect(read("x | y | both").words).toEqual(["x", "y", "both"]);
    // 2. A word spelt as a function, a value or a type's meaning is a word all the same.
    expect(read("all | fitted | qq | scale_location | histogram | binned").words).toContain(
      "histogram",
    );
    expect(read("linear | log | sqrt | date").words).toEqual(["linear", "log", "sqrt", "date"]);
    expect(read("right | top | bottom | none | direct").words).toContain("none");
    // 3. Words beside a type, on either side of it.
    expect(read("Int | sturges | scott | fd")).toMatchObject({
      words: ["sturges", "scott", "fd"],
      wordsOnly: false,
    });
    expect(read("List | viridis | okabe_ito").words).toEqual(["viridis", "okabe_ito"]);
    expect(read("Int | sturges | scott | fd").type.alternatives[0]).toEqual({
      kind: "type",
      name: "Int",
      of: [],
    });
    // 4. Words inside a type's brackets are its members' words, not the argument's.
    expect(read("List<n | missing | mean>")).toMatchObject({
      words: [],
      wordsOnly: false,
      listWords: ["n", "missing", "mean"],
    });
    expect(read("keep | snake | List<Str>").listWords).toEqual([]);
    // 5. A definition: `name` is the form, and no word.
    expect(read("name = Var")).toMatchObject({ words: [], type: { definition: true } });
    expect(read("name = Term<Float>").type.alternatives).toEqual([
      { kind: "type", name: "Term", of: [[{ kind: "type", name: "Float", of: [] }]] },
    ]);
    // 6. A comma parts the parameters of a type.
    expect(read("Str | Mapping<Int, Str>").type.alternatives[1]).toEqual({
      kind: "type",
      name: "Mapping",
      of: [[{ kind: "type", name: "Int", of: [] }], [{ kind: "type", name: "Str", of: [] }]],
    });
    // 7. A function, of what it takes and what it gives; `..` for any number more.
    const any = { kind: "type", name: "Any", of: [] };
    const record = { kind: "type", name: "Record", of: [] };
    expect(read("Fn(Any, Any) -> Any").type.alternatives).toEqual([
      { kind: "function", takes: [[any], [any]], gives: any },
    ]);
    expect(read("Fn(Record, ..) -> Record").type.alternatives).toEqual([
      { kind: "function", takes: [[record], "more"], gives: record },
    ]);
    expect(read("Fn(Record, ..) -> Record").words).toEqual([]);
    for (const type of ["Fn(Any, Any) -> Any", "Fn(Record, ..) -> Record", "Fn() -> Bool"]) {
      expect(writtenType(readType(type))).toBe(type);
    }
    // 8. A default is kept as the engine writes it, whatever it is, and is no part of the type.
    for (const given of ["fd", "0.95", "true", "NA", '" "', "-Inf", "Str", null]) {
      const one = readArgument(argument("Int | sturges | scott | fd", { default: given }), "f");
      expect(one.default).toBe(given);
      expect(one.words).toEqual(["sturges", "scott", "fd"]);
    }
  });

  it("and a type written otherwise is refused, not guessed at", () => {
    for (const type of [
      "",
      "classical|robust",
      "classical |robust",
      "Var |",
      "| Var",
      "Var | ",
      "List<Str",
      "List<>",
      "List<Str>>",
      "Mapping<Int,Str>",
      "fn(Any) -> Any",
      "Fn(Any)",
      "Fn(Any) ->",
      "Fn(Any -> Any",
      "3 | 4",
      "_word",
      "Hc2_x",
      "name = ",
      "name =Var",
      "a b",
      "Var | Vars ",
      " Var",
      "..",
    ]) {
      expect(() => readType(type), type).toThrow(Unread);
    }
    expect(() => readType("List<Str")).toThrow(
      "the type `List<Str` is not written as the types this app reads: it was read as far as its character 9",
    );
  });
});

/** A record as the engine gives one for a function, with the page's other parts left out. */
const record = (page: Record<string, unknown>, more: Record<string, unknown> = {}): unknown => ({
  type: "help",
  format: FORMAT,
  name: "asked",
  kind: "function",
  page: { on: null, summary: "", package: "data", since: "0.2.0", ...page },
  notes: [],
  text: "",
  ...more,
});

const REG = record({
  name: "reg",
  usage:
    "data.reg(formula, fe: Terms, se: classical | robust | hc2 | hc3, weight_type: frequency | analytic | sampling = sampling, level: Float = 0.95)",
  arguments: [
    argument("Frame", { name: "data", option: false, text: "The frame." }),
    argument("Formula", { name: "formula", option: false }),
    argument("Terms", { name: "fe", shared: true }),
    argument("classical | robust | hc2 | hc3", { name: "se", shared: true }),
    argument("frequency | analytic | sampling", { name: "weight_type", default: "sampling" }),
    argument("Float", { name: "level", default: "0.95" }),
  ],
});

describe("a function's page is read for a box", () => {
  it("a method: what it is called on, and each argument with what a box needs of it", () => {
    const reg = readFunction(REG);
    expect(reg).toMatchObject({ name: "reg", on: null, asked: "reg", form: "method" });
    expect(reg.receiver).toMatchObject({ name: "data", typeText: "Frame", named: false });
    expect(
      reg.arguments.map((one) => [one.name, one.named, one.words, one.default, one.shared]),
    ).toEqual([
      ["formula", false, [], null, false],
      ["fe", true, [], null, true],
      ["se", true, ["classical", "robust", "hc2", "hc3"], null, true],
      ["weight_type", true, ["frequency", "analytic", "sampling"], "sampling", false],
      ["level", true, [], "0.95", false],
    ]);
    expect(reg.arguments.map((one) => one.text)[0]).toBe("What it is.");
    expect(reg.arguments.every((one) => !one.further)).toBe(true);
    // The usage holds these arguments and nothing else.
    expect(usagePieces(reg).sort()).toEqual(usageOf(reg).sort());
  });

  it("the other ways a call is written: before its values, a bare name, a block", () => {
    const frame = readFunction(
      record({
        name: "frame",
        usage: "frame(name = List | Column, ...)",
        arguments: [argument("name = List | Column", { name: "...", option: false })],
      }),
    );
    expect(frame).toMatchObject({ form: "function", receiver: null });
    expect(frame.arguments).toHaveLength(1);
    expect(frame.arguments[0]).toMatchObject({ name: "...", further: true, named: false });
    expect(usageOf(frame)).toEqual(["name = List | Column", "..."]);
    expect(usagePieces(frame)).toEqual(["name = List | Column", "..."]);

    const print = readFunction(
      record({
        name: "print",
        usage: 'print(x, ..., sep: Str = " ")',
        arguments: [
          argument("Any", { name: "x", option: false }),
          argument("Str", { name: "sep", default: '" "' }),
          argument("Any", { name: "...", option: false }),
        ],
      }),
    );
    expect(usagePieces(print)).toEqual(["x", "...", 'sep: Str = " "']);
    expect(usagePieces(print).sort()).toEqual(usageOf(print).sort());

    const pi = readFunction(record({ name: "PI", usage: "PI", arguments: [] }));
    expect(pi).toMatchObject({ form: "constant", receiver: null, arguments: [] });
    const dag = readFunction(record({ name: "dag", usage: "dag { a -> b -> c }", arguments: [] }));
    expect(dag).toMatchObject({ form: "block", receiver: null, arguments: [] });
    expect([usagePieces(pi), usagePieces(dag)]).toEqual([[], []]);
  });

  it("a function that shares its name is asked by what it is called on", () => {
    const histogram = readFunction(
      record({
        name: "histogram",
        on: "of a frame",
        usage: "data.histogram(var, by: Var | Vars)",
        arguments: [
          argument("Frame", { name: "data", option: false }),
          argument("Var | Expr", { name: "var", option: false }),
          argument("Var | Vars", { name: "by" }),
        ],
      }),
    );
    expect(histogram).toMatchObject({ asked: "histogram of a frame", on: "of a frame" });
  });

  it("the pieces of a usage are parted at no comma inside brackets or quotation marks", () => {
    const one = readFunction(
      record({
        name: "fold",
        usage:
          'xs.fold(fn: Fn(Any, Any) -> Any, labels: Str | Mapping<Int, Str>, sep: Str = ", ", init)',
        arguments: [
          argument("List", { name: "xs", option: false }),
          argument("Fn(Any, Any) -> Any", { name: "fn" }),
          argument("Str | Mapping<Int, Str>", { name: "labels" }),
          argument("Str", { name: "sep", default: '", "' }),
          argument("Any", { name: "init", option: false }),
        ],
      }),
    );
    expect(usagePieces(one)).toEqual([
      "fn: Fn(Any, Any) -> Any",
      "labels: Str | Mapping<Int, Str>",
      'sep: Str = ", "',
      "init",
    ]);
    expect(usagePieces(one)).toEqual(usageOf(one));
  });

  it("what is no page of one function, or is given otherwise than the format says, is refused", () => {
    const refused = (given: unknown): string => {
      try {
        readFunction(given);
      } catch (why) {
        expect(why).toBeInstanceOf(Unread);
        return (why as Error).message;
      }
      return "read";
    };
    expect(refused(null)).toBe("what the engine gave is no record of its help");
    expect(refused({ type: "error", message: "no" })).toBe(
      "what the engine gave is no record of its help",
    );
    expect(refused(record({}, { format: 2 }))).toBe(
      "the engine gives its help in format 2, and this app reads format 1",
    );
    expect(refused(record({}, { kind: "functions", name: "histogram" }))).toBe(
      "`histogram` is not the page of one function: the engine gives a page of the kind functions",
    );
    expect(refused(record({}, { kind: "notice", name: "duration", page: null }))).toBe(
      "`duration` is not the page of one function: the engine gives a page of the kind notice",
    );
    expect(refused(record({ name: "reg" }))).toBe(
      "the page of `asked` is not given as a function's page is",
    );
    expect(refused(record({ name: "reg", usage: "reg formula", arguments: [] }))).toBe(
      "the usage of `asked` is not written as a call is: `reg formula`",
    );
    // A method whose usage names another value than its first argument.
    expect(
      refused(
        record({
          name: "reg",
          usage: "data.reg()",
          arguments: [argument("Frame", { name: "frame", option: false })],
        }),
      ),
    ).toBe("the usage of `asked` is not written as a call is: `data.reg()`");
    const broken = { name: "level", option: "yes", type: "Float" };
    expect(refused(record({ name: "reg", usage: "reg(level)", arguments: [broken] }))).toBe(
      'an argument of `asked` is not given as an argument is: {"name":"level","option":"yes","type":"Float"}',
    );
    expect(
      refused(record({ name: "reg", usage: "reg(se: a|b)", arguments: [argument("a|b")] })),
    ).toBe(
      "the type `a|b` is not written as the types this app reads: it was read as far as its character 2",
    );
    // A record of the format is read whatever else it holds: a new member may join a format.
    expect(readRecord(record({}, { joined: "later" })).kind).toBe("function");
    expect(
      readFunction(record({ name: "PI", usage: "PI", arguments: [], joined: "later" })).form,
    ).toBe("constant");
  });
});
