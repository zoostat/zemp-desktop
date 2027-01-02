// The causal graphs a script writes (release 0.1, step 24b; `docs/design/boxes.md`): what the
// box of a graph method is made on, and the variables it has to choose from. Nothing here
// asks the engine: the reading is given.
//
// A graph is a name a statement binds to a block, `let g = dag { … }` (Language Reference,
// section 3.12). The engine's parser gives the statement and where its value stands, and not
// what is inside the block, which is no call; its lines are simple enough to read here, and
// what is read is held to what the engine itself prints of the same graph
// (`graphs.node.test.ts`).
import { writtenAt, type Reading } from "./calls";

/** A variable of a graph. */
export interface GraphNode {
  name: string;
  /** It is not measured: `latent ability`. */
  latent: boolean;
}

/** A graph of a script. */
export interface Graph {
  /** The name it is kept under. */
  name: string;
  nodes: GraphNode[];
}

/** The block of a graph, with what stands between its braces. */
const BLOCK = /^dag\s*\{([\s\S]*)\}$/;

/** What stands between the braces of a graph's block; `null` where a piece of Zeff is no such block. */
export const insideOf = (written: string): string | null => BLOCK.exec(written.trim())?.[1] ?? null;

/** A line of a block without its comment; a `//` between backticks is part of a name. */
const uncommented = (line: string): string =>
  /^(?:[^`/]|`[^`]*`|\/(?!\/))*/.exec(line)?.[0].trim() ?? "";

/** The names a piece of a block has, bare or between backticks. */
const namesIn = (piece: string): string[] => piece.match(/`[^`]+`|[\p{L}_][\p{L}\p{N}_]*/gu) ?? [];

/**
 * The variables of a graph, from what stands between its braces, in the order they are first
 * named. A line of `latent` or `selected` and names, with no arrow, says something of them.
 */
export function nodesIn(inside: string): GraphNode[] {
  const nodes = new Map<string, boolean>();
  for (const line of inside.split("\n").map(uncommented)) {
    const list = /^(latent|selected)\s+(?=[\p{L}_`])(.*)$/u.exec(line);
    const names = namesIn(list?.[2] ?? line);
    for (const name of names) {
      nodes.set(name, (nodes.get(name) ?? false) || list?.[1] === "latent");
    }
  }
  return [...nodes].map(([name, latent]) => ({ name, latent }));
}

/** The graphs a script makes before a place, each name once: what it was last bound to. */
export function graphsOf(reading: Reading, before = Infinity): Graph[] {
  const graphs = new Map<string, Graph>();
  for (const one of reading.statements) {
    if (one.from >= before || one.binds === null) continue;
    const { name } = one.binds;
    graphs.delete(name);
    const inside = one.value === null ? null : insideOf(writtenAt(reading, one.value));
    if (inside !== null) graphs.set(name, { name, nodes: nodesIn(inside) });
  }
  return [...graphs.values()];
}
