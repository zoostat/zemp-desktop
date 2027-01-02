// What every box has, whatever it draws (release 0.1, step 24b; until then all of it in
// `open.svelte.ts`): its lines in the script, written under it or in place of what stood
// there; what the engine says of them; and the queue that does one thing asked of it after
// another. The box of a function's call (`OpenBox`) and that of a causal graph (`GraphBox`)
// are made on it.
import { said as messagesIn, type Said } from "$lite/output/run";
import type { HelpData } from "../engine/carried";
import type { Check } from "../engine/engines";
import type { Span } from "./calls";
import type { Method } from "./methods";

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

/** A box cannot be opened, and why: said to the reader as it is. */
export class NotOpened extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotOpened";
  }
}

/** Why a script that the engine cannot read takes no box. */
export const UNREAD = "The engine cannot read the script as it stands. Mend it in Code first.";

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

/** The field a box's name to keep the result under is typed into, in what is said of it. */
export const KEEP_AS = "Keep as";
export const NO_NAME = "A name is needed here.";

/** A statement a new box offers to write under its own: as the design writes it, and as the box would. */
export interface Companion {
  line: string;
  written: string;
  ticked: boolean;
}

const error = (one: Said): boolean => one.kind === "error";

/** Where a box's lines stand in the text it is open on, and how they come into the script. */
export interface Standing {
  asks: Asks;
  method: Method;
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
}

export abstract class BoxLines {
  readonly method: Method;
  /** The script as it was when the box was opened. */
  readonly script: string;
  /** Where the box's lines begin in the text it is open on, and the line they begin on, from 1. */
  readonly from: number;
  readonly line: number;
  /** The stretch of the script the lines are written in place of; `null` where they are written under it. */
  readonly replaces: Span | null;
  protected readonly asks: Asks;
  /** How many characters of the script stand after the box's lines. */
  protected readonly after: number;
  protected readonly ends: string;
  protected readonly fresh: boolean;

  verdict = $state.raw<Verdict>({ kind: "none" });
  /** The engine is reading or checking what was last done. */
  waiting = $state(true);
  mistyped = $state.raw<Mistyped | null>(null);

  #doing: Promise<unknown> = Promise.resolve();
  /**
   * How many things have been asked of the box, and how many of them are over. A field that
   * was typed into shows what the line holds only once its own change is over: the answer
   * to an earlier one says nothing of what the field holds by then.
   */
  asked = 0;
  answered = $state(0);
  #checks = 0;

  /** `length` is that of the text the box is opened on. */
  constructor(given: Standing, length: number) {
    this.asks = given.asks;
    this.method = given.method;
    this.script = given.script;
    this.from = given.from;
    this.line = given.line;
    this.replaces = given.replaces ?? null;
    this.after = length - given.to;
    this.ends = given.ends ?? "";
    this.fresh = given.fresh ?? false;
  }

  /** The script with the box's own lines, and nothing it writes above or under them. */
  protected abstract get bare(): string;
  /** The lines written above the box's own, which these need. */
  abstract get needs(): string[];
  /** The statements the box offers to write under its own. */
  abstract get companions(): Companion[];
  /** The statement the box builds, as it is written. */
  abstract get statement(): string;
  /** The name the result is kept under; `null` where the statement keeps it under none. */
  abstract get kept(): string | null;
  /** The engine's help page of what the box writes. */
  abstract get page(): string;
  /** Why the lines cannot be written now; `null` where they can. */
  abstract get unable(): string | null;
  /** The name the result is kept under is typed anew. */
  abstract keepAs(name: string): Promise<void>;
  /** A companion is ticked, or its tick taken away; the engine checks the lines with it. */
  abstract accompany(line: string, ticked: boolean): Promise<void>;

  /** The text the box is open on: the script with the box's lines, those it needs first. */
  get text(): string {
    const { bare, needs } = this;
    const also = this.companions.filter((one) => one.ticked);
    if (needs.length === 0 && also.length === 0) return bare;
    // Each on a line of its own, above the box's own, which begin a line; and the
    // companions under them.
    const above = needs.map((one) => `${one}\n`).join("");
    const below = also.map((one) => `\n${one.written}`).join("");
    const end = bare.length - this.after;
    return bare.slice(0, this.from) + above + bare.slice(this.from, end) + below + bare.slice(end);
  }

  /** The box's lines, as they would be written. */
  get lines(): string {
    return this.text.slice(this.from, this.text.length - this.after);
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
      ends: this.ends,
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
    const cursor = this.replaces.from + lines.length + (this.fresh ? 1 : 0);
    return { ...this.replaces, lines, ends: this.ends, cursor };
  }

  /** Everything asked of the box so far is over. */
  settled(): Promise<void> {
    return this.#doing.then(() => undefined);
  }

  /** What is asked of the box is done once all asked before it is over. */
  protected next(what: () => Promise<void>): Promise<void> {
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

  /** The engine cannot read a text with what was typed in it: kept as mistyped, with its words on why. */
  protected async refuse(text: string, field: string, typed: string): Promise<void> {
    const checked = await this.asks.check(text).catch(() => null);
    const errors =
      checked !== null && "checked" in checked
        ? this.#mine(messagesIn(checked.checked.found), text).filter(error)
        : [];
    const why = errors.length === 0 ? "The engine cannot read the line with this in it." : null;
    this.mistyped = { field, typed, errors, why };
  }

  /** Of what the engine says of a text, what it says of the box's lines in it. */
  #mine(all: Said[], text: string): Said[] {
    const lines = text.slice(this.from, text.length - this.after).split("\n").length;
    return all.filter(
      (one) => one.line === null || (one.line >= this.line && one.line < this.line + lines),
    );
  }

  /** The engine checks the script with the box's lines, and the latest check is the one shown. */
  protected async check(): Promise<void> {
    const count = ++this.#checks;
    const text = this.text;
    this.waiting = true;
    let found: Check;
    try {
      found = await this.asks.check(text);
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

  /** Why the engine's own check holds the lines back; `null` where it does not. */
  protected get held(): string | null {
    if (this.waiting) return "The engine is checking the line.";
    return this.verdict.kind === "read" && this.verdict.errors.length > 0
      ? "The engine refuses the line as it stands."
      : null;
  }
}
