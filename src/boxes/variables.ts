// The list of variables of a box (release 0.1, step 14c; `docs/design/boxes.md`, the owner's
// rule 3): each variable with a short word for its type and, where the pointer rests, its
// label, its levels and its count of missing values. Every figure is the engine's own, as
// Data has it of the frame.
import type { Variable } from "$lite/engine/messages";
import { hasLabels } from "$lite/data/dictionary";
import { counted } from "$lite/margin/notes";
import type { GraphNode } from "./graphs";

/** What a box needs of a variable. */
export type Listed = Pick<Variable, "name" | "type" | "label" | "missing" | "codes" | "bars">;

/** The types a variable of a graph is listed with where the frame has it not. */
const LATENT = "latent";
const ABSENT = "no data";

/** A variable of a graph as the list shows it, where no frame has it. */
const unmeasured = (node: GraphNode): Listed => ({
  name: node.name,
  type: node.latent ? LATENT : ABSENT,
  label: "",
  missing: 0,
  codes: null,
  bars: null,
});

/** The variables of a graph, in its order, each with what a frame says of it. */
export const ofNodes = (frame: readonly Listed[], nodes: readonly GraphNode[]): Listed[] =>
  nodes.map((node) =>
    // One named under `latent` is not measured, whatever the frame has of that name.
    node.latent
      ? unmeasured(node)
      : (frame.find((one) => one.name === node.name) ?? unmeasured(node)),
  );

/** The variables of a frame, and those of a graph it has not. */
export const withNodes = (frame: readonly Listed[], nodes: readonly GraphNode[]): Listed[] => [
  ...frame,
  ...nodes.filter((node) => !frame.some((one) => one.name === node.name)).map(unmeasured),
];

/** A variable of two values that are 0 and 1, whatever it prints for them. */
const zeroOne = (variable: Listed): boolean => {
  const codes = (variable.codes ?? []).map((one) => one.code).sort();
  return codes.length === 2 && codes[0] === 0 && codes[1] === 1;
};

/**
 * The short word for a variable's type (rule 3): `0/1` for a yes or no, `lab` for a number
 * with labels for its values, `cat` for a category, `int`, `num`, `date`, `text`; and the
 * engine's own word, in small letters, for a type that is none of these.
 */
export function typeWord(variable: Listed): string {
  if (variable.type === LATENT || variable.type === ABSENT) return variable.type;
  const type = /^[A-Za-z]+/.exec(variable.type)?.[0] ?? variable.type;
  if (type === "Bool" || (type === "Int" && zeroOne(variable))) return "0/1";
  if (hasLabels(variable)) return "lab";
  if (type === "Category") return "cat";
  if (type === "Int") return "int";
  if (type === "Float") return "num";
  if (type === "Date" || type === "DateTime") return "date";
  if (type === "Str") return "text";
  return type.toLowerCase();
}

/** The most levels said of a variable where the pointer rests; the rest are counted. */
export const MOST_LEVELS = 8;

/** The levels of a variable as they are said: a category's, or a number's labels (`0 = no`). */
export function levelsOf(variable: Listed): string[] {
  if (hasLabels(variable)) {
    return (variable.codes ?? []).map((one) => `${one.code} = ${one.shown}`);
  }
  return /^Category\b/.test(variable.type) ? (variable.bars?.levels ?? []) : [];
}

/**
 * What is said of a variable where the pointer rests: its label, its levels and its count of
 * missing values, each on a line of its own, and a line left out where there is nothing to
 * say on it.
 */
export function saidOf(variable: Listed): string {
  if (variable.type === LATENT) return "Nobody measured it.";
  if (variable.type === ABSENT) return "The data in front have no variable of this name.";
  const lines: string[] = [];
  if (variable.label !== "") lines.push(variable.label);
  const levels = levelsOf(variable);
  if (levels.length > 0) {
    const more = levels.length - MOST_LEVELS;
    lines.push(
      levels.slice(0, MOST_LEVELS).join(", ") + (more > 0 ? `, and ${counted(more)} more` : ""),
    );
  }
  lines.push(variable.missing === 0 ? "none missing" : `${counted(variable.missing)} missing`);
  return lines.join("\n");
}

/** The variables a search finds: those whose name or label holds what is typed, in any case. */
export function foundBy<One extends Listed>(variables: readonly One[], typed: string): One[] {
  const sought = typed.trim().toLowerCase();
  if (sought === "") return [...variables];
  return variables.filter(
    (one) => one.name.toLowerCase().includes(sought) || one.label.toLowerCase().includes(sought),
  );
}
