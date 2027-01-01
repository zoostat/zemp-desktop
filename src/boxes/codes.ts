// The table of the 86 two-letter codes, held to the engine the app carries (release 0.1, step
// 13b; open decision #443). Each code but two opens the box of one function, named in the
// table by the page of the engine's help the box is generated from (`page`: `reg`, or
// `histogram of a frame` where two functions share a name). The table is a design, so it is
// held to the engine: for each code its function is found, by the page the engine gives for
// that name; or, where the engine carried has no such function, the function catalogue says
// which later release of Zeff brings it, and the table must say the same (`later`), since a
// code whose function is still to come is shown greyed, with its release. A name that neither
// the engine nor a later release has is a fault of the table.
import { readFunction, Unread, type FunctionRead } from "./arguments";

/** What the table holds of one code, as far as this file reads it. */
export interface Method {
  /** The two-letter code. */
  code: string;
  /** The page of the engine's help its box is generated from; none for a box made for its task. */
  page?: string | null;
  /** The release of Zeff that brings its function, where the engine carried has it not. */
  later?: string;
}

/** What the function catalogue says of one function, as far as this file reads it. */
export interface Catalogued {
  name: string;
  /** The release that brings it: `0.7.0`, `1.2`. */
  release: string;
}

/** What the engine gave for a page: its record, or its sentence for a name nothing has. */
export type Given = { record: unknown; message: null } | { record: null; message: string };

/** How a code stands with the engine carried. */
export type Standing =
  /** Its function is the engine's, and its page was read. */
  | { code: string; found: FunctionRead }
  /** Its function comes with a later release of Zeff. */
  | { code: string; later: string }
  /** It opens a box made for its task, and names no page. */
  | { code: string; made: true };

/** The figures of a release, for telling an earlier from a later: `0.11.0`, `1.2`. */
function figures(release: string): number[] {
  if (!/^\d+(\.\d+)*$/.test(release)) {
    throw new Error(`\`${release}\` is not written as a release of Zeff is`);
  }
  return release.split(".").map(Number);
}

/** Below nought where the first release is the earlier, above where it is the later, nought for one release. */
export function compared(first: string, second: string): number {
  const [one, other] = [figures(first), figures(second)];
  for (let at = 0; at < Math.max(one.length, other.length); at += 1) {
    const differs = (one[at] ?? 0) - (other[at] ?? 0);
    if (differs !== 0) return differs;
  }
  return 0;
}

/** The name of a function in a page's name: `histogram of a frame` is of `histogram`. */
export const functionOf = (page: string): string => page.split(" of ", 1)[0] ?? page;

/**
 * The first release after the engine's that brings a function of this name, by the
 * catalogue; `null` where none does.
 */
export function broughtLater(name: string, catalogue: Catalogued[], engine: string): string | null {
  const after = catalogue
    .filter((row) => row.name === name && compared(row.release, engine) > 0)
    .map((row) => row.release)
    .sort(compared);
  return after.at(0) ?? null;
}

/**
 * How one code stands: `given` is what the engine gave for its page, `catalogue` the function
 * catalogue and `engine` the version of the engine carried. A fault of the table is said in
 * a sentence (`fault`), with no standing.
 */
export function standingOf(
  method: Method,
  given: Given | null,
  catalogue: Catalogued[],
  engine: string,
): Standing | { code: string; fault: string } {
  const { code, later } = method;
  const page = method.page ?? null;
  const fault = (said: string): { code: string; fault: string } => ({ code, fault: said });
  if (page === null) {
    return later === undefined
      ? { code, made: true }
      : fault(`${code} names no page, and says its function comes with Zeff ${later}`);
  }
  if (given === null) return fault(`${code}: the engine was not asked for \`${page}\``);
  const kind =
    given.record !== null && typeof given.record === "object" && "kind" in given.record
      ? given.record.kind
      : null;
  if (kind === "function") {
    let found: FunctionRead;
    try {
      found = readFunction(given.record);
    } catch (why) {
      if (!(why instanceof Unread)) throw why;
      return fault(`${code}: ${why.message}`);
    }
    if (found.asked !== page) {
      return fault(
        `${code} names the page \`${page}\`, and the engine's page of that name is asked as \`${found.asked}\``,
      );
    }
    return later === undefined
      ? { code, found }
      : fault(
          `${code} says \`${page}\` comes with Zeff ${later}, and the engine carried, Zeff ${engine}, has it`,
        );
  }
  if (kind === "functions") {
    return fault(
      `${code} names \`${page}\`, which is two functions: the table is to say which, by what it is called on`,
    );
  }
  // No function of the engine carried: a later release brings it, or the name is wrong.
  const brought = broughtLater(functionOf(page), catalogue, engine);
  if (brought === null) {
    return fault(
      `${code} names \`${page}\`: Zeff ${engine} has no such function, and the catalogue brings none with a later release`,
    );
  }
  if (later === undefined) {
    return fault(
      `${code} names \`${page}\`, which comes with Zeff ${brought}: the table is to say so (\`later\`)`,
    );
  }
  return later === brought
    ? { code, later }
    : fault(
        `${code} says \`${page}\` comes with Zeff ${later}, and the catalogue brings it with Zeff ${brought}`,
      );
}

/** The table held: how each code stands, in the table's order, and every fault found. */
export interface Held {
  standings: Standing[];
  faults: string[];
}

/**
 * Hold a table of codes to the engine: `given` has, for each page the table names, what the
 * engine gave for it. A code twice in the table is a fault too.
 */
export function held(
  methods: Method[],
  given: ReadonlyMap<string, Given>,
  catalogue: Catalogued[],
  engine: string,
): Held {
  const standings: Standing[] = [];
  const faults: string[] = [];
  const seen = new Set<string>();
  for (const method of methods) {
    if (!/^[a-z]{2}$/.test(method.code)) faults.push(`\`${method.code}\` is no two-letter code`);
    if (seen.has(method.code)) faults.push(`${method.code} is in the table twice`);
    seen.add(method.code);
    const stands = standingOf(
      method,
      typeof method.page === "string" ? (given.get(method.page) ?? null) : null,
      catalogue,
      engine,
    );
    if ("fault" in stands) faults.push(stands.fault);
    else standings.push(stands);
  }
  return { standings, faults };
}
