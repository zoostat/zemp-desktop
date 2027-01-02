// Running a part of a script (release 0.1, step 10; decisions #181 and #443): **Run from
// cursor** runs the statement the cursor is on, or the next one under it, and every statement
// after it. The engine keeps nothing between two runs, so what those statements read from
// above runs with them, by the engine's own graph of what each needs; and where any of it
// draws at random, so does every statement before it that draws, so that it draws the numbers
// it draws in a run of the whole script (`runs`, from Zemp Lite 0.5). What is run is the
// script's text with its other statements blank, every line where it was: the engine names
// the script's own lines, and all that is asked later of the run (its plots, its figures, a
// report) is asked of the text that ran.
//
// It also holds the count of the lines that actions elsewhere have written into Code and
// that have not been seen there yet.
import type { Checked, Needs, Ranged } from "$lite/engine/messages";
import type { Ran } from "../engine/engines";

/** A script's text as it is run from a line: and the line the first statement asked for begins on. */
export interface FromLine {
  text: string;
  from: number;
}

/** The text with every statement but those that begin on `lines` blank, each line where it was. */
export function blanked(
  text: string,
  ranges: readonly Ranged[],
  lines: ReadonlySet<number>,
): string {
  const written = text.split("\n");
  // A line that a statement to be run also stands on is never blank.
  const stays = new Set<number>();
  for (const one of ranges) {
    if (one.kind === "statement" && !lines.has(one.line)) continue;
    for (let at = one.line; at <= one.end; at += 1) stays.add(at);
  }
  for (const one of ranges) {
    if (one.kind !== "statement" || lines.has(one.line)) continue;
    for (let at = one.line; at <= one.end; at += 1) if (!stays.has(at)) written[at - 1] = "";
  }
  return written.join("\n");
}

/**
 * The text to run from a line: the statement the line is in, or the first under it, with
 * every statement after it and what they need; `null` where no statement is there. Functions
 * and `use` lines stay as they are, since the engine runs nothing of them by themselves.
 */
export function fromLine(
  text: string,
  ranges: readonly Ranged[],
  needs: readonly Needs[],
  line: number,
): FromLine | null {
  const asked = ranges.filter((one) => one.kind === "statement" && one.end >= line);
  const first = asked[0];
  if (first === undefined) return null;
  const lines = new Set(asked.map((one) => one.line));
  for (const one of needs) {
    if (asked.some((statement) => statement.line === one.line)) {
      for (const needed of one.runs) lines.add(needed);
    }
  }
  return { text: blanked(text, ranges, lines), from: first.line };
}

/** What is said where no statement stands at the cursor or under it. */
export const NOTHING_FROM_HERE = "No statement stands at the cursor or under it.";

/** How many lines a statement written into the script takes. */
export const linesIn = (statement: string): number =>
  statement.replace(/\n+$/, "").split("\n").length;

/** Lines written into Code by actions elsewhere and not seen there yet. */
export interface Unseen {
  lines: number;
  /** Where the last of them were written: the script, and their first line. */
  last: { script: string; line: number } | null;
}

export const ALL_SEEN: Unseen = { lines: 0, last: null };

/** The same, once a statement has been written after a line of a script. */
export const unseenWith = (
  unseen: Unseen,
  script: string,
  after: number,
  statement: string,
): Unseen => ({
  lines: unseen.lines + linesIn(statement),
  last: { script, line: after + 1 },
});

/** What the three commands of Code do, as each says where the pointer rests. */
export const RUN_ALL_DOES =
  "Runs the script shown as it stands here, and shows what it prints in Output.";
export const RUN_FROM_DOES =
  "Runs the statement at the cursor and every one after it, with what they need from above.";
export const CHECK_DOES = "Checks the script shown, as `zeff check` does. Nothing is run.";

/** A run of a script its check refuses: the engine says so before the first statement, and runs nothing. */
export const refusedBy = (checked: Checked): Ran => ({
  outcome: {
    exitCode: checked.exitCode,
    stdout: "",
    stderr: checked.found,
    statements: [],
    frames: [],
    written: [],
    stopped: false,
  },
  kept: null,
  unkept: null,
});
