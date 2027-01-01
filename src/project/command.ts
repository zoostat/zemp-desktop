// The command line at the foot of Data, Output and Code (release 0.1, step 12; decision #443;
// `docs/design/window.md`, "The command line"). A line typed there is run after the script, as
// though it were the script's last line. One that runs goes into the script, where it ran; one
// that fails goes nowhere, and stays in History. What is run is the very text the script then
// holds, so that the results shown are the script's own.
import { outcomeOf } from "$lite/app/console";
import { said as messagesIn, type Run } from "$lite/output/run";

/** A script with a line after its last one: the text, and the line it stands on, from 1. */
export interface WithLine {
  text: string;
  line: number;
}

/**
 * The script with `line` under the last of its lines that holds anything, and what blank lines
 * it ends with after that. The editor writes a statement under a line in the same way, so that
 * the script then holds this text to the letter.
 */
export function withLine(script: string, line: string): WithLine {
  const lines = script.split("\n");
  let last = lines.length;
  while (last > 1 && lines[last - 1]?.trim() === "") last -= 1;
  return { text: [...lines.slice(0, last), line, ...lines.slice(last)].join("\n"), line: last + 1 };
}

/** The text with one of its lines, counted from 1, taken out. */
export const withoutLine = (text: string, line: number): string =>
  text
    .split("\n")
    .filter((_, at) => at !== line - 1)
    .join("\n");

/**
 * Why a line was not run, from what the engine's check found in the script with it: the errors,
 * each as the engine wrote it, without the warnings of the lines above.
 */
export function refusedLine(found: string): string {
  const errors = messagesIn(found).filter((one) => one.kind === "error");
  return errors.length === 0 ? found : errors.map((one) => one.raw).join("");
}

/**
 * What the engine said of a line whose run did not come to its end: of the line itself, and of
 * the statement above it that stopped the run, where one did.
 */
export function failedLine(run: Run, from: number, stderr: string): string {
  const said = outcomeOf(run, from)
    .said.map((one) => one.raw)
    .join("");
  return said === "" ? stderr : said;
}

/** A line typed on the command line, and what the engine said where it failed. */
export interface Typed {
  line: string;
  failed: string | null;
}

/** The lines typed, the newest first. One typed again moves to the top, and is listed once. */
export const withTyped = (typed: readonly Typed[], one: Typed): Typed[] => [
  one,
  ...typed.filter((before) => before.line !== one.line),
];

/** What the command line does, as it says where the pointer rests. */
export const lineDoes = (script: string): string =>
  `Runs after ${script}. A line that runs goes into the script.`;
/** Why nothing can be typed there, where no script is open or has run. */
export const NO_SCRIPT = "Open a script in Code first. A command runs after it.";
/** What is said of a line that was cancelled while it was being checked. */
export const GIVEN_UP = "The line was cancelled before it ran.";

/** A run whose last line is a command's. */
export interface Command {
  /** The line it stands on, from 1. */
  line: number;
  /** Why it failed, once it has. */
  why: string | null;
  /** Called as the run ends, where the line ran. */
  ran: () => unknown;
}
