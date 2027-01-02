// Parity (release 0.1, step 15; open decision #443, rule 4; Engine and Project
// Specification, section 13: "every procedure gives identical results from Zemp's dialogs
// and from typed Zeff"; testing handbook, "Dialog and code parity").
//
// A box's statement is run, the same line typed by hand is run, and the two results are
// compared exactly: by the engine's own hash of each, and by what each printed and said.
//
// - A case (`parity.cases.ts`) is a code, the lines of a script its box is opened under, the
//   choices made in the box, and the same line as a person types it. The choices are made
//   by the very calls the dialog makes (`BoxDialog.svelte`), so that what is checked is what
//   a reader's clicks write.
// - The hash is the engine's (`engine/src/hashed.rs`): of the result's public files, as
//   `zeff run` records it. What those files hold is the engine's to say, and it differs by
//   the kind of result (read in the source of Zeff 0.11.0 and held on the real engine by
//   `parity.node.test.ts`). A number, a frame and a fit are held beyond what they print:
//   two that print alike and differ in a figure the print rounds away have two hashes. A
//   printed table, which a summary is, is held as its cells of text: two tables that print
//   alike have one hash. So for a table "the same result" is the same print, title and
//   headings, and no more. What was printed is compared besides, since it is what the
//   reader sees.
// - A box that is built and has no case fails the routine (`faultsOf`, held by
//   `parity.test.ts`).
//
// Nothing here asks the engine: the runs are given.
import type { FunctionBox, Parameter } from "./function.svelte";
import type { GraphBox, Link } from "./graph.svelte";
import type { OpenBox } from "./open.svelte";

/** A statement of a run with the hash of its result. */
export interface HashedStatement {
  /** The line it begins on, from 1. */
  line: number;
  stdout: string;
  stderr: string;
  /** `null` for a statement that gives no value, that failed, or whose value has no hash. */
  hash: string | null;
}

/** A text run with the hash of each statement's result (`engine/src/hashed.rs`). */
export interface Hashed {
  exitCode: number;
  stdout: string;
  stderr: string;
  statements: HashedStatement[];
  /** The files the run wrote, each with the hash of its bytes. */
  files: { path: string; hash: string }[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The engine program's answer read, and held to its shape: it throws where it is not that. */
export function readHashed(said: unknown): Hashed {
  const ill = (what: string): never => {
    throw new Error(`the engine's hashed run is not as expected: ${what}`);
  };
  if (!isRecord(said) || said.type !== "hashed") return ill("it is no answer of type `hashed`");
  const { exitCode, stdout, stderr, statements, files } = said;
  if (typeof exitCode !== "number" || !Number.isInteger(exitCode)) return ill("its exit code");
  if (typeof stdout !== "string" || typeof stderr !== "string") return ill("what it printed");
  if (!Array.isArray(statements)) return ill("its statements");
  const HASH = /^[0-9a-f]{64}$/;
  // A file's hash stands with its method's name before it, as a run's record writes it.
  const OF_FILE = /^blake3:[0-9a-f]{64}$/;
  if (!Array.isArray(files)) return ill("the files it wrote");
  return {
    exitCode,
    stdout,
    stderr,
    statements: statements.map((one: unknown, at): HashedStatement => {
      if (!isRecord(one)) return ill(`statement ${at + 1}`);
      const { line, hash } = one;
      if (typeof line !== "number" || !Number.isInteger(line) || line < 1) {
        return ill(`the line of statement ${at + 1}`);
      }
      if (typeof one.stdout !== "string" || typeof one.stderr !== "string") {
        return ill(`what statement ${at + 1} printed`);
      }
      if (hash !== null && (typeof hash !== "string" || !HASH.test(hash))) {
        return ill(`the hash of statement ${at + 1}`);
      }
      return { line, stdout: one.stdout, stderr: one.stderr, hash };
    }),
    files: files.map((one: unknown, at) => {
      if (
        !isRecord(one) ||
        typeof one.path !== "string" ||
        typeof one.hash !== "string" ||
        !OF_FILE.test(one.hash)
      ) {
        return ill(`file ${at + 1} of those it wrote`);
      }
      return { path: one.path, hash: one.hash };
    }),
  };
}

/**
 * A choice made in a box, as a reader makes it: each is one call of the dialog's
 * (`BoxDialog.svelte`).
 */
export type Choice =
  /** A variable of the list is clicked: it goes into the slot that is outlined. */
  | { click: string }
  /** A slot is clicked, and is the outlined one. */
  | { slot: string }
  /** What a slot holds at a place, from 0, is clicked: it is taken out. */
  | { takeOut: [slot: string, at: number] }
  /** A field is set to what Zeff writes for it; to nothing with `null`. */
  | { set: [field: string, written: string | null] }
  /** Another task of the box is turned to, by the page of its function. */
  | { task: string }
  /** A term is typed into a slot of terms: `log(wage)` into the terms of a formula. */
  | { term: [slot: string, typed: string] }
  /** Something is typed into a field, as a reader types it: a text without quotation marks. */
  | { type: [field: string, typed: string] }
  /** A word of a list of words is clicked: ticked, or its tick taken away. */
  | { tick: [field: string, word: string] }
  /** The tab is clicked: the first, or More options. */
  | { tab: "first" | "more" }
  /** The frame the call is made on is clicked in the head. */
  | { on: string }
  /** The values after the function's own are typed. */
  | { further: string }
  /** A definition is typed: a new one with `null`, or the one at a place. */
  | { define: [at: number | null, name: string, value: string] }
  /** The name of the variable the box's call makes is typed. */
  | { made: string }
  /** The name the result is kept under is typed. */
  | { keepAs: string }
  /** A companion of the box's line is ticked, by the line as the design writes it. */
  | { also: string }
  /** A layer of a plot is pressed: put in, or taken out. */
  | { layer: string }
  /** The settings of a layer, at its place from 0, are typed. */
  | { settings: [at: number, typed: string] }
  /** Of a graph: a cause and an effect are clicked, with the sign between them. */
  | { arrow: [cause: string, sign: Link, effect: string] }
  /** A line of the graph is typed: a new one with `null`, or the one at a place. */
  | { row: [at: number | null, typed: string] }
  /** A variable nobody measured is named. */
  | { latent: string }
  /** A fit of a list of fits is pressed: put in after the others, or taken out. */
  | { fit: [field: string, name: string] }
  /** Of a function: what it is for, what it gives, its body, or the call that tries it. */
  | { part: [part: "says" | "gives" | "body" | "tried", typed: string] }
  /** An argument of it is typed: a new one's name with `null`, or a part of the one at a place. */
  | { argument: [at: number | null, what: keyof Parameter, typed: string] }
  /** A type is pressed: of the argument typed last, or of what the function gives. */
  | { typed: string };

/** A case of the parity check. */
export interface ParityCase {
  /** The two-letter code of the method whose box it is. */
  code: string;
  /** What the case shows, in a few words; no two cases of a code say the same. */
  what: string;
  /** The lines of the script the box is opened under. */
  above: readonly string[];
  /** The frame in front when the box is opened; `null` for a method made on none, or on a fit. */
  on: string | null;
  /** The choices made in the box, in order. */
  choices: readonly Choice[];
  /** Where two methods share a function, the code whose box **Change** opens on the line. */
  changed?: string;
  /** The same line, as a person types it. */
  typed: readonly string[];
}

/** A choice that cannot be made in a box as it stands: the case is wrong, or the box is. */
export class NotChosen extends Error {
  constructor(choice: Choice, why: string) {
    super(`${JSON.stringify(choice)} cannot be chosen: ${why}`);
    this.name = "NotChosen";
  }
}

/**
 * A choice made in an open box, by the call the dialog makes for it, and waited for. It
 * throws where the box has no such field, slot, word or variable, and where the engine did
 * not take what was typed.
 */
export async function choose(open: OpenBox, choice: Choice): Promise<void> {
  const no = (why: string): never => {
    throw new NotChosen(choice, why);
  };
  const fieldOf = (name: string) =>
    open.fields.find((one) => one.name === name) ?? no(`the tab in front has no field \`${name}\``);
  const slotOf = (id: string) =>
    open.slots.find((one) => one.id === id) ?? no(`the tab in front has no slot \`${id}\``);
  const before = open.text;
  let changes = true;
  if ("arrow" in choice || "row" in choice || "latent" in choice) {
    return no("the box is of no graph");
  } else if ("part" in choice || "argument" in choice || "typed" in choice) {
    return no("the box is of no function");
  } else if ("fit" in choice) {
    const [name, fit] = choice.fit;
    if (!open.fits.some((one) => one.name === fit)) no(`the script makes no fit \`${fit}\``);
    await open.turnFit(fieldOf(name).name, fit);
  } else if ("click" in choice) {
    if (open.slots.length > 0 && open.active === null) no("no slot is outlined");
    await open.click(choice.click);
  } else if ("slot" in choice) {
    open.chosen = slotOf(choice.slot).id;
    changes = false;
  } else if ("takeOut" in choice) {
    const [id, at] = choice.takeOut;
    if (slotOf(id).holds[at] === undefined) no(`the slot holds nothing at place ${at}`);
    await open.takeOut(id, at);
  } else if ("set" in choice) {
    const [name, written] = choice.set;
    await open.set(fieldOf(name).name, written);
  } else if ("term" in choice) {
    const [id, typed] = choice.term;
    await open.typeInto(slotOf(id).id, typed);
  } else if ("type" in choice) {
    const [name, typed] = choice.type;
    await open.type(fieldOf(name).name, typed);
  } else if ("tick" in choice) {
    const [name, word] = choice.tick;
    const field = fieldOf(name);
    if (field.control.kind !== "ticks") return no(`\`${name}\` is no list of words`);
    if (!field.control.words.includes(word)) no(`\`${name}\` has no word \`${word}\``);
    const now = field.shown?.kind === "ticks" ? field.shown.words : [];
    await open.tick(name, field.control.words, now, word);
  } else if ("tab" in choice) {
    if (choice.tab === "more" && open.layout.more.length === 0) no("the box has no More options");
    open.tab = choice.tab;
    changes = false;
  } else if ("on" in choice) {
    const { on } = open.layout;
    if (on === null && open.madeOn === null) no("the box's call is made on nothing");
    if (on === null || on.control.kind === "frame") await open.makeOn(choice.on);
    else await open.set(on.name, choice.on);
  } else if ("made" in choice) {
    if (open.layout.defined === null) no("the box's call makes no variable");
    await open.nameMade(choice.made);
  } else if ("task" in choice) {
    if (!open.tasks.includes(choice.task)) no(`the box has the tasks ${open.tasks.join(", ")}`);
    await open.turnTo(choice.task);
    changes = false;
  } else if ("further" in choice) {
    if (open.layout.further === null) no("the box takes no further values");
    await open.setFurther(choice.further);
  } else if ("define" in choice) {
    if (open.layout.definitions === null) no("the box takes no definitions");
    await open.define(...choice.define);
  } else if ("also" in choice) {
    if (!open.companions.some((one) => one.line === choice.also)) no("the box offers no such line");
    await open.accompany(choice.also, true);
  } else if ("layer" in choice) {
    if (!open.offered.includes(choice.layer)) no(`the box offers no layer \`${choice.layer}\``);
    await open.turnLayer(choice.layer);
  } else if ("settings" in choice) {
    const [at, typed] = choice.settings;
    if (open.layers[at] === undefined) no(`the plot has no layer at place ${at}`);
    await open.setLayer(at, typed);
  } else {
    if (open.kept === null) no("the box keeps its result under no name");
    await open.keepAs(choice.keepAs);
  }
  await open.settled();
  if (open.mistyped !== null) {
    const { field, typed, errors, why } = open.mistyped;
    no(`\`${field}\` did not take \`${typed}\`: ${errors[0]?.raw.split("\n")[0] ?? why}`);
  }
  // A choice that changes nothing was not made: a variable the slot refuses, a value the
  // line wrote already.
  if (changes && open.text === before) no("the box's lines are as they were");
}

/** The same of the box of a graph, which has a form of its own. */
export async function draw(open: GraphBox, choice: Choice): Promise<void> {
  const no = (why: string): never => {
    throw new NotChosen(choice, why);
  };
  const before = open.text;
  if ("arrow" in choice) {
    const [cause, sign, effect] = choice.arrow;
    open.link = sign;
    await open.click(cause);
    await open.click(effect);
  } else if ("row" in choice) {
    const [at, typed] = choice.row;
    if (at !== null && open.rows[at] === undefined) no(`the graph has no line ${at + 1}`);
    await open.setRow(at, typed);
  } else if ("latent" in choice) await open.nameLatent(choice.latent);
  else if ("keepAs" in choice) await open.keepAs(choice.keepAs);
  else no("the box of a graph has no such choice");
  if (open.mistyped !== null) no(`\`${open.mistyped.field}\` did not take it`);
  if (open.text === before) no("the box's lines are as they were");
}

/** The same of the box of a function of the reader's own. */
export async function define(open: FunctionBox, choice: Choice): Promise<void> {
  const before = open.text;
  if ("part" in choice) await open.set(...choice.part);
  else if ("argument" in choice) await open.setParameter(...choice.argument);
  else if ("typed" in choice) await open.setType(choice.typed);
  else if ("keepAs" in choice) await open.keepAs(choice.keepAs);
  else throw new NotChosen(choice, "the box of a function has no such choice");
  if (open.mistyped !== null) throw new NotChosen(choice, `\`${open.mistyped.field}\` refused it`);
  if (open.text === before) throw new NotChosen(choice, "the box's lines are as they were");
}

/**
 * What is wrong with the table of cases, each fault a sentence: a box that is built and has
 * no case; a case of a code whose box is not built; two cases of a code that say the same.
 * The routine fails for any of them.
 */
export function faultsOf(built: readonly string[], cases: readonly ParityCase[]): string[] {
  const said: string[] = [];
  for (const code of built) {
    if (!cases.some((one) => one.code === code)) {
      said.push(`the box of \`${code}\` has no parity case`);
    }
  }
  const seen = new Set<string>();
  for (const one of cases) {
    if (!built.includes(one.code)) {
      said.push(`a parity case is of \`${one.code}\`, whose box is not built`);
    }
    const named = `${one.code}: ${one.what}`;
    if (seen.has(named)) said.push(`two parity cases are named \`${named}\``);
    seen.add(named);
    if (one.typed.join("").trim() === "") said.push(`the case \`${named}\` types no line`);
  }
  return said;
}

/** The first line at which two texts differ, each as it is there. */
function firstDifference(one: string, other: string): string {
  const [a, b] = [one.split("\n"), other.split("\n")];
  const at = a.findIndex((line, index) => line !== b[index]);
  const line = at < 0 ? a.length : at;
  const shown = (lines: string[]): string =>
    line < lines.length ? JSON.stringify(lines[line]) : "nothing";
  return `at line ${line + 1} of it, ${shown(a)} and ${shown(b)}`;
}

/**
 * How the run of a box's lines differs from the run of the same lines typed by hand, in the
 * statements from `line` on, the line both begin on; `null` where the two are the same
 * results exactly: both ran to their end and wrote the same files, to the byte, and each
 * statement of the one has the hash of its fellow, and printed and said what its fellow did.
 */
export function differing(box: Hashed, typed: Hashed, line: number): string | null {
  for (const [which, ran] of [
    ["the box's lines", box],
    ["the typed lines", typed],
  ] as const) {
    if (ran.exitCode !== 0) {
      const why = ran.stderr.trim().split("\n")[0] ?? "";
      return `${which} did not run to their end (exit code ${ran.exitCode}): ${why}`;
    }
  }
  const [ours, theirs] = [box, typed].map((ran) =>
    ran.statements.filter((one) => one.line >= line),
  ) as [HashedStatement[], HashedStatement[]];
  if (ours.length === 0) return `the box's lines ran no statement from line ${line} on`;
  if (ours.length !== theirs.length) {
    return `the box's lines are ${ours.length} statement(s) and the typed lines ${theirs.length}`;
  }
  // What a statement writes is its result as much as what it prints: the same files, to the byte.
  const wrote = (ran: Hashed): string => ran.files.map((one) => one.path).join(", ") || "none";
  if (wrote(box) !== wrote(typed)) {
    return `the files written differ: ${wrote(box)} and ${wrote(typed)}`;
  }
  const other = box.files.find((one, at) => one.hash !== typed.files[at]?.hash);
  if (other !== undefined) return `the file ${other.path} is not the same in the two`;
  // A comparison of results that have no hash, and wrote no file, would compare nothing by it.
  if (box.files.length === 0 && ours.every((one) => one.hash === null)) {
    return `no statement of the box's lines has a hash: nothing is compared by it`;
  }
  for (const [at, one] of ours.entries()) {
    const other = theirs[at] as HashedStatement;
    const which = `statement ${at + 1} of ${ours.length} (line ${one.line})`;
    if (one.hash !== other.hash) {
      return `${which}: the results differ, by their hashes ${one.hash ?? "none"} and ${other.hash ?? "none"}`;
    }
    if (one.stdout !== other.stdout) {
      return `${which}: what was printed differs, ${firstDifference(one.stdout, other.stdout)}`;
    }
    if (one.stderr !== other.stderr) {
      return `${which}: what was said differs, ${firstDifference(one.stderr, other.stderr)}`;
    }
  }
  return null;
}
