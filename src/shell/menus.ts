// The top of a project's window, as one table (release 0.1, step 7a; decision #423 as #443
// gives it to 0.1; `docs/design/window.md`, "The top of the window" and "The menus, item by
// item"): the four places in their order, the menus of each, and the three menus that are
// the same in every place. The menu bar, the keys of the places and, from their steps, the
// search and Help are all read from this table, so that a thing is never named twice.
//
// The table holds every item the design gives a place. What the window shows of it is what
// is built: a menu gains an item at the step that builds what the item does, by the window
// offering a deed under the item's name here. An item with no deed is not shown, a group
// with no item is not shown, and a menu with nothing in it is not shown.

/** The four places, by the names the code knows them by. */
export type PlaceName = "data" | "output" | "code" | "paper";

/** An item of a menu: its words, and the code of the box it opens, where it opens one. */
export interface Item {
  /** What the menu shows. */
  name: string;
  /** The two-letter code of the method, shown at the item's right where others show a key. */
  code?: string;
  /** The name of what it does, for an item that opens no box. One of the two is given. */
  does?: string;
}

/** A group of a menu: items under one small heading. */
export interface Group {
  name: string;
  items: Item[];
}

export interface Menu {
  name: string;
  groups: Group[];
}

export interface Place {
  place: PlaceName;
  /** The word at the top of the window. */
  name: string;
  /** The digit that, with Command, brings the place to the front. */
  key: string;
  /** Which of the theme's colours of places is this place's line. */
  line: string;
  menus: Menu[];
}

const code = (name: string, code: string): Item => ({ name, code });
const deed = (name: string, does: string): Item => ({ name, does });

/** The places, in the order they stand at the top of the window. */
export const PLACES: readonly Place[] = [
  {
    place: "data",
    name: "Data",
    key: "1",
    line: "place-data",
    menus: [
      {
        name: "Describe",
        groups: [
          {
            name: "First look",
            items: [code("Summary", "su"), code("Frequencies", "fr"), code("Describe", "de")],
          },
          {
            name: "Measures",
            items: [code("Correlations", "co"), code("Statistic", "st"), code("Reliability", "rl")],
          },
          { name: "Probability", items: [code("Calculator", "pr")] },
        ],
      },
      {
        name: "Transform",
        groups: [
          {
            name: "Rows",
            items: [
              code("Keep rows", "wh"),
              code("Drop missing", "na"),
              code("Duplicates", "du"),
              code("Sort", "so"),
              code("Sample", "sa"),
              code("First, last", "hd"),
            ],
          },
          {
            name: "Variables",
            items: [
              code("Keep, drop", "kv"),
              code("Rename", "rn"),
              code("Recode", "rc"),
              code("Labels", "lb"),
              code("Levels", "ca"),
            ],
          },
          {
            name: "Compute",
            items: [
              code("New variable", "nv"),
              code("Change where", "cv"),
              code("Bins", "ct"),
              code("By group", "wg"),
              code("Lags", "ld"),
              code("Score", "sc"),
              code("Dates", "dt"),
            ],
          },
          {
            name: "Reshape",
            items: [
              code("Merge", "mg"),
              code("Append", "ap"),
              code("Longer", "lo"),
              code("Wider", "wi"),
              code("Aggregate", "ag"),
              code("Panel", "pn"),
            ],
          },
        ],
      },
      {
        name: "Test",
        groups: [
          { name: "Means", items: [code("t test", "tt"), code("ANOVA", "av")] },
          { name: "Ranks", items: [code("Wilcoxon", "wx"), code("Kruskal–Wallis", "kw")] },
          {
            name: "Counts",
            items: [
              code("Proportions", "pt"),
              code("Chi-squared", "ch"),
              code("Fisher", "fi"),
              code("McNemar", "mn"),
            ],
          },
          {
            name: "Spread",
            items: [code("Variances", "ev"), code("Shapiro–Wilk", "sw"), code("K–S test", "ks")],
          },
          { name: "Many tests", items: [code("Adjust p", "pa")] },
        ],
      },
      {
        name: "Model",
        groups: [
          { name: "Linear", items: [code("Regression", "lg"), code("IV", "iv")] },
          { name: "Binary", items: [code("Logit, probit", "lp")] },
          {
            name: "After a fit",
            items: [
              code("Table", "ft"),
              code("Restrictions", "te"),
              code("Compare", "cf"),
              code("Marginal", "me"),
              code("Predictions", "pd"),
              code("Diagnostics", "dg"),
              code("ROC", "ro"),
              code("Instruments", "wk"),
            ],
          },
        ],
      },
      {
        name: "Graphics",
        groups: [
          {
            name: "Distributions",
            items: [
              code("Histogram", "hi"),
              code("Density", "dn"),
              code("Box", "bx"),
              code("Q–Q", "qq"),
              code("Bars", "ba"),
            ],
          },
          {
            name: "Relations",
            items: [code("Scatter", "sp"), code("Line", "li"), code("Heatmap", "hm")],
          },
          { name: "Your own", items: [code("Layered", "ly")] },
          { name: "Of a fit", items: [code("Coefficient plot", "cp")] },
          {
            name: "Causal graphs",
            items: [
              code("Draw", "da"),
              code("Adjust for", "aj"),
              code("Testable", "im"),
              code("Instruments", "ig"),
              code("Check a fit", "cg"),
              code("Check an instrument", "ci"),
              code("As a figure", "df"),
            ],
          },
        ],
      },
    ],
  },
  {
    place: "output",
    name: "Output",
    key: "2",
    line: "place-plots",
    menus: [
      {
        name: "Results",
        groups: [
          {
            name: "The chosen result",
            items: [
              deed("Show in Code", "show-in-code"),
              deed("Copy", "copy-result"),
              code("Export", "ex"),
              deed("Change", "change-result"),
            ],
          },
        ],
      },
      {
        name: "Report",
        groups: [
          {
            name: "Tables",
            items: [code("Regression", "rt"), code("Table 1", "ta"), code("Your own", "ot")],
          },
        ],
      },
    ],
  },
  {
    place: "code",
    name: "Code",
    key: "3",
    line: "place-script",
    menus: [
      {
        name: "Script",
        groups: [
          {
            name: "Run",
            items: [
              deed("Run all", "run-all"),
              deed("Run from cursor", "run-from-cursor"),
              deed("Stop", "stop"),
              deed("Check", "check"),
            ],
          },
          {
            name: "Write code",
            items: [
              code("Function", "fn"),
              code("Repeat", "rp"),
              code("Lists", "ls"),
              code("Messages", "ck"),
              code("Seed, timer", "sd"),
            ],
          },
        ],
      },
    ],
  },
  {
    place: "paper",
    name: "Paper",
    key: "4",
    line: "place-paper",
    menus: [
      {
        name: "Paper",
        groups: [
          {
            name: "Open",
            items: [
              deed("Writing", "paper-writing"),
              deed("Settings", "paper-settings"),
              deed("References", "paper-references"),
            ],
          },
          {
            name: "Paper",
            items: [
              code("New", "pp"),
              code("Cite", "cn"),
              deed("Export PDF", "paper-pdf"),
              deed("Close", "paper-close"),
            ],
          },
          { name: "Equations", items: [deed("Ready-made", "paper-equations")] },
        ],
      },
    ],
  },
];

/** The menus that are the same in every place, after the thin line. */
export const COMMON: readonly Menu[] = [
  {
    name: "Share",
    groups: [
      {
        name: "Share",
        items: [deed("Export project", "export-project"), deed("Open a zip", "open-zip")],
      },
    ],
  },
  {
    name: "View",
    groups: [
      { name: "Side pane", items: [deed("Files", "view-files")] },
      {
        name: "Paper",
        items: [
          deed("Wrap long lines", "paper-wrap"),
          deed("Spelling", "paper-spelling"),
          deed("Outline", "paper-outline"),
          deed("Page", "paper-page"),
        ],
      },
      {
        name: "Text size",
        items: [
          deed("Standard", "text-standard"),
          deed("Large", "text-large"),
          deed("Larger", "text-larger"),
        ],
      },
      {
        name: "Theme",
        items: [
          deed("As the computer", "theme-computer"),
          deed("Light", "theme-light"),
          deed("Dark", "theme-dark"),
        ],
      },
    ],
  },
  {
    name: "Help",
    groups: [
      {
        name: "Help",
        items: [
          deed("Help home", "help-home"),
          deed("Using Zemp Desktop", "help-using"),
          deed("The language", "help-language"),
          deed("The functions", "help-functions"),
          deed("The methods", "help-methods"),
          deed("Errors and warnings", "help-codes"),
        ],
      },
    ],
  },
];

/** What can be in front: a place, or Help, which is a tab and no place (step 11). */
export type Front = PlaceName | "help";

/** Help as the top of the window has it while it is open: after the places, with no key. */
export const HELP_TAB = {
  place: "help",
  name: "Help",
  line: "place-help",
  menus: [] as Menu[],
} as const;

/**
 * The methods the Mac's own File menu holds, under **Data files** (`docs/design/window.md`,
 * "The Mac's own menu bar"): they have a code and no place in the window's menus.
 */
export const DATA_FILES: readonly Item[] = [
  code("Open a data file", "op"),
  code("Open a shipped dataset", "ds"),
  code("Type in a small table", "ty"),
  code("Save a frame", "sv"),
];

/** The name an item is offered under: its code, or the name of what it does. */
export const idOf = (item: Item): string => item.code ?? item.does ?? item.name;

/** What the window does for an item, and why it cannot be done now, where it cannot. */
export interface Deed {
  run: () => void;
  /** Why the item cannot be used now; it is greyed, and says this in its tooltip. */
  unable?: string | null;
  /** What the item does, said when the pointer rests on it. */
  does?: string;
  /**
   * For an item that is a choice and not a command: whether it is the one chosen now, or is
   * on. Such an item bears a tick when it is, and its menu keeps a column for the ticks.
   */
  ticked?: boolean;
  /** A ticked item that is one of several of which one is chosen, and not on or off by itself. */
  among?: boolean;
}

/** An item as the menu bar shows it. */
export interface ShownItem extends Item {
  id: string;
  deed: Deed;
}

export interface ShownGroup {
  name: string;
  items: ShownItem[];
}

export interface ShownMenu {
  name: string;
  groups: ShownGroup[];
}

/**
 * The menus as they are shown: of each, the items the window offers a deed for, in the
 * table's order. A group with no such item is left out, and a menu with no group is not shown.
 */
export function shownOf(menus: readonly Menu[], deeds: Record<string, Deed>): ShownMenu[] {
  return menus
    .map((menu) => ({
      name: menu.name,
      groups: menu.groups
        .map((group) => ({
          name: group.name,
          items: group.items.flatMap((item): ShownItem[] => {
            const deed = deeds[idOf(item)];
            return deed === undefined ? [] : [{ ...item, id: idOf(item), deed }];
          }),
        }))
        .filter((group) => group.items.length > 0),
    }))
    .filter((menu) => menu.groups.length > 0);
}

/** The place of a name, or the first where the name is none. */
export function placeOf(name: string): Place {
  const found = PLACES.find((one) => one.place === name) ?? PLACES[0];
  if (found === undefined) throw new Error("the table of places is empty");
  return found;
}

/**
 * The place a key brings to the front: Command with the place's digit, and nothing else held
 * (Shift with Command-1 is **Start window**, in the Mac's own menu bar).
 */
export function placeOfKey(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}): PlaceName | null {
  if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return null;
  return PLACES.find((one) => one.key === event.key)?.place ?? null;
}

/** A place's name with what it holds that is not yet seen, in brackets: Code (4). */
export const counted = (name: string, unseen: number): string =>
  unseen > 0 ? `${name} (${unseen})` : name;

/** The count of results, as the status bar says it: 0 results, 1 result, 4 results. */
export const resultsSaid = (count: number): string =>
  `${count} ${count === 1 ? "result" : "results"}`;

/**
 * The first part of the status bar, where no run is going: **Ready** once the engine has said
 * which Zeff it is; before that, that it is starting; and where it did not start or has
 * ended, that there is none, which the window says the reason of above.
 */
export function stateSaid(engine: string | null, engineSaid: string | null): string {
  if (engineSaid !== null) return "No engine";
  return engine === null ? "Starting" : "Ready";
}

/** The items a menu has in one column; one of more stands in two. */
const ONE_COLUMN = 14;

/**
 * The groups of a menu in the columns they stand in: one, or, where the menu is long, two,
 * each of whole groups, and divided where the longer of the two is shortest.
 */
export function inColumns<G extends { items: readonly unknown[] }>(groups: readonly G[]): G[][] {
  // A group takes the height of its items and of its heading.
  const height = (some: readonly G[]): number =>
    some.reduce((sum, one) => sum + one.items.length + 1, 0);
  const items = groups.reduce((sum, one) => sum + one.items.length, 0);
  if (items <= ONE_COLUMN || groups.length < 2) return [[...groups]];
  const taller = (at: number): number =>
    Math.max(height(groups.slice(0, at)), height(groups.slice(at)));
  let best = 1;
  for (let at = 2; at < groups.length; at += 1) if (taller(at) < taller(best)) best = at;
  return [groups.slice(0, best), groups.slice(best)];
}
