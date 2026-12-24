// What a project's window shows of a run and of the engine's notes (release 0.1, step 5b):
// which file Run runs, what a run came to in the words the window shows, and what is said of
// the files the engine program left out of the folder. Every word of a run is the engine's:
// what it printed and what it said are shown as they are. The window adds only what the
// engine cannot know: what became of the files the run wrote, and why a file the script
// named was not given to the engine.
import { errorsOf } from "$lite/editor/errors";
import type { Diagnostic } from "$lite/engine/language";
import type { Left } from "../engine/carried";
import { besideNoFile, type Ran } from "../engine/engines";

/** How long after the last keystroke a script is checked, in milliseconds. */
export const CHECK_AFTER = 400;

/** Whether Run runs a file: a script of Zeff, as Zemp Lite takes it. */
export const runs = (path: string | null): path is string =>
  path !== null && path.endsWith(".zeff");

/**
 * What a check found in a text, as Zemp Lite's editor takes it to underline: each error and
 * warning at the place the engine gives it, with the engine's code, its sentence, and its
 * advice under that. The places are read by Lite's own rule (`errorsOf`), which turns the
 * engine's lines and columns, counted from 1 in characters, into the editor's. Lite's editor
 * draws errors on their lines only in its margin layout, which joins the window with the
 * step that builds it; until then they are underlined, as Lite underlines what its language
 * server finds.
 */
export function underlined(
  findings: readonly Record<string, unknown>[],
  path: string,
  text: string,
): Diagnostic[] {
  return errorsOf(findings, path, text).map((error) => {
    const advice = error.help.map((line) => `help: ${line}`);
    const mark: Diagnostic = {
      range: {
        start: { line: error.line - 1, character: error.from },
        end: { line: error.endLine - 1, character: error.to },
      },
      severity: error.kind === "error" ? 1 : 2,
      message: [error.message, ...advice].join("\n"),
    };
    if (error.code !== null) mark.code = error.code;
    return mark;
  });
}

/** What the window shows of the last run. */
export interface Results {
  /** The script that ran. */
  script: string;
  /** What it printed, as it is. */
  printed: string;
  /** What the engine said, as it is. */
  said: string;
  /** The engine's exit code; `null` where there was no run. */
  exit: number | null;
  /** Why there was no run, where there was none. */
  failed: string | null;
  /** The files the run wrote, which are now in the project's folder. */
  kept: string[];
  /** What the run wrote and the folder could not take: a sentence for each file. */
  unkept: string[];
  /** Why a file the script named was not given to the engine, where the engine said "no file". */
  beside: string[];
}

/** A sentence's end: what is quoted ends as it ends, and gets no second full stop. */
const ended = (said: string): string => (/[.!?]$/.test(said) ? said : `${said}.`);

/** A reason of the program's, as a sentence of its own begins. */
const begun = (said: string): string => said.charAt(0).toUpperCase() + said.slice(1);

/** What a reader's run came to, as the window shows it. `left` is what the engine was not given. */
export function resultsOf(script: string, ran: Ran, left: readonly Left[]): Results {
  const { outcome, kept, unkept } = ran;
  const unkeptSaid = (kept?.unwritten ?? []).map(
    (file) =>
      `The run wrote ${file.path}, and it could not be kept in the project's folder: ${ended(file.said)}`,
  );
  if (unkept !== null) {
    const files = outcome.written.join(", ");
    unkeptSaid.push(
      `The run wrote ${files}, and the engine could not be asked to keep ${outcome.written.length === 1 ? "it" : "them"} in the project's folder. ${ended(begun(unkept))}`,
    );
  }
  return {
    script,
    printed: outcome.stdout,
    said: outcome.stderr,
    exit: outcome.exitCode,
    failed: null,
    kept: kept?.written ?? [],
    unkept: unkeptSaid,
    beside: besideNoFile(outcome.stderr, left),
  };
}

/** The window's results where there was no run. */
export function notRun(script: string, failed: string): Results {
  return {
    script,
    printed: "",
    said: "",
    exit: null,
    failed,
    kept: [],
    unkept: [],
    beside: [],
  };
}

/** How many of the files left out are named, before the rest are counted. */
export const LEFT_NAMED = 5;

/**
 * What the window says of what the engine program left out of the folder: that the folder is
 * no longer where it was opened, with what the reader can do; and the files the engine was
 * not given, each with its reason, the first few by name.
 */
export function leftSaid(left: readonly Left[]): string[] {
  const said: string[] = [];
  if (left.some((file) => file.why === "folder-moved")) {
    said.push(
      "The project's folder is no longer where it was opened. A run reads what was read of it before it went, and nothing a run writes is kept. Put the folder back where it was, or close this window and open the project where it now lies.",
    );
  }
  const files = left.filter((file) => file.path !== "" && file.why !== "folder-moved");
  if (files.length === 0) return said;
  const named = files
    .slice(0, LEFT_NAMED)
    .map((file) => `${file.path} (${file.said})`)
    .join("; ");
  const more = files.length - Math.min(files.length, LEFT_NAMED);
  const rest = more === 0 ? "" : `; and ${more} more`;
  said.push(
    files.length === 1
      ? `A file of the folder is not given to the engine, and a script cannot read it: ${named}.`
      : `${files.length} files of the folder are not given to the engine, and a script cannot read them: ${named}${rest}.`,
  );
  return said;
}
