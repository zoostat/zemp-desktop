// The fits a script makes (release 0.1, step 23; `docs/design/boxes.md`): what a box for
// after a fit is made on. Nothing here asks the engine: the reading is given.
//
// A fit is a name a statement binds to a call of a function that fits a model (`makes` of
// the table: `reg`, `glm`, `ivreg`). The script is what tells, and not the last run: the
// box's lines are written into the script and run with it.
import { callOf, writtenAt, type Reading } from "./calls";
import type { FitKind } from "./controls";
import { METHODS, type Method } from "./methods";

/** A fit of a script. */
export interface Fit {
  /** The name it is kept under. */
  name: string;
  kind: FitKind;
  /** The function that fitted it: `reg`. */
  by: string;
  /** The frame it was fitted on, by its name, where the call is made on one. */
  frame: string | null;
  /**
   * The names its formula has after the `~`, where the formula is written in the call:
   * the variables of the model, and whatever else is named there.
   */
  variables: string[] | null;
  /** Those, and its fixed effects (`fe: site`): what stands on the right of the model. */
  regressors: string[] | null;
  /** The names its `instruments:` has after the `~`; `null` where the call writes none. */
  instruments: string[] | null;
}

/** The names a formula has after its `~`, those of functions left out (`log` of `log(wage)`). */
export function namedAfter(formula: string): string[] | null {
  const at = formula.indexOf("~");
  if (at < 0) return null;
  const names = new Set<string>();
  for (const found of formula.slice(at + 1).matchAll(/([A-Za-z_]\w*)(\s*\()?/g)) {
    if (found[2] === undefined && found[1] !== undefined) names.add(found[1]);
  }
  return [...names];
}

/** The functions that fit a model, each with the kind of fit it gives. */
export const FITTING: ReadonlyMap<string, FitKind> = new Map(
  METHODS.flatMap((one) =>
    one.makes !== undefined && one.page !== null ? [[one.page, one.makes] as const] : [],
  ),
);

/**
 * The fits a script makes before a place, in the order they are made, each name once: a
 * name bound anew is what it was last bound to, and is a fit no longer where that is none.
 */
export function fitsOf(reading: Reading, before = Infinity): Fit[] {
  // A box asks at every drawing, of a reading that stays the same until its line changes.
  const known = read.get(reading) ?? new Map<number, Fit[]>();
  read.set(reading, known);
  const found = known.get(before) ?? fitsBefore(reading, before);
  known.set(before, found);
  return found;
}

const read = new WeakMap<Reading, Map<number, Fit[]>>();

function fitsBefore(reading: Reading, before: number): Fit[] {
  const fits = new Map<string, Fit>();
  reading.statements.forEach((statement, at) => {
    if (statement.from >= before || statement.binds === null) return;
    const { name } = statement.binds;
    fits.delete(name);
    const call = callOf(reading, at);
    const kind = call === null ? undefined : FITTING.get(call.name);
    if (call === null || kind === undefined || call.receiver === null) return;
    const on = reading.text.slice(call.receiver.from, call.receiver.to);
    const formula = call.args.find((one) => one.name === null);
    const option = (name: string): string | null => {
      const one = call.args.find((each) => each.kind === "option" && each.name === name);
      return one === undefined ? null : writtenAt(reading, one.value);
    };
    const variables = formula === undefined ? null : namedAfter(writtenAt(reading, formula.value));
    const fixed = option("fe");
    const instruments = option("instruments");
    fits.set(name, {
      name,
      kind,
      by: call.name,
      frame: /^[A-Za-z_]\w*/.exec(on)?.[0] ?? null,
      variables,
      regressors:
        variables === null || fixed === null
          ? variables
          : [...variables, ...(namedAfter(`~ ${fixed}`) ?? [])],
      instruments: instruments === null ? null : namedAfter(instruments),
    });
  });
  return [...fits.values()];
}

/**
 * Whether `compare` takes two fits together: a regression with a regression (`reg`,
 * `ivreg`), a fit by maximum likelihood with another. A run refuses the rest, and the
 * check before a run does not (held by `fits.node.test.ts`).
 */
export const comparable = (one: FitKind, other: FitKind): boolean =>
  (one === "binary") === (other === "binary");

/**
 * Whether a method's box may be made on a fit: by the kind the table names for the method,
 * and by the kinds the type of what its function is called on takes.
 */
export const takesFit = (
  wanted: Method["fit"],
  kinds: readonly FitKind[] | null,
  fit: Fit,
): boolean =>
  (wanted === undefined || wanted === "any" || wanted === fit.kind) &&
  (kinds === null || kinds.includes(fit.kind));
