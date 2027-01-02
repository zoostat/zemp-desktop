// The 86 methods, as the app reads them (release 0.1, step 14c): the table of
// `docs/design/methods.json`, which the design says the menus, the boxes and the search
// start from. What each part means is said in `docs/design/boxes.md`.
import design from "../../docs/design/methods.json" with { type: "json" };
import type { FitKind } from "./controls";
import type { LayerRule } from "./layers";

/** What a method's call is made on. */
export type MadeOn = "frame" | "fit" | "graph" | "plot" | "dist" | "none";

/** Another function of a method: a task of its box, with a tab of its own (the owner's rule 2). */
export interface Task {
  page: string;
  /** The line it writes in the first example project. */
  lines: string[];
}

export interface Method {
  /** The two-letter code. */
  code: string;
  /** The method's name in full, as the head of its box shows it. */
  title: string;
  /** Its name in a menu, where that is shorter. */
  short?: string;
  /** The engine's help page the box is generated from, by the name the page is asked by. */
  page: string | null;
  /**
   * The commands of SPSS that do it, by which the search finds it. What R and Stata call it
   * is the engine's to say; of SPSS the engine's pages say nothing (step 26).
   */
  spss?: string[];
  on: MadeOn;
  /** For a method after a fit, the kind of fit it needs. */
  fit?: string;
  plot?: boolean;
  /**
   * The arguments of the first tab, in their order there, where the function's own rule
   * (its own options in front, in its order) does not serve: it has more than a tab should
   * hold, or one it shares with others is what a reader sets first. The others stand under
   * More options.
   */
  first?: string[];
  /**
   * The options the engine refuses a run without, where its check before a run does not yet
   * say so (`family:` of `glm`; `models.node.test.ts` holds each to be so). A box does not
   * write its lines while one is lacking.
   */
  required?: string[];
  /**
   * The options the engine's page names and a run refuses as yet, where its check before a
   * run does not say so (`fe:` of `glm`, which a later Zeff brings; held to be so by the
   * same test). A box has no control for one, unless the line it opens on writes it.
   */
  not_yet?: string[];
  /**
   * A script may hold one call of the method's function: a run refuses a second, and the
   * check before a run does not say so (`seed`; held by `script.node.test.ts`).
   */
  once?: boolean;
  /** For a method that fits a model, the kind of fit it gives. */
  makes?: FitKind;
  /**
   * The options that are for some kinds of fit only, each with those kinds, and the words of
   * an option that are (`kind: binned`): a run refuses one on a fit of another kind, and the
   * check before a run does not say so (held to be so by `fits.node.test.ts`). A box has no
   * control for such an option on a fit it is not for, and greys such a word.
   */
  only_for?: Record<string, FitKind[]>;
  /**
   * The options that go with some words of another only (`bins:` with `kind: histogram`): a
   * run refuses one without, and the check before a run does not say so (held by the same
   * test). A box has no control for one until the other is set to such a word.
   */
  goes_with?: Record<string, Record<string, string[]>>;
  /**
   * The arguments that take names of the fitted model only, each with which of them: its
   * `variables` (`vars` of `margins`), its `regressors`, the fixed effects among them
   * (`exposure` of `check`), or its `instruments`. A run refuses any other, and the check
   * before a run does not (held to be so by `fits.node.test.ts` and `graphs.node.test.ts`).
   * Their slots grey what the fit has not.
   */
  of_model?: Record<string, "variables" | "regressors" | "instruments">;
  /**
   * The arguments that take a variable of the graph that was measured: a run refuses one
   * named under `latent`, and the check before a run does not (held by the same test).
   */
  measured?: string[];
  /**
   * For a plot built in layers, the layers its box offers, each with what a run refuses it
   * without and with, which the check before a run does not say (held to be so by
   * `plots.node.test.ts`).
   */
  layers?: Record<string, LayerRule>;
  /** The other functions of the method, each a tab beside the first: `tail` beside `head`. */
  tasks?: Task[];
  /**
   * For a function whose call is the value of a definition, the argument the definition is
   * named after: `region = base(region, "South")`.
   */
  defines?: string;
  /** Of two methods that share a function, the option a call of this one writes. */
  told_by?: string;
  /**
   * What the box lists, where that is not the variables of a frame: the shipped datasets,
   * the variables of the graph it is of, or nothing.
   */
  list?: "datasets" | "nodes" | "none";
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

/** The pages of the functions of a method, its own first: a tab each. */
export const pagesOf = (method: Method): string[] =>
  method.page === null ? [] : [method.page, ...(method.tasks ?? []).map((one) => one.page)];

/** The lines a function of a method writes, by its page. */
export const linesOf = (method: Method, page: string): string[] =>
  method.tasks?.find((one) => one.page === page)?.lines ?? method.lines;
