// The chosen column's summary at the foot of Data (release 0.1, step 8; #443, Data): what the
// engine prints for that variable, never worked out by the interface. This file says which
// statement is asked, and cuts the engine's print into its cells. It counts, computes and
// rounds nothing: every cell shown is a piece of the print, letter for letter.
import { named, viewAsZeff } from "$lite/data/zeff";
import type { Variable } from "$lite/engine/messages";

/**
 * The statement whose print is a variable's summary. The engine's `summary` takes a Bool, an
 * Int or a Float; every other kind of variable has its row of `describe`: how many values,
 * how many missing, and an example. `where` is the condition the view keeps rows by, so that
 * the summary is of the rows shown.
 */
export function summaryAsked(
  frame: string,
  where: string,
  variable: Pick<Variable, "name" | "type">,
): string {
  const base = viewAsZeff(frame, { where, sort: null }) ?? named(frame);
  const v = named(variable.name);
  return /^(Bool|Int|Float)\b/.test(variable.type)
    ? `${base}.summary([${v}])`
    : `${base}.select([${v}]).describe()`;
}

/** One figure of the summary: the head of its column in the engine's print, and its cell. */
export interface Figure {
  head: string;
  cell: string;
}

/** The cells of a line of a printed table: its columns stand two spaces or more apart. */
const cells = (line: string): string[] => line.trim().split(/\s{2,}/);

/**
 * The figures of one variable, from the engine's print of `summaryAsked`: the row under the
 * heads, each cell with its head. `null` where the print is not such a table of one row: it
 * is then shown as it is.
 */
export function figuresOf(printed: string, name: string): Figure[] | null {
  const lines = printed.split("\n").filter((line) => line.trim() !== "");
  const at = lines.findIndex((line) => cells(line)[0] === "variable");
  const row = lines[at + 1]?.trim();
  if (at < 0 || row === undefined || lines.length !== at + 2 || !row.startsWith(name)) return null;
  const heads = cells(lines[at] ?? "").slice(1);
  const rest = row.slice(name.length).trim();
  const found: string[] = [];
  let left = rest;
  // The last cell is all that is left of the line: an example is a value of the reader's own,
  // and may hold spaces.
  for (let one = 0; one < heads.length - 1; one += 1) {
    const cut = /\s{2,}/.exec(left);
    if (cut === null) break;
    found.push(left.slice(0, cut.index));
    left = left.slice(cut.index + cut[0].length);
  }
  found.push(left);
  // A row with fewer cells than heads is one whose last cells are empty, and nothing else.
  if (found.length < heads.length - 1) return null;
  return heads.map((head, column) => ({ head, cell: found[column] ?? "" }));
}
