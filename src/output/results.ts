// The results of a run, as the Output place sets them (release 0.1, step 9a;
// `docs/design/window.md`, "The four places"): one for each statement that printed something
// or of which the engine said something, in the order of the script, each with the text of
// its statement. Every word of a result is the engine's, as the run told it: nothing here
// writes, cuts or joins a message of its own, and what the results hold, put end to end, is
// what the run printed and what the engine said, to the byte. A statement that drew a plot
// is a result too, though it printed nothing (step 9b; `plots.ts`).
import { endOf, linesOf } from "$lite/output/place";
import { said as messagesIn, type Run } from "$lite/output/run";

/** One thing the engine said, as it wrote it; which kind of thing it is, and its code where it has one. */
export interface Told {
  kind: "error" | "warning" | "note";
  code: string | null;
  raw: string;
}

/** One result of a run. */
export interface Result {
  /** What it is known by within its run: the line its statement begins on, or where it stands. */
  id: string;
  /** The lines of its statement, counted from 1; `null` for what belongs to no statement. */
  line: number | null;
  end: number | null;
  /** The statement as the script had it when it ran. */
  statement: string;
  /**
   * Where it stands: under a statement; before any ran (the engine's check); after the last;
   * or the run as a whole, where what it printed could not be given to its statements.
   */
  of: "statement" | "check" | "after" | "run";
  /** The statement is running now; it stopped the run; or the run was stopped under it. */
  running: boolean;
  failed: boolean;
  stopped: boolean;
  /** What it printed, and what the engine said of it, each as written. */
  printed: string;
  said: string;
  /** What the engine said, message by message; put end to end it is `said`. */
  told: Told[];
}

/**
 * What the engine said, message by message, each with its kind, so that an error can be told
 * from a note at a glance. The pieces are the engine's text and all of it: where it cannot be
 * cut into messages without a letter lost, it is one piece.
 */
export function toldOf(raw: string, failed: boolean): Told[] {
  if (raw === "") return [];
  const messages = messagesIn(raw);
  if (messages.length > 0 && messages.map((one) => one.raw).join("") === raw) {
    return messages.map(({ kind, code, raw: text }) => ({ kind, code, raw: text }));
  }
  return [{ kind: failed ? "error" : "note", code: null, raw }];
}

/** What a run printed and what the engine said of it, each whole, as its outcome gives them. */
export interface Whole {
  stdout: string;
  stderr: string;
}

/**
 * The results of a run, in the order of the script. Once the run is over they are held
 * against its `outcome`: where they do not hold what the run printed and what the engine
 * said, to the byte, the run is one result, which holds exactly that. Nothing of the engine's
 * is ever shown cut or out of its order.
 *
 * `drew` holds the lines of the statements whose plots Output shows: each is a result, also
 * where it printed nothing and nothing was said of it.
 */
export function resultsIn(
  run: Run,
  outcome: Whole | null = null,
  drew: ReadonlySet<number> = NONE,
): Result[] {
  const found = byStatement(run, drew);
  if (outcome === null) return found;
  const held = wholeOf(found);
  if (held.printed === outcome.stdout && held.said === outcome.stderr) return found;
  if (outcome.stdout === "" && outcome.stderr === "") return [];
  const failed = run.state === "failed" || run.state === "cancelled";
  return [
    {
      id: "run",
      line: null,
      end: null,
      statement: "",
      of: "run",
      running: false,
      failed,
      stopped: run.state === "stopped",
      printed: outcome.stdout,
      said: outcome.stderr,
      told: toldOf(outcome.stderr, failed),
    },
  ];
}

const NONE: ReadonlySet<number> = new Set();

function byStatement(run: Run, drew: ReadonlySet<number>): Result[] {
  const lines = linesOf(run);
  const last = Math.max(lines.length, 1);
  const found: Result[] = [];
  const result = (
    part: Omit<Result, "printed" | "said" | "told">,
    printed: string,
    said: string,
  ): void => {
    found.push({ ...part, printed, said, told: toldOf(said, part.failed) });
  };
  const outside = { line: null, end: null, statement: "", running: false, stopped: false };
  // What the engine's check found before the run: no statement of the script ran.
  if (run.beforeRaw !== "") {
    const failed = messagesIn(run.beforeRaw).some((one) => one.kind === "error");
    result({ ...outside, id: "check", of: "check", failed }, "", run.beforeRaw);
  }
  for (const one of run.statements) {
    if (one.printed === "" && one.saidRaw === "" && !drew.has(one.line)) continue;
    const end = Math.min(endOf(run.ranges, one.line), last);
    result(
      {
        id: String(one.line),
        line: one.line,
        end,
        statement: lines.slice(one.line - 1, end).join("\n"),
        of: "statement",
        running: one.state === "running",
        // A statement the run was stopped under did not fail: Lite marks it so all the same.
        failed: one.state === "failed" && run.state !== "stopped",
        stopped: one.state === "failed" && run.state === "stopped",
      },
      one.printed,
      one.saidRaw,
    );
  }
  if (run.afterPrinted !== "" || run.afterRaw !== "") {
    const failed = messagesIn(run.afterRaw).some((one) => one.kind === "error");
    result({ ...outside, id: "after", of: "after", failed }, run.afterPrinted, run.afterRaw);
  }
  return found;
}

/** Everything the results hold of what the run printed, and of what the engine said, end to end. */
export const wholeOf = (results: readonly Result[]): { printed: string; said: string } => ({
  printed: results.map((one) => one.printed).join(""),
  said: results.map((one) => one.said).join(""),
});

/** Where a result stands, in words: "line 3", "lines 3 to 5". */
export function whereSaid(result: Pick<Result, "line" | "end" | "of">): string {
  if (result.line === null) {
    return { check: "before the run", after: "after the script", run: "the whole run" }[
      result.of === "statement" ? "run" : result.of
    ];
  }
  return result.end !== null && result.end > result.line
    ? `lines ${result.line} to ${result.end}`
    : `line ${result.line}`;
}

/**
 * What Copy puts on the clipboard, and Export in a file: what the result printed; where it
 * printed nothing, what the engine said. Of a printed text it is the text whose digest the
 * result shows.
 */
export const copyOf = (result: Pick<Result, "printed" | "said">): string =>
  result.printed !== "" ? result.printed : result.said;

/** What is said once a result is copied. */
export function copiedSaid(result: Pick<Result, "line" | "end" | "of" | "printed">): string {
  const what = result.printed !== "" ? "what it printed" : "what the engine said";
  return `Copied ${what}, ${whereSaid(result)}`;
}

/** What is said once a result is exported: where it was saved. */
export const exportedSaid = (shown: string): string => `Exported as \`${shown}\``;

/**
 * Whether a problem can be reported of a result: the engine named an error of its own making,
 * whose code begins with Z9, as an error no script should be able to cause.
 */
export const reportable = (result: Pick<Result, "told">): boolean =>
  result.told.some((one) => one.kind === "error" && one.code !== null && one.code.startsWith("Z9"));

/**
 * The report of a problem, as Output shows it under the result it is of: being built; built,
 * with the engine's text of it; or not built, with the engine's words for why.
 */
export interface Problem {
  /** The result it is of, and the script that ran. */
  id: string;
  script: string;
  building: boolean;
  /** The report's text and the name it is saved under, once built. */
  text: string | null;
  name: string | null;
  /** What is said of it: what it keeps, or why there is none. */
  said: string;
}

/**
 * What is said of a report that was built: how much of the script it keeps, and that it
 * stays here. The report says the rest of itself, in the engine's words.
 */
export const reportSaid = (kept: number, of: number): string =>
  `The report keeps ${kept} of the script's ${of} ${of === 1 ? "statement" : "statements"}. Nothing is sent.`;

/** The name a report is saved under: the engine's own, as a Markdown file. */
export const reportName = (name: string): string => {
  const plain = name.split(/[/\\]/).at(-1) ?? "";
  const safe = plain.replace(/^\.+/, "");
  if (safe === "") return "zeff-bug-report.md";
  return /\.md$/.test(safe) ? safe : `${safe}.md`;
};

/** What is said of the chosen result's menu while no result is chosen. */
export const NONE_CHOSEN = "No result is chosen.";

/**
 * The name a result is offered under when it is exported: its script's name and where it
 * stands, as `main-line-3.txt`; a plot's ends in `.svg`.
 */
export function exportName(
  script: string,
  result: Pick<Result, "line" | "of">,
  ending: "txt" | "svg" = "txt",
): string {
  const name = (script.split("/").at(-1) ?? script).replace(/\.zeff$/, "");
  const where = result.line === null ? result.of : `line-${result.line}`;
  return `${name}-${where}.${ending}`;
}

/**
 * The digest of a printed text: SHA-256 of its bytes as UTF-8, in sixty-four hexadecimal
 * digits. The same text gives the same digest on every computer, and `shasum -a 256` gives
 * it of the text copied into a file.
 */
export async function digestOf(printed: string): Promise<string> {
  const sum = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(printed));
  return [...new Uint8Array(sum)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** A digest as a result shows it: its first eight digits, in two fours. */
export const digestShown = (digest: string): string =>
  `${digest.slice(0, 4)} ${digest.slice(4, 8)}`;
