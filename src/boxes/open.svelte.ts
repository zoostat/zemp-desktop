// A box that is open (release 0.1, step 14c; `docs/design/boxes.md`, the owner's rules 3 to
// 6): what the dialog draws, and what a click in it does. The state of a box is its line
// (step 14d): each thing done in the dialog changes the text the box is open on, the engine
// reads the text again, and the box is opened anew on it; then the engine checks the script
// with the box's lines in it, and what it says of those lines is shown in its own words.
//
// The text the box is open on is the script with the box's lines written in it, which is
// never the script's own text until **Insert** or **Run**: Esc leaves the script as it was
// by writing nothing.
//
// What is typed into a field and makes the line no Zeff is not taken: the line stays as it
// was, the field keeps what was typed, and the engine's words say why.
import { said as messagesIn, type Said } from "$lite/output/run";
import type { Check } from "../engine/engines";
import type { HelpData } from "../engine/carried";
import { readFunction, type FunctionRead } from "./arguments";
import { Misread, readCalls, writtenAt, type Reading } from "./calls";
import {
  firstSlot,
  layoutOf,
  put,
  refusedBy,
  slotAfter,
  slotsAmong,
  taken,
  ticked,
  writtenIn,
  type Field,
  type Layout,
  type Slot,
} from "./layout";
import type { Method } from "./methods";
import { begun, callIn, placedUnder, writtenName } from "./opening";
import {
  argumentSet,
  boxOn,
  definitionPut,
  definitionSet,
  definitionTaken,
  furtherSet,
  movedOn,
  nameOf,
  nameSet,
  namesOf,
  type Box,
  type Change,
} from "./statement";

/** What a box asks of the engine. */
export interface Asks {
  /** A text of Zeff read into its calls by the engine's own parser. */
  calls(text: string): Promise<unknown>;
  /** What the engine's help has under a name, as data. */
  helpData(name: string): Promise<HelpData>;
  /** The engine's check of the script, as its text would be with the box's lines. */
  check(text: string): Promise<Check>;
}

/** A box cannot be opened, and why: said to the reader as it is. */
export class NotOpened extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotOpened";
  }
}

/** What the engine says of the box's lines, once it has checked the script with them. */
export type Verdict =
  | { kind: "none" }
  | { kind: "read"; errors: Said[]; warnings: Said[] }
  | { kind: "unchecked"; why: string };

/** What was typed into a field and was not taken: the field, the words, and why. */
export interface Mistyped {
  field: string;
  typed: string;
  /** The engine's errors of the line with it. */
  errors: Said[];
  /** Why, where it is the box that cannot write it and not the engine that cannot read it. */
  why: string | null;
}

/** The two tabs of a box (the owner's rule 2). */
export type Tab = "first" | "more";

/** The field a box's name to keep the result under is typed into, in what is said of it. */
export const KEEP_AS = "Keep as";
/** The field of the values after a function's own. */
export const FURTHER_FIELD = "...";

const error = (one: Said): boolean => one.kind === "error";

/** What a box is opened with. */
interface Given {
  asks: Asks;
  method: Method;
  read: FunctionRead;
  box: Box;
  script: string;
  /** Where the box's lines begin in the text the box is open on, and where they end. */
  from: number;
  to: number;
  /** The line they begin on, from 1. */
  line: number;
  /** The line break written with them, where no line stands under them. */
  ends?: string;
}

export class OpenBox {
  readonly method: Method;
  readonly read: FunctionRead;
  /** The script as it was when the box was opened. */
  readonly script: string;
  /** Where the box's lines begin in the text it is open on, and the line they begin on, from 1. */
  readonly from: number;
  readonly line: number;
  /** The arguments the line wrote when the box was opened: they stay on the first tab. */
  readonly first: ReadonlySet<string>;
  readonly #asks: Asks;
  /** How many characters of the script stand after the box's lines. */
  readonly #after: number;
  readonly #ends: string;

  box: Box;
  tab = $state<Tab>("first");
  /** The slot a click on a variable goes to, where the reader has chosen one. */
  chosen = $state<string | null>(null);
  verdict = $state.raw<Verdict>({ kind: "none" });
  /** The engine is reading or checking what was last done. */
  waiting = $state(true);
  mistyped = $state.raw<Mistyped | null>(null);

  #doing: Promise<unknown> = Promise.resolve();
  #checks = 0;

  constructor(given: Given) {
    this.#asks = given.asks;
    this.method = given.method;
    this.read = given.read;
    this.script = given.script;
    this.from = given.from;
    this.line = given.line;
    this.box = $state.raw(given.box);
    this.first = writtenIn(given.box);
    this.#after = given.box.reading.text.length - given.to;
    this.#ends = given.ends ?? "";
    void this.#check();
  }

  // What the dialog draws.

  /** The text the box is open on: the script with the box's lines. */
  get text(): string {
    return this.box.reading.text;
  }

  /** The box's lines, as they would be written. */
  get lines(): string {
    return this.text.slice(this.from, this.text.length - this.#after);
  }

  /**
   * What the editor is given, to write the box's lines into the script: the line they are
   * written under, the lines, what is written with them so that a line stands under them,
   * and that line, on which the cursor is left (rule 5). The script then holds `text`.
   */
  get written(): { after: number; lines: string; ends: string; below: number } {
    const lines = this.lines;
    return {
      after: this.line - 1,
      lines,
      ends: this.#ends,
      below: this.line + lines.split("\n").length,
    };
  }

  /** The statement the box builds, as it is written. */
  get statement(): string {
    const { reading, call } = this.box;
    const statement = call.statement === null ? undefined : reading.statements[call.statement];
    return statement === undefined ? writtenAt(reading, call) : writtenAt(reading, statement);
  }

  get layout(): Layout {
    return layoutOf(this.box, this.first);
  }

  /** The fields of the tab in front. */
  get fields(): Field[] {
    return this.tab === "first" ? this.layout.front : this.layout.more;
  }

  get slots(): Slot[] {
    return slotsAmong(this.fields);
  }

  /** The slot a click on a variable goes to: the one chosen, or else the first to fill. */
  get active(): string | null {
    const slots = this.slots;
    return this.chosen !== null && slots.some((one) => one.id === this.chosen)
      ? this.chosen
      : firstSlot(slots);
  }

  /** The name the result is kept under; `null` where the statement keeps it under none. */
  get kept(): string | null {
    return nameOf(this.box);
  }

  /** Why the lines cannot be written now; `null` where they can. */
  get unable(): string | null {
    if (this.waiting) return "The engine is checking the line.";
    if (this.verdict.kind === "read" && this.verdict.errors.length > 0) {
      return "The engine refuses the line as it stands.";
    }
    return null;
  }

  // What a click does. Each is done after the one before it is over.

  /** A variable of the list is clicked: it goes into the slot that is active. */
  click(variable: string): Promise<void> {
    return this.#then(async () => {
      const slots = this.slots;
      const id = this.active;
      const slot = slots.find((one) => one.id === id);
      const field = this.fields.find((one) => one.name === slot?.field);
      if (id === null || slot === undefined || field === undefined) return;
      if (refusedBy(slots, id).has(variable)) return;
      const done = await this.#change(
        () => put(this.box, field, slot, variable),
        field.name,
        variable,
      );
      if (done) this.chosen = slotAfter(this.slots, id);
    });
  }

  /** What a slot holds at a place is clicked: it is taken out, and the slot is the active one. */
  takeOut(id: string, at: number): Promise<void> {
    return this.#then(async () => {
      const slot = this.slots.find((one) => one.id === id);
      const field = this.fields.find((one) => one.name === slot?.field);
      if (slot === undefined || field === undefined) return;
      const held = slot.holds[at]?.text ?? "";
      if (await this.#change(() => taken(this.box, field, slot, at), field.name, held)) {
        this.chosen = id;
      }
    });
  }

  /** An argument is set to what Zeff writes for it, or to nothing. */
  set(name: string, written: string | null): Promise<void> {
    return this.#then(async () => {
      await this.#change(() => argumentSet(this.box, name, written), name, written ?? "");
    });
  }

  /** A word of a list of words is ticked, or its tick taken away. */
  tick(
    name: string,
    words: readonly string[],
    now: readonly string[],
    word: string,
  ): Promise<void> {
    return this.set(name, ticked(words, now, word));
  }

  /** The values after the function's own are typed anew. */
  setFurther(written: string): Promise<void> {
    return this.#then(async () => {
      await this.#change(() => furtherSet(this.box, written), FURTHER_FIELD, written);
    });
  }

  /** A definition is typed: a new one at the end, or the one at a place; with no name and no value it is taken out. */
  define(at: number | null, name: string, value: string): Promise<void> {
    return this.#then(async () => {
      const typed = `${name} = ${value}`;
      const field = at === null ? "definitions" : `definitions.${at}`;
      const empty = name.trim() === "" && value.trim() === "";
      if (at === null && empty) return;
      await this.#change(
        () =>
          at === null
            ? definitionPut(this.box, name.trim(), value.trim())
            : empty
              ? definitionTaken(this.box, at)
              : definitionSet(this.box, at, name.trim(), value.trim()),
        field,
        typed,
      );
    });
  }

  /** The name the result is kept under is typed anew. */
  keepAs(name: string): Promise<void> {
    return this.#then(async () => {
      if (name.trim() === "") {
        this.mistyped = { field: KEEP_AS, typed: name, errors: [], why: "A name is needed here." };
        return;
      }
      await this.#change(() => nameSet(this.box, name.trim()), KEEP_AS, name);
    });
  }

  /** Everything asked of the box so far is over. */
  settled(): Promise<void> {
    return this.#doing.then(() => undefined);
  }

  #then(what: () => Promise<void>): Promise<void> {
    const next = this.#doing.then(what);
    // One that fails does not stop those after it; whoever asked hears of it.
    this.#doing = next.catch(() => undefined);
    return next;
  }

  /**
   * Make a change of the line, where it leaves the line Zeff: whether it was made. What was
   * typed is kept as mistyped where it was not.
   */
  async #change(make: () => Change, field: string, typed: string): Promise<boolean> {
    let change: Change;
    try {
      change = make();
    } catch (why) {
      if (!(why instanceof Misread)) throw why;
      this.mistyped = { field, typed, errors: [], why: why.message };
      return false;
    }
    if (change.text === this.text) {
      this.mistyped = null;
      return true;
    }
    let box: Box | null = null;
    try {
      const reading = readCalls(await this.#asks.calls(change.text), change.text);
      if (reading.faults === 0) {
        box = boxOn(reading, change.at, this.read, this.box.family, this.box.own);
      }
    } catch (why) {
      if (!(why instanceof Misread)) throw why;
    }
    if (box === null) {
      // The engine says in its own words why the line with it is no Zeff.
      const checked = await this.#asks.check(change.text).catch(() => null);
      const errors =
        checked !== null && "checked" in checked
          ? this.#mine(messagesIn(checked.checked.found), change.text).filter(error)
          : [];
      const why = errors.length === 0 ? "The engine cannot read the line with this in it." : null;
      this.mistyped = { field, typed, errors, why };
      return false;
    }
    this.box = box;
    this.mistyped = null;
    void this.#check();
    return true;
  }

  /** Of what the engine says of a text, what it says of the box's lines in it. */
  #mine(all: Said[], text: string): Said[] {
    const lines = text.slice(this.from, text.length - this.#after).split("\n").length;
    return all.filter(
      (one) => one.line === null || (one.line >= this.line && one.line < this.line + lines),
    );
  }

  /** The engine checks the script with the box's lines, and the latest check is the one shown. */
  async #check(): Promise<void> {
    const count = ++this.#checks;
    const text = this.text;
    this.waiting = true;
    let found: Check;
    try {
      found = await this.#asks.check(text);
    } catch (why) {
      found = { unchecked: why instanceof Error ? why.message : String(why) };
    }
    if (count !== this.#checks) return;
    if ("unchecked" in found) {
      this.verdict = { kind: "unchecked", why: found.unchecked };
    } else {
      const mine = this.#mine(messagesIn(found.checked.found), text);
      this.verdict = {
        kind: "read",
        errors: mine.filter(error),
        warnings: mine.filter((one) => one.kind === "warning"),
      };
    }
    this.waiting = false;
  }
}

/** A text as the engine reads it. */
const readBy = async (asks: Asks, text: string): Promise<Reading> =>
  readCalls(await asks.calls(text), text);

/** The page of a method's function, read as a box needs it. */
export async function pageOf(asks: Asks, method: Method): Promise<FunctionRead> {
  if (method.page === null || method.special !== undefined) {
    throw new NotOpened(`${method.title} has no box yet.`);
  }
  const found = await asks.helpData(method.page);
  if (found.message !== null) throw new NotOpened(found.message);
  return readFunction(found.record);
}

/**
 * Open a new box under a script: its method's call with nothing set, made on what is in
 * front, under the last line of the script that holds anything. A numbered name the lines
 * make moves on past those the script has (the owner's rule 6).
 */
export async function openedUnder(
  asks: Asks,
  method: Method,
  script: string,
  on: string | null,
): Promise<OpenBox> {
  const read = await pageOf(asks, method);
  const design = await readBy(asks, `${method.lines.join("\n")}\n`);
  const start = begun(design, read, on);
  const [lines, above] = await Promise.all([readBy(asks, start.text), readBy(asks, script)]);
  if (above.faults > 0) {
    throw new NotOpened("The engine cannot read the script as it stands. Mend it in Code first.");
  }
  const placed = placedUnder(script, movedOn(lines, namesOf(above)));
  const reading = await readBy(asks, placed.text);
  const call = callIn(reading, read, placed.from, placed.to);
  if (reading.faults > 0 || call === null) {
    throw new NotOpened(`The engine cannot read the line of ${method.title} under the script.`);
  }
  const family = writtenName(read).family !== null;
  const box = boxOn(reading, call.written.from, read, family, start.own);
  const { from, to, line } = placed;
  const ends = placed.written.slice(to - from);
  return new OpenBox({ asks, method, read, box, script, from, to, line, ends });
}
