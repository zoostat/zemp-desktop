// What the status bar says of the paper in front (`docs/design/window.md`, "The status bar").
// Lite's place gives three lines for the foot of the window it stands in: the paper's length,
// the scripts its tables and figures come from, and where Typst stands, each a few facts
// joined by a raised dot. The status bar has parts, so each fact is a part of its own; and a
// part names what is going on without the three dots Lite ends such a fact with.
import type { PaperFoot } from "./paper.svelte";

export interface FootPart {
  /** Which of the three lines the part is of. */
  of: "length" | "from" | "typst";
  said: string;
  /** What the part counts or names, said where the pointer rests on it. */
  does: string | null;
}

/** What is counted as the paper's length, and what is not. */
export const LENGTH_COUNTS =
  "The text of the paper: headings, paragraphs and captions. The code, the equations and the tables are not counted.";
export const FROM_NAMES = "The scripts that write the tables and figures the paper uses.";

/** The raised dot Lite joins the facts of a line with. It is cut at, and never drawn. */
const JOINED = " \u00b7 ";
/** The three dots Lite ends a fact with where something is going on. They are cut away. */
const GOING_ON = /\u2026$/;

const facts = (line: string): string[] =>
  line
    .split(JOINED)
    .map((fact) => fact.trim().replace(GOING_ON, ""))
    .filter((fact) => fact !== "");

/** The parts of the status bar for a paper, in Lite's order; none where no paper is shown. */
export function footParts(foot: PaperFoot | null): FootPart[] {
  if (foot === null) return [];
  return [
    ...facts(foot.length).map((said): FootPart => ({ of: "length", said, does: LENGTH_COUNTS })),
    ...facts(foot.from).map((said): FootPart => ({ of: "from", said, does: FROM_NAMES })),
    ...facts(foot.typst).map((said): FootPart => ({ of: "typst", said, does: null })),
  ];
}
