// How a new box is opened under a script (release 0.1, step 14c; `docs/design/boxes.md`).
// Nothing here asks the engine: the readings are given, as everywhere in the boxes.
//
// - A new box begins with the call of its method's function with nothing set, made on what
//   is in front. The design's own lines (`docs/design/methods.json`) say the rest: the name
//   the result is kept under (`let m2 = `) and the lines written after it (`m2`).
// - Its lines stand under the last line of the script that holds anything, where the editor
//   writes a statement under a line (`$lite/editor/Editor.svelte`, `inserting`) and where
//   the command line writes its own (`../project/command.ts`, `withLine`), so that the text
//   the box is open on is, to the letter, the text the script holds once they are written.
import type { FunctionRead } from "./arguments";
import { changed, Misread, type Call, type Cut, type Reading, type Span } from "./calls";
import { around, type Own } from "./statement";

/** The words before a dot that name a family of functions and no value (Language Reference, 3.1). */
export const FAMILIES: readonly string[] = ["dist", "power", "spec"];

/** The name a call of a function writes, and the family before its dot, where it has one. */
export function writtenName(read: FunctionRead): { name: string; family: string | null } {
  const dot = read.name.indexOf(".");
  const before = dot < 0 ? "" : read.name.slice(0, dot);
  return FAMILIES.includes(before)
    ? { name: read.name.slice(dot + 1), family: before }
    : { name: read.name, family: null };
}

/** Whether a call is of a function: by its name, and by the family before its dot. */
export function isOf(reading: Reading, call: Call, read: FunctionRead): boolean {
  const { name, family } = writtenName(read);
  if (call.name !== name) return false;
  const before =
    call.receiver === null ? null : reading.text.slice(call.receiver.from, call.receiver.to);
  return family === null ? !FAMILIES.includes(before ?? "") : before === family;
}

/**
 * The call of a function in some lines, among those between two places of the text: the
 * first that stands in a statement, the outer before those inside it.
 */
export function callIn(reading: Reading, read: FunctionRead, from = 0, to = Infinity): Call | null {
  return (
    reading.calls.find(
      (one) =>
        one.statement !== null &&
        one.written.from >= from &&
        one.written.from < to &&
        isOf(reading, one, read),
    ) ?? null
  );
}

/** The lines a new box begins with, and which of their statements the call stands in. */
export interface Begun {
  text: string;
  own: Own;
  /** What the design's own call is made on, by its name; `null` where it is on nothing. */
  on: string | null;
}

/**
 * The lines a new box begins with, from the design's lines of its method as the engine read
 * them: the call with nothing between its brackets, made on `on` where one is given; or,
 * where it is made on nothing and stands in a call that is made on a value, that one.
 * `within` is what the call begins with between its brackets: what it can only be written
 * with (`family: binomial`).
 */
export function begun(design: Reading, read: FunctionRead, on: string | null, within = ""): Begun {
  const call = callIn(design, read);
  if (call === null || call.statement === null) {
    throw new Misread(`the design's lines hold no call of \`${read.name}\``);
  }
  const cuts: Cut[] = [{ from: call.open + 1, to: call.close, put: within }];
  const { family } = writtenName(read);
  const receiver =
    family === null ? (call.receiver ?? around(design, call)?.receiver ?? null) : null;
  if (on !== null && receiver !== null) {
    cuts.push({ from: receiver.from, to: receiver.to, put: on });
  }
  return {
    text: changed(design.text, cuts).trimEnd(),
    own: { before: call.statement, after: design.statements.length - 1 - call.statement },
    on: receiver === null ? null : design.text.slice(receiver.from, receiver.to),
  };
}

/**
 * A line of Code that asks for a box by its code (step 16a; the second of the four ways a
 * box opens): `?` and the letters of a code typed so far, alone on the line.
 */
export const ASKING = /^[ \t]*\?([A-Za-z]{0,2})[ \t]*$/;

/**
 * The name a result is kept under after what it is of (`named` of the table): the dataset
 * `wages`, or the file `"data/pay.csv"`, gives `wages`, `pay`. A name the script has already
 * is not taken again, since Zeff would put the new result in the old one's place without a
 * word: the file's kind is added (`pay_csv`), and then a number. `null` where what is
 * written gives no name.
 */
export function nameAfter(written: string, taken: readonly string[]): string | null {
  const text = /^r?"(.*)"$/s.exec(written.trim())?.[1] ?? written;
  const file = text.split(/[/:]/).at(-1) ?? "";
  const plain = (piece: string): string =>
    piece.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  const [, stem = file, kind = ""] = /^(.+)\.([A-Za-z0-9]+)$/.exec(file) ?? [];
  const begins = (name: string): string => (/^\d/.test(name) ? `data_${name}` : name);
  const name = begins(plain(stem));
  if (name === "") return null;
  const free = [name, ...(kind === "" ? [] : [`${name}_${kind}`])].find(
    (one) => !taken.includes(one),
  );
  if (free !== undefined) return free;
  let count = 2;
  while (taken.includes(`${name}_${count}`)) count += 1;
  return `${name}_${count}`;
}

/** A script with a box's lines in it. */
export interface Placed {
  /** The script with the lines. */
  text: string;
  /** Where the lines begin in it, and where they end. */
  from: number;
  to: number;
  /** The line they begin on, from 1. */
  line: number;
  /** What the editor is given to write under the line before that one. */
  written: string;
  /**
   * The stretch of the script the lines are written in place of, where they are not written
   * under a line of it: a line that asked for the box.
   */
  replaces?: Span;
  /** The script as it is read to open the box: without what asked for it. */
  above?: string;
}

/**
 * A script with some lines under the last of its lines that holds anything. Where no line
 * stands under them, one empty line is written with them: the cursor is left there (the
 * owner's rule 5).
 */
export function placedUnder(script: string, lines: string): Placed {
  const all = script.split("\n");
  let last = all.length;
  while (last > 1 && all[last - 1]?.trim() === "") last -= 1;
  const head = all.slice(0, last).join("\n");
  const rest = all.slice(last);
  const written = rest.length === 0 ? `${lines}\n` : lines;
  const from = head.length + 1;
  return {
    text: [head, written, ...rest].join("\n"),
    from,
    to: from + lines.length,
    line: last + 1,
    written,
  };
}

/**
 * A script with some lines in place of one of its lines, which asked for them (`?lg`). Where
 * no empty line stands under that line, one is written with them: the cursor is left there
 * (the owner's rule 5).
 */
export function placedAt(script: string, line: number, lines: string): Placed {
  const all = script.split("\n");
  const asking = all[line - 1];
  if (asking === undefined) throw new Misread(`the script has no line ${line}`);
  const from = all.slice(0, line - 1).reduce((sum, one) => sum + one.length + 1, 0);
  const until = from + asking.length;
  const under = all[line];
  const written = under !== undefined && under.trim() === "" ? lines : `${lines}\n`;
  return {
    text: script.slice(0, from) + written + script.slice(until),
    from,
    to: from + lines.length,
    line,
    written,
    replaces: { from, to: until },
    above: script.slice(0, from) + script.slice(until),
  };
}
