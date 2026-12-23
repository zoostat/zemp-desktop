// What a project's window shows of a file (release 0.1, step 4a): its text in Zemp Lite's
// editor, in the colours Lite gives a file of its kind, or in a sentence why it is not shown.
// The rules are Lite's own (`lite/src/project/text.ts`): a file is read where it is text and
// no larger than a megabyte.
import { size } from "$lite/app/format";
import { READ_LIMIT, isText } from "$lite/project/text";

/** The colours Lite's editor reads a file in. */
export type Language = "zeff" | "yaml" | "plain";

/**
 * Whether Lite's editor opens a file of this name to be edited: scripts and the plain text
 * beside them. This is Lite's own rule, `editable` of `lite/src/app/workspace-state.svelte.ts`,
 * written out here because that module is the whole of Lite's workspace; a test holds the two
 * to one another, letter for letter.
 */
export function editable(path: string): boolean {
  return /\.(zeff|toml|txt|md|ya?ml|bib)$/i.test(path);
}

/** Whether a file is YAML: Lite's own rule, `isYaml` of `lite/src/paper/template.ts`, held the same way. */
export const isYaml = (path: string): boolean => /\.ya?ml$/i.test(path);

/**
 * The colours a file is read in, as Lite chooses them (`lite/src/app/MarginPane.svelte`):
 * YAML in its own; any other file the editor edits, in Zeff's; and a file that is only read,
 * in none.
 */
export function languageOf(path: string): Language {
  return isYaml(path) ? "yaml" : editable(path) ? "zeff" : "plain";
}

/** What is shown of a file: its text, or a sentence in its place. */
export type Reading =
  | { kind: "text"; text: string }
  /** `refused` marks what the app's core refused, which is said as a warning. */
  | { kind: "said"; said: string; refused: boolean };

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
  return { kind: "text", text: new TextDecoder().decode(bytes) };
}

/** Whether two readings show the same thing, so that what is drawn need not be drawn again. */
export function sameReading(a: Reading | null, b: Reading | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === "text") return b.kind === "text" && a.text === b.text;
  return b.kind === "said" && a.said === b.said && a.refused === b.refused;
}
