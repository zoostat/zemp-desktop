// A line of Zeff read into its calls, and changed in one place (release 0.1, step 14a;
// `docs/design/boxes.md`, "A line read into a box and written back").
//
// A box reads its settings from a line of the script and writes them back to it. The line is
// read by the engine's own parser (the engine program's message `calls`, `engine/src/calls.rs`),
// so the app holds no grammar of its own that could read a line otherwise than the engine
// does. What comes back is every call of the text by its places. This module holds that
// reading to the text before anything is built on it, and changes a line by cuts at those
// places and nowhere else: what a box does not change stays as it was written, byte for
// byte, with its spaces, its line breaks and its comments. A call read and written back
// unchanged is the text it was.
//
// The changes are of one argument at a time: its value written anew, an argument put in, an
// argument taken out. An option the line has is changed in place; one it lacks is put where
// the order of the function's arguments puts it; one set back to its default is taken out
// with its comma. A comment is never taken out with an argument: it is the reader's.
//
// What a change writes is not checked here. The text it gives is read by the engine again,
// which is the only judge of whether it is Zeff.
//
// A place is counted in the units of a text of the page (UTF-16), from nought.

/** A stretch of the text: from a place up to, and not with, another. */
export interface Span {
  from: number;
  to: number;
}

/** A term of a sum: what stands between two of its signs, and whether a `-` stands before it. */
export interface Term extends Span {
  minus: boolean;
}

/**
 * What a value is written as, as far as a control of a box reads it into its parts, by the
 * engine's own parser: a name (a variable, or a word an option allows), a number, a text in
 * quotation marks, `true` or `false`, a list with its items, a formula with the terms of
 * its two sides, a sum with its terms. Anything else is `other`: a box shows it as written.
 */
export type Shape =
  | { kind: "name"; name: string }
  | { kind: "number" }
  | { kind: "text" }
  | { kind: "bool"; value: boolean }
  | { kind: "list"; items: (Span & { shape: Shape })[] }
  | { kind: "formula"; left: Term[]; right: Term[] }
  | { kind: "sum"; terms: Term[] }
  | { kind: "other" };

/** How an argument is written: by its place, `name: value`, `name = value`, or `..value`. */
export type Kind = "place" | "option" | "definition" | "spread";

/** An argument as it is written in a call. */
export interface Written extends Span {
  kind: Kind;
  /** The name of an option or of a definition; else `null`. */
  name: string | null;
  /** Its value: all of it for an argument given by its place. */
  value: Span;
  /** What the value is written as. */
  shape: Shape;
}

/** A call: `receiver.name(args)` or `name(args)`. */
export interface Call extends Span {
  /** The statement of the script it stands in, by its place in `statements`; `null` inside a function's definition. */
  statement: number | null;
  /** What it is called on, and what that is written as; `null` for a function written before its values. */
  receiver: (Span & { shape: Shape }) | null;
  /** The function's name, without a module's. */
  name: string;
  /** Where the name is written, a module's with it (`functions::tidy`). */
  written: Span;
  args: Written[];
  /** The places of its two brackets. */
  open: number;
  close: number;
}

/** A statement of the script's top level. */
export interface Statement extends Span {
  /** The name a `let` binds, and where it is written. */
  binds: (Span & { name: string }) | null;
  /** What it binds, or the expression it is; `null` for a loop. */
  value: Span | null;
}

/** A text read into its calls. */
export interface Reading {
  text: string;
  statements: Statement[];
  /** Every call, the outer before those inside it. */
  calls: Call[];
  /** How many errors the engine found in reading the text; what follows one may be missing. */
  faults: number;
}

/** Something of a reading that does not fit the text, or a change that cannot be made. */
export class Misread extends Error {
  constructor(said: string) {
    super(said);
    this.name = "Misread";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSpace = (one: string | undefined): boolean =>
  one === " " || one === "\t" || one === "\n" || one === "\r";

/** What stands between two arguments, or between an argument and a bracket. */
interface Gap {
  /** It holds nothing but white space, commas and comments. */
  sound: boolean;
  /** The places of its commas, those inside a comment left out. */
  commas: number[];
  /** It holds a comment. */
  comment: boolean;
}

/** Read a gap. A comment runs from `//` to the end of its line (Language Reference, 3.1). */
function gap(text: string, from: number, to: number): Gap {
  const found: Gap = { sound: true, commas: [], comment: false };
  let at = from;
  while (at < to) {
    const one = text[at];
    if (one === "/" && text[at + 1] === "/") {
      found.comment = true;
      const end = text.indexOf("\n", at);
      at = end < 0 || end > to ? to : end;
    } else if (one === ",") {
      found.commas.push(at);
      at += 1;
    } else if (isSpace(one)) at += 1;
    else {
      found.sound = false;
      at += 1;
    }
  }
  return found;
}

/** A piece of text without its comments and the white space around it. */
export const bare = (piece: string): string => piece.replace(/\/\/[^\n]*/g, "").trim();

/**
 * Hold what the engine program gave for `text` to the text, and give it as a reading. Every
 * place must lie in the text and in what holds it; the arguments of a call must stand in
 * order between its brackets, with a comma between two and nothing else but white space and
 * comments; an option must be written `name: value` and a definition `name = value`. A
 * `Misread` says what did not fit: nothing is built on a reading that is not the text's.
 */
export function readCalls(given: unknown, text: string): Reading {
  const misread = (what: string): Misread =>
    new Misread(`what the engine gave of the calls of a text does not fit the text: ${what}`);
  if (
    !isRecord(given) ||
    given.type !== "calls" ||
    !Array.isArray(given.statements) ||
    !Array.isArray(given.calls) ||
    typeof given.faults !== "number" ||
    !Number.isInteger(given.faults) ||
    given.faults < 0
  ) {
    throw new Misread("what the engine gave is no reading of the calls of a text");
  }
  const span = (from: unknown, to: unknown, within: Span, what: string): Span => {
    if (
      typeof from !== "number" ||
      typeof to !== "number" ||
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from > to ||
      from < within.from ||
      to > within.to
    ) {
      throw misread(`${what} lies from ${String(from)} to ${String(to)}`);
    }
    return { from, to };
  };
  const whole: Span = { from: 0, to: text.length };
  /** A name as it may be written: bare, or between backticks. */
  const named = (name: string, at: number): number | null => {
    for (const written of [name, `\`${name}\``]) {
      if (text.startsWith(written, at)) return at + written.length;
    }
    return null;
  };

  /** The terms of a sum, in order within what holds them. */
  const terms = (all: unknown, within: Span, what: string): Term[] => {
    if (!Array.isArray(all)) throw misread(`${what} has no list of terms`);
    let from = within.from;
    return all.map((one: unknown): Term => {
      if (!isRecord(one) || typeof one.minus !== "boolean") {
        throw misread(`a term of ${what} is no term`);
      }
      const own = span(one.from, one.to, { from, to: within.to }, `a term of ${what}`);
      from = own.to;
      return { ...own, minus: one.minus };
    });
  };
  /** What a value is written as, held to what is written there. */
  const shape = (one: unknown, at: Span, what: string): Shape => {
    const written = text.slice(at.from, at.to);
    if (!isRecord(one)) throw misread(`${what} is of no shape`);
    switch (one.kind) {
      case "name":
        if (typeof one.name !== "string" || named(one.name, at.from) !== at.to) {
          throw misread(`${what} is not the name \`${String(one.name)}\``);
        }
        return { kind: "name", name: one.name };
      case "bool":
        if (written !== String(one.value) || typeof one.value !== "boolean") {
          throw misread(`${what} is not written \`${String(one.value)}\``);
        }
        return { kind: "bool", value: one.value };
      case "number":
      case "text":
      case "other":
        return { kind: one.kind };
      case "list": {
        if (!Array.isArray(one.items) || !written.startsWith("[") || !written.endsWith("]")) {
          throw misread(`${what} is no list between two brackets`);
        }
        let from = at.from + 1;
        const items = one.items.map((item: unknown) => {
          if (!isRecord(item)) throw misread(`an item of ${what} is no item`);
          const own = span(item.from, item.to, { from, to: at.to - 1 }, `an item of ${what}`);
          from = own.to;
          return { ...own, shape: shape(item.shape, own, `an item of ${what}`) };
        });
        return { kind: "list", items };
      }
      case "formula": {
        const left = terms(one.left, at, what);
        const right = terms(one.right, { from: left.at(-1)?.to ?? at.from, to: at.to }, what);
        if (right.length === 0) throw misread(`${what} is a formula with nothing after its sign`);
        return { kind: "formula", left, right };
      }
      case "sum":
        return { kind: "sum", terms: terms(one.terms, at, what) };
      default:
        throw misread(`${what} is of a shape this app does not know (${String(one.kind)})`);
    }
  };

  let before = 0;
  const statements = given.statements.map((one: unknown, at): Statement => {
    if (!isRecord(one)) throw misread(`statement ${at + 1} is no statement`);
    const own = span(one.from, one.to, whole, `statement ${at + 1}`);
    if (own.from < before)
      throw misread(`statement ${at + 1} begins before the one before it ends`);
    before = own.to;
    let binds: Statement["binds"] = null;
    if (one.binds !== null) {
      if (!isRecord(one.binds) || typeof one.binds.name !== "string") {
        throw misread(`the name statement ${at + 1} binds is no name`);
      }
      const where = span(one.binds.from, one.binds.to, own, `the name statement ${at + 1} binds`);
      if (named(one.binds.name, where.from) !== where.to) {
        throw misread(`statement ${at + 1} does not write the name \`${one.binds.name}\` there`);
      }
      binds = { ...where, name: one.binds.name };
    }
    let value: Span | null = null;
    if (one.value !== null) {
      if (!isRecord(one.value)) throw misread(`the value of statement ${at + 1} is no place`);
      value = span(one.value.from, one.value.to, own, `the value of statement ${at + 1}`);
      if (binds !== null && value.from < binds.to) {
        throw misread(`the value of statement ${at + 1} begins before its name ends`);
      }
    }
    return { ...own, binds, value };
  });

  const calls = given.calls.map((one: unknown, at): Call => {
    const what = `call ${at + 1}`;
    if (!isRecord(one) || typeof one.name !== "string" || one.name === "") {
      throw misread(`${what} is no call`);
    }
    const of = `the call of \`${one.name}\` (${what})`;
    let within = whole;
    let statement: number | null = null;
    if (one.statement !== null) {
      const held = typeof one.statement === "number" ? statements[one.statement] : undefined;
      if (held === undefined) throw misread(`${of} stands in a statement there is not`);
      statement = one.statement as number;
      within = held;
    }
    const own = span(one.from, one.to, within, of);
    if (!isRecord(one.written)) throw misread(`${of} does not say where its name is written`);
    const written = span(one.written.from, one.written.to, own, `the name of ${of}`);
    const name = text.slice(written.from, written.to);
    if (!name.endsWith(one.name) && !name.endsWith(`\`${one.name}\``)) {
      throw misread(`${of} does not write its name there, but \`${name}\``);
    }
    let receiver: Call["receiver"] = null;
    if (one.receiver !== null) {
      if (!isRecord(one.receiver)) throw misread(`what ${of} is made on is no place`);
      const on = span(one.receiver.from, one.receiver.to, own, `what ${of} is made on`);
      if (on.from !== own.from || on.to > written.from) {
        throw misread(`what ${of} is made on does not stand before its name`);
      }
      receiver = { ...on, shape: shape(one.receiver.shape, on, `what ${of} is made on`) };
    } else if (written.from !== own.from) {
      throw misread(`${of} does not begin with its name`);
    }
    let open = written.to;
    while (isSpace(text[open])) open += 1;
    const close = own.to - 1;
    if (text[open] !== "(" || text[close] !== ")" || close <= open) {
      throw misread(`${of} does not hold its arguments between two brackets`);
    }
    if (!Array.isArray(one.args)) throw misread(`${of} has no list of arguments`);
    const inside: Span = { from: open + 1, to: close };
    let last = inside.from;
    const args = one.args.map((arg: unknown, place): Written => {
      const which = `argument ${place + 1} of ${of}`;
      if (!isRecord(arg)) throw misread(`${which} is no argument`);
      const all = span(arg.from, arg.to, inside, which);
      const value = span(arg.valueFrom, arg.valueTo, all, `the value of ${which}`);
      if (value.to !== all.to) throw misread(`${which} does not end with its value`);
      const between = gap(text, last, all.from);
      if (!between.sound || between.commas.length !== (place === 0 ? 0 : 1)) {
        throw misread(`${which} is not set apart from what stands before it by one comma`);
      }
      last = all.to;
      const lead = text.slice(all.from, value.from);
      const as = shape(arg.shape, value, `the value of ${which}`);
      if (arg.kind === "place") {
        if (arg.name !== null || lead !== "") throw misread(`${which} is not given by its place`);
        return { ...all, kind: "place", name: null, value, shape: as };
      }
      if (arg.kind === "spread") {
        if (arg.name !== null || bare(lead) !== "..") {
          throw misread(`${which} is not written after two dots`);
        }
        return { ...all, kind: "spread", name: null, value, shape: as };
      }
      if ((arg.kind !== "option" && arg.kind !== "definition") || typeof arg.name !== "string") {
        throw misread(`${which} is of no kind this app knows`);
      }
      const after = named(arg.name, all.from);
      const sign = arg.kind === "option" ? ":" : "=";
      if (after === null || bare(text.slice(after, value.from)) !== sign) {
        throw misread(`${which} is not written \`${arg.name}${sign === ":" ? ":" : " ="} value\``);
      }
      return { ...all, kind: arg.kind, name: arg.name, value, shape: as };
    });
    const closing = gap(text, last, close);
    if (!closing.sound || closing.commas.length > (args.length === 0 ? 0 : 1)) {
      throw misread(`${of} does not end with its last argument and a bracket`);
    }
    return { ...own, statement, receiver, name: one.name, written, args, open, close };
  });
  return { text, statements, calls, faults: given.faults };
}

/** What is written at a place of a reading. */
export const writtenAt = (reading: Reading, at: Span): string => reading.text.slice(at.from, at.to);

/**
 * The call a statement is: the one that is all of what the statement binds or says, which
 * in a chain is its last step (`staff.where(...).reg(...)` is the call of `reg`). `null`
 * where the statement is no call.
 */
export function callOf(reading: Reading, statement: number): Call | null {
  const value = reading.statements[statement]?.value;
  if (value === null || value === undefined) return null;
  return (
    reading.calls.find(
      (one) => one.statement === statement && one.from === value.from && one.to === value.to,
    ) ?? null
  );
}

/**
 * The statement that made what a statement shows: for `m1` alone on its line, the last
 * `let m1 = …` above it, where that is a call. `null` for any other statement. **Change**
 * beside a fit shown by its name opens the box of the line that fitted it.
 */
export function madeAbove(reading: Reading, statement: number): number | null {
  const one = reading.statements[statement];
  if (one === undefined || one.binds !== null || one.value === null) return null;
  const name = reading.text.slice(one.value.from, one.value.to).trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return null;
  for (let at = statement - 1; at >= 0; at -= 1) {
    if (reading.statements[at]?.binds?.name === name) {
      return callOf(reading, at) === null ? null : at;
    }
  }
  return null;
}

/** The option of a call written under a name, if it is written. */
export const optionOf = (call: Call, name: string): Written | undefined =>
  call.args.find((arg) => arg.kind === "option" && arg.name === name);

/** A stretch of a text and what is written in its place. */
export interface Cut extends Span {
  put: string;
}

/** A text with some stretches of it written anew; the stretches must not meet. */
export function changed(text: string, cuts: readonly Cut[]): string {
  const ordered = [...cuts].sort((a, b) => a.from - b.from || a.to - b.to);
  let written = "";
  let at = 0;
  for (const cut of ordered) {
    if (cut.from < at || cut.to < cut.from || cut.to > text.length) {
      throw new Misread("two changes of a line meet, or one lies outside the line");
    }
    written += text.slice(at, cut.from) + cut.put;
    at = cut.to;
  }
  return written + text.slice(at);
}

/** The call of a reading, which a change must be given as the reading holds it. */
function held(reading: Reading, call: Call): void {
  if (!reading.calls.includes(call)) {
    throw new Misread("a change was asked of a call that is not of the reading given with it");
  }
}

/** Something to write as an argument or a value: not nothing. */
function sound(written: string): string {
  if (written.trim() === "") throw new Misread("an argument was to be written with nothing in it");
  return written;
}

/**
 * Where an argument begins a line of its own, the line break and the indent before it; else
 * `null`. An argument put beside it is given a line of its own likewise.
 */
function ownLine(text: string, at: number): string | null {
  let from = at;
  while (text[from - 1] === " " || text[from - 1] === "\t") from -= 1;
  if (text[from - 1] !== "\n") return null;
  return text.slice(text[from - 2] === "\r" ? from - 2 : from - 1, at);
}

/** The text with the value of an argument of a call written anew. */
export function valueSet(reading: Reading, call: Call, at: number, value: string): string {
  held(reading, call);
  const arg = call.args[at];
  if (arg === undefined) throw new Misread(`\`${call.name}\` has no argument ${at + 1} written`);
  return changed(reading.text, [{ ...arg.value, put: sound(value) }]);
}

/**
 * The text with an argument put into a call before the argument at `before`, or after the
 * last where `before` is their number. It is set apart by a comma, and by a line break and
 * the indent of its neighbour where that one begins a line of its own.
 */
export function argumentPut(reading: Reading, call: Call, before: number, written: string): string {
  held(reading, call);
  const { text } = reading;
  const count = call.args.length;
  if (!Number.isInteger(before) || before < 0 || before > count) {
    throw new Misread(`\`${call.name}\` has no place ${before + 1} for an argument`);
  }
  sound(written);
  const next = call.args[before];
  if (next !== undefined) {
    const put = `${written},${ownLine(text, next.from) ?? " "}`;
    return changed(text, [{ from: next.from, to: next.from, put }]);
  }
  const last = call.args[count - 1];
  if (last !== undefined) {
    const put = `,${ownLine(text, last.from) ?? " "}${written}`;
    return changed(text, [{ from: last.to, to: last.to, put }]);
  }
  // Between two brackets that hold nothing; a comment there stays, before the argument.
  const empty = gap(text, call.open + 1, call.close);
  const from = empty.comment ? call.close : call.open + 1;
  return changed(text, [{ from, to: call.close, put: written }]);
}

/**
 * The text with an argument of a call taken out, with the comma that set it apart. A comment
 * beside it stays where it is.
 */
export function argumentTaken(reading: Reading, call: Call, at: number): string {
  held(reading, call);
  const { text } = reading;
  const arg = call.args[at];
  if (arg === undefined) throw new Misread(`\`${call.name}\` has no argument ${at + 1} written`);
  const earlier = call.args[at - 1];
  const later = call.args[at + 1];
  const before = gap(text, earlier?.to ?? call.open + 1, arg.from);
  const after = gap(text, arg.to, later?.from ?? call.close);
  const own: Cut = { from: arg.from, to: arg.to, put: "" };
  /** A comma, and the blanks after it on its line. */
  const comma = (place: number): Cut => {
    let to = place + 1;
    while (text[to] === " " || text[to] === "\t") to += 1;
    return { from: place, to, put: "" };
  };
  const following = after.commas[0];
  if (later !== undefined) {
    if (!after.comment) return changed(text, [{ from: arg.from, to: later.from, put: "" }]);
    return changed(text, following === undefined ? [own] : [own, comma(following)]);
  }
  if (earlier === undefined) {
    // The only argument.
    if (!before.comment && !after.comment) {
      return changed(text, [{ from: call.open + 1, to: call.close, put: "" }]);
    }
    return changed(text, following === undefined ? [own] : [own, comma(following)]);
  }
  // The last of several. A comma after it is the list's own and stays.
  if (!before.comment) return changed(text, [{ from: earlier.to, to: arg.to, put: "" }]);
  if (following !== undefined) return changed(text, [own, comma(following)]);
  const preceding = before.commas[0];
  return changed(
    text,
    preceding === undefined ? [own] : [{ from: preceding, to: preceding + 1, put: "" }, own],
  );
}

/**
 * An argument of a function as far as the order of a call needs it: what step 13b reads of
 * it (`Argument` of `./arguments`) has these parts.
 */
export interface Slot {
  name: string;
  /** Written with its name, `name: value`. */
  named: boolean;
  /** It stands for any number of further arguments. */
  further: boolean;
  type: { definition: boolean };
}

/**
 * Where a written argument stands in the order of the function's arguments. An argument
 * given by its place stands before every option, whatever the function's page lists first
 * (`print(x, ..., sep: Str)`): an option is never put before one. Nor before a definition,
 * though the page lists an option first (`data.add(by: Vars, name = Column, ...)`): every
 * line the engine ships writes its definitions before its options, 68 calls of 68 (step
 * 14d). An option the function does not have stands after all.
 */
export function rank(arg: Written, slots: readonly Slot[]): number {
  if (arg.kind === "option") {
    const at = slots.findIndex((slot) => slot.named && slot.name === arg.name);
    return at < 0 ? slots.length : at;
  }
  return -1;
}

/**
 * The text with an option of a call set: changed in place where the call writes it, and
 * else put where the order of the function's arguments (`slots`) puts it, after the last
 * written argument that stands before it in that order.
 */
export function optionSet(
  reading: Reading,
  call: Call,
  name: string,
  value: string,
  slots: readonly Slot[],
): string {
  held(reading, call);
  const at = call.args.findIndex((arg) => arg.kind === "option" && arg.name === name);
  if (at >= 0) return valueSet(reading, call, at, value);
  const own = slots.findIndex((slot) => slot.named && slot.name === name);
  if (own < 0) throw new Misread(`\`${call.name}\` has no option \`${name}\``);
  let before = 0;
  call.args.forEach((arg, place) => {
    if (rank(arg, slots) < own) before = place + 1;
  });
  return argumentPut(reading, call, before, `${name}: ${sound(value)}`);
}

/** The text with an option of a call taken out; the text as it is where the call does not write it. */
export function optionTaken(reading: Reading, call: Call, name: string): string {
  held(reading, call);
  const at = call.args.findIndex((arg) => arg.kind === "option" && arg.name === name);
  return at < 0 ? reading.text : argumentTaken(reading, call, at);
}
