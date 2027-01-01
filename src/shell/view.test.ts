// The View menu's choices, held to the table of menus and to the words the core keeps.
import { describe, expect, it } from "vitest";
import { TEXT_SIZES } from "$lite/theme/textsize";
import { COMMON, idOf, shownOf, type Deed } from "./menus";
import { textItem, TEXTS, themeItem, THEMES } from "./view";

const view = COMMON.find((menu) => menu.name === "View");

describe("the View menu", () => {
  it("has the side pane, what Paper shows, the sizes of the text and the themes, in that order", () => {
    expect(view?.groups.map((group) => [group.name, group.items.map((item) => item.name)])).toEqual(
      [
        ["Side pane", ["Files"]],
        ["Paper", ["Wrap long lines", "Spelling", "Outline", "Page"]],
        ["Text size", ["Standard", "Large", "Larger"]],
        ["Theme", ["As the computer", "Light", "Dark"]],
      ],
    );
    // It stands after Share, and before Help.
    expect(COMMON.map((menu) => menu.name)).toEqual(["Share", "View", "Help"]);
  });

  it("names each size and each theme as the window offers it", () => {
    const [, , sizes, themes] = view?.groups ?? [];
    expect(sizes?.items.map(idOf)).toEqual(TEXTS.map(textItem));
    expect(themes?.items.map(idOf)).toEqual(THEMES.map(themeItem));
    expect(TEXTS.map(textItem)).toEqual(["text-standard", "text-large", "text-larger"]);
    expect(THEMES.map(themeItem)).toEqual(["theme-computer", "theme-light", "theme-dark"]);
  });

  it("has Zemp Lite's own sizes, and no other", () => {
    expect([...TEXTS].sort()).toEqual(Object.keys(TEXT_SIZES).sort());
  });

  it("shows an item that is a choice with whether it is the one chosen", () => {
    const deeds: Record<string, Deed> = {
      "view-files": { run: () => undefined, ticked: true },
      "theme-light": { run: () => undefined, ticked: false, among: true },
      "theme-dark": { run: () => undefined, ticked: true, among: true },
    };
    const shown = shownOf(COMMON, deeds).find((menu) => menu.name === "View");
    // A group with no item offered is left out: the sizes, here.
    expect(shown?.groups.map((group) => group.name)).toEqual(["Side pane", "Theme"]);
    expect(
      shown?.groups.flatMap((group) => group.items.map((item) => [item.name, item.deed.ticked])),
    ).toEqual([
      ["Files", true],
      ["Light", false],
      ["Dark", true],
    ]);
  });
});
