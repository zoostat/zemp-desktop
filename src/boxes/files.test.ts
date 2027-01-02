// What the boxes of Files brought that needs no engine (release 0.1, step 17): a text typed
// without its quotation marks, and the name a result takes after the file or the dataset it
// is of. The boxes themselves are in `files.node.test.ts`, on the real engine.
import { describe, expect, it } from "vitest";
import { readType, type Argument } from "./arguments";
import { typedAs } from "./controls";
import { methodOf, needOf } from "./methods";
import { nameAfter } from "./opening";

const of = (type: string): Argument => ({
  name: "x",
  named: true,
  shared: false,
  further: false,
  default: null,
  text: "",
  typeText: type,
  type: readType(type),
  words: [],
  wordsOnly: false,
  listWords: [],
});

describe("what is typed into a field, as Zeff writes it", () => {
  const text = (typed: string, held: string | null = null): string =>
    typedAs(of("Str"), held, typed);

  it("has quotation marks put round it where the field takes only text", () => {
    expect(text("data/pay.csv")).toBe('"data/pay.csv"');
    expect(text("  data/pay.csv ")).toBe('"data/pay.csv"');
    expect(text("My survey, 2026.csv")).toBe('"My survey, 2026.csv"');
    expect(text('Ann\'s "own" file.csv')).toBe('"Ann\'s \\"own\\" file.csv"');
    // A blank alone is a delimiter, and `\t` is Zeff's own way to write a tab.
    expect(text(" ")).toBe('" "');
    expect(text("\\t")).toBe('"\\t"');
    expect(text("7")).toBe('"7"');
  });

  it("is taken as it is where it has its marks, or is nothing", () => {
    expect(text('"data/pay.csv"')).toBe('"data/pay.csv"');
    expect(text('r"a\\d"')).toBe('r"a\\d"');
    expect(text("")).toBe("");
  });

  it("is taken as it is in a field that holds more than a text now", () => {
    expect(text("other", "path")).toBe("other");
    expect(text('folder + "/b.csv"', 'folder + "/a.csv"')).toBe('folder + "/b.csv"');
    // One that holds a text is typed anew as a text.
    expect(text("b.csv", '"a.csv"')).toBe('"b.csv"');
  });

  it("is a number where the field takes either and a number is typed", () => {
    const sheet = of("Str | Int");
    expect(typedAs(sheet, null, "2")).toBe("2");
    expect(typedAs(sheet, null, "Wave 2")).toBe('"Wave 2"');
    expect(typedAs(sheet, "2", "Wave 2")).toBe('"Wave 2"');
  });

  it("is pairs where the field takes them, with their brackets put round them", () => {
    const labels = of("Str | Mapping<Int, Str>");
    expect(typedAs(labels, null, "Distance, km")).toBe('"Distance, km"');
    expect(typedAs(labels, null, '0 => "no", 1 => "yes"')).toBe('[0 => "no", 1 => "yes"]');
    expect(typedAs(labels, null, '[0 => "no"]')).toBe('[0 => "no"]');
    expect(typedAs(labels, null, '"a => b"')).toBe('"a => b"');
    expect(typedAs(labels, '[0 => "no"]', "Took part")).toBe('"Took part"');
    const mapping = of("Mapping");
    expect(typedAs(mapping, null, "1 => 2, 3 => 4")).toBe("[1 => 2, 3 => 4]");
    expect(typedAs(mapping, null, "pairs")).toBe("pairs");
  });

  it("is a list where the field takes only one, with its brackets and the marks of its texts", () => {
    const breaks = of("List<Float>");
    expect(typedAs(breaks, null, "20, 30, 40")).toBe("[20, 30, 40]");
    expect(typedAs(breaks, null, "-Inf, 0, Inf")).toBe("[-Inf, 0, Inf]");
    expect(typedAs(breaks, null, "0.5")).toBe("[0.5]");
    expect(typedAs(breaks, "[20, 30]", "20, 40")).toBe("[20, 40]");
    expect(typedAs(breaks, null, "[20, 30]")).toBe("[20, 30]");
    // A name of the script, and a call, are what they are.
    expect(typedAs(breaks, null, "decades")).toBe("decades");
    expect(typedAs(breaks, null, "range(20, 60)")).toBe("range(20, 60)");
    const labels = of("List<Str>");
    expect(typedAs(labels, null, "low, in the middle, high")).toBe(
      '["low", "in the middle", "high"]',
    );
    expect(typedAs(labels, null, '"a, b", "c"')).toBe('["a, b", "c"]');
    // A list of anything says not what it holds: only its brackets are put.
    expect(typedAs(of("List"), null, '"West", "South"')).toBe('["West", "South"]');
    expect(typedAs(of("List"), null, "1, 2")).toBe("[1, 2]");
    // One number stays a number where the field takes either.
    const either = of("Float | List");
    expect(typedAs(either, null, "0.1, 0.5")).toBe("[0.1, 0.5]");
    expect(typedAs(either, null, "0.5")).toBe("0.5");
  });

  it("is left alone in every field that takes something else", () => {
    for (const type of ["Int", "List", "Var", "Vars | Str", "keep | snake | List<Str>", "Expr"]) {
      expect(typedAs(of(type), null, "a b"), type).toBe("a b");
    }
  });
});

describe("the name a result takes after what it is of", () => {
  it("is the dataset's, or the file's without its folder and its kind", () => {
    expect(nameAfter("wages", [])).toBe("wages");
    expect(nameAfter('"data/pay.csv"', [])).toBe("pay");
    expect(nameAfter('"survey:2026/Wave 2 (final).xlsx"', [])).toBe("Wave_2_final");
    expect(nameAfter('"data/pay.2026.csv"', [])).toBe("pay_2026");
    expect(nameAfter('"data/2026.csv"', [])).toBe("data_2026");
  });

  it("is none the script has already", () => {
    expect(nameAfter('"data/staff.csv"', ["staff"])).toBe("staff_csv");
    expect(nameAfter('"data/staff.csv"', ["staff", "staff_csv"])).toBe("staff_2");
    expect(nameAfter("staff", ["staff"])).toBe("staff_2");
    expect(nameAfter("staff", ["staff", "staff_2"])).toBe("staff_3");
  });

  it("is none where nothing written gives one", () => {
    expect(nameAfter('""', [])).toBeNull();
    expect(nameAfter('"data/…"', [])).toBeNull();
  });
});

describe("the table's words for the boxes of Files", () => {
  it("a shipped dataset is no name the script must make", () => {
    const ds = methodOf("ds");
    expect(ds === null ? null : needOf(ds)).toEqual([]);
  });
});
