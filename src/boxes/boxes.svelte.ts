// The boxes of a project's window (release 0.1, step 14c): which box is open, what opens one
// from its item of a menu, and what **Insert**, **Run** and Esc do. The window gives what a
// box needs of it (`Around`), as it gives Data and Paper theirs.
//
// A box opened from a menu is a new statement under the script that Code shows, made on the
// frame in front where its method is made on a frame. A box asked for from Code (step 16b)
// stands where it was asked for: in place of `?su` typed on a line of its own, or on the
// call a `?` was typed in, and Esc takes what was typed out again. The codes whose boxes
// are built are listed in `BUILT`, and each later step adds its own with its parity case.
import type { Deed } from "../shell/menus";
import { callAround, givenPlace, readAsked } from "./asked";
import { callOf, madeAbove, readCalls, type Span } from "./calls";
import { methodOf, type Method } from "./methods";
import {
  methodOfCall,
  NotOpened,
  openedAt,
  openedOn,
  openedUnder,
  UNREAD,
  type Asks,
  OpenBox,
} from "./open.svelte";
import { functionAt, functionUnder, type FunctionBox } from "./function.svelte";
import { GraphBox, graphAt, graphOn, graphShown, graphUnder } from "./graph.svelte";
import { ofNodes, withNodes, type Listed } from "./variables";

/** The codes whose boxes are built, and so stand in their menus. */
export const BUILT: readonly string[] = [
  "su",
  // Files (step 17).
  ...["op", "ds", "ty", "sv", "ex"],
  // Rows and Variables (step 18).
  ...["wh", "na", "du", "so", "sa", "hd", "kv", "rn", "rc", "lb", "ca"],
  // Compute, and Combine and reshape (step 19).
  ...["nv", "cv", "ct", "wg", "ld", "sc", "dt"],
  ...["mg", "ap", "lo", "wi", "ag", "pn"],
  // Describe (step 20), and Table 1, in the menus of Output.
  ...["fr", "co", "st", "de", "rl", "ta"],
  // Test, and the probability calculator (step 21).
  ...["tt", "av", "wx", "kw", "pt", "ch", "fi", "mn", "ev", "sw", "ks", "pa", "pr"],
  // Model (step 22).
  ...["lg", "iv", "lp"],
  // After a fit (step 23).
  ...["ft", "te", "cf", "me", "pd", "dg", "ro", "wk"],
  // Plots (step 24a).
  ...["hi", "dn", "bx", "ba", "sp", "li", "qq", "hm", "ly", "cp"],
  // Causal graphs (step 24b).
  ...["da", "aj", "im", "ig", "cg", "ci", "df"],
  // Report and Script (step 25).
  ...["rt", "ot", "cn"],
  ...["fn", "ck", "rp", "sd", "ls"],
];

/** The code of a new paper, which Paper asks the name of: it writes no line, and has no box. */
export const NEW_PAPER = "pp";
/** The codes that `?` and two letters take in Code. */
export const ASKED: readonly string[] = [...BUILT, NEW_PAPER];

/** Why a box cannot be opened where no script is shown. */
export const NO_SCRIPT = "Open a script in Code first. A box writes its line there.";
/** Why a box made on a frame cannot be opened before the script has run. */
export const NO_FRAME = "Run the script first. This is made on its data.";
/** Why Export, in the menu of the chosen result, opens no box where none is chosen. */
export const NO_RESULT = "No result of a statement is chosen.";
/** Why **Change** opens no box where the statement is no longer the one that ran. */
export const RAN_OTHER = "The script has changed since this ran. Run it again first.";
/** Why **Change** opens no box on a statement that is no call. */
export const NO_CALL = "No box is made for this statement.";
/** Why nothing was written where the script is no longer the one the box was opened on. */
export const CHANGED = "The script was changed while the box was open. Nothing was written.";

/** The editor that shows a script: its text, and a stretch of it written anew as one edit. */
export interface InEditor {
  text(): string | null;
  put(was: string, from: number, to: number, insert: string, cursor: number): boolean;
}

/** What the boxes need of the window. */
export interface Around {
  /** What a box asks of the engine, for a script of the project. */
  asks(script: string): Asks;
  /** The script a box writes into; `null` where Code shows none that runs. */
  script(): string | null;
  /** Its text as it stands now. */
  text(script: string): Promise<string | null>;
  /** The frames of the script's last run, by their names, and the one in front. */
  frames(script: string): { names: string[]; front: string | null };
  /** The variables of a frame of the script's last run. */
  variables(script: string, frame: string): Promise<Listed[]>;
  /** Why the engine cannot be asked now; `null` where it can. */
  busy(): string | null;
  /**
   * Write lines into a script under a line of it, with `ends` after them, and leave the
   * cursor on the line `below`: whether they were written.
   */
  write(
    script: string,
    after: number,
    lines: string,
    ends: string,
    below: number,
  ): Promise<boolean>;
  /**
   * The variables chosen in Data now, of the frame in front of a script; none where Data is
   * not the place in front (the menus that open a box stand in Data's own bar).
   */
  picked(script: string): string[];
  /** The shipped datasets, each with its title for a label: what the box of `ds` lists. */
  datasets(): Promise<Listed[]>;
  /** The result chosen in Output, where it is of a statement of a script's last run. */
  chosen(script: string): Ran | null;
  /** The editor that shows a script now; `null` where Code shows another file, or none. */
  editor(script: string): InEditor | null;
  /** Bring a script to the front in Code, and give its editor; `null` where it cannot be shown. */
  show(script: string): Promise<InEditor | null>;
  /** Run a script, whose text is given, and show what it came to. */
  run(script: string, text: string): Promise<unknown>;
  /** Bring Paper to the front, and ask for the name of a new paper. */
  newPaper(): void;
  /** Show the help page of a name. */
  help(name: string): void;
  /** Say something in the window's notes. */
  note(sentence: string): void;
}

/** A statement as it ran: its lines, from 1, and its text. */
export interface Ran {
  line: number;
  end: number;
  statement: string;
}

/** Whether a script still holds, on its lines, a statement that ran. */
const stillHolds = (text: string, ran: Ran): boolean =>
  text
    .split("\n")
    .slice(ran.line - 1, ran.end)
    .join("\n") === ran.statement;

/** A box: of a function's call, of a causal graph, or of a function of the reader's own. */
export type AnyBox = OpenBox | GraphBox | FunctionBox;

/** A box that is open, and the script it writes into. */
export interface Shown {
  open: AnyBox;
  script: string;
  /** What was typed in Code to ask for the box, which Esc takes out again. */
  typed?: Span;
}

export class Boxes {
  readonly #around: Around;
  shown = $state.raw<Shown | null>(null);
  /** The variables of the frame the open box is made on; or the shipped datasets. */
  #found = $state.raw<Listed[]>([]);
  #listed = 0;

  constructor(around: Around) {
    this.#around = around;
  }

  /** Why the box of a method cannot be opened now; `null` where it can. */
  unable(method: Method): string | null {
    const busy = this.#around.busy();
    if (busy !== null) return busy;
    const script = this.#around.script();
    if (script === null) return NO_SCRIPT;
    if (method.on === "frame" && this.#around.frames(script).names.length === 0) return NO_FRAME;
    if (method.on === "plot" && this.#around.chosen(script) === null) return NO_RESULT;
    return null;
  }

  /** What the window does for the items of its menus that open a box. */
  get deeds(): Record<string, Deed> {
    const deeds: Record<string, Deed> = {};
    for (const code of BUILT) {
      const method = methodOf(code);
      if (method === null) continue;
      deeds[code] = {
        run: () => void this.open(code),
        unable: this.unable(method),
        does: method.title,
      };
    }
    return deeds;
  }

  /** The frames the open box may be made on, by their names. */
  get frames(): string[] {
    return this.shown === null ? [] : this.#around.frames(this.shown.script).names;
  }

  /**
   * The frame whose variables the open box lists: the one its call is made on, where that is
   * a frame of the run; else the frame in front.
   */
  get listed(): string | null {
    if (this.shown === null) return null;
    const { names, front } = this.#around.frames(this.shown.script);
    // A box made on a fit lists the variables of the frame the fit was fitted on.
    const { open } = this.shown;
    const made = open instanceof OpenBox ? (open.madeOn ?? open.fitOn?.frame ?? null) : null;
    return made !== null && names.includes(made) ? made : front;
  }

  /**
   * What the open box lists: the variables of its frame, or the datasets; of a box of a
   * graph, the graph's own, each with what the frame says of it; and of a graph being drawn,
   * those of the frame with those of the graph it has not.
   */
  get variables(): Listed[] {
    const open = this.shown?.open;
    if (open instanceof GraphBox) return withNodes(this.#found, open.nodes);
    if (!(open instanceof OpenBox) || open.method.list !== "nodes") return this.#found;
    return ofNodes(this.#found, open.graphOn?.nodes ?? []);
  }

  /** Open the box of a code, from its item of a menu. */
  async open(code: string): Promise<void> {
    const method = methodOf(code);
    const script = this.#around.script();
    if (method === null || script === null || this.unable(method) !== null) return;
    try {
      const text = await this.#around.text(script);
      if (text === null) throw new NotOpened(NO_SCRIPT);
      if (method.special !== undefined) {
        const under = method.special === "dag" ? graphUnder : functionUnder;
        const open = await under(this.#around.asks(script), text);
        if (this.shown === null) this.#opened({ open, script });
        return;
      }
      const { front } = this.#around.frames(script);
      const on =
        method.on === "frame"
          ? front
          : method.on === "plot"
            ? await this.#chosen(script, text)
            : null;
      // The variables chosen in Data go into their slots, as clicks on them in the box's
      // list would put them; one that no slot takes is left out, and nothing is said of it.
      const picked = method.on === "frame" ? this.#around.picked(script) : [];
      const open = await openedUnder(this.#around.asks(script), method, text, on);
      for (const variable of picked) await open.click(variable);
      open.mistyped = null;
      if (this.shown === null) this.#opened({ open, script });
    } catch (why) {
      this.#around.note(why instanceof Error ? why.message : String(why));
    }
  }

  /** A box is shown; its list is filled once its frame's variables are there. */
  #opened(shown: Shown): void {
    this.#found = [];
    this.shown = shown;
  }

  /**
   * What the box of Export is made on: the result chosen in Output, by the name its
   * statement keeps it under, or by the statement itself where it keeps it under none;
   * `null` where none is chosen.
   */
  async #chosen(script: string, text: string): Promise<string | null> {
    const ran = this.#around.chosen(script);
    if (ran === null) return null;
    if (!stillHolds(text, ran)) throw new NotOpened(RAN_OTHER);
    const reading = readCalls(await this.#around.asks(script).calls(text), text);
    const one = reading.statements.find(
      (each) => text.slice(0, each.from).split("\n").length === ran.line,
    );
    if (one === undefined || one.value === null) return null;
    return one.binds?.name ?? text.slice(one.value.from, one.value.to);
  }

  /** Why a method's box cannot be opened from Code now; `null` where it can. */
  #refused(method: Method, script: string): string | null {
    if (!BUILT.includes(method.code)) return `${method.title} has no box yet.`;
    const busy = this.#around.busy();
    if (busy !== null) return busy;
    if (method.on === "frame" && this.#around.frames(script).names.length === 0) return NO_FRAME;
    return null;
  }

  /**
   * `?` and a code were typed on a line of their own in Code (the second way a box opens):
   * the box of the code opens in place of that line.
   */
  async askCode(script: string, code: string, line: number): Promise<void> {
    const method = methodOf(code);
    const text = this.#around.editor(script)?.text() ?? null;
    if (method === null || text === null || this.shown !== null) return;
    if (code === NEW_PAPER) {
      // What was typed goes, and Paper asks for the name.
      const from =
        text
          .split("\n")
          .slice(0, line - 1)
          .join("\n").length + (line > 1 ? 1 : 0);
      const to = from + (text.split("\n")[line - 1] ?? "").length;
      this.#around.editor(script)?.put(text, from, to, "", from);
      this.#around.newPaper();
      return;
    }
    try {
      const refused = this.#refused(method, script);
      if (refused !== null) throw new NotOpened(refused);
      const { front } = this.#around.frames(script);
      const on = method.on === "frame" ? front : null;
      const asks = this.#around.asks(script);
      const open =
        method.special === "dag"
          ? await graphAt(asks, text, line)
          : method.special === "fn"
            ? await functionAt(asks, text, line)
            : await openedAt(asks, method, text, line, on);
      this.#show({ open, script, typed: open.replaces ?? undefined }, text);
    } catch (why) {
      this.#around.note(why instanceof Error ? why.message : String(why));
    }
  }

  /**
   * `?` was typed at a place of a script in Code, on a line that holds something (the third
   * way a box opens): where the engine finds it inside a call, the box of that call opens on
   * it. Anywhere else it is a character typed, and nothing is said.
   */
  async askMark(script: string, at: number): Promise<void> {
    const text = this.#around.editor(script)?.text() ?? null;
    if (text === null || this.shown !== null) return;
    const asks = this.#around.asks(script);
    try {
      const asked = readAsked(await asks.asked(text, at), text, at);
      const call = asked === null ? null : callAround(asked.reading, asked.at);
      if (asked === null || call === null) return;
      if (asked.reading.faults === 0) {
        const { method } = await methodOfCall(asks, asked.reading, call);
        const refused = this.#refused(method, script);
        if (refused !== null) throw new NotOpened(refused);
      }
      const open = await openedOn(asks, asked.reading, call, text, (place) =>
        givenPlace(asked, place),
      );
      // The option the mark stood for is the one in front, and its slot the active one.
      const asksFor = asked.argument;
      if (asksFor !== null) {
        if (!open.layout.front.some((field) => field.name === asksFor)) open.tab = "more";
        open.chosen = open.slots.find((slot) => slot.field === asksFor)?.id ?? null;
      }
      this.#show({ open, script, typed: { from: at, to: at + 1 } }, text);
    } catch (why) {
      this.#around.note(why instanceof Error ? why.message : String(why));
    }
  }

  /**
   * **Change** on a result (the fourth way a box opens): the box of the statement that made
   * it opens on its line, where the script still holds that statement there.
   */
  async change(script: string, ran: Ran): Promise<void> {
    if (this.shown !== null) return;
    try {
      const busy = this.#around.busy();
      if (busy !== null) throw new NotOpened(busy);
      const text = await this.#around.text(script);
      if (text === null) throw new NotOpened(NO_SCRIPT);
      if (!stillHolds(text, ran)) throw new NotOpened(RAN_OTHER);
      const asks = this.#around.asks(script);
      const reading = readCalls(await asks.calls(text), text);
      if (reading.faults > 0) throw new NotOpened(UNREAD);
      const at = reading.statements.findIndex(
        (one) => text.slice(0, one.from).split("\n").length === ran.line,
      );
      // A graph shown, by its block or by its name, is of the block that wrote it.
      const graph = at < 0 ? null : graphShown(reading, at);
      if (graph !== null) {
        if (this.shown === null) this.#opened({ open: graphOn(asks, reading, graph), script });
        return;
      }
      // A result shown by its name (`m1`) is of the statement above that made it.
      const made = at < 0 ? null : madeAbove(reading, at);
      const call =
        at < 0 ? null : (callOf(reading, at) ?? (made === null ? null : callOf(reading, made)));
      if (call === null) throw new NotOpened(NO_CALL);
      const { method } = await methodOfCall(asks, reading, call);
      const refused = this.#refused(method, script);
      if (refused !== null) throw new NotOpened(refused);
      const open = await openedOn(asks, reading, call);
      if (this.shown === null) this.#opened({ open, script });
    } catch (why) {
      this.#around.note(why instanceof Error ? why.message : String(why));
    }
  }

  /** A box asked for from Code is shown, where the editor still holds the text it was opened on. */
  #show(shown: Shown, text: string): void {
    if (this.shown !== null || this.#around.editor(shown.script)?.text() !== text) return;
    this.#opened(shown);
  }

  /** What was typed in Code to ask for the box is taken out again: the script is as it was. */
  #untyped(shown: Shown): void {
    const typed = shown.typed;
    if (typed === undefined) return;
    this.#around.editor(shown.script)?.put(shown.open.script, typed.from, typed.to, "", typed.from);
  }

  /**
   * The box of a code, asked for from the Mac's own File menu, whose items are never greyed:
   * where it cannot be opened the window says why.
   */
  async ask(code: string): Promise<void> {
    const method = methodOf(code);
    if (method === null || this.shown !== null) return;
    const unable = this.unable(method);
    if (unable !== null) this.#around.note(unable);
    else await this.open(code);
  }

  /** The variables of a frame, or the shipped datasets, are asked for the list of the open box. */
  async list(frame: string | null): Promise<void> {
    const count = ++this.#listed;
    const shown = this.shown;
    const asked =
      shown === null
        ? null
        : shown.open.method.list === "datasets"
          ? this.#around.datasets()
          : frame === null
            ? null
            : this.#around.variables(shown.script, frame);
    const found = asked === null ? [] : await asked.catch(() => []);
    if (count === this.#listed) this.#found = found;
  }

  /** Esc, Cancel and the cross: nothing is written, and the script is as it was. */
  cancel(): void {
    const shown = this.shown;
    this.shown = null;
    if (shown !== null) this.#untyped(shown);
  }

  /** Help: the box is closed, and the page of its function is shown. */
  help(): void {
    const shown = this.shown;
    const name = shown?.open.page ?? null;
    this.shown = null;
    if (shown !== null) this.#untyped(shown);
    if (name !== null) this.#around.help(name);
  }

  /** Insert: the box's lines are written into Code. Run: and the script is run. */
  async insert(run = false): Promise<void> {
    const shown = this.shown;
    if (shown === null) return;
    const { open, script } = shown;
    await open.settled();
    if (open.unable !== null || (run && this.#around.busy() !== null)) return;
    const text = open.text;
    const put = open.put;
    this.shown = null;
    if (put !== null) {
      // In place of what was typed, or of the statement as it stood: one edit of the editor,
      // which Code shows first where the box was opened from elsewhere.
      const editor = this.#around.editor(script) ?? (await this.#around.show(script));
      const written = editor?.put(
        open.script,
        put.from,
        put.to,
        `${put.lines}${put.ends}`,
        put.cursor,
      );
      if (written !== true) {
        this.#around.note(CHANGED);
        return;
      }
    } else {
      const { after, lines, ends, below } = open.written;
      if (!(await this.#around.write(script, after, lines, ends, below))) {
        this.#around.note(`The line could not be written in ${script}.`);
        return;
      }
    }
    if (run) await this.#around.run(script, text);
  }
}
