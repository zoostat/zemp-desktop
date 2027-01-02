// The statement of a box (release 0.1, step 14d; `docs/design/boxes.md`, rules 4, 6 and 7, and
// "A line read into a box and written back").
//
// A box keeps no settings of its own: its state is a call of the script as the engine reads
// it, matched to the function's arguments (`controls.ts`), and every change of a control is a
// change of the text, made by the cuts of step 14a and nowhere else. After a change the text
// is read again by the engine, and the box is opened anew on the call, which is found by the
// place its function's name is written at: a change says where that place now is.
//
// What a change of one argument does, by how the argument stands in the line:
//
//   - Written, and given a value: the value is written in its place.
//   - Written, and given nothing or its default: it is taken out. An option goes with its
//     comma. A value given by its place goes likewise, and each value given by place after it
//     is given its name, so that it stays the argument it was (`f(a, b)` without `a` is
//     `f(y: b)`): a value is never moved into another argument's place.
//   - Not written, and given nothing or its default: the line stays as it is. An option left
//     at its default is not written.
//   - Not written, and given a value: it is written by its place where the page writes it so
//     and its place is the next one free; else by its name, where the order of the function's
//     arguments puts it.
//
// What a call is made on is changed in place and cannot be taken out.
//
// Nothing here asks the engine anything: the reading is given, and the check of a statement
// as it changes (rule 4) is step 14c's, which draws what the engine says.
import type { FunctionRead } from "./arguments";
import {
  argumentPut,
  argumentTaken,
  bare,
  changed,
  Misread,
  optionSet,
  rank,
  valueSet,
  writtenAt,
  type Call,
  type Cut,
  type Reading,
  type Statement,
  type Written,
} from "./calls";
import { matched, type Matched } from "./controls";

/** Which statements are a box's own, counted from the one its call stands in. */
export interface Own {
  /** How many of its own statements stand before that one. */
  before: number;
  /** How many after: `m2` after `let m2 = staff.reg(…)`. */
  after: number;
}

/** A box open on a call of a text. */
export interface Box {
  reading: Reading;
  call: Call;
  read: FunctionRead;
  /** What stands before the dot is a family of functions and no value (`dist.normal()`). */
  family: boolean;
  /** What the call writes, matched to the function's arguments. */
  match: Matched;
  own: Own;
}

/** A text changed, and where the name of the box's function is now written in it. */
export interface Change {
  text: string;
  at: number;
}

/**
 * Open a box on the call whose function's name is written at a place of a text, as the
 * engine read the text. The call must be of the function given.
 */
export function boxOn(
  reading: Reading,
  at: number,
  read: FunctionRead,
  family = false,
  own: Own = { before: 0, after: 0 },
): Box {
  const call = reading.calls.find((one) => one.written.from === at);
  if (call === undefined) throw new Misread(`no call is written at place ${at} of the text`);
  const name = family ? read.name.slice(read.name.indexOf(".") + 1) : read.name;
  if (call.name !== name) {
    throw new Misread(`the call at place ${at} is of \`${call.name}\` and not of \`${name}\``);
  }
  return { reading, call, read, family, match: matched(call, read, family), own };
}

/** What a box's line writes for an argument of its function; `null` where it writes nothing. */
export function saidOf(box: Box, name: string): string | null {
  const given = box.match.given.find((one) => one.argument.name === name);
  if (given === undefined) throw new Misread(`\`${box.read.name}\` has no argument \`${name}\``);
  return given.value === null ? null : writtenAt(box.reading, given.value);
}

/** A change of the text inside the brackets of the call: its name stays where it was. */
const inside = (box: Box, text: string): Change => ({ text, at: box.call.written.from });

/** A change by cuts anywhere in the text: the name moves by what is cut before it. */
export function cut(box: Box, cuts: readonly Cut[]): Change {
  const from = box.call.written.from;
  let at = from;
  for (const one of cuts) {
    if (one.to <= from) at += one.put.length - (one.to - one.from);
    else if (one.from < from) throw new Misread("a change was asked across the name of a call");
  }
  return { text: changed(box.reading.text, cuts), at };
}

/** The value a control gives: nothing where it is empty. */
const valueOf = (written: string | null): string | null =>
  written === null || written.trim() === "" ? null : written;

/**
 * The text with an argument of the box's function set to a value as Zeff writes it, or to
 * nothing: see the head of this file for what is done in each case.
 */
export function argumentSet(box: Box, name: string, written: string | null): Change {
  const { reading, call, read, match } = box;
  const given = match.given.find((one) => one.argument.name === name);
  if (given === undefined) throw new Misread(`\`${read.name}\` has no argument \`${name}\``);
  const { argument } = given;
  const value = valueOf(written);
  const away = value === null || (argument.default !== null && bare(value) === argument.default);
  if (given.value !== null && given.written === null) {
    // What the call is made on.
    if (value === null) {
      throw new Misread(`what \`${call.name}\` is called on cannot be taken out of the line`);
    }
    return cut(box, [{ from: given.value.from, to: given.value.to, put: value }]);
  }
  if (given.written !== null) {
    const at = call.args.indexOf(given.written);
    if (!away && value !== null) return inside(box, valueSet(reading, call, at, value));
    return inside(
      box,
      given.written.kind === "place" ? placeTaken(box, at) : argumentTaken(reading, call, at),
    );
  }
  if (away || value === null) return inside(box, reading.text);
  const places = call.args.filter((arg) => arg.kind === "place");
  const on = call.receiver !== null && !box.family ? 1 : 0;
  if (!argument.named && match.places.indexOf(given) === places.length + on) {
    const last = places[places.length - 1];
    const before = last === undefined ? 0 : call.args.indexOf(last) + 1;
    return inside(box, argumentPut(reading, call, before, value));
  }
  // By its name, as an option is put; the arguments the line gives by name stand as options.
  const byName = new Set(call.args.flatMap((arg) => (arg.kind === "option" ? [arg.name] : [])));
  const slots = read.arguments.map((one) => ({
    ...one,
    named: one.named || one === argument || byName.has(one.name),
  }));
  if (!read.arguments.includes(argument)) {
    throw new Misread(`\`${call.name}\` is written with nothing to be called on`);
  }
  return inside(box, optionSet(reading, call, name, value, slots));
}

/**
 * The text with a value given by its place taken out, and each value given by place after
 * it given its name.
 */
function placeTaken(box: Box, at: number): string {
  const { reading, call, match } = box;
  const names: Cut[] = [];
  const taken = argumentTaken(reading, call, at);
  // What is taken out lies before the next argument, so what follows moves by its length.
  const moved = taken.length - reading.text.length;
  call.args.forEach((arg, place) => {
    if (place <= at || arg.kind !== "place") return;
    const its = match.given.find((one) => one.written === arg);
    if (its === undefined) {
      throw new Misread(
        `argument ${at + 1} of \`${call.name}\` cannot be taken out: a value after it is given by its place and has no name`,
      );
    }
    names.push({ from: arg.from + moved, to: arg.from + moved, put: `${its.argument.name}: ` });
  });
  return changed(taken, names);
}

/**
 * The values a line gives after the function's own, where the function takes any number
 * (`fit.test(age == 0, distance == 0)`), as they are written, commas and all; `null` where
 * the line gives none.
 */
export function furtherOf(box: Box): string | null {
  const { further } = box.match;
  const [first, last] = [further[0], further[further.length - 1]];
  if (first === undefined || last === undefined) return null;
  return box.reading.text.slice(first.from, last.to);
}

/**
 * The text with those values written anew, all of them as one text with its commas, or
 * taken out. They stand after the function's own values, which must all be given: a value
 * written there before them would be read as one of those.
 */
export function furtherSet(box: Box, written: string | null): Change {
  const { reading, call, read, match } = box;
  if (!read.arguments.some((one) => one.further && !one.type.definition)) {
    throw new Misread(`\`${read.name}\` takes no values beside its own`);
  }
  const value = valueOf(written);
  const { further } = match;
  const [first, last] = [further[0], further[further.length - 1]];
  if (first !== undefined && last !== undefined) {
    if (value !== null) return cut(box, [{ from: first.from, to: last.to, put: value }]);
    // Taken out as one argument would be: the values from the first to the last, as one.
    const at = call.args.indexOf(first);
    const merged: Written = { ...first, to: last.to, value: { from: first.from, to: last.to } };
    const one: Call = {
      ...call,
      args: [...call.args.slice(0, at), merged, ...call.args.slice(call.args.indexOf(last) + 1)],
    };
    const calls = reading.calls.map((each) => (each === call ? one : each));
    return inside(box, argumentTaken({ ...reading, calls }, one, at));
  }
  if (value === null) return inside(box, reading.text);
  const lacking = match.places.find((one) => one.value === null);
  if (lacking !== undefined) {
    throw new Misread(
      `\`${call.name}\` is not given \`${lacking.argument.name}\`, which stands before its further values`,
    );
  }
  let before = 0;
  call.args.forEach((arg, place) => {
    if (arg.kind === "place") before = place + 1;
  });
  return inside(box, argumentPut(reading, call, before, value));
}

/** A definition as it is written: `name = value`. */
function definition(name: string, value: string): string {
  if (name.trim() === "" || value.trim() === "") {
    throw new Misread("a definition was to be written without its name or without its value");
  }
  return `${name.trim()} = ${value}`;
}

/**
 * The text with a definition added: after the last the line has, and before its options, as
 * every line the engine ships is written (`aggregate(mean_pay = mean(pay), by: region)`).
 */
export function definitionPut(box: Box, name: string, value: string): Change {
  const { reading, call, read } = box;
  if (!read.arguments.some((one) => one.further && one.type.definition)) {
    throw new Misread(`\`${read.name}\` takes no definitions`);
  }
  let before = 0;
  call.args.forEach((arg, place) => {
    if (rank(arg, read.arguments) < 0) before = place + 1;
  });
  return inside(box, argumentPut(reading, call, before, definition(name, value)));
}

/** The definition of a box's line at a place among its definitions. */
function definitionAt(box: Box, at: number): Written {
  const arg = box.match.definitions[at];
  if (arg === undefined) throw new Misread(`\`${box.call.name}\` has no definition ${at + 1}`);
  return arg;
}

/** The text with a definition changed: its name, its value, or both; the rest as written. */
export function definitionSet(box: Box, at: number, name: string, value: string): Change {
  const arg = definitionAt(box, at);
  definition(name, value);
  const { text } = box.reading;
  // The name as it is written, before the `=`.
  const head = text.slice(arg.from, arg.value.from);
  const named = head.slice(0, head.lastIndexOf("=")).trimEnd();
  const cuts: Cut[] = [];
  if (named !== name.trim()) {
    cuts.push({ from: arg.from, to: arg.from + named.length, put: name.trim() });
  }
  if (writtenAt(box.reading, arg.value) !== value) cuts.push({ ...arg.value, put: value });
  return cut(box, cuts);
}

/** The text with a definition taken out. */
export function definitionTaken(box: Box, at: number): Change {
  const arg = definitionAt(box, at);
  return inside(box, argumentTaken(box.reading, box.call, box.call.args.indexOf(arg)));
}

/** The statement a box's call stands in, and its place among the statements. */
function statementOf(box: Box): [Statement, number] {
  const at = box.call.statement;
  const statement = at === null ? undefined : box.reading.statements[at];
  if (at === null || statement === undefined) {
    throw new Misread(`the call of \`${box.call.name}\` stands in no statement of the script`);
  }
  return [statement, at];
}

/**
 * What the design's name for a result is on another frame: `staff_sorted`, made on `staff`,
 * is `pay_sorted` on `pay`. A numbered one counts on from the frame's own number: the rows
 * kept of `staff_1` are `staff_2`.
 */
export function onFrame(name: string, design: string | null, on: string | null): string {
  // A design made on some rows of a frame (`staff.where(…)`) is named after the frame.
  const own = /^[A-Za-z_]\w*/.exec(design ?? "")?.[0];
  if (own === undefined || on === null || !name.startsWith(`${own}_`)) return name;
  if (!/^[A-Za-z_]\w*$/.test(on)) return name;
  const rest = name.slice(own.length);
  return `${/^_\d+$/.test(rest) ? on.replace(/_\d+$/, "") : on}${rest}`;
}

/**
 * The call a box's call stands in, where its own is made on nothing and that one on a value:
 * `staff.add(region = base(region, "South"))`, for a box of `base`. `null` where there is none.
 */
export function around(reading: Reading, call: Call): Call | null {
  if (call.receiver !== null || call.statement === null) return null;
  return (
    reading.calls.find(
      (one) =>
        one !== call &&
        one.statement === call.statement &&
        one.receiver !== null &&
        one.open < call.from &&
        one.close >= call.to,
    ) ?? null
  );
}

/** The text with the call around a box's call made on another frame. */
export function aroundOn(box: Box, frame: string): Change {
  const outer = around(box.reading, box.call);
  if (outer?.receiver == null) throw new Misread("the call is made on nothing");
  const { from, to } = outer.receiver;
  return cut(box, [{ from, to, put: frame }]);
}

/** The definition whose value is a call, in the call around it; `null` where there is none. */
function definitionOf(reading: Reading, call: Call): Written | null {
  return (
    around(reading, call)?.args.find(
      (each) =>
        each.kind === "definition" && each.value.from === call.from && each.value.to === call.to,
    ) ?? null
  );
}

/** The name of the variable a box's call makes; `null` where it is the value of no definition. */
export const definedName = (box: Box): string | null =>
  definitionOf(box.reading, box.call)?.name ?? null;

/** The text with the definition whose value is the box's call given another name; as it is where there is none. */
export function definedAs(box: Box, name: string): Change {
  const { reading, call } = box;
  const one = definitionOf(reading, call);
  if (one === null) return inside(box, reading.text);
  const written = /^[^=]*[^=\s]/.exec(reading.text.slice(one.from, one.value.from))?.[0] ?? "";
  return cut(box, [{ from: one.from, to: one.from + written.length, put: name }]);
}

/** The text with the box's function changed for another that takes what the call writes. */
export function functionSet(box: Box, name: string): Change {
  const { from, to } = box.call.written;
  return { text: changed(box.reading.text, [{ from, to, put: name }]), at: from };
}

/** The name the statement of a box keeps its result under; `null` where it keeps it under none. */
export function nameOf(box: Box): string | null {
  const [statement] = statementOf(box);
  return statement.binds === null ? null : writtenAt(box.reading, statement.binds);
}

/** A name as it is written is the name given, bare or between backticks. */
const isNamed = (written: string, name: string): boolean =>
  bare(written) === name || bare(written) === `\`${name}\``;

/**
 * The cuts that give the name a statement binds another name, with its uses in the
 * statements after it up to `last`: a statement that is the name alone (`m2`), and a call
 * made on it (`m2.vif()`). A statement that binds the name anew ends them.
 */
function renamed(reading: Reading, at: number, name: string, last: number): Cut[] {
  const binds = reading.statements[at]?.binds;
  if (binds === null || binds === undefined) {
    throw new Misread(`statement ${at + 1} keeps its result under no name`);
  }
  const cuts: Cut[] = [{ from: binds.from, to: binds.to, put: name }];
  let end = last;
  for (let next = at + 1; next <= end; next += 1) {
    const one = reading.statements[next];
    if (one === undefined) break;
    if (one.binds?.name === binds.name) end = next;
    else if (
      one.binds === null &&
      one.value !== null &&
      isNamed(writtenAt(reading, one.value), binds.name)
    ) {
      cuts.push({ ...one.value, put: name });
    }
  }
  for (const call of reading.calls) {
    const { receiver, statement } = call;
    if (statement === null || statement <= at || statement > end || receiver === null) continue;
    if (receiver.shape.kind === "name" && receiver.shape.name === binds.name) {
      cuts.push({ from: receiver.from, to: receiver.to, put: name });
    }
  }
  return cuts;
}

/**
 * The text with the result of a box's statement kept under a name, or under none. A name
 * changed is changed in the box's own statements after it too; `let name = ` is written
 * before a statement that had none, and taken away with the name.
 */
export function nameSet(box: Box, name: string | null): Change {
  const [statement, at] = statementOf(box);
  const wanted = valueOf(name)?.trim() ?? null;
  if (statement.value === null) {
    throw new Misread(`the statement of \`${box.call.name}\` is a loop, and keeps no result`);
  }
  if (statement.binds === null) {
    if (wanted === null) return inside(box, box.reading.text);
    return cut(box, [{ from: statement.from, to: statement.from, put: `let ${wanted} = ` }]);
  }
  if (wanted === null)
    return cut(box, [{ from: statement.from, to: statement.value.from, put: "" }]);
  if (isNamed(writtenAt(box.reading, statement.binds), wanted))
    return inside(box, box.reading.text);
  return cut(box, renamed(box.reading, at, wanted, at + box.own.after));
}

/** The names a text's statements keep their results under, in order. */
export const namesOf = (reading: Reading, before = Infinity): string[] =>
  reading.statements.flatMap((one) =>
    one.binds !== null && one.to <= before ? [one.binds.name] : [],
  );

/**
 * A numbered name moved on (rule 6): `m2` is `m3` where the script already has `m1` and
 * `m2`, and `m1` where it has neither. The number is one more than the highest the script
 * has of that name. A name that ends in no number is kept, or is numbered from 2 where the
 * script has it already: Zeff would put the new result in the old one's place without a word.
 */
export function nextName(name: string, taken: readonly string[]): string {
  const numbered = /^(.*\D)\d+$/.exec(name);
  const stem = numbered?.[1];
  if (stem === undefined) {
    if (!taken.includes(name)) return name;
    let count = 2;
    while (taken.includes(`${name}_${count}`)) count += 1;
    return `${name}_${count}`;
  }
  let highest = 0;
  for (const one of taken) {
    const number = one.startsWith(stem) ? one.slice(stem.length) : "";
    if (/^\d+$/.test(number)) highest = Math.max(highest, Number(number));
  }
  return `${stem}${highest + 1}`;
}

/**
 * A box's own lines with each numbered name they make moved on past the names a script has,
 * and the uses of it in the lines after. `named` says what the script would call a name of
 * the design's (`onFrame`).
 */
export function movedOn(
  own: Reading,
  taken: readonly string[],
  named: (name: string) => string = (name) => name,
): string {
  const names = [...taken];
  const cuts: Cut[] = [];
  own.statements.forEach((statement, at) => {
    if (statement.binds === null) return;
    const name = nextName(named(statement.binds.name), names);
    names.push(name);
    if (name !== statement.binds.name)
      cuts.push(...renamed(own, at, name, own.statements.length - 1));
  });
  return changed(own.text, cuts);
}

/**
 * The statements of `need` a script lacks before a place (rule 7): one that makes a name is
 * lacking where the script makes no such name before the place; a name the script already
 * makes is not made again, whatever makes it there.
 */
export function lacking(script: Reading, before: number, need: Reading): string[] {
  const made = new Set(namesOf(script, before));
  const said = new Set(
    script.statements.flatMap((one) => (one.to <= before ? [bare(writtenAt(script, one))] : [])),
  );
  const found: string[] = [];
  for (const one of need.statements) {
    const written = writtenAt(need, one);
    if (one.binds === null ? said.has(bare(written)) : made.has(one.binds.name)) continue;
    found.push(written);
    if (one.binds !== null) made.add(one.binds.name);
    said.add(bare(written));
  }
  return found;
}

/**
 * The names a piece of Zeff names as values: every word of it that is not inside quotes or
 * a comment, is not a member of something (after a dot) and is not the name of an option
 * (before a colon).
 */
export function namedIn(piece: string): Set<string> {
  const plain = piece.replace(/"(?:[^"\\\n]|\\.)*"|\/\/[^\n]*/g, '""');
  const found = new Set<string>();
  for (const one of plain.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) {
    const before = plain[one.index - 1] ?? "";
    const after = plain.slice(one.index + one[0].length).trimStart();
    if (/[A-Za-z0-9_.]/.test(before)) continue;
    if (after.startsWith(":") && !after.startsWith("::")) continue;
    found.add(one[0]);
  }
  return found;
}

/** The statements that are a box's own, in the text it is open on. */
export function ownOf(box: Box): Statement[] {
  const [, at] = statementOf(box);
  return box.reading.statements.slice(at - box.own.before, at + box.own.after + 1);
}

/**
 * The lines of `need` a box's own lines need now and the script lacks above them (rule 7):
 * a line of `need` that makes a name is needed where the box's lines name it, or a needed
 * line does, and neither the script above nor the box's own lines make that name. So the
 * lines follow what the box writes: one that names `m1` no more needs no `m1`.
 */
export function neededBy(box: Box, need: Reading): string[] {
  const own = ownOf(box);
  const first = own[0];
  if (first === undefined) return [];
  const made = new Set(namesOf(box.reading, first.from));
  const wanted = new Set<string>();
  for (const one of own) {
    if (one.binds !== null) made.add(one.binds.name);
    for (const name of namedIn(writtenAt(box.reading, one.value ?? one))) wanted.add(name);
  }
  const found: string[] = [];
  for (const one of [...need.statements].reverse()) {
    if (one.binds === null || !wanted.has(one.binds.name) || made.has(one.binds.name)) continue;
    made.add(one.binds.name);
    found.unshift(writtenAt(need, one));
    for (const name of namedIn(writtenAt(need, one.value ?? one))) wanted.add(name);
  }
  return found;
}

/** The text with the lines a box needs and the script lacks written above the box's own. */
export function needed(box: Box, need: Reading): Change {
  const [, at] = statementOf(box);
  const first = box.reading.statements[at - box.own.before];
  if (first === undefined) throw new Misread("a box's own statements begin before the script does");
  const { text } = box.reading;
  // The beginning of its line, where nothing but blanks stands before it there.
  let from = first.from;
  while (text[from - 1] === " " || text[from - 1] === "\t") from -= 1;
  if (from > 0 && text[from - 1] !== "\n") from = first.from;
  const lines = lacking(box.reading, first.from, need);
  return cut(box, [{ from, to: from, put: lines.map((line) => `${line}\n`).join("") }]);
}
