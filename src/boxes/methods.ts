// The 86 methods, as the app reads them (release 0.1, step 14c): the table of
// `docs/design/methods.json`, which the design says the menus, the boxes and the search
// start from. What each part means is said in `docs/design/boxes.md`.
import design from "../../docs/design/methods.json" with { type: "json" };

/** What a method's call is made on. */
export type MadeOn = "frame" | "fit" | "graph" | "plot" | "dist" | "none";

export interface Method {
  /** The two-letter code. */
  code: string;
  /** The method's name in full, as the head of its box shows it. */
  title: string;
  /** Its name in a menu, where that is shorter. */
  short?: string;
  /** The engine's help page the box is generated from, by the name the page is asked by. */
  page: string | null;
  on: MadeOn;
  /** For a method after a fit, the kind of fit it needs. */
  fit?: string;
  plot?: boolean;
  /**
   * The arguments of the first tab, where the function has more of its own than a tab
   * should hold; the others stand under More options.
   */
  first?: string[];
  /** What the box lists, where that is not the variables of a frame: the shipped datasets, or nothing. */
  list?: "datasets" | "none";
  /** The argument a new box names its result after, until the reader types a name. */
  named?: string;
  /** Lines run first, in the first example project. */
  need?: string[];
  /** The lines the design writes for it in the first example project. */
  lines: string[];
  /** Companion statements of the same method. */
  also?: string[];
  /** One of the three boxes that are not one function's call. */
  special?: string;
  /** The release of Zeff that brings the function, where the engine carried has it not. */
  later?: string;
}

/** The line the first example project begins with, which the lines a method needs build on. */
export const PRELUDE: readonly string[] = design.prelude;

/** The lines a method's own may need above them: the example project's first, then its own. */
export const needOf = (method: Method): string[] =>
  // A shipped dataset is named bare in its call, and is no name of the script.
  method.list === "datasets" ? [] : [...PRELUDE, ...(method.need ?? [])];

export const METHODS: readonly Method[] = (
  design.families as unknown as { methods: Method[] }[]
).flatMap((family) => family.methods);

/** The method of a code; `null` where no method has it. */
export const methodOf = (code: string): Method | null =>
  METHODS.find((one) => one.code === code) ?? null;
