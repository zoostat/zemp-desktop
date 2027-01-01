// What a project's window shows of a run and of the engine's notes (release 0.1, steps 5b
// and 5c): which file Run runs, where a run that is going has come to, what a run came to in
// the words the window shows, and what is said of the files the engine program left out of
// the folder. Every word of a run is the engine's:
// what it printed and what it said are shown as they are. The window adds only what the
// engine cannot know: what became of the files the run wrote, and why a file the script
// named was not given to the engine.
import { count } from "$lite/app/format";
import { errorsOf } from "$lite/editor/errors";
import type { Diagnostic } from "$lite/engine/language";
import type { RunEvent } from "$lite/engine/messages";
import type { At, Left } from "../engine/carried";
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

/** Where a run that is going has come to: the statement it is at, and the pass of a loop in it. */
export interface Going {
  /** The statement that is running, counted from 1, of how many, and the line it begins on. */
  step: { statement: number; of: number; line: number } | null;
  /** The pass of a loop the statement is at, of how many where the loop knows it. */
  pass: { pass: number; of: number | null } | null;
}

/** A run that has been asked for and has told nothing yet. */
export const BEGUN: Going = { step: null, pass: null };

/** A run as it stands once it has told `event`: one step on, or as it was. */
export function stepped(going: Going, event: RunEvent): Going {
  if (event.type === "started") {
    return { step: { statement: event.statement, of: event.of, line: event.line }, pass: null };
  }
  if (event.type === "pass") {
    return { step: going.step, pass: { pass: event.pass, of: event.of } };
  }
  return going;
}

/**
 * What the window says of a run that is going: what the engine program is at where it has
 * said so (a look at the folder, a keeping, either of which may be long on a disk that is
 * slow to answer); otherwise the statement the run is at, and the pass of a loop in it.
 */
export function goingSaid(going: Going, at: At | null): string {
  if (at?.what === "keep") {
    return at.files === 1
      ? "Keeping the file the run wrote in the project's folder"
      : `Keeping the ${count(at.files)} files the run wrote in the project's folder`;
  }
  if (at !== null) return "Looking at the project's folder";
  if (going.step === null) return "Starting";
  const { statement, of, line } = going.step;
  const step = `Statement ${count(statement)} of ${count(of)}, line ${count(line)}`;
  if (going.pass === null) return step;
  const { pass, of: passes } = going.pass;
  return passes === null
    ? `${step}, pass ${count(pass)}`
    : `${step}, pass ${count(pass)} of ${count(passes)}`;
}

/** What Cancel does, and what Stop does, as each button says where the pointer rests. */
export const CANCEL_DOES =
  "Ends the run before its next step. The engine says where it stopped, and stays as it is.";
export const STOP_DOES =
  "Ends the engine at once, also in the middle of a long step. Nothing the run wrote is kept, and the engine is started again at the next run.";

/** What is said under a run that was stopped. */
export const STOPPED_SAID =
  "The engine was ended in the middle of the run. Nothing the run wrote is kept, and the engine is started again at the next run.";

/** How a run ended, in a word the window shows. */
export type How = "ran" | "stopped by an error" | "cancelled" | "stopped" | "not run";

/** What the window shows of the last run. */
export interface Results {
  /** The script that ran. */
  script: string;
  /** The line it was run from, by **Run from cursor**; `null` where the whole script ran. */
  from: number | null;
  /** What it printed, as it is. */
  printed: string;
  /** What the engine said, as it is. */
  said: string;
  /** The engine's exit code; `null` where there was no run. */
  exit: number | null;
  /** Why there was no run, where there was none. */
  failed: string | null;
  /** How it ended. */
  how: How;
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

/**
 * What a reader's run came to, as the window shows it. `left` is what the engine was not
 * given; `cancelled` is whether the reader asked for the run to be cancelled, which the
 * engine's own message then says where it happened.
 */
export function resultsOf(
  script: string,
  ran: Ran,
  left: readonly Left[],
  cancelled = false,
  from: number | null = null,
): Results {
  const { outcome, kept, unkept } = ran;
  const how: How = outcome.stopped
    ? "stopped"
    : outcome.exitCode === 0
      ? "ran"
      : cancelled
        ? "cancelled"
        : "stopped by an error";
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
    from,
    printed: outcome.stdout,
    said: outcome.stderr,
    exit: outcome.exitCode,
    failed: null,
    how,
    kept: kept?.written ?? [],
    unkept: unkeptSaid,
    beside: besideNoFile(outcome.stderr, left),
  };
}

/** The window's results where there was no run. */
export function notRun(script: string, failed: string, from: number | null = null): Results {
  return {
    script,
    from,
    printed: "",
    said: "",
    exit: null,
    failed,
    how: "not run",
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
