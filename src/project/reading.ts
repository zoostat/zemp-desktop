// What a project's window shows of a file (release 0.1, steps 4a and 4b): its text in Zemp
// Lite's editor, in the colours Lite gives a file of its kind, or in a sentence why it is not
// shown. The rules are Lite's own (`lite/src/project/text.ts`): a file is read where it is
// text and no larger than a megabyte. A file that is edited is written back in the form it
// was found in: its lines ended as they were, and its mark before the first letter kept.
import { size } from "$lite/app/format";
import { READ_LIMIT, isText } from "$lite/project/text";

// Which files the editor opens to be edited, which are YAML, and the colours a file is read
// in: Lite's own rules, from the small module Lite gave them at its release 0.5 (Desktop's
// point 6 of `docs/releases/0.1-built.md`). Until then they were written out here, and a test
// held them to Lite's source letter for letter.
export { coloursOf, editable, isYaml, type Colours } from "$lite/project/file-kinds";

/**
 * How a text lies on the disk beyond its letters: how its lines end, and whether a byte-order
 * mark stands before the first. The editor holds neither, so both are kept beside the text
 * and put back when the file is written: a file from a Windows computer stays as that
 * computer wrote it.
 */
export interface Form {
  ending: "\n" | "\r\n";
  mark: boolean;
}

/** The form of a file that is new, or that says nothing of its own. */
export const PLAIN: Form = { ending: "\n", mark: false };

/** What is shown of a file: its text, or a sentence in its place. */
export type Reading =
  /** `text` is the text as the editor holds it: each line ended by a line feed alone. */
  | { kind: "text"; text: string; form: Form }
  /** `refused` marks what the app's core refused, which is said as a warning. */
  | { kind: "said"; said: string; refused: boolean };

/**
 * A file's text as the editor holds it, and the form it lay in. Its lines are taken to end
 * with a carriage return and a line feed where every one of them does; a file that mixes the
 * two is taken as ending with line feeds, since the editor cannot keep a mixture.
 */
export function taken(bytes: Uint8Array): { text: string; form: Form } {
  const mark = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  // The mark is not part of the text: the decoder leaves it out.
  const whole = new TextDecoder().decode(bytes);
  const pairs = whole.match(/\r\n/g)?.length ?? 0;
  const feeds = whole.match(/\n/g)?.length ?? 0;
  const ending = pairs > 0 && pairs === feeds && !/\r(?!\n)/.test(whole) ? "\r\n" : "\n";
  return { text: whole.replace(/\r\n?/g, "\n"), form: { ending, mark } };
}

/** The bytes a text is written as: in the form its file was found in. */
export function written(text: string, form: Form): Uint8Array {
  const lines = form.ending === "\n" ? text : text.replace(/\n/g, form.ending);
  return new TextEncoder().encode((form.mark ? "\uFEFF" : "") + lines);
}

const elsewhere = "It is in the project's folder, to be opened from there.";

/**
 * What is said of a file too large to be shown. A file a little over the limit rounds to the
 * limit itself, and is said to be just over it.
 */
export function tooLarge(path: string, bytes: number): string {
  const limit = size(READ_LIMIT);
  const is = size(bytes) === limit ? `just over ${limit}` : size(bytes);
  return `\`${path}\` is ${is}, and a file is shown here up to ${limit}. ${elsewhere}`;
}

/** What is said of a file that is not text. */
export const notText = (path: string): string =>
  `\`${path}\` is not text, so there is nothing in it to read here. ${elsewhere}`;

/** What is said of a file that is no longer there. */
export const notThere = (path: string): string =>
  `\`${path}\` is no longer in the project's folder.`;

/** Whether a file of this size is read at all: one larger is said to be so, and not read. */
export const readable = (bytes: number): boolean => bytes <= READ_LIMIT;

/** What is shown of a file, from its bytes as they were read; `null` where it is not there. */
export function readingOf(path: string, bytes: Uint8Array | null): Reading {
  if (bytes === null) return { kind: "said", said: notThere(path), refused: false };
  if (!readable(bytes.length)) {
    return { kind: "said", said: tooLarge(path, bytes.length), refused: false };
  }
  if (!isText(bytes)) return { kind: "said", said: notText(path), refused: false };
  return { kind: "text", ...taken(bytes) };
}

/** Whether two readings show the same thing, so that what is drawn need not be drawn again. */
export function sameReading(a: Reading | null, b: Reading | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === "text") {
    return (
      b.kind === "text" &&
      a.text === b.text &&
      a.form.ending === b.form.ending &&
      a.form.mark === b.form.mark
    );
  }
  return b.kind === "said" && a.said === b.said && a.refused === b.refused;
}
