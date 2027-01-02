// The box laid out (release 0.1, step 14e; `docs/design/boxes.md`, the owner's rules 2 and 3).
// What a box shows, from its line and its function, with nothing drawn: step 14c draws it.
//
// - **The first tab and More options.** On the first tab stand the arguments the function's
//   page writes by their place, the options that are the function's own, every argument a
//   variable is put into, and the options the line wrote when the box was opened. Under More
//   options stand the options the function shares with others (`level`, `weights`' kind)
//   that the line did not write. An option set under More options stays there while the box
//   is open: what was written at its opening is what counts, so that nothing jumps.
// - **What an argument is drawn as** is its control (step 14b), with one change: a field
//   that takes a variable or something written (`Var | Expr`, `Column<Float>`) is a slot for
//   a variable that may be typed into: an expression stands in it as it is written.
// - **The slots**, which the list of variables fills. A click on a variable puts it into a
//   slot of one, and puts it into or takes it out of a slot of several; a formula has two
//   slots, one on each side of its sign. Every click is a change of the line (`statement.ts`).
import type { Alternative, Argument } from "./arguments";
import { writtenAt } from "./calls";
import { shownOf, writtenOf, type Control, type Shown, type Signed } from "./controls";
import type { Method } from "./methods";
import { argumentSet, definedName, furtherOf, type Box, type Change } from "./statement";

/** An argument of the box's function, as the box shows it. */
export interface Field {
  name: string;
  argument: Argument;
  /** What it is drawn as. */
  control: Control;
  /** What the line writes for it, read into that control; `null` where it writes nothing. */
  shown: Shown | null;
  /** A slot of one variable that takes an expression too, typed into it. */
  typed: boolean;
  /** It is what the call is made on. */
  on: boolean;
}

/** A box laid out. */
export interface Layout {
  /** What the call is made on, which stands in the head of the box; `null` where it is made on nothing. */
  on: Field | null;
  /** The arguments of the first tab, in the function's order. */
  front: Field[];
  /** Those under More options. */
  more: Field[];
  /** The box has a slot, or on a frame a field that takes names, and so shows the list of variables. */
  variables: boolean;
  /** What the list holds is the shipped datasets, and not the variables of a frame. */
  datasets: boolean;
  /**
   * The values after the function's own, where it takes any number of them
   * (`fit.test(age == 0, distance == 0)`): one text, as written; `""` where the line gives
   * none, and `null` where the function takes none.
   */
  further: string | null;
  /**
   * The name of the variable the box's call makes, where the call is the value of a
   * definition (`region = base(region, "South")`); else `null`.
   */
  defined: string | null;
  /** The definitions the line writes, where the function takes them; else `null`. */
  definitions: { name: string; value: string }[] | null;
  /** What the line writes that the box has no control for, as written: named at its foot. */
  kept: string[];
}

/** The controls a variable is put into. */
const SLOTTED = new Set(["variable", "variables", "terms", "formula", "instruments"]);

/** The name of an alternative that is a type with nothing between brackets; else `null`. */
const plain = (one: Alternative): string | null =>
  one.kind === "type" && one.of.length === 0 ? one.name : null;

/** What may stand beside `Var` in a type whose field is a slot that may be typed into. */
const BESIDE_VAR = new Set(["Expr", "Formula", "Str", "Float"]);

/**
 * A field that takes a variable or something written in its place: `Var | Expr`, and a
 * column of values, which inside a verb is a variable or an expression of them. A condition
 * (`Column<Bool>`) is an expression as good as always, and is typed.
 */
function variableOrWritten(argument: Argument): boolean {
  const { alternatives } = argument.type;
  const names = alternatives.map(plain);
  if (names.length === 2 && names.includes("Var")) {
    return names.some((name) => name !== null && BESIDE_VAR.has(name));
  }
  return (
    alternatives.length > 0 &&
    alternatives.every(
      (one) =>
        one.kind === "type" &&
        one.name === "Column" &&
        !one.of.flat().some((of) => plain(of) === "Bool"),
    )
  );
}

/** The names of the arguments a box's line writes: asked once, as the box is opened. */
export const writtenIn = (box: Box): Set<string> =>
  new Set(box.match.given.flatMap((one) => (one.value === null ? [] : [one.argument.name])));

/**
 * Lay a box out. `first` is what its line wrote when it was opened (`writtenIn`), by which
 * the options of the first tab are told from those under More options. Of its method, what
 * the table says of its first tab and of its list, where it says something.
 */
export function layoutOf(
  box: Box,
  first: ReadonlySet<string>,
  method: Pick<Method, "first" | "list" | "defines" | "not_yet"> = {},
): Layout {
  const { reading, match, read } = box;
  const defines = read.arguments.some((one) => one.further && one.type.definition);
  const takesMore = read.arguments.some((one) => one.further && !one.type.definition);
  // What has no control: what fits no argument, and a definition given to a function that
  // takes none; in the order of the line.
  const kept = [...match.kept, ...(defines ? [] : match.definitions)];
  const layout: Layout = {
    on: null,
    front: [],
    more: [],
    variables: false,
    datasets: method.list === "datasets",
    further: takesMore ? (furtherOf(box) ?? "") : null,
    defined: definedName(box),
    definitions: defines
      ? match.definitions.map((one) => ({
          name: one.name ?? "",
          value: writtenAt(reading, one.value),
        }))
      : null,
    kept: kept.sort((a, b) => a.from - b.from).map((one) => writtenAt(reading, one)),
  };
  for (const given of match.given) {
    const { argument, value } = given;
    // An option a run refuses as yet has no control, unless the line writes it.
    if (value === null && method.not_yet?.includes(argument.name) === true) continue;
    let { control } = given;
    let typed = false;
    if (
      control.kind === "text" &&
      // The argument a new variable is named after is a variable, whatever its type says:
      // inside a verb `year(d)` is given a column of dates.
      (variableOrWritten(argument) || method.defines === argument.name)
    ) {
      control = { kind: "variable" };
      typed = true;
    }
    // With no list there is nothing to fill a slot from: the names are typed.
    if (method.list === "none" && SLOTTED.has(control.kind)) {
      control = { kind: "text", names: false };
    }
    const field: Field = {
      name: argument.name,
      argument,
      control,
      shown: value === null ? null : shownOf(control, reading, value),
      typed,
      on: given.on,
    };
    // A distribution is the first thing to choose, and too wide for the head.
    if (given.on && control.kind === "distribution") layout.front.unshift(field);
    else if (given.on) layout.on = field;
    else if (
      first.has(argument.name) ||
      (method.first?.includes(argument.name) ??
        (!argument.named || !argument.shared || SLOTTED.has(control.kind)))
    ) {
      layout.front.push(field);
    } else layout.more.push(field);
  }
  // Where the table names the first tab's arguments they stand in its order, and what the
  // line wrote beside them after those.
  const { first: named } = method;
  if (named !== undefined) {
    const place = (one: Field): number =>
      named.includes(one.name) ? named.indexOf(one.name) : named.length;
    layout.front.sort((a, b) => place(a) - place(b));
  }
  const fields = [...layout.front, ...layout.more];
  // A call made on a frame has the list too where a field or a definition takes names.
  const takesNames =
    defines || fields.some((one) => one.control.kind === "text" && one.control.names);
  layout.variables =
    fields.some((one) => slotsOf(one).length > 0) ||
    (method.list === undefined && layout.on?.control.kind === "frame" && takesNames);
  return layout;
}

/** A slot of a box, which the list of variables fills. */
export interface Slot {
  /** Its name among the slots of the box: `by`, `formula.left`. */
  id: string;
  /** The argument it is of. */
  field: string;
  side: "only" | "left" | "right";
  /** The word beside it where an argument has two: outcome and terms. */
  label: string | null;
  /** It takes several variables. */
  many: boolean;
  /** What it holds, in order. */
  holds: Signed[];
  /** The expression written in the place of a variable, which holds nothing of the list. */
  written: string | null;
}

const only = (text: string): Signed[] => [{ text, minus: false }];

/**
 * The slots of a field; none where it is no control of slots, or holds what slots cannot
 * show (a formula kept under a name, an outcome of two terms), which is then shown as it is
 * written.
 */
export function slotsOf(field: Field): Slot[] {
  const { control, shown, name } = field;
  // One that may be typed into is a slot whatever it holds.
  const written = field.typed && shown?.kind === "written" ? shown.text : null;
  if (!SLOTTED.has(control.kind) || (shown?.kind === "written" && written === null)) return [];
  const one = (many: boolean, holds: Signed[]): Slot[] => [
    { id: name, field: name, side: "only", label: null, many, holds, written },
  ];
  const two = (
    labels: [string, string],
    many: boolean,
    left: Signed[],
    right: Signed[],
  ): Slot[] => [
    { id: `${name}.left`, field: name, side: "left", label: labels[0], many, holds: left, written },
    {
      id: `${name}.right`,
      field: name,
      side: "right",
      label: labels[1],
      many: true,
      holds: right,
      written,
    },
  ];
  switch (control.kind) {
    case "variable":
      return one(false, shown?.kind === "variable" ? only(shown.name) : []);
    case "variables":
      return one(true, shown?.kind === "variables" ? shown.names.flatMap(only) : []);
    case "terms":
      return one(true, shown?.kind === "terms" ? shown.terms : []);
    case "formula": {
      const outcome = shown?.kind === "formula" ? shown.outcome : [];
      // One outcome, with no sign before it: anything else is shown as it is written.
      if (outcome.length > 1 || outcome[0]?.minus === true) return [];
      return two(
        ["outcome", "terms"],
        false,
        outcome,
        shown?.kind === "formula" ? shown.terms : [],
      );
    }
    case "instruments":
      return two(
        ["instrumented", "instruments"],
        true,
        shown?.kind === "instruments" ? shown.instrumented : [],
        shown?.kind === "instruments" ? shown.instruments : [],
      );
    default:
      return [];
  }
}

/** Every slot of some fields, in their order. */
export const slotsAmong = (fields: readonly Field[]): Slot[] => fields.flatMap(slotsOf);

/** The constant alone, which stands after the sign of a formula with no terms yet. */
const isConstant = (terms: readonly Signed[]): boolean =>
  terms.length === 1 && terms[0]?.text === "1" && terms[0].minus === false;

/** What a slot holds with a name put in: instead of what a slot of one held; into or out of a slot of several. */
function withName(slot: Slot, name: string): Signed[] {
  if (!slot.many) return only(name);
  if (slot.holds.some((one) => one.text === name))
    return slot.holds.filter((one) => one.text !== name);
  return [...(isConstant(slot.holds) ? [] : slot.holds), ...only(name)];
}

/** The value of a field with one of its slots holding something else, as Zeff; `null` for nothing. */
function valueWith(field: Field, slot: Slot, holds: Signed[]): string | null {
  const { control, shown } = field;
  const names = holds.map((one) => one.text);
  switch (control.kind) {
    case "variable":
      return names[0] ?? null;
    case "variables":
      // One variable is written bare and several between brackets, as the lines the engine
      // ships write them (one variable bare in 144 places of 166).
      if (names.length === 0) return null;
      return writtenOf({ kind: "variables", names, listed: false });
    case "terms":
      return holds.length === 0 ? null : writtenOf({ kind: "terms", terms: holds });
    case "formula": {
      const was = shown?.kind === "formula" ? shown : { outcome: [], terms: [] };
      const outcome = slot.side === "left" ? holds : was.outcome;
      const terms = slot.side === "right" ? holds : was.terms;
      if (outcome.length === 0 && (terms.length === 0 || isConstant(terms))) return null;
      return writtenOf({ kind: "formula", outcome, terms });
    }
    case "instruments": {
      const was = shown?.kind === "instruments" ? shown : { instrumented: [], instruments: [] };
      const instrumented = slot.side === "left" ? holds : was.instrumented;
      const instruments = slot.side === "right" ? holds : was.instruments;
      if (instrumented.length === 0 && (instruments.length === 0 || isConstant(instruments))) {
        return null;
      }
      return writtenOf({ kind: "instruments", instrumented, instruments });
    }
    default:
      return null;
  }
}

/** The line after a click on a variable of the list, with a slot chosen. */
export function put(box: Box, field: Field, slot: Slot, name: string): Change {
  return argumentSet(box, field.name, valueWith(field, slot, withName(slot, name)));
}

/** What a slot is called: its argument, and its side of it where the argument has two. */
export const slotName = (slot: Slot): string =>
  slot.label === null ? slot.field : `${slot.field}, ${slot.label}`;

/** The slots a term may be typed into: those of a formula, of fixed effects, of instruments. */
export const takesTerms = (field: Field): boolean =>
  field.control.kind === "formula" ||
  field.control.kind === "terms" ||
  field.control.kind === "instruments";

/**
 * The line after a term is typed into a slot of terms (`log(wage)`, `age * tenure`, `- 1`):
 * instead of what a slot of one held, and after what a slot of several holds. One it holds
 * already is not put in twice, and is not taken out as a click takes it.
 */
export function typedInto(box: Box, field: Field, slot: Slot, typed: string): Change {
  const text = typed.trim();
  const minus = slot.many && text.startsWith("-");
  const term: Signed = { text: minus ? text.slice(1).trim() : text, minus };
  const held = slot.holds.some((one) => one.text === term.text && one.minus === term.minus);
  const holds = !slot.many
    ? [term]
    : held
      ? slot.holds
      : [...(isConstant(slot.holds) && !minus ? [] : slot.holds), term];
  return argumentSet(box, field.name, valueWith(field, slot, holds));
}

/** The line with one of the things a slot holds taken out of it. */
export function taken(box: Box, field: Field, slot: Slot, at: number): Change {
  const holds = slot.holds.filter((_, place) => place !== at);
  return argumentSet(box, field.name, valueWith(field, slot, holds));
}

/**
 * Whether a slot is still to fill: it holds nothing, or it is the terms of a formula and
 * holds the constant alone, which the first term put in stands instead of.
 */
export const toFill = (slot: Slot): boolean =>
  (slot.holds.length === 0 && slot.written === null) ||
  (slot.side === "right" && isConstant(slot.holds));

/**
 * The slot a click on a variable goes to where none is chosen: the first still to fill of
 * those the method's own line fills (`own`, by their fields), or the first of all, or else
 * the first that takes several.
 */
export function firstSlot(slots: readonly Slot[], own: readonly string[] = []): string | null {
  const free =
    slots.find((one) => toFill(one) && own.includes(one.field)) ??
    slots.find(toFill) ??
    slots.find((one) => one.many);
  return free?.id ?? null;
}

/**
 * The slot chosen after one was filled: a slot of several stays chosen, to take the next;
 * a slot of one, now filled, passes on to the next one still to fill after it, or before it
 * where none follows. Where none is to fill it stays. Those the method's own line fills
 * (`own`, by their fields) come before the others: a t test goes from its variable to its
 * group, and not to the second variable of a paired one.
 */
export function slotAfter(slots: readonly Slot[], id: string, own: readonly string[] = []): string {
  const at = slots.findIndex((one) => one.id === id);
  const filled = slots[at];
  if (filled === undefined || filled.many) return id;
  const free = [...slots.slice(at + 1), ...slots.slice(0, at)].filter(toFill);
  const next = free.find((one) => own.includes(one.field)) ?? free[0];
  return next?.id ?? id;
}

/** The names the slots of a box hold: marked in the list of variables. */
export const inUse = (slots: readonly Slot[]): Set<string> =>
  new Set(slots.flatMap((one) => (toFill(one) ? [] : one.holds.map((held) => held.text))));

/**
 * The names a slot cannot take, greyed in the list: what stands on the other side of its
 * formula, since a variable is not on both. The engine's page says of a `Var` nothing of
 * the types it takes, so nothing else is known to be refused, and nothing else is greyed.
 */
export function refusedBy(slots: readonly Slot[], id: string): Set<string> {
  const slot = slots.find((one) => one.id === id);
  if (slot === undefined || slot.side === "only") return new Set();
  const other = slots.find((one) => one.field === slot.field && one.side !== slot.side);
  return new Set(other?.holds.map((held) => held.text) ?? []);
}

/**
 * The words ticked of a list of words with one of them ticked or unticked, in the order the
 * engine gives the words, as Zeff; `null` for none.
 */
export function ticked(
  words: readonly string[],
  now: readonly string[],
  word: string,
): string | null {
  const next = words.filter((one) => (one === word ? !now.includes(one) : now.includes(one)));
  return next.length === 0 ? null : writtenOf({ kind: "ticks", words: next });
}
