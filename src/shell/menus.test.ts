// The table of places and menus (`menus.ts`): what it holds of the design, and what is shown
// of it.
import { describe, expect, it } from "vitest";
import design from "../../docs/design/methods.json" with { type: "json" };
import {
  COMMON,
  counted,
  DATA_FILES,
  idOf,
  inColumns,
  placeOf,
  placeOfKey,
  PLACES,
  resultsSaid,
  shownOf,
  stateSaid,
  type Deed,
  type Menu,
} from "./menus";

const deed = (more: Partial<Deed> = {}): Deed => ({ run: () => undefined, ...more });
const itemsOf = (menus: readonly Menu[]) =>
  menus.flatMap((menu) => menu.groups.flatMap((group) => group.items));
const key = (
  key: string,
  held: Partial<Record<"meta" | "ctrl" | "alt" | "shift", boolean>> = {},
) => ({
  key,
  metaKey: held.meta ?? false,
  ctrlKey: held.ctrl ?? false,
  altKey: held.alt ?? false,
  shiftKey: held.shift ?? false,
});

describe("the table of the window's top", () => {
  it("has the four places in their order, each with its menus as the design names them", () => {
    expect(PLACES.map((one) => [one.name, one.key, one.menus.map((menu) => menu.name)])).toEqual([
      ["Data", "1", ["Describe", "Transform", "Test", "Model", "Graphics"]],
      ["Output", "2", ["Results", "Report"]],
      ["Code", "3", ["Script"]],
      ["Paper", "4", ["Paper"]],
    ]);
    expect(COMMON.map((menu) => menu.name)).toEqual(["Share", "View", "Help"]);
  });

  it("gives every method of the design one place, and holds no code the design has not", () => {
    // The 86 methods, one for each two-letter code (`docs/design/methods.json`).
    const codes = design.families.flatMap((family) => family.methods.map((one) => one.code));
    expect(codes).toHaveLength(86);
    const placed = [
      ...PLACES.flatMap((place) => itemsOf(place.menus)),
      ...itemsOf(COMMON),
      ...DATA_FILES,
    ].flatMap((item) => (item.code === undefined ? [] : [item.code]));
    expect([...placed].sort()).toEqual([...codes].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("names each item once: by its code, or by what it does", () => {
    const items = [...PLACES.flatMap((place) => itemsOf(place.menus)), ...itemsOf(COMMON)];
    for (const item of items) {
      expect((item.code === undefined) !== (item.does === undefined), item.name).toBe(true);
      if (item.code !== undefined) expect(item.code, item.name).toMatch(/^[a-z]{2}$/);
      // Lite's rule of names: none ends in an ellipsis.
      expect(item.name, item.name).not.toMatch(/(\.\.\.|…)$/);
    }
    const ids = items.map(idOf);
    expect(new Set(ids).size).toBe(ids.length);
    // A menu's groups, and a group's items, are told apart by their names.
    for (const menu of [...PLACES.flatMap((place) => place.menus), ...COMMON]) {
      const groups = menu.groups.map((group) => group.name);
      expect(new Set(groups).size, menu.name).toBe(groups.length);
    }
  });

  it("finds a place by its name, and by its key with Command alone", () => {
    expect(placeOf("output").name).toBe("Output");
    expect(placeOf("nowhere").name).toBe("Data");
    expect(placeOfKey(key("1", { meta: true }))).toBe("data");
    expect(placeOfKey(key("2", { meta: true }))).toBe("output");
    expect(placeOfKey(key("3", { meta: true }))).toBe("code");
    expect(placeOfKey(key("4", { meta: true }))).toBe("paper");
    expect(placeOfKey(key("5", { meta: true }))).toBeNull();
    expect(placeOfKey(key("1"))).toBeNull();
    // Shift with Command-1 is Start window, in the Mac's own menu bar.
    expect(placeOfKey(key("1", { meta: true, shift: true }))).toBeNull();
    expect(placeOfKey(key("1", { meta: true, alt: true }))).toBeNull();
    expect(placeOfKey(key("1", { meta: true, ctrl: true }))).toBeNull();
  });
});

describe("what is shown of the table", () => {
  const code = placeOf("code").menus;

  it("shows of a menu the items the window offers, in the table's order", () => {
    const shown = shownOf(code, { stop: deed(), "run-all": deed() });
    expect(shown.map((menu) => [menu.name, menu.groups.map((group) => group.name)])).toEqual([
      ["Script", ["Run"]],
    ]);
    expect(shown[0]?.groups[0]?.items.map((item) => [item.name, item.id])).toEqual([
      ["Run all", "run-all"],
      ["Stop", "stop"],
    ]);
  });

  it("gives an item what the window does for it, and why it cannot be used now", () => {
    const run = deed({ unable: "A run is going.", does: "Runs the script." });
    const [menu] = shownOf(code, { "run-all": run });
    expect(menu?.groups[0]?.items[0]?.deed).toBe(run);
  });

  it("shows an item with a code by its code", () => {
    const shown = shownOf(code, { fn: deed(), sd: deed() });
    expect(
      shown[0]?.groups.map((group) => [group.name, group.items.map((item) => item.code)]),
    ).toEqual([["Write code", ["fn", "sd"]]]);
  });

  it("does not show a menu with nothing in it", () => {
    expect(shownOf(code, {})).toEqual([]);
    expect(shownOf(COMMON, {})).toEqual([]);
    // Of the menus of every place, none is shown while nothing is built.
    for (const place of PLACES) expect(shownOf(place.menus, {}), place.name).toEqual([]);
    // One item of Share shows Share, and neither View nor Help, which have none.
    expect(shownOf(COMMON, { "export-project": deed() }).map((menu) => menu.name)).toEqual([
      "Share",
    ]);
    // A deed the table has no item for shows nothing.
    expect(shownOf(code, { "no-such-thing": deed() })).toEqual([]);
  });
});

describe("the words of the top and of the status bar", () => {
  it("says what a place holds unseen in brackets, and nothing where all is seen", () => {
    expect(counted("Code", 4)).toBe("Code (4)");
    expect(counted("Code", 0)).toBe("Code");
    expect(counted("Output", 1)).toBe("Output (1)");
  });

  it("counts the results in a part, not a sentence", () => {
    expect(resultsSaid(0)).toBe("0 results");
    expect(resultsSaid(1)).toBe("1 result");
    expect(resultsSaid(4)).toBe("4 results");
  });

  it("says Ready once the engine has named itself, and before and failing that, how it stands", () => {
    expect(stateSaid("0.11.0", null)).toBe("Ready");
    expect(stateSaid(null, null)).toBe("Starting");
    expect(stateSaid(null, "The engine program did not start.")).toBe("No engine");
    // An engine that has ended is said so, whatever version it had named.
    expect(stateSaid("0.11.0", "The engine program ended.")).toBe("No engine");
  });
});

describe("the columns of a menu", () => {
  const of = (...items: number[]) => items.map((count) => ({ items: Array(count).fill(0) }));
  const columns = (...items: number[]): number[][] =>
    inColumns(of(...items)).map((column) => column.map((group) => group.items.length));

  it("is one while its items are few", () => {
    expect(columns(3, 3)).toEqual([[3, 3]]);
    expect(columns(8, 6)).toEqual([[8, 6]]);
    expect(columns()).toEqual([[]]);
    // One group is not divided.
    expect(columns(20)).toEqual([[20]]);
  });

  it("are two of whole groups, divided where the longer is shortest", () => {
    expect(columns(6, 5, 7, 6)).toEqual([
      [6, 5],
      [7, 6],
    ]);
    expect(columns(12, 2, 2)).toEqual([[12], [2, 2]]);
    expect(columns(2, 2, 12)).toEqual([[2, 2], [12]]);
  });
});
