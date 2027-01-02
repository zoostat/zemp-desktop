// The search of the menu bar over the real engine's index (release 0.1, step 26; `find.ts`):
// every code, every method and every item of the menus is found; and so is what R, Stata
// and SPSS call each.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { HelpIndex } from "$lite/engine/messages";
import { engineOver, OnDisk } from "../../tests/bridge";
import { METHODS } from "../boxes/methods";
import { WindowEngines } from "../engine/engines";
import { entriesOf, found, LEAST, MOST, type Entry, type Match } from "./find";
import { COMMON, DATA_FILES, idOf, PLACES, type Deed } from "./menus";

let index: HelpIndex;
let entries: Entry[];
const deeds: Record<string, Deed> = {};
beforeAll(async () => {
  const disk = await OnDisk.make({ "scripts/main.zeff": "" });
  const engines = new WindowEngines(engineOver(disk.bridge), disk.bridge.name, {});
  index = await engines.help.asked((engine) => engine.helpIndex());
  engines.close();
  await disk.close();
  entries = entriesOf(index);
  for (const one of entries) deeds[one.id] = { run: () => undefined };
});
afterAll(() => undefined);

const search = (typed: string): Match[] => found(entries, typed, deeds);
const ids = (typed: string): string[] => search(typed).map((one) => one.id);

describe("the search of the menu bar", () => {
  it("looks through every item of every menu, and every method, once", () => {
    const items = [
      ...[...PLACES.flatMap((place) => place.menus), ...COMMON].flatMap((menu) =>
        menu.groups.flatMap((group) => group.items),
      ),
      ...DATA_FILES,
    ];
    expect(entries.map((one) => one.id).sort()).toEqual(items.map(idOf).sort());
    expect(entries.flatMap((one) => one.code ?? []).sort()).toEqual(
      METHODS.map((one) => one.code).sort(),
    );
    expect(new Set(entries.map((one) => one.id)).size).toBe(entries.length);
  });

  it("finds each code first, and each item by its words and its name in full", () => {
    for (const one of METHODS) expect(ids(one.code)[0], one.code).toBe(one.code);
    for (const one of entries) {
      for (const name of [one.name, ...one.names]) {
        if (name.length < LEAST) continue;
        expect(ids(name), `${one.id}: ${name}`).toContain(one.id);
        // Capitals, and the brackets of a call, make no difference.
        expect(ids(`${name.toUpperCase()}()`), name).toContain(one.id);
      }
    }
  });

  it("finds each method by what R, Stata and SPSS call it", () => {
    const of = { R: 0, Stata: 0, SPSS: 0 };
    for (const one of entries) {
      for (const other of one.others) {
        of[other.of] += 1;
        if (other.name.length < LEAST) continue;
        const matches = search(other.name);
        // Where more than the list holds have the name, those that have it earlier stand in it.
        if (matches.length < MOST) {
          expect(
            matches.map((each) => each.id),
            `${one.id}: ${other.name}`,
          ).toContain(one.id);
        }
      }
    }
    expect(of).toEqual({ R: 314, Stata: 267, SPSS: 85 });
  });

  it("gives the names of the three programs the methods a reader would look for", () => {
    for (const [typed, first, why] of [
      ["lm", "lg", "R lm()"],
      ["regress", "lg", "Stata regress"],
      ["t.test", "tt", "R t.test()"],
      ["ttest", "tt", "Stata ttest"],
      ["T-TEST", "tt", "SPSS T-TEST"],
      ["CROSSTABS", "fr", "SPSS CROSSTABS"],
      ["logit", "lp", "Stata logit"],
      ["LOGISTIC REGRESSION", "lp", "SPSS LOGISTIC REGRESSION"],
      ["VARSTOCASES", "lo", "SPSS VARSTOCASES"],
      ["glm", "lp", "glm"],
      ["Dark", "theme-dark", null],
    ] as const) {
      const [match] = search(typed);
      expect([typed, match?.id, match?.why]).toEqual([typed, first, why]);
    }
  });

  it("finds a name begun, a word of a name, a menu's group, and a slip of one key", () => {
    expect(ids("hist")[0]).toBe("hi");
    expect(ids("instrum")).toEqual(expect.arrayContaining(["ig", "iv", "ci", "wk"]));
    expect(ids("causal")).toEqual(["da", "aj", "im", "ig", "cg", "ci", "df"]);
    expect(ids("histogrma")).toEqual(["hi"]);
    expect(ids("zzzz")).toEqual([]);
    expect(ids("h")).toEqual([]);
    expect(ids(" ")).toEqual([]);
  });

  it("finds nothing the window does not offer now", () => {
    const { hi, ...others } = deeds;
    expect(hi).toBeDefined();
    expect(found(entries, "histogram", others).map((one) => one.id)).not.toContain("hi");
    // Before the engine has given its index the app's own names are found all the same.
    const early = entriesOf(null);
    expect(found(early, "CROSSTABS", deeds).map((one) => one.id)).toContain("fr");
    expect(found(early, "summary", deeds).map((one) => one.id)).toContain("su");
  });
});
