// What the search of the menu bar finds, and in what order (release 0.1, step 26; open
// decision #443, Finding; `docs/design/window.md`, "The search"): every item of the menus,
// by its words; every method, by its name in full, its two-letter code and the Zeff
// functions of its box; and, for a reader who comes from another program, by the names R,
// Stata and SPSS have for it. The R and Stata names are the engine's own, drawn from its
// help pages (Lite's index of the help); the engine names nothing of SPSS, so those are this
// app's, in the table of the methods (`docs/design/methods.json`).
//
// From the second letter typed, up to ten matches, best first:
//
//   1. a code typed exactly, then a name;
//   2. a name that R, Stata or SPSS has, typed exactly;
//   3. a name beginning with what is typed;
//   4. a word of a name beginning with it;
//   5. a name of R, Stata or SPSS beginning with it;
//   6. the items of a menu or a group whose name has a word beginning with it;
//   7. from the fourth letter, a name one key's slip away, where nothing else is found.
//
// Each is entered once, by the best rule that finds it, and says why where that is not seen
// in its name. Within a rule the order is the menus' own; of the methods a name of another
// program finds, the one that has it earlier among its names comes first: `lm` is the first
// name of `reg` and a later one of `anova`.
import type { HelpIndex } from "$lite/engine/messages";
import { asTyped, slips } from "$lite/help/search";
import { functionOf } from "../boxes/codes";
import { METHODS, type Method } from "../boxes/methods";
import { COMMON, DATA_FILES, idOf, PLACES, type Deed, type Item, type Menu } from "./menus";

/** The most matches the list shows. */
export const MOST = 10;
/** The letters from which the search answers. */
export const LEAST = 2;
/** The letters from which a slip of one key is forgiven. */
export const SLIP_FROM = 4;

/** What another program calls it: `R lm()`, `SPSS CROSSTABS`. */
export interface Other {
  of: "R" | "Stata" | "SPSS";
  name: string;
  shown: string;
}

/** Something the search finds: an item of a menu, which is a command or opens a box. */
export interface Entry {
  /** The name its deed goes by: its code, or the name of what it does. */
  id: string;
  /** The name shown: of a method its name in full, of a command the item's words. */
  name: string;
  /** The names it is found by besides: the item's own words, and the Zeff functions of its box. */
  names: readonly string[];
  /** Where it stands: `Data, Describe`. */
  where: string;
  /** The menu and the group it stands in, which find it too. */
  groups: readonly string[];
  code: string | null;
  others: readonly Other[];
}

/** An entry found, with why where its name does not show it. */
export interface Match extends Entry {
  why: string | null;
}

/** What R and Stata call the functions of a method, by the engine's pages, in the order of its tabs. */
function foreignOf(method: Method, index: HelpIndex | null): Other[] {
  const functions = (index?.packages ?? []).flatMap((one) => one.functions);
  return pagesOf(method).flatMap((page) =>
    functions
      .filter((one) => one.name === page || `${one.name} ${one.called}` === page)
      .flatMap((one) => one.names.map(({ of, name, shown }): Other => ({ of, name, shown }))),
  );
}

/** The pages of a method's functions: its own, and those of its other tasks. */
const pagesOf = (method: Method): string[] => [
  ...(typeof method.page === "string" ? [method.page] : []),
  ...(method.tasks ?? []).map((task) => task.page),
];

/** The Zeff words a method is found by. */
const wordsOf = (method: Method): string[] => [
  ...new Set([
    ...pagesOf(method).map(functionOf),
    ...(method.special === undefined ? [] : [method.special]),
  ]),
];

function entryOf(item: Item, where: string, groups: string[], index: HelpIndex | null): Entry {
  const method =
    item.code === undefined ? undefined : METHODS.find((one) => one.code === item.code);
  if (method === undefined) {
    return {
      ...{ id: idOf(item), name: item.name, names: [], where, groups },
      code: null,
      others: [],
    };
  }
  const spss = (method.spss ?? []).map((name): Other => ({ of: "SPSS", name, shown: name }));
  return {
    ...{ id: method.code, name: method.title, where, groups, code: method.code },
    names: [item.name, ...wordsOf(method)],
    others: [...foreignOf(method, index), ...spss],
  };
}

/**
 * Everything the search looks through, in the order of the menus. The engine's index may
 * still be on its way: until it is there, R and Stata names find nothing.
 */
export function entriesOf(index: HelpIndex | null): Entry[] {
  const inMenus = (menus: readonly Menu[], place: string | null): Entry[] =>
    menus.flatMap((menu) =>
      menu.groups.flatMap((group) =>
        group.items.map((item) =>
          entryOf(
            item,
            [...(place === null || place === menu.name ? [] : [place]), menu.name].join(", "),
            [menu.name, group.name],
            index,
          ),
        ),
      ),
    );
  return [
    ...PLACES.flatMap((place) => inMenus(place.menus, place.name)),
    ...DATA_FILES.map((item) => entryOf(item, "File, Data files", ["File", "Data files"], index)),
    ...inMenus(COMMON, null),
  ];
}

const lower = (text: string): string => text.toLowerCase();
/** Whether a word of a text, after its first, begins with what was typed. */
const wordBegins = (text: string, typed: string): boolean =>
  (lower(text).match(/[\p{L}\p{N}]+/gu) ?? []).some((word) => word.startsWith(typed));

/** How a name of another program is typed: its name, or as its page writes it, without brackets. */
const spellings = (one: Other): string[] => [
  lower(one.name),
  lower(one.shown.replace(/\(\)$/, "")),
];
const said = (one: Other): string => `${one.of} ${one.shown}`;

/** What is found for what was typed, of the items that the window has a deed for now. */
export function found(
  entries: readonly Entry[],
  asked: string,
  deeds: Readonly<Record<string, Deed>>,
): Match[] {
  const typed = asTyped(asked);
  if ([...typed].length < LEAST) return [];
  const rules: { match: Match; at: number }[][] = [[], [], [], [], [], [], []];
  for (const entry of entries) {
    if (deeds[entry.id] === undefined) continue;
    const put = (rule: number, why: string | null = null, at = 0): void =>
      void rules[rule]?.push({ match: { ...entry, why }, at });
    const names = [entry.name, ...entry.names];
    const other = (is: (spelling: string) => boolean): number =>
      entry.others.findIndex((one) => spellings(one).some(is));
    /** A Zeff function that found it is named, since neither name of the item shows it. */
    const by = (is: (name: string) => boolean): string | null =>
      is(entry.name) ? null : (entry.names.find(is) ?? null);
    const exact = (name: string): boolean => lower(name) === typed;
    const begins = (name: string): boolean => lower(name).startsWith(typed);
    const exactly = other((one) => one === typed);
    const begun = other((one) => one.startsWith(typed));
    const known = (at: number): string | null => {
      const one = entry.others[at];
      return one === undefined ? null : said(one);
    };
    if (entry.code === typed) put(0);
    else if (names.some(exact)) put(0, by(exact), 1);
    else if (exactly >= 0) put(1, known(exactly), exactly);
    else if (names.some(begins)) put(2, by(begins));
    else if (names.some((name) => wordBegins(name, typed))) {
      put(
        3,
        by((name) => wordBegins(name, typed)),
      );
    } else if (begun >= 0) put(4, known(begun), begun);
    else if (entry.groups.some((name) => wordBegins(name, typed))) {
      put(5, entry.groups.find((name) => wordBegins(name, typed)) ?? null);
    } else if ([...typed].length >= SLIP_FROM) {
      const near = names.find((name) => slips(lower(name), typed, 1) === 1);
      if (near !== undefined) put(6, near === entry.name ? null : near);
    }
  }
  // A code before a name of the same letters (`sd` is both); and of the methods a name of
  // another program finds, first the one that has it earlier.
  for (const rule of [0, 1, 4]) rules[rule]?.sort((a, b) => a.at - b.at);
  if (rules.slice(0, 6).some((rule) => rule.length > 0)) rules[6] = [];
  return rules
    .flat()
    .slice(0, MOST)
    .map((one) => one.match);
}
