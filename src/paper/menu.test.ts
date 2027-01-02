// What Lite's two menus of Paper hold, as items of the window's own menus (`menu.ts`; release
// 0.1, step 13c).
import { describe, expect, it, vi } from "vitest";
import { COMMON, PLACES, shownOf } from "../shell/menus";
import {
  EQUATIONS_ITEM,
  EQUATIONS_UNABLE,
  paneItem,
  paperDeeds,
  sourceItem,
  SPELLING_ITEM,
  WRAP_ITEM,
  type PaperNow,
} from "./menu";

const does = () => ({
  show: vi.fn(),
  equations: vi.fn(),
  wrap: vi.fn(),
  spelling: vi.fn(),
  pane: vi.fn(),
});
const NOW: PaperNow = {
  path: "paper/wages.typ",
  settings: "paper/wages.yml",
  references: null,
  source: "paper/wages.typ",
  equations: false,
  wrap: true,
  spelling: false,
  panes: { outline: false, page: true },
};
const PAPER = PLACES.filter((place) => place.place === "paper").flatMap((place) => place.menus);
const names = (menus: ReturnType<typeof shownOf>) =>
  menus.map((menu) => [
    menu.name,
    menu.groups.map((group) => [group.name, group.items.map((item) => item.name)]),
  ]);

describe("the items of Lite's Paper in the window's menus", () => {
  it("offers nothing while no paper is open", () => {
    expect(paperDeeds({ ...NOW, path: null }, does())).toEqual({});
  });

  it("offers the files the paper has, the one shown ticked as one among them", () => {
    const deeds = paperDeeds(NOW, does());
    expect(Object.keys(deeds)).toEqual([
      "paper-writing",
      "paper-settings",
      "paper-equations",
      "paper-wrap",
      "paper-spelling",
      "paper-outline",
      "paper-page",
    ]);
    expect(deeds[sourceItem("writing")]).toMatchObject({ ticked: true, among: true });
    expect(deeds[sourceItem("settings")]).toMatchObject({ ticked: false, among: true });
    expect(deeds[sourceItem("settings")]?.does).toContain("paper/wages.yml");
    const cited = paperDeeds(
      { ...NOW, references: "paper/refs.bib", source: "paper/refs.bib" },
      does(),
    );
    expect(cited[sourceItem("references")]).toMatchObject({ ticked: true, among: true });
    expect(cited[sourceItem("writing")]?.ticked).toBe(false);
  });

  it("ticks what is on, and turns each to the other", () => {
    const did = does();
    const deeds = paperDeeds(NOW, did);
    expect(deeds[WRAP_ITEM]?.ticked).toBe(true);
    expect(deeds[SPELLING_ITEM]?.ticked).toBe(false);
    expect(deeds[paneItem("outline")]?.ticked).toBe(false);
    expect(deeds[paneItem("page")]?.ticked).toBe(true);
    for (const deed of Object.values(deeds)) {
      expect(deed.among ?? false).toBe(deed.ticked !== undefined && "among" in deed);
      deed.run();
    }
    expect(did.show.mock.calls).toEqual([["writing"], ["settings"]]);
    expect(did.equations.mock.calls).toEqual([[true]]);
    expect(did.wrap.mock.calls).toEqual([[false]]);
    expect(did.spelling.mock.calls).toEqual([[true]]);
    expect(did.pane.mock.calls).toEqual([
      ["outline", true],
      ["page", false],
    ]);
  });

  it("offers the ready-made equations where the paper's writing is shown, and says why not elsewhere", () => {
    expect(paperDeeds({ ...NOW, equations: true }, does())[EQUATIONS_ITEM]).toMatchObject({
      ticked: true,
    });
    const settings = paperDeeds({ ...NOW, equations: true, source: NOW.settings }, does());
    expect(settings[EQUATIONS_ITEM]).toMatchObject({ ticked: false, unable: EQUATIONS_UNABLE });
  });

  it("stands in the window's Paper and View under the table's names", () => {
    const deeds = paperDeeds({ ...NOW, references: "paper/refs.bib" }, does());
    expect(names(shownOf(PAPER, deeds))).toEqual([
      [
        "Paper",
        [
          ["Open", ["Writing", "Settings", "References"]],
          ["Equations", ["Ready-made"]],
        ],
      ],
    ]);
    expect(names(shownOf(COMMON, deeds))).toEqual([
      ["View", [["Paper", ["Wrap long lines", "Spelling", "Outline", "Page"]]]],
    ]);
    // With no paper open, neither menu has a group of these.
    expect(shownOf([...PAPER, ...COMMON], paperDeeds({ ...NOW, path: null }, does()))).toEqual([]);
  });
});
