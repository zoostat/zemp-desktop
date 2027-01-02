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
import { controlOf, typedAs } from "./controls";
import { Misread, readCalls, writtenAt, type Call, type Reading, type Span } from "./calls";
import { layerPut, layerSet, layersOf, layerTaken, type Layer } from "./layers";
import {
  firstSlot,
  layoutOf,
  put,
  refusedBy,
  slotAfter,
  slotName,
  slotsAmong,
  taken,
  ticked,
  typedInto,
  writtenIn,
  type Field,
  type Layout,
  type Slot,
} from "./layout";
import { fitsOf, takesFit, type Fit } from "./fits";
import { linesOf, needOf, pagesOf, type Method } from "./methods";
import {
  begun,
  callIn,
  nameAfter,
  placedAt,
  placedUnder,
  writtenName,
  type Begun,
  type Placed,
} from "./opening";
import { candidates, lineAndCharacter } from "./which";
import {
  argumentSet,
  around,
  aroundOn,
  boxOn,
  definedAs,
  definedName,
  definitionPut,
  definitionSet,
  definitionTaken,
  functionSet,
  furtherSet,
  movedOn,
  nameOf,
  nameSet,
  namesOf,
  neededBy,
  nextName,
  onFrame,
  ownOf,
  saidOf,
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
  /**
   * A text with a question mark typed at a place of it, inside a call, read into its calls
   * without the mark (`asked.ts`).
   */
  asked(text: string, at: number): Promise<unknown>;
  /**
   * The usage of the call a place of a text is in (its line and its place in the line, from
   * 0), as the engine's language server gives it: which of two functions of one name the
   * call is of. `null` where it gives none.
   */
  usage(text: string, line: number, character: number): Promise<string | null>;
}

/** What of a window's engines a box asks. */
export interface AsksOf {
  calls(text: string, ask?: number): Promise<unknown>;
  helpData(name: string): Promise<HelpData>;
  check(script: string, text: string): Promise<Check>;
  usage(
    script: string,
    text: string,
    line: number,
    character: number,
  ): Promise<{ usage: string } | null>;
}

/** What a box asks of the engine, for a script of the project, from a window's engines. */
export const asksOf = (engines: AsksOf, script: string): Asks => ({
  calls: (text) => engines.calls(text),
  helpData: (name) => engines.helpData(name),
  check: (text) => engines.check(script, text),
  asked: (text, at) => engines.calls(text, at),
  usage: async (text, line, character) =>
    (await engines.usage(script, text, line, character))?.usage ?? null,
});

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
/** The field the variable a box's call makes is named in, in what is said of it. */
export const NEW_VARIABLE = "New variable";
/** The field of the values after a function's own. */
export const FURTHER_FIELD = "...";

const NO_NAME = "A name is needed here.";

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
  /**
   * The stretch of the script, as the editor holds it, that the lines are written in place
   * of: a line that asked for the box (`?lg`), or the statement of a call that is already
   * written. Without it the lines are written under the script's last line.
   */
  replaces?: Span;
  /** The lines are new ones: the cursor is left on the line under them, not at their end. */
  fresh?: boolean;
  /**
   * The lines a new box may need above its own, as the engine read them (the owner's rule
   * 7): those it needs and the script lacks are written with its own.
   */
  need?: Reading;
  /** The names the design gives the box's own results, and what its call is made on there. */
  named?: Named;
}

/** What the design calls the result of a method, and what it makes it of: `staff_sorted`, of `staff`. */
interface Named {
  name: string | null;
  on: string | null;
  /** The arguments its lines write, by their names. */
  fills?: readonly string[];
  /** What it calls the variable its call makes, and after which: `lag_hours`, of `hours`. */
  makes?: { name: string; of: string } | null;
}

/** What a design's lines call what they make, and what they make it of. */
function namedBy(design: Reading, read: FunctionRead, method: Method, start: Begun): Named {
  const call = callIn(design, read);
  const name = design.statements[start.own.before]?.binds?.name ?? null;
  const { on } = start;
  if (call === null) return { name, on };
  const box = boxOn(design, call.written.from, read, writtenName(read).family !== null);
  const fills = box.match.given.flatMap((one) => (one.value === null ? [] : [one.argument.name]));
  if (method.defines === undefined) return { name, on, fills };
  const made = definedName(box);
  const of = read.arguments.some((one) => one.name === method.defines)
    ? saidOf(box, method.defines)
    : null;
  return { name, on, fills, makes: made === null || of === null ? null : { name: made, of } };
}

export class OpenBox {
  readonly method: Method;
  /** The function the box's call is of: its method's own, or that of another of its tasks. */
  read: FunctionRead;
  /** The script as it was when the box was opened. */
  readonly script: string;
  /** Where the box's lines begin in the text it is open on, and the line they begin on, from 1. */
  readonly from: number;
  readonly line: number;
  /** The stretch of the script the lines are written in place of; `null` where they are written under it. */
  readonly replaces: Span | null;
  /** The arguments the line wrote when the box was opened: they stay on the first tab. */
  readonly first: ReadonlySet<string>;
  readonly #asks: Asks;
  /** How many characters of the script stand after the box's lines. */
  readonly #after: number;
  readonly #ends: string;
  readonly #fresh: boolean;
  readonly #need: Reading | null;
  /** The reader has typed a name to keep the result under: it follows nothing more. */
  #named = false;
  /** And a name for the variable the box's call makes. */
  #madeNamed = false;
  #design: Named = $state.raw({ name: null, on: null });

  /** The box on the script with its own lines, without the lines it needs above them. */
  box: Box;
  tab = $state<Tab>("first");
  /** The slot a click on a variable goes to, where the reader has chosen one. */
  chosen = $state<string | null>(null);
  verdict = $state.raw<Verdict>({ kind: "none" });
  /** The engine is reading or checking what was last done. */
  waiting = $state(true);
  mistyped = $state.raw<Mistyped | null>(null);
  /** The companions ticked (`also` of the table), as the design writes them. */
  also = $state.raw<readonly string[]>([]);

  #doing: Promise<unknown> = Promise.resolve();
  /**
   * How many things have been asked of the box, and how many of them are over. A field that
   * was typed into shows what the line holds only once its own change is over: the answer
   * to an earlier one says nothing of what the field holds by then.
   */
  asked = 0;
  answered = $state(0);
  #checks = 0;

  constructor(given: Given) {
    this.#asks = given.asks;
    this.method = given.method;
    this.read = $state.raw(given.read);
    this.#design = given.named ?? { name: null, on: null };
    this.script = given.script;
    this.from = given.from;
    this.line = given.line;
    this.replaces = given.replaces ?? null;
    this.box = $state.raw(given.box);
    this.first = writtenIn(given.box);
    this.#after = given.box.reading.text.length - given.to;
    this.#ends = given.ends ?? "";
    this.#fresh = given.fresh ?? false;
    this.#need = given.need ?? null;
    void this.#check();
  }

  // What the dialog draws.

  /**
   * The lines the box needs above its own and the script lacks (the owner's rule 7): a
   * frame, a fit, a graph its lines name and no line above them makes. They follow what the
   * box writes, and are written with its own lines.
   */
  get needs(): string[] {
    if (this.#need === null) return [];
    try {
      return neededBy(this.box, this.#need);
    } catch (why) {
      if (!(why instanceof Misread)) throw why;
      return [];
    }
  }

  /** The text the box is open on: the script with the box's lines, those it needs first. */
  get text(): string {
    const bare = this.box.reading.text;
    const needs = this.needs;
    const also = this.companions.filter((one) => one.ticked);
    if (needs.length === 0 && also.length === 0) return bare;
    // Each on a line of its own, above the box's own, which begin a line; and the
    // companions under them.
    const above = needs.map((one) => `${one}\n`).join("");
    const below = also.map((one) => `\n${one.written}`).join("");
    const end = bare.length - this.#after;
    return bare.slice(0, this.from) + above + bare.slice(this.from, end) + below + bare.slice(end);
  }

  /**
   * The statements a new box offers to write under its own (`also` of the table): the
   * design's, made on what the box is made on. None for a line that is already written,
   * which the box rewrites alone, nor on another tab's function.
   */
  get companions(): { line: string; written: string; ticked: boolean }[] {
    if (!this.#fresh || this.read.asked !== this.method.page) return [];
    const on = this.onName;
    return (this.method.also ?? []).map((line) => ({
      line,
      written: on === null ? line : line.replace(/^[A-Za-z_]\w*(?=\.)/, on),
      ticked: this.also.includes(line),
    }));
  }

  /** A companion is ticked, or its tick taken away; the engine checks the lines with it. */
  accompany(line: string, ticked: boolean): Promise<void> {
    return this.#then(async () => {
      const others = this.also.filter((one) => one !== line);
      this.also = ticked ? [...others, line] : others;
      await this.#check();
    });
  }

  /** What the call is made on, where that is written as a name: `m1`. */
  get onName(): string | null {
    const value = this.box.match.given.find((one) => one.on)?.value;
    return value?.shape.kind === "name" ? value.shape.name : null;
  }

  /**
   * The fits a box may be made on (step 23): those the script makes above the box's lines,
   * and those the lines it needs make first.
   */
  get fits(): Fit[] {
    const above = fitsOf(this.box.reading, this.from);
    if (this.#need === null) return above;
    const needs = this.needs;
    const first = fitsOf(this.#need).filter((fit) =>
      needs.some((line) => new RegExp(`^let\\s+${fit.name}\\b`).test(line)),
    );
    return [...above, ...first];
  }

  /** The fit the box is made on, where the script makes one of that name. */
  get fitOn(): Fit | null {
    const name = this.onName;
    return name === null ? null : (this.fits.find((one) => one.name === name) ?? null);
  }

  /**
   * Whether a slot cannot take a variable, which is then greyed in the list: what stands on
   * the other side of its formula; and, where the slot takes variables of the fitted model
   * only (`of_model`), one the fit's formula does not name.
   */
  refuses(id: string, variable: string): boolean {
    const slots = this.slots;
    if (refusedBy(slots, id).has(variable)) return true;
    const field = slots.find((one) => one.id === id)?.field;
    const names = this.fitOn?.names ?? null;
    if (field === undefined || names === null || this.read.asked !== this.method.page) return false;
    return (this.method.of_model ?? []).includes(field) && !names.includes(variable);
  }

  /**
   * The options, and the words of an option (`kind: binned`), that are for other kinds of
   * fit than the one the box is made on (`only_for`).
   */
  get #forOthers(): string[] {
    const kind = this.fitOn?.kind;
    if (kind === undefined || this.read.asked !== this.method.page) return [];
    return Object.entries(this.method.only_for ?? {}).flatMap(([name, kinds]) =>
      kinds.includes(kind) ? [] : [name],
    );
  }

  /** What the line writes for an option, as Zeff; `null` where it does not write it. */
  #writes(name: string): string | null {
    const value = this.box.match.given.find((one) => one.argument.name === name && !one.on)?.value;
    return value === null || value === undefined ? null : writtenAt(this.box.reading, value).trim();
  }

  /**
   * The options that go with some words of another (`goes_with`), each with those words as
   * they are written, where the other is not set to one of them.
   */
  get #alone(): { name: string; with: string[] }[] {
    if (this.read.asked !== this.method.page) return [];
    return Object.entries(this.method.goes_with ?? {}).flatMap(([name, others]) => {
      const lacking = Object.entries(others).filter(
        ([other, words]) => !words.includes(this.#writes(other) ?? ""),
      );
      const all = lacking.flatMap(([other, words]) => words.map((word) => `${other}: ${word}`));
      return lacking.length === 0 ? [] : [{ name, with: all }];
    });
  }

  /** The words of a field that are for other kinds of fit: greyed among its buttons. */
  wordsOut(field: string): string[] {
    const before = `${field}: `;
    return this.#forOthers.flatMap((one) =>
      one.startsWith(before) ? [one.slice(before.length)] : [],
    );
  }

  /**
   * What the line writes that a run refuses where it stands, though the engine's check
   * passes it: an option or a word on a fit of another kind, and an option without the word
   * of another that it goes with (`with`, else empty).
   */
  get misplaced(): { what: string; with: string[] }[] {
    const onFit = this.#forOthers.flatMap((one) => {
      const [name = one, word] = one.split(": ");
      const written = this.#writes(name);
      if (written === null || (word !== undefined && written !== word)) return [];
      return [{ what: word === undefined ? `${name}:` : one, with: [] }];
    });
    const alone = this.#alone.flatMap((one) =>
      this.#writes(one.name) === null ? [] : [{ what: `${one.name}:`, with: one.with }],
    );
    return [...onFit, ...alone];
  }

  /** The layers the box offers (`layers` of the table); none where its plot is not built of them. */
  get offered(): string[] {
    return this.read.asked === this.method.page ? Object.keys(this.method.layers ?? {}) : [];
  }

  /** The layers written after the call, in their order. */
  get layers(): Layer[] {
    return layersOf(this.box, this.offered);
  }

  /** The layers that a run refuses with an argument of the plot as the line stands. */
  get clashing(): { layer: string; what: string }[] {
    return this.layers.flatMap(({ name }) =>
      (this.method.layers?.[name]?.without ?? [])
        .filter((what) => this.#writes(what) !== null)
        .map((what) => ({ layer: name, what })),
    );
  }

  /** What the layers need of the plot, and neither it nor they write. */
  get #bare(): string[] {
    const needed = this.layers.flatMap((one) =>
      (this.method.layers?.[one.name]?.needs ?? []).filter(
        (name) => !one.gives.includes(name) && this.#writes(name) === null,
      ),
    );
    return needed.filter((name, at) => needed.indexOf(name) === at);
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

  /**
   * What the editor is given where the lines stand in place of a stretch of the script (a
   * line that asked for the box, a statement already written): the stretch, by its places in
   * the script as the editor holds it, and what is written there. The script then holds
   * `text`. Every character outside the stretch stays as it was, and inside it every
   * character the box did not change. The cursor is left at `cursor` of the script so
   * written: on the line under new lines (rule 5), at the end of a statement that was
   * rewritten. `null` where the lines are written under the script.
   */
  get put(): (Span & { lines: string; ends: string; cursor: number }) | null {
    if (this.replaces === null) return null;
    const lines = this.lines;
    const cursor = this.replaces.from + lines.length + (this.#fresh ? 1 : 0);
    return { ...this.replaces, lines, ends: this.#ends, cursor };
  }

  /** The statement the box builds, as it is written. */
  get statement(): string {
    const { reading, call } = this.box;
    const statement = call.statement === null ? undefined : reading.statements[call.statement];
    return statement === undefined ? writtenAt(reading, call) : writtenAt(reading, statement);
  }

  get layout(): Layout {
    const { first, list, defines, not_yet } = this.method;
    // The table's word on the first tab, and on what is not offered, is of the method's own
    // function: what a later Zeff brings, and what is for another kind of fit.
    const own = this.read.asked === this.method.page;
    const without = [...(not_yet ?? []), ...this.#forOthers, ...this.#alone.map((one) => one.name)];
    return layoutOf(this.box, this.first, {
      ...(own && { first, not_yet: without }),
      list,
      defines,
    });
  }

  /** The pages of the box's functions, a tab each: the method's own, and its other tasks'. */
  get tasks(): string[] {
    return pagesOf(this.method);
  }

  /**
   * What stands in the head of the box as what it is made on: the frame its call is made
   * on, or the one the call around it is (`staff.add(region = base(region, "South"))`).
   */
  get madeOn(): string | null {
    const { on } = this.layout;
    if (on !== null) return on.shown?.kind === "frame" ? on.shown.name : null;
    const receiver = around(this.box.reading, this.box.call)?.receiver;
    return receiver?.shape.kind === "name" ? receiver.shape.name : null;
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
    if (this.chosen !== null && slots.some((one) => one.id === this.chosen)) return this.chosen;
    // Where new names are defined (`add`), they come before the groups they are made within.
    return this.tab === "first" && this.layout.definitions !== null
      ? null
      : firstSlot(slots, this.#design.fills);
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
    const [lacking] = this.lacking;
    if (lacking === FURTHER_FIELD) return "The engine refuses a run with nothing set.";
    if (lacking !== undefined) return `The engine refuses a run without \`${lacking}:\`.`;
    const [early] = this.early;
    if (early !== undefined) return `The engine refuses a run with \`${early}:\` as yet.`;
    const [clash] = this.clashing;
    if (clash !== undefined) {
      return `The engine refuses a run of \`${clash.layer}\` with \`${clash.what}:\`.`;
    }
    const [misplaced] = this.misplaced;
    if (misplaced === undefined) return null;
    return misplaced.with.length === 0
      ? `The engine refuses a run with \`${misplaced.what}\` on this fit.`
      : `The engine refuses a run with \`${misplaced.what}\` as the line stands.`;
  }

  /**
   * The options the line writes that a run refuses as yet, where the table names any
   * (`not_yet`): the engine's check before a run does not say so.
   */
  get early(): string[] {
    if (this.read.asked !== this.method.page) return [];
    return (this.method.not_yet ?? []).filter((name) =>
      this.box.match.given.some((one) => one.argument.name === name && one.value !== null),
    );
  }

  /**
   * The options a run needs that the line does not write, where the table names any
   * (`required`): the engine's check before a run does not yet say so.
   */
  get lacking(): string[] {
    if (this.read.asked !== this.method.page) return [];
    const required = (this.method.required ?? []).filter((name) =>
      name === FURTHER_FIELD
        ? (this.layout.further ?? "").trim() === ""
        : this.box.match.given.some((one) => one.argument.name === name && one.value === null),
    );
    return [...required, ...this.#bare];
  }

  // What a click does. Each is done after the one before it is over.

  /** A variable of the list is clicked: it goes into the slot that is active. */
  click(variable: string): Promise<void> {
    return this.#then(async () => {
      const slots = this.slots;
      if (this.active === null) {
        // No slot: the first field that takes names and holds nothing yet.
        const free = this.fields.find(
          (one) => one.control.kind === "text" && one.control.names && one.shown === null,
        );
        if (free === undefined) return;
        await this.#change(() => argumentSet(this.box, free.name, variable), free.name, variable);
        return;
      }
      const id = this.active;
      const slot = slots.find((one) => one.id === id);
      const field = this.fields.find((one) => one.name === slot?.field);
      if (id === null || slot === undefined || field === undefined) return;
      if (this.refuses(id, variable)) return;
      const done = await this.#change(
        () => put(this.box, field, slot, variable),
        field.name,
        variable,
      );
      if (done) {
        // Another slot the reader chose while the engine read the line stays the one chosen.
        if (this.chosen === null || this.chosen === id) {
          this.chosen = slotAfter(this.slots, id, this.#design.fills);
        }
        await this.#follow(field.name);
      }
    });
  }

  /** A term is typed into a slot of terms: it stands after what the slot holds. */
  typeInto(id: string, typed: string): Promise<void> {
    return this.#then(async () => {
      const slot = this.slots.find((one) => one.id === id);
      const field = this.fields.find((one) => one.name === slot?.field);
      if (slot === undefined || field === undefined || typed.trim() === "") return;
      const done = await this.#change(
        () => typedInto(this.box, field, slot, typed),
        slotName(slot),
        typed,
      );
      // As for a click: another slot chosen meanwhile (the Tab key went on to it) stays.
      if (done && (this.chosen === null || this.chosen === id)) {
        this.chosen = slotAfter(this.slots, id, this.#design.fills);
      }
    });
  }

  /** What a reader typed into a field is set: a text with its quotation marks put round it. */
  type(name: string, typed: string): Promise<void> {
    return this.#then(async () => {
      const argument = this.read.arguments.find((one) => one.name === name);
      const held = argument === undefined ? null : saidOf(this.box, name);
      const written = argument === undefined ? typed : typedAs(argument, held, typed);
      if (await this.#change(() => argumentSet(this.box, name, written), name, typed)) {
        await this.#follow(name);
      }
    });
  }

  /**
   * In a new box whose result is named after an argument (the dataset opened, the file
   * read), the name follows that argument until the reader types one.
   */
  async #follow(name: string): Promise<void> {
    if (this.method.defines === name) return this.#defined();
    if (!this.#fresh || this.#named || this.method.named !== name) return;
    const written = saidOf(this.box, name);
    if (written === null) return;
    const after = nameAfter(written, this.#taken());
    // A name Zeff does not take (a word of the language) is left, and nothing is said of it.
    if (after !== null && !(await this.#change(() => nameSet(this.box, after), KEEP_AS, after))) {
      this.mistyped = null;
    }
  }

  /**
   * The variable a new box makes is named after the one it is made of, as the design's line
   * has it (`lag_hours` of `hours`), until the reader types a name.
   */
  async #defined(): Promise<void> {
    const { makes } = this.#design;
    const { front, defined } = this.layout;
    const held = front.find((one) => one.name === this.method.defines)?.shown;
    if (!this.#fresh || this.#madeNamed || defined === null || !makes) return;
    // An expression in its place gives no name.
    if (held?.kind === "written") return;
    const of = held?.kind === "variable" ? held.name : makes.of;
    const name = makes.name.replace(makes.of, () => of);
    if (name !== defined) await this.#change(() => definedAs(this.box, name), NEW_VARIABLE, name);
  }

  /** The variable the box's call makes is given a name. */
  nameMade(name: string): Promise<void> {
    return this.#then(async () => {
      if (name.trim() === "") {
        this.mistyped = { field: NEW_VARIABLE, typed: name, errors: [], why: NO_NAME };
        return;
      }
      if (await this.#change(() => definedAs(this.box, name.trim()), NEW_VARIABLE, name)) {
        this.#madeNamed = true;
      }
    });
  }

  /** The names the script's other lines make. */
  #taken(): string[] {
    const own = ownOf(this.box);
    return this.box.reading.statements.flatMap((one) =>
      one.binds === null || own.includes(one) ? [] : [one.binds.name],
    );
  }

  /** What the result of a new box is called, by the design's name and the frame it is made on. */
  #called(): string | null {
    const { name, on } = this.#design;
    return name === null ? null : nextName(onFrame(name, on, this.madeOn), this.#taken());
  }

  /** The box is made on another frame, and a name the reader has not typed follows it. */
  makeOn(frame: string): Promise<void> {
    return this.#then(async () => {
      const { on } = this.layout;
      const done = await this.#change(
        () => (on === null ? aroundOn(this.box, frame) : argumentSet(this.box, on.name, frame)),
        on?.name ?? "on",
        frame,
      );
      if (!done || !this.#fresh || this.#named || this.kept === null) return;
      const name = this.#called();
      if (name !== null) await this.#change(() => nameSet(this.box, name), KEEP_AS, name);
    });
  }

  /**
   * Another task of the box is chosen (the owner's rule 2): its function is written in place
   * of the one that stands there. What the two have in common stays, and what the other has
   * no argument for is taken out. A new box keeps its result under a name, or under none,
   * as the design's line of that task does; a line already written keeps what it has.
   */
  turnTo(page: string): Promise<void> {
    return this.#then(async () => {
      this.tab = "first";
      this.chosen = null;
      if (page === this.read.asked || !this.tasks.includes(page)) return;
      const [read, design] = await Promise.all([
        pageOf(this.#asks, this.method, page),
        readBy(this.#asks, `${linesOf(this.method, page).join("\n")}\n`),
      ]);
      for (const given of this.box.match.given) {
        const { name } = given.argument;
        if (given.written === null || read.arguments.some((one) => one.name === name)) continue;
        if (!(await this.#change(() => argumentSet(this.box, name, null), name, ""))) return;
      }
      const turned = await this.#change(
        () => functionSet(this.box, writtenName(read).name),
        "function",
        read.name,
        read,
      );
      if (!turned || !this.#fresh) return;
      this.#design = namedBy(design, read, this.method, begun(design, read, null));
      await this.#defined();
      const name = this.#called();
      if (name !== null && this.#named && this.kept !== null) return;
      if (name !== this.kept) {
        await this.#change(() => nameSet(this.box, name), KEEP_AS, name ?? "");
      }
      if (name === null) this.#named = false;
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

  /** A layer is put in, or the last one of its name taken out. */
  turnLayer(name: string): Promise<void> {
    return this.#then(async () => {
      const held = this.layers.filter((one) => one.name === name).at(-1);
      await this.#change(
        () =>
          held === undefined ? layerPut(this.box, this.offered, name) : layerTaken(this.box, held),
        name,
        name,
      );
    });
  }

  /** What stands between the brackets of a layer, at its place among them, is typed anew. */
  setLayer(at: number, settings: string): Promise<void> {
    return this.#then(async () => {
      const layer = this.layers[at];
      if (layer === undefined) return;
      await this.#change(() => layerSet(this.box, layer, settings), `layers.${at}`, settings);
    });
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
        this.mistyped = { field: KEEP_AS, typed: name, errors: [], why: NO_NAME };
        return;
      }
      if (await this.#change(() => nameSet(this.box, name.trim()), KEEP_AS, name)) {
        this.#named = true;
      }
    });
  }

  /** Everything asked of the box so far is over. */
  settled(): Promise<void> {
    return this.#doing.then(() => undefined);
  }

  #then(what: () => Promise<void>): Promise<void> {
    const mine = ++this.asked;
    const next = this.#doing.then(what);
    // One that fails does not stop those after it; whoever asked hears of it.
    this.#doing = next
      .catch(() => undefined)
      .then(() => {
        this.answered = mine;
      });
    return next;
  }

  /**
   * Make a change of the line, where it leaves the line Zeff: whether it was made. What was
   * typed is kept as mistyped where it was not.
   */
  async #change(
    make: () => Change,
    field: string,
    typed: string,
    read: FunctionRead = this.read,
  ): Promise<boolean> {
    let change: Change;
    try {
      change = make();
    } catch (why) {
      if (!(why instanceof Misread)) throw why;
      this.mistyped = { field, typed, errors: [], why: why.message };
      return false;
    }
    if (change.text === this.box.reading.text) {
      this.mistyped = null;
      return true;
    }
    let box: Box | null = null;
    try {
      const reading = readCalls(await this.#asks.calls(change.text), change.text);
      if (reading.faults === 0) {
        box = boxOn(reading, change.at, read, this.box.family, this.box.own);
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
    this.read = read;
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

/** The page of a method's function, or of another of its tasks, read as a box needs it. */
export async function pageOf(
  asks: Asks,
  method: Method,
  page: string | null = method.page,
): Promise<FunctionRead> {
  if (page === null || method.special !== undefined) {
    throw new NotOpened(`${method.title} has no box yet.`);
  }
  const found = await asks.helpData(page);
  if (found.message !== null) throw new NotOpened(found.message);
  return readFunction(found.record);
}

/**
 * Open a new box under a script: its method's call with nothing set, made on what is in
 * front, under the last line of the script that holds anything. A numbered name the lines
 * make moves on past those the script has (the owner's rule 6).
 */
export function openedUnder(
  asks: Asks,
  method: Method,
  script: string,
  on: string | null,
): Promise<OpenBox> {
  return openedNew(asks, method, script, script, on, (lines) => placedUnder(script, lines));
}

/**
 * Open a new box in place of a line of the script that asked for it (`?lg` on a line of its
 * own; step 16a): as `openedUnder`, with the box's lines where that line stands.
 */
export function openedAt(
  asks: Asks,
  method: Method,
  script: string,
  line: number,
  on: string | null,
): Promise<OpenBox> {
  const above = placedAt(script, line, "").above ?? script;
  return openedNew(asks, method, script, above, on, (lines) => placedAt(script, line, lines));
}

/** Why a script that the engine cannot read takes no box. */
export const UNREAD = "The engine cannot read the script as it stands. Mend it in Code first.";

/**
 * What a new box's call is written with from the start: each option the table says a run
 * needs that can be one word only (`family: binomial`).
 */
function onlyOf(method: Method, read: FunctionRead): string {
  return (method.required ?? [])
    .flatMap((name) => {
      const argument = read.arguments.find((one) => one.name === name);
      const control = argument === undefined ? null : controlOf(argument);
      const [word] = control?.kind === "choice" ? control.words : [];
      return control?.kind === "choice" && control.words.length === 1 && word !== undefined
        ? [`${name}: ${word}`]
        : [];
    })
    .join(", ");
}

/** A new box: its method's call with nothing set, placed in a script whose other lines are `above`. */
async function openedNew(
  asks: Asks,
  method: Method,
  script: string,
  above: string,
  on: string | null,
  place: (lines: string) => Placed,
): Promise<OpenBox> {
  const read = await pageOf(asks, method);
  const design = await readBy(asks, `${method.lines.join("\n")}\n`);
  const others = await readBy(asks, above);
  if (others.faults > 0) throw new NotOpened(UNREAD);
  // A box for after a fit is made on the last fit above it that it can take (step 23);
  // where the script has none, on the design's own, which is then written first.
  if (method.on === "fit" && on === null) {
    const control = read.receiver === null ? null : controlOf(read.receiver);
    const kinds = control?.kind === "fit" ? control.kinds : null;
    const fits = fitsOf(others, place("").from).filter((fit) => takesFit(method.fit, kinds, fit));
    on = fits.at(-1)?.name ?? null;
  }
  const start = begun(design, read, on, onlyOf(method, read));
  const lines = await readBy(asks, start.text);
  const placed = place(
    movedOn(lines, namesOf(others), (name) => onFrame(name, start.on, on ?? start.on)),
  );
  const reading = await readBy(asks, placed.text);
  const call = callIn(reading, read, placed.from, placed.to);
  if (reading.faults > 0 || call === null) {
    throw new NotOpened(`The engine cannot read the line of ${method.title} in the script.`);
  }
  const family = writtenName(read).family !== null;
  const box = boxOn(reading, call.written.from, read, family, start.own);
  const { from, to, line, replaces } = placed;
  const ends = placed.written.slice(to - from);
  const fresh = true;
  // What the method's lines may need above them, as the engine reads it.
  const needs = await readBy(asks, `${needOf(method).join("\n")}\n`);
  const need = needs.faults === 0 ? needs : undefined;
  return new OpenBox({
    asks,
    method,
    read,
    box,
    script,
    from,
    to,
    line,
    ends,
    replaces,
    fresh,
    need,
    named: namedBy(design, read, method, start),
  });
}

/**
 * The method a call is of, with its function's page (step 16a; `which.ts`): among the
 * methods whose function has the call's name, the first whose function is the one the
 * engine's language server finds the call to be of, by its usage. A function two methods
 * share goes to the first of `candidates`.
 */
export async function methodOfCall(
  asks: Asks,
  reading: Reading,
  call: Call,
): Promise<{ method: Method; read: FunctionRead }> {
  const among = candidates(reading, call);
  if (among.length === 0) throw new NotOpened(`No box is made for \`${call.name}\`.`);
  const { line, character } = lineAndCharacter(reading.text, call.open + 1);
  const usage = await asks.usage(reading.text, line, character).catch(() => null);
  const alone = among.every((one) => one.page === among[0]?.page);
  for (const { method, page } of among) {
    const read = await pageOf(asks, method, page);
    // Where the language server says nothing, a name only one function has is that function.
    if (usage === null ? alone : read.usage === usage) return { method, read };
  }
  throw new NotOpened(`No box is made for this use of \`${call.name}\`.`);
}

/**
 * Open the box of a call that is already written (step 16a): by a question mark typed
 * inside its brackets, or by **Change** on its result. The text the box is open on is
 * `reading`, as the engine read it; `script` is the text the editor holds and `back` turns
 * a place of the one into a place of the other, where the two differ (`asked.ts`). The
 * box's lines are the statement the call stands in: every change the box makes lies inside
 * the call or is the name the statement keeps its result under, and **Insert** writes the
 * statement where it stood.
 */
export async function openedOn(
  asks: Asks,
  reading: Reading,
  call: Call,
  script: string = reading.text,
  back: (place: number) => number = (place) => place,
): Promise<OpenBox> {
  if (reading.faults > 0) throw new NotOpened(UNREAD);
  const { method, read } = await methodOfCall(asks, reading, call);
  const family = writtenName(read).family !== null;
  const box = boxOn(reading, call.written.from, read, family);
  const within = (call.statement === null ? undefined : reading.statements[call.statement]) ?? call;
  const { from, to } = within;
  const line = reading.text.slice(0, from).split("\n").length;
  const replaces = { from: back(from), to: back(to) };
  return new OpenBox({ asks, method, read, box, script, from, to, line, replaces });
}
