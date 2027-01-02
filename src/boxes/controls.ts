// The control of each argument of a function, the arguments a call writes matched to its
// function's, and a value read into its control and written back (release 0.1, step 14b;
// `docs/design/boxes.md`, "The control for each type of argument").
//
// A box is generated from what the engine says of a function (step 13b), and the type of an
// argument decides its control, by the design's table. Nothing here draws anything: a control
// is named here, with what it needs to be drawn (its words, whether its number is whole), and
// step 14c draws it.
//
// A control reads a value into its parts (the terms of a formula, the variables of a list)
// from the shape the engine's own parser gives of it (`calls.ts`), never by a reader of this
// app's. A value its control cannot show (a tick given `ready()`, a choice given a name that
// is none of its words) is kept as it is written and shown so: a box never rewrites what it
// does not understand.
//
// Which argument of the function a written argument is, is the language's rule (Language
// Reference, section 3.1, "Calls" and "Methods"): the values given by place are the function's
// arguments in its order, what the call is made on being the first; `name: value` is the
// argument of that name, whether or not the function's page writes it as an option. Where a
// function takes any number of values (`print(x, ..., sep: Str)`), those given by place fill
// its arguments written by place and are then the further ones: its options are given by
// their names alone.
import type { Alternative, Argument, FunctionRead } from "./arguments";
import type { Call, Reading, Shape, Span, Term, Written } from "./calls";

/** The control of an argument. */
export type Control =
  /** `Bool`: a tick. */
  | { kind: "tick" }
  /** A fixed list of words: a choice, the default marked. */
  | { kind: "choice"; words: string[] }
  /** Words beside another type: a choice with a field for the other, a number or a text. */
  | { kind: "choiceOr"; words: string[]; other: "number" | "text"; whole: boolean }
  /** A list of words from a fixed list: several ticks. */
  | { kind: "ticks"; words: string[] }
  /** `Var`: one slot filled from the list of variables. */
  | { kind: "variable" }
  /** `Vars`: a slot that takes several variables, in the order clicked. */
  | { kind: "variables" }
  /** `Formula`: an outcome slot and a slot of terms. */
  | { kind: "formula" }
  /** `Terms`: a slot of fixed-effect variables. */
  | { kind: "terms" }
  /** `Instruments`: the instrumented terms, and the instruments left out of the equation. */
  | { kind: "instruments" }
  /** `Frame`: a choice among the frames of the session. */
  | { kind: "frame" }
  /**
   * A fit (`Result`, `RegFit`, `GlmFit`, `IvFit`): a choice among the fits the script makes;
   * `kinds` where the type takes only some kinds of fit.
   */
  | { kind: "fit"; kinds: FitKind[] | null }
  /** Several fits (`List<Result>`): those the script makes, each put in or taken out. */
  | { kind: "fits" }
  /** A causal graph (`Dag`): a choice among the graphs the script makes. */
  | { kind: "graph" }
  /** Definitions: a table of new names and expressions, written `name = expr`. */
  | { kind: "definitions" }
  /** `Int`, `Float`: a number field showing the default. */
  | { kind: "number"; whole: boolean }
  /** `Distribution`: a choice among the families, and a field for its parameters. */
  | { kind: "distribution" }
  /** Anything else: a text field; `names` where it receives the names of variables at the cursor. */
  | { kind: "text"; names: boolean };

/**
 * The families of distributions a box offers, by Zeff's names, each with its name in words.
 * The two made of other distributions (`truncated`, `mixture`) are typed.
 */
export const DISTRIBUTIONS: readonly { name: string; title: string }[] = [
  { name: "normal", title: "Normal" },
  { name: "t", title: "Student's t" },
  { name: "chi2", title: "Chi-squared" },
  { name: "f", title: "F" },
  { name: "binomial", title: "Binomial" },
  { name: "poisson", title: "Poisson" },
  { name: "uniform", title: "Uniform" },
  { name: "exponential", title: "Exponential" },
  { name: "lognormal", title: "Log-normal" },
  { name: "gamma", title: "Gamma" },
  { name: "beta", title: "Beta" },
  { name: "weibull", title: "Weibull" },
  { name: "logistic", title: "Logistic" },
  { name: "negbinomial", title: "Negative binomial" },
  { name: "hypergeometric", title: "Hypergeometric" },
  { name: "tukey", title: "Studentized range (Tukey)" },
];

/** The family a distribution is written with (`t`, of `dist.t(df: 24)`); `null` where it is none of these. */
export const familyOf = (written: string): string | null =>
  /^\s*dist\.(\w+)\s*\(/.exec(written)?.[1] ?? null;

/** The types whose values are written with the names of variables. */
const OF_NAMES = new Set(["Var", "Vars", "Expr", "Formula", "Terms", "Term", "Column"]);

const isOfNames = (one: Alternative): boolean => one.kind === "type" && OF_NAMES.has(one.name);

/** The kinds of fit: by `reg`, by `glm` and by `ivreg`. */
export type FitKind = "linear" | "binary" | "iv";

/** The types a fit is given as, each with the kind it is of; `null` for any. */
const FITS: ReadonlyMap<string, FitKind | null> = new Map([
  ["Result", null],
  ["RegFit", "linear"],
  ["GlmFit", "binary"],
  ["IvFit", "iv"],
]);

/** The name of an alternative that is a type with nothing between brackets; else `null`. */
const plain = (one: Alternative | undefined): string | null =>
  one !== undefined && one.kind === "type" && one.of.length === 0 ? one.name : null;

/** The control of an argument, by its type as step 13b reads it. */
export function controlOf(argument: Argument): Control {
  const { type, words } = argument;
  if (type.definition) return { kind: "definitions" };
  if (argument.wordsOnly) return { kind: "choice", words };
  const types = type.alternatives.filter((one) => one.kind !== "word");
  const [first, second] = types;
  // A truth a call must give (the condition of `assert`) is an expression, and never a tick.
  if (types.length === 1 && plain(first) === "Bool" && !argument.named) {
    return { kind: "text", names: false };
  }
  if (words.length > 0) {
    const other = types.length === 1 ? plain(first) : null;
    const number = other === "Int" || other === "Float";
    return { kind: "choiceOr", words, other: number ? "number" : "text", whole: other === "Int" };
  }
  if (types.length === 1 && first !== undefined && first.kind === "type") {
    const members = first.of[0];
    if (
      first.name === "List" &&
      first.of.length === 1 &&
      members !== undefined &&
      members.length > 0 &&
      members.every((one) => one.kind === "word")
    ) {
      return { kind: "ticks", words: argument.listWords };
    }
    switch (plain(first)) {
      case "Bool":
        return { kind: "tick" };
      case "Var":
        return { kind: "variable" };
      case "Vars":
        return { kind: "variables" };
      case "Formula":
        return { kind: "formula" };
      case "Terms":
        return { kind: "terms" };
      case "Instruments":
        return { kind: "instruments" };
      case "Frame":
        return { kind: "frame" };
      case "Dag":
        return { kind: "graph" };
      case "Distribution":
        return { kind: "distribution" };
      case "Int":
        return { kind: "number", whole: true };
      case "Float":
        return { kind: "number", whole: false };
      default:
    }
  }
  // What is cited (`Result | Var`): a fit, which the boxes are made on, or a bare name.
  if (types.length === 2 && plain(first) === "Result" && plain(second) === "Var") {
    return { kind: "fit", kinds: null };
  }
  const [members] = first?.kind === "type" && first.name === "List" ? first.of : [];
  if (types.length === 1 && members?.length === 1 && plain(members[0]) === "Result") {
    return { kind: "fits" };
  }
  // A fit, of any kind or of those its type names (`RegFit | GlmFit`); where it may be
  // several too (`Result | List<Result>`) one is chosen, and a list is written.
  const isFits = (one: Alternative): boolean =>
    one.kind === "type" &&
    one.name === "List" &&
    one.of.length === 1 &&
    one.of.flat().every((of) => FITS.has(plain(of) ?? ""));
  const fits = types.filter((one) => !isFits(one)).map((one) => FITS.get(plain(one) ?? ""));
  if (fits.length > 0 && fits.every((one) => one !== undefined)) {
    const kinds = fits.filter((one) => one !== null && one !== undefined);
    return { kind: "fit", kinds: kinds.length === fits.length ? kinds : null };
  }
  // One variable or several.
  if (types.length === 2 && [plain(first), plain(second)].sort().join(" ") === "Var Vars") {
    return { kind: "variables" };
  }
  const names = types.some(
    (one) =>
      isOfNames(one) ||
      (one.kind === "type" && one.name === "List" && one.of.flat().some(isOfNames)),
  );
  return { kind: "text", names };
}

/** A control in a few words, as the tables of the tests name it. */
export function controlNamed(control: Control): string {
  switch (control.kind) {
    case "choiceOr":
      if (control.other === "text") return "choice or text";
      return control.whole ? "choice or whole number" : "choice or number";
    case "number":
      return control.whole ? "whole number" : "number";
    case "text":
      return control.names ? "text with names" : "text";
    default:
      return control.kind;
  }
}

/** An argument of the function, and what a call writes for it. */
export interface Given {
  argument: Argument;
  control: Control;
  /** It is what a method is called on. */
  on: boolean;
  /** Where its value is written and what as; `null` where the call does not write it. */
  value: (Span & { shape: Shape }) | null;
  /** The argument of the call that writes it; `null` where what the call is made on does, or nothing. */
  written: Written | null;
}

/** The arguments a call writes, matched to its function's. */
export interface Matched {
  /** The function's arguments in its order, what it is called on first; those for any number of values left out. */
  given: Given[];
  /** Those of them a value given by its place may be, in the order of the places. */
  places: Given[];
  /** The definitions written, where the function takes them. */
  definitions: Written[];
  /** The values given by place after the function's own, where it takes any number. */
  further: Written[];
  /**
   * What fits no argument of the function: an option it does not have or that is written
   * twice, a value too many, a definition it does not take, what is spread. A box keeps
   * these as written and names them at its foot.
   */
  kept: Written[];
}

/**
 * Match what a call writes to the arguments of its function. `family` says that what stands
 * before the dot is no value but a family of functions (`dist.normal()`), which is no
 * argument.
 */
export function matched(call: Call, read: FunctionRead, family = false): Matched {
  const all = read.receiver === null ? read.arguments : [read.receiver, ...read.arguments];
  const fixed = all.filter((one) => !one.further);
  const given: Given[] = fixed.map((argument) => ({
    argument,
    control: controlOf(argument),
    on: argument === read.receiver,
    value: null,
    written: null,
  }));
  const takesDefinitions = all.some((one) => one.further && one.type.definition);
  const takesFurther = all.some((one) => one.further && !one.type.definition);
  const byPlace = takesFurther ? given.filter((one) => !one.argument.named) : given;
  const found: Matched = { given, places: byPlace, definitions: [], further: [], kept: [] };
  let place = 0;
  if (call.receiver !== null && !family) {
    const first = byPlace[0];
    // A function may be called on a value though its page gives it no such argument
    // (`m1.cite()`, of `cite(name)`): what it is called on is that first one all the same.
    if (first !== undefined) Object.assign(first, { value: call.receiver, on: true });
    place = 1;
  }
  for (const arg of call.args) {
    const value = { ...arg.value, shape: arg.shape };
    if (arg.kind === "place") {
      const slot = byPlace[place];
      place += 1;
      if (slot !== undefined) Object.assign(slot, { value, written: arg });
      else (takesFurther ? found.further : found.kept).push(arg);
    } else if (arg.kind === "option") {
      const slot = given.find((one) => one.argument.name === arg.name);
      if (slot !== undefined && slot.value === null) Object.assign(slot, { value, written: arg });
      else found.kept.push(arg);
    } else if (arg.kind === "definition" && takesDefinitions) found.definitions.push(arg);
    else found.kept.push(arg);
  }
  return found;
}

/**
 * What a reader typed into a field, as Zeff writes it. A field that takes only text (a path,
 * a delimiter) is typed without quotation marks, and they are put round it; a sheet of a
 * workbook, a text or a whole number, is a number where a number is typed. What is typed
 * with its marks is taken as it is. Pairs (`1 => "low", 2 => "high"`), where a field takes
 * them, have their brackets put round them, and so has a list (`20, 30, 40`), whose texts
 * have their quotation marks too (`low, high`) where it holds only texts. In a field that holds more than a text now
 * (`held`), such as a name of the script, everything is taken as it is. A `\` is Zeff's own
 * (`\t` is a tab).
 */
export function typedAs(argument: Argument, held: string | null, typed: string): string {
  const others = argument.type.alternatives.filter((one) => one.kind !== "word");
  const named = (name: string): boolean =>
    others.some((one) => one.kind === "type" && one.name === name);
  if (held !== null && !/^(r?"|-?\d|\[)/.test(held)) return typed;
  // A blank alone is a text too: a file whose values stand apart by one.
  const text = typed.trim() === "" ? typed : typed.trim();
  if (named("Mapping")) {
    if (text.startsWith("[")) return text;
    if (text.includes("=>")) return /^r?"[^"]*"$/.test(text) ? text : `[${text}]`;
  }
  const list = others.find((one) => one.kind === "type" && one.name === "List");
  // Beside another type (`Float | List`), what has a comma is the list.
  if (list?.kind === "type" && (others.length === 1 || text.includes(","))) {
    return listed(list.of, text) ?? typed;
  }
  const texts = others.every(
    (one) => one.kind === "type" && ["Str", "Int", "Mapping"].includes(one.name),
  );
  if (typed === "" || !texts || !named("Str")) return typed;
  if (/^r?"/.test(text) || (named("Int") && /^-?\d+$/.test(text))) return text;
  const words = argument.type.alternatives.some((one) => one.kind === "word" && one.word === text);
  return words ? text : `"${text.replace(/\\.|"/g, (one) => (one === '"' ? '\\"' : one))}"`;
}

/** A list typed without its brackets, as Zeff writes it; `null` where that is not what was typed. */
function listed(of: Alternative[][], text: string): string | null {
  // One with a bracket of any kind is written out already, or is a call.
  if (/[[\]()]/.test(text)) return null;
  const [holds] = of;
  const only = holds?.length === 1 && holds[0]?.kind === "type" ? holds[0].name : null;
  const number = /^-?(\d+(\.\d*)?|\.\d+|Inf)$/;
  if (!text.includes(",")) return only === "Float" && number.test(text) ? `[${text}]` : null;
  if (only !== "Str" || text.includes('"')) return `[${text}]`;
  return `[${text
    .split(",")
    .map((one) => `"${one.trim()}"`)
    .join(", ")}]`;
}

/** A term as a control shows it: its text, and whether a `-` stands before it. */
export interface Signed {
  text: string;
  minus: boolean;
}

/** What a control shows of a value. */
export type Shown =
  | { kind: "tick"; on: boolean }
  | { kind: "choice"; word: string }
  /** The word chosen, or what is written in the field for the other type. */
  | { kind: "choiceOr"; word: string | null; other: string | null }
  | { kind: "ticks"; words: string[] }
  | { kind: "variable"; name: string }
  /** The variables, and whether they are written between brackets: one alone need not be. */
  | { kind: "variables"; names: string[]; listed: boolean }
  | { kind: "formula"; outcome: Signed[]; terms: Signed[] }
  | { kind: "terms"; terms: Signed[] }
  | { kind: "instruments"; instrumented: Signed[]; instruments: Signed[] }
  | { kind: "frame"; name: string }
  | { kind: "fit"; name: string }
  /** The fits of a list, in the order they are written. */
  | { kind: "fits"; names: string[] }
  | { kind: "graph"; name: string }
  | { kind: "number"; text: string }
  | { kind: "text"; text: string }
  /** As it is written: its control cannot show it. */
  | { kind: "written"; text: string };

/** Read a value into its control; `written` where the control cannot show it. */
export function shownOf(control: Control, reading: Reading, value: Span & { shape: Shape }): Shown {
  const text = reading.text.slice(value.from, value.to);
  const { shape } = value;
  const signed = (terms: Term[]): Signed[] =>
    terms.map((term) => ({ text: reading.text.slice(term.from, term.to), minus: term.minus }));
  const written: Shown = { kind: "written", text };
  switch (control.kind) {
    case "tick":
      return shape.kind === "bool" ? { kind: "tick", on: shape.value } : written;
    case "choice":
      return shape.kind === "name" && control.words.includes(shape.name)
        ? { kind: "choice", word: shape.name }
        : written;
    case "choiceOr":
      if (shape.kind === "name" && control.words.includes(shape.name)) {
        return { kind: "choiceOr", word: shape.name, other: null };
      }
      return control.other === "text" || shape.kind === "number"
        ? { kind: "choiceOr", word: null, other: text }
        : written;
    case "ticks": {
      if (shape.kind !== "list") return written;
      const words = shape.items.map((item) => (item.shape.kind === "name" ? item.shape.name : ""));
      return words.every((word) => control.words.includes(word))
        ? { kind: "ticks", words }
        : written;
    }
    case "variable":
      return shape.kind === "name" ? { kind: "variable", name: text } : written;
    case "variables":
      if (shape.kind === "name") return { kind: "variables", names: [text], listed: false };
      if (shape.kind !== "list") return written;
      return {
        kind: "variables",
        names: shape.items.map((item) => reading.text.slice(item.from, item.to)),
        listed: true,
      };
    case "formula":
      // A formula with nothing before its sign is one all the same, its outcome not yet given.
      return shape.kind === "formula"
        ? { kind: "formula", outcome: signed(shape.left), terms: signed(shape.right) }
        : written;
    case "terms":
      if (shape.kind === "sum") return { kind: "terms", terms: signed(shape.terms) };
      return shape.kind === "name" || shape.kind === "other"
        ? { kind: "terms", terms: [{ text, minus: false }] }
        : written;
    case "instruments":
      return shape.kind === "formula"
        ? {
            kind: "instruments",
            instrumented: signed(shape.left),
            instruments: signed(shape.right),
          }
        : written;
    case "frame":
      return shape.kind === "name" ? { kind: "frame", name: text } : written;
    case "fit":
      return shape.kind === "name" ? { kind: "fit", name: text } : written;
    case "fits": {
      if (shape.kind !== "list") return written;
      const names = shape.items.flatMap((one) =>
        one.shape.kind === "name" ? [one.shape.name] : [],
      );
      return names.length === shape.items.length ? { kind: "fits", names } : written;
    }
    case "graph":
      return shape.kind === "name" ? { kind: "graph", name: text } : written;
    case "number":
      return shape.kind === "number" ? { kind: "number", text } : written;
    case "distribution":
    case "text":
      return { kind: "text", text };
    case "definitions":
      // A definition is an argument of its own kind, and not the value of one.
      return written;
  }
}

/** Terms written as a sum: `a + b - 1`. */
const summed = (terms: readonly Signed[]): string =>
  terms
    .map((term, at) => {
      if (at === 0) return term.minus ? `-${term.text}` : term.text;
      return `${term.minus ? " - " : " + "}${term.text}`;
    })
    .join("");

/**
 * The two sides of a formula about its sign. Nothing before the sign is written so (`~ a + b`),
 * which the engine reads; nothing after it is not Zeff, and is written `1`, the constant alone.
 */
const sided = (left: readonly Signed[], right: readonly Signed[]): string =>
  `${left.length === 0 ? "" : `${summed(left)} `}~ ${right.length === 0 ? "1" : summed(right)}`;

/** The value a control shows, written as Zeff. */
export function writtenOf(shown: Shown): string {
  switch (shown.kind) {
    case "tick":
      return shown.on ? "true" : "false";
    case "choice":
      return shown.word;
    case "choiceOr":
      return shown.word ?? shown.other ?? "";
    case "ticks":
      return `[${shown.words.join(", ")}]`;
    case "fits":
      return `[${shown.names.join(", ")}]`;
    case "variable":
    case "frame":
    case "fit":
    case "graph":
      return shown.name;
    case "variables": {
      const [only] = shown.names;
      return shown.names.length === 1 && only !== undefined && !shown.listed
        ? only
        : `[${shown.names.join(", ")}]`;
    }
    case "formula":
      return sided(shown.outcome, shown.terms);
    case "terms":
      return summed(shown.terms);
    case "instruments":
      return sided(shown.instrumented, shown.instruments);
    case "number":
    case "text":
    case "written":
      return shown.text;
  }
}
