// The box laid out: what needs no engine (release 0.1, step 14e). The layout of the one line
// whose reading is the engine's, kept and held to it (`calls.cases.ts`), its slots and a
// click on a variable; and the ticks of a list of words. Every other line, and each of the
// 86 methods' boxes, is in `layout.node.test.ts`.
import { describe, expect, it } from "vitest";
import { readArgument, type Argument, type FunctionRead } from "./arguments";
import { LINE, lineSaid } from "./calls.cases";
import { readCalls } from "./calls";
import {
  firstSlot,
  inUse,
  layoutOf,
  put,
  refusedBy,
  slotAfter,
  slotsAmong,
  slotsOf,
  taken,
  ticked,
  writtenIn,
  type Slot,
} from "./layout";
import { boxOn } from "./statement";

const argument = (type: string, name: string, option: boolean, shared = false): Argument =>
  readArgument({ name, option, type, default: null, shared, text: "" }, "a test");
const REG: FunctionRead = {
  name: "reg",
  on: null,
  asked: "reg",
  usage: "data.reg(formula, fe: Terms, se: classical | robust, cluster: Var, level: Float)",
  form: "method",
  receiver: argument("Frame", "data", false),
  arguments: [
    argument("Formula", "formula", false),
    argument("Terms", "fe", true, true),
    argument("classical | robust", "se", true, true),
    argument("Var", "cluster", true, true),
    argument("Float", "level", true, true),
    argument("Bool", "small", true),
  ],
};
const box = boxOn(readCalls(lineSaid(), LINE), LINE.indexOf("reg"), REG);

describe("the kept line's box, laid out", () => {
  const first = writtenIn(box);
  const layout = layoutOf(box, first);

  it("has on its first tab what is given by place, what takes a variable, what the line wrote, and the function's own options", () => {
    expect([...first]).toEqual(["data", "formula", "se"]);
    expect(layout.on?.name).toBe("data");
    expect(layout.on?.shown).toEqual({ kind: "frame", name: "staff" });
    expect(layout.front.map((one) => one.name)).toEqual([
      "formula",
      "fe",
      "se",
      "cluster",
      "small",
    ]);
    // `level` is shared with other functions, takes no variable, and was not written.
    expect(layout.more.map((one) => one.name)).toEqual(["level"]);
    expect(layout.front.map((one) => one.shown?.kind ?? null)).toEqual([
      "formula",
      null,
      "choice",
      null,
      null,
    ]);
    expect([layout.variables, layout.definitions, layout.further, layout.kept]).toEqual([
      true,
      null,
      null,
      [],
    ]);
    // With nothing written at its opening, `se` stands under More options.
    expect(layoutOf(box, new Set()).more.map((one) => one.name)).toEqual(["se", "level"]);
  });

  it("fills first the slots the method's own line fills, and then the others", () => {
    const one = (field: string, holds: string[] = []): Slot => ({
      id: field,
      field,
      side: "only",
      label: null,
      many: false,
      holds: holds.map((text) => ({ text, minus: false })),
      written: null,
    });
    // The t test's, whose line fills the variable and the group.
    const own = ["var", "group"];
    const empty = [one("var"), one("b"), one("group"), one("weights")];
    expect(firstSlot(empty, own)).toBe("var");
    const begun = [one("var", ["pay"]), ...empty.slice(1)];
    expect(slotAfter(begun, "var", own)).toBe("group");
    expect(firstSlot(begun, own)).toBe("group");
    // Without the line, and once its slots are full, the next one to fill.
    expect(slotAfter(begun, "var")).toBe("b");
    const full = [one("var", ["pay"]), one("b"), one("group", ["region"]), one("weights")];
    expect(slotAfter(full, "group", own)).toBe("weights");
    expect(firstSlot(full, own)).toBe("b");
  });

  it("has a slot for each place a variable is put into", () => {
    const slots = slotsAmong(layout.front);
    expect(
      slots.map((one) => [one.id, one.label, one.many, one.holds.map((held) => held.text)]),
    ).toEqual([
      ["formula.left", "outcome", false, ["pay"]],
      ["formula.right", "terms", true, ["tenure"]],
      ["fe", null, true, []],
      ["cluster", null, false, []],
    ]);
    expect(slotsAmong(layout.more)).toEqual([]);
    expect(firstSlot(slots)).toBe("fe");
    expect(slotAfter(slots, "formula.left")).toBe("fe");
    expect(slotAfter(slots, "cluster")).toBe("fe");
    expect([...inUse(slots)]).toEqual(["pay", "tenure"]);
    expect([...refusedBy(slots, "formula.right")]).toEqual(["pay"]);
    // A control that is no slot has none.
    const se = layout.front.find((one) => one.name === "se");
    expect(se === undefined ? null : slotsOf(se)).toEqual([]);
  });

  it("changes the line by a click on a variable", () => {
    const slots = slotsAmong(layout.front);
    const click = (id: string, what: string | number): string => {
      const slot = slots.find((one) => one.id === id);
      const field = layout.front.find((one) => one.name === slot?.field);
      if (slot === undefined || field === undefined) throw new Error(`no slot ${id}`);
      return (
        typeof what === "number" ? taken(box, field, slot, what) : put(box, field, slot, what)
      ).text;
    };
    expect(click("formula.left", "bonus")).toBe("let m = staff.reg(bonus ~ tenure, se: robust)\n");
    expect(click("formula.right", "age")).toBe(
      "let m = staff.reg(pay ~ tenure + age, se: robust)\n",
    );
    expect(click("formula.right", "tenure")).toBe("let m = staff.reg(pay ~ 1, se: robust)\n");
    expect(click("formula.right", 0)).toBe("let m = staff.reg(pay ~ 1, se: robust)\n");
    expect(click("formula.left", 0)).toBe("let m = staff.reg(~ tenure, se: robust)\n");
    expect(click("fe", "firm")).toBe("let m = staff.reg(pay ~ tenure, fe: firm, se: robust)\n");
    expect(click("cluster", "firm")).toBe(
      "let m = staff.reg(pay ~ tenure, se: robust, cluster: firm)\n",
    );
  });
});

describe("the ticks of a list of words", () => {
  it("are written in the engine's order of the words, and not at all where none is ticked", () => {
    const WORDS = ["n", "missing", "mean", "sd"];
    expect(ticked(WORDS, [], "mean")).toBe("[mean]");
    expect(ticked(WORDS, ["mean"], "n")).toBe("[n, mean]");
    expect(ticked(WORDS, ["sd", "n"], "missing")).toBe("[n, missing, sd]");
    expect(ticked(WORDS, ["n", "mean"], "n")).toBe("[mean]");
    expect(ticked(WORDS, ["mean"], "mean")).toBe(null);
    // A word that is none of the list's changes nothing.
    expect(ticked(WORDS, ["mean"], "median")).toBe("[mean]");
  });
});
