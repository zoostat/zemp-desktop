// The frames of the last run, as the Data place shows them (release 0.1, step 8;
// `docs/design/window.md`, "The four places"). The place is Zemp Lite's own viewer, the Grid
// and the Variables sheet (`$lite/data/DataViewer.svelte`), mounted as it stands. In Lite the
// viewer is given the whole state of Lite's window and asks a small part of it; `Frames` is
// that part, answered by this window's engine programs. What each member does is Lite's own
// rule for it (`lite/src/app/workspace-state.svelte.ts`), and where Lite has a function for
// it, that function is used.
//
// What is the window's own:
//
// - The frames are those of the last run and of no other. Lite keeps the frames of every
//   script's latest run and makes them again by running a script; here a tab is a frame that
//   the engine program holds. Once that program has been ended they are gone, and the place
//   says so: a script may take long, and is run again when its reader asks.
// - Nothing is asked while the place is not in front: a figure is a run of the script's text
//   with a statement after it, and nobody waits for one that cannot be seen.
// - What is asked in one breath is asked by one run. Pressing a column's head asks for its
//   card, its suggested kind and the summary at the foot; each alone would run the script.
// - What is asked goes after the text of the run as far as it ran: the frames of a script
//   that stopped at an error are looked at like any others.
import { composed, consoleRun } from "$lite/app/console";
import {
  chosenFrame,
  frameGroups,
  keptAs,
  keptFor,
  type FrameGroup,
  type FramesOf,
  type KeptFrame,
} from "$lite/data/frames";
import { LENGTHS_FRAME } from "$lite/data/properties";
import type { Outcome, Ranged, Rows, Variable, View } from "$lite/engine/messages";
import { begin, blocks, clockOf, end, type Run } from "$lite/output/run";
import { NOT_HELD, type WindowEngines } from "../engine/engines";

/** What the place asks of the window it is in. */
export interface Around {
  engines: Pick<
    WindowEngines,
    "rows" | "hasFilter" | "cancelFilter" | "after" | "statements" | "holding"
  >;
  /** The text of a script as it stands now, typed or on the disk; `null` where it cannot be had. */
  text: (script: string) => Promise<string | null>;
  /** Write a statement into a script, on a line of its own after a line, and show it there. */
  add: (script: string, after: number, statement: string) => Promise<boolean>;
  /** Show a line of a script. */
  show: (script: string, line: number) => Promise<void>;
  /** Put a text on the clipboard. */
  copy: (text: string) => Promise<void>;
}

/** What the engine is at for the place, once it has lasted, and which of the two ends it. */
export interface Doing {
  /** The frame it is of. */
  frame: string;
  /** What it is, for the foot of the window. */
  said: string;
  /** A run aside is cancelled; rows being kept, sorted or searched end only with the engine. */
  ends: "cancel" | "stop";
}

/** How long something is asked before the foot of the window says so, in milliseconds. */
export const SAID_AFTER = 400;

/** What Stop does to rows that are being kept, sorted or searched, and Cancel to figures. */
export const STOP_ROWS_DOES =
  "Ends the engine at once, and with it the frames of the run. Run the script again to see them.";
export const CANCEL_FIGURES_DOES =
  "Ends the reading of these figures. The frames stay as they are.";

/** What is thrown at an asking whose frames are no longer the ones shown. Nobody shows it. */
const PAST = "these are the frames of an earlier run";

/** A list with each of its names once, in its order. */
const once = (names: readonly string[]): string[] =>
  names.filter((one, at) => names.indexOf(one) === at);

const PLAIN: View = { where: "", sort: null, search: "" };

/** What the foot of the window calls a view being made. */
export function viewSaid(view: View): string {
  if (view.where.trim() !== "") return "Keeping rows";
  if (view.search !== "") return "Searching the cells";
  return view.sort === null ? "Reading rows" : "Sorting";
}

/** What each of some statements printed, and what the engine said where one failed. */
export interface Answer {
  printed: string[];
  said: string;
}

interface Ask {
  statements: string[];
  made: FramesOf;
  resolve: (answer: Answer) => void;
  reject: (why: Error) => void;
}

/**
 * The text a statement is written after: the run's own, as far as it ran. A run that an
 * error stopped, or that was cancelled, stops there again each time, and what stands after
 * that line is never reached.
 */
export function textRan(run: Run): string {
  const failed = run.info.find((one) => one.error !== null);
  if (failed === undefined) return run.text;
  return run.text
    .split("\n")
    .slice(0, failed.line - 1)
    .join("\n");
}

export class Frames {
  readonly #around: Around;

  /** The frames of the last run, by its script: one script's, or none's. */
  framesBy = $state.raw<Record<string, FramesOf>>({});
  /** Why there are no frames, where the engine that held them was ended. */
  gone = $state<string | null>(null);
  /** What the engine is at for this place, once it has lasted. */
  doing = $state<Doing | null>(null);
  /** The variables of the frames whose rows have been read, and the condition the rows keep to. */
  heads = $state.raw<Record<string, { variables: Variable[]; where: string }>>({});

  /** The part of Lite's view state that is the viewer's. It is this window's, while it is open. */
  views = $state<{
    data: {
      frame: string | null;
      variable: string | null;
      hidden: Record<string, string[]>;
      frozen: Record<string, string[]>;
      shown: Record<string, View>;
      putOff: Record<string, string[]>;
    };
    panes: { data: { variables: boolean } };
    left: { width: number };
    right: { width: number };
  }>({
    data: { frame: null, variable: null, hidden: {}, frozen: {}, shown: {}, putOff: {} },
    panes: { data: { variables: false } },
    left: { width: 0 },
    right: { width: 0 },
  });
  /** What was copied, in the viewer's words. */
  copied = $state("");
  /** Lite's search asks for the list of columns this way; Desktop's search joins at its step. */
  freezeAsked = $state(false);
  /** Lite asks for a row of a frame from a point of a plot; nothing here asks for one yet. */
  rowAsked = $state<{ frame: string; row: number } | null>(null);
  /** How many askings for rows wait for the engine to keep the rows of a condition. */
  filtering = $state(0);
  /** The scripts whose text the window has shown, as each stands there. */
  #texts = $state<Record<string, string>>({});

  /** Whether the place is in front, and who waits for it to be. */
  #front = false;
  #waiting: (() => void)[] = [];
  #asks: Ask[] = [];
  #answering = false;

  constructor(around: Around) {
    this.#around = around;
  }

  // What the window tells.

  /** The place has come to the front, or gone from it. */
  shown(front: boolean): void {
    this.#front = front;
    if (!front) return;
    for (const wake of this.#waiting.splice(0)) wake();
  }

  /**
   * A run has ended: its frames are the ones shown. `text` is what ran; `whole` is the script
   * it was of, where that is more (**Run from cursor**): a script is edited since its run
   * where it is no longer that.
   */
  ran(script: string, text: string, outcome: Outcome, whole = text): void {
    const now = performance.now();
    const run = begin(script, text, now, clockOf(Date.now()));
    end(run, outcome, now);
    this.heads = {};
    this.gone = null;
    this.framesBy =
      outcome.frames.length === 0 ? {} : { [script]: { frames: outcome.frames, text: whole, run } };
  }

  /** There was no run, or the engine that held the frames has gone. */
  none(gone: string | null = null): void {
    this.heads = {};
    this.gone = gone;
    this.framesBy = {};
  }

  /**
   * The engine may have ended, by Stop or of itself: where it has, the frames went with it.
   * How the frame shown was filtered and searched is let go too, so that the next run does not
   * begin again at once what was just stopped.
   */
  ended(): void {
    if (this.#around.engines.holding || Object.keys(this.framesBy).length === 0) return;
    const frame = this.shownFrame;
    if (frame !== null) this.views.data.shown = keptAs(this.views.data.shown, frame, null);
    this.none(NOT_HELD);
  }

  /** A script's text as the window shows it now. */
  stands(script: string, text: string): void {
    if (this.#texts[script] !== text) this.#texts[script] = text;
  }

  // What the tabs show.

  /** The frames of the run, in the order the run made them. */
  get tabs(): KeptFrame[] {
    return this.frameGroups.flatMap((group) => group.frames);
  }

  /** The variable whose column is chosen in the frame shown, and the rows it is summed over. */
  get chosen(): { frame: KeptFrame; variable: Variable; where: string } | null {
    const frame = this.shownFrame;
    const head = frame === null ? undefined : this.heads[frame.key];
    const variable = head?.variables.find((one) => one.name === this.views.data.variable);
    if (frame === null || head === undefined || variable === undefined) return null;
    return { frame, variable, where: head.where };
  }

  // What Lite's viewer asks, by the names it asks under.

  get frameGroups(): FrameGroup[] {
    return frameGroups(Object.keys(this.framesBy), this.framesBy);
  }

  get shownFrame(): KeptFrame | null {
    return chosenFrame(this.frameGroups, this.views.data.frame, null);
  }

  showFrame(frame: string): void {
    this.views.data.frame = frame;
  }

  get buffers(): Record<string, { text: string; loaded: boolean; readOnly: boolean }> {
    return Object.fromEntries(
      Object.entries(this.#texts).map(([script, text]) => [
        script,
        { text, loaded: true, readOnly: false },
      ]),
    );
  }

  /** Whether a script's text is another now than the one that ran, as far as the window has seen. */
  editedSince(script: string): boolean {
    const now = this.#texts[script];
    const made = this.framesBy[script];
    return now !== undefined && made !== undefined && now !== made.text;
  }

  hiddenOf(frame: KeptFrame): string[] {
    return keptFor(this.views.data.hidden, frame) ?? [];
  }

  setHidden(frame: KeptFrame, hidden: string[]): void {
    const kept = once(hidden);
    this.views.data.hidden = keptAs(this.views.data.hidden, frame, kept.length === 0 ? null : kept);
  }

  frozenOf(frame: KeptFrame): string[] | undefined {
    return keptFor(this.views.data.frozen, frame);
  }

  setFrozen(frame: KeptFrame, frozen: string[] | null): void {
    const kept = frozen === null ? null : once(frozen);
    this.views.data.frozen = keptAs(this.views.data.frozen, frame, kept);
  }

  putOffOf(frame: KeptFrame): string[] {
    return keptFor(this.views.data.putOff, frame) ?? [];
  }

  putOff(frame: KeptFrame, keys: string[]): void {
    const kept = once([...this.putOffOf(frame), ...keys]);
    this.views.data.putOff = keptAs(this.views.data.putOff, frame, kept);
  }

  chooseVariable(variable: string | null): void {
    this.views.data.variable = variable;
    if (variable !== null) this.views.panes.data.variables = true;
  }

  selectVariable(variable: string): void {
    this.views.data.variable = this.views.data.variable === variable ? null : variable;
  }

  setPane(_place: "data", pane: "variables", open: boolean): void {
    this.views.panes.data[pane] = open;
  }

  viewOf(frame: KeptFrame): View {
    return keptFor(this.views.data.shown, frame) ?? PLAIN;
  }

  setView(frame: KeptFrame, change: Partial<View>): void {
    const view = { ...this.viewOf(frame), ...change };
    const plain = view.where.trim() === "" && view.sort === null && view.search === "";
    this.views.data.shown = keptAs(this.views.data.shown, frame, plain ? null : view);
  }

  async rows(frame: KeptFrame, offset: number, limit: number): Promise<Rows> {
    const made = this.framesBy[frame.script];
    // The frame of a text's lengths, which a card asks for its small chart, is made by a run
    // aside, and the engine keeps no frame of such a run: the card has its figures, and no
    // chart of them.
    if (frame.name === LENGTHS_FRAME && !made?.frames.some((one) => one.name === frame.name)) {
      return {
        name: frame.name,
        header: "",
        total: 0,
        kept: 0,
        offset: 0,
        variables: [],
        rows: [],
        filter: null,
      };
    }
    await this.#awake();
    if (made === undefined || made !== this.framesBy[frame.script]) throw new Error(PAST);
    const view = $state.snapshot(this.viewOf(frame)) as View;
    const { engines } = this.#around;
    const over = this.#at({ frame: frame.name, said: viewSaid(view), ends: "stop" });
    // Rows that wait for a condition say so in the place, where the waiting can be ended.
    let waits = view.where.trim() !== "" && !engines.hasFilter(frame.name, view.where);
    if (waits) this.filtering += 1;
    const kept = (): void => {
      if (waits) this.filtering -= 1;
      waits = false;
    };
    try {
      const found = await engines.rows(frame.name, offset, limit, view, kept);
      if (made === this.framesBy[frame.script]) {
        const where = found.filter?.ok === true ? view.where.trim() : "";
        this.heads = { ...this.heads, [frame.key]: { variables: found.variables, where } };
      }
      return found;
    } catch (why) {
      this.ended();
      throw why;
    } finally {
      kept();
      over();
    }
  }

  /** Stop keeping the rows of a condition: every row of the frame is shown, and it says so. */
  cancelFilter(): void {
    this.#around.engines.cancelFilter();
  }

  /**
   * What the engine prints for each of some statements, written after the text of the run
   * that made the frames. A statement that printed nothing gives what the engine said of it.
   */
  askAfter(statements: string[], script: string): Promise<Answer> {
    const made = this.framesBy[script];
    if (made === undefined || statements.length === 0) {
      return Promise.resolve({ printed: statements.map(() => ""), said: "" });
    }
    return new Promise<Answer>((resolve, reject) => {
      this.#asks.push({ statements, made, resolve, reject });
      if (!this.#answering) void this.#answer();
    });
  }

  async statementsNow(
    script: string,
  ): Promise<{ line: number; end: number; text: string }[] | null> {
    try {
      const text = await this.#around.text(script);
      if (text === null) return null;
      const ranges: Ranged[] = await this.#around.engines.statements(script, text);
      const lines = text.split("\n");
      return ranges.map((one) => ({
        line: one.line,
        end: one.end,
        text: lines.slice(one.line - 1, one.end).join("\n"),
      }));
    } catch {
      return null;
    }
  }

  addAfter(script: string, after: number, statement: string): Promise<boolean> {
    return this.#around.add(script, after, statement);
  }

  goTo(script: string, line: number): Promise<void> {
    return this.#around.show(script, line);
  }

  async copyFromData(text: string, what: string): Promise<void> {
    try {
      await this.#around.copy(text);
      this.copied = what;
    } catch (why) {
      const said = (why as { said?: unknown } | null)?.said;
      this.copied = typeof said === "string" ? said : "The text could not be copied.";
    }
  }

  // Within.

  /** Resolves while the place is in front: at once, or when it next comes there. */
  #awake(): Promise<void> {
    return this.#front
      ? Promise.resolve()
      : new Promise<void>((resolve) => this.#waiting.push(resolve));
  }

  /** Something is asked of the engine: said once it has lasted, until what is returned is called. */
  #at(doing: Doing): () => void {
    let mine: Doing | null = null;
    const late = setTimeout(() => {
      this.doing = doing;
      mine = this.doing;
    }, SAID_AFTER);
    return () => {
      clearTimeout(late);
      if (mine !== null && this.doing === mine) this.doing = null;
    };
  }

  /** Answer what is asked, all that waits by one run, until nothing waits. */
  async #answer(): Promise<void> {
    this.#answering = true;
    try {
      // What is asked in the same breath comes to wait with the first.
      await Promise.resolve();
      while (this.#asks.length > 0) {
        await this.#awake();
        const now = (ask: Ask): boolean => ask.made === this.framesBy[ask.made.run.script];
        const all = this.#asks.splice(0);
        for (const ask of all) if (!now(ask)) ask.reject(new Error(PAST));
        const asks = all.filter(now);
        const [first] = asks;
        if (first === undefined) continue;
        try {
          const together = await this.#printed(
            first.made,
            asks.flatMap((ask) => ask.statements),
          );
          // One that failed stopped those after it, which are not at fault: each is then
          // asked by itself. A run that was cancelled is not asked again.
          if (asks.length === 1 || together.state === "done" || together.state === "cancelled") {
            const printed = [...together.printed];
            for (const ask of asks) {
              ask.resolve({
                printed: printed.splice(0, ask.statements.length),
                said: together.said,
              });
            }
            continue;
          }
          for (const ask of asks) {
            const { printed, said } = await this.#printed(ask.made, ask.statements);
            ask.resolve({ printed, said });
          }
        } catch (why) {
          this.ended();
          // Those that have their answer already are not touched by this.
          for (const ask of asks) ask.reject(why as Error);
        }
      }
    } finally {
      this.#answering = false;
    }
  }

  /** One run aside: the run's own text, and the statements each on a line of its own after it. */
  async #printed(made: FramesOf, statements: string[]): Promise<Answer & { state: Run["state"] }> {
    const { script } = made.run;
    const { text, from } = composed(
      textRan(made.run),
      statements.slice(0, -1),
      statements.at(-1) ?? "",
    );
    const line = from - (statements.length - 1);
    const told = consoleRun(script, text);
    const frame = this.shownFrame?.name ?? script;
    const over = this.#at({ frame, said: "Reading figures", ends: "cancel" });
    try {
      const wanted = (): boolean => made === this.framesBy[script];
      told.end(await this.#around.engines.after(script, text, told.hear, wanted));
    } finally {
      over();
    }
    const all = blocks(told.run);
    const raw = (block: (typeof all)[number]): string => block.said.map((one) => one.raw).join("");
    return {
      state: told.run.state,
      printed: statements.map((_, at) => {
        const block = all.find((one) => one.line === line + at);
        return block === undefined ? "" : block.printed !== "" ? block.printed : raw(block);
      }),
      said: all
        .filter((block) => block.state === "failed")
        .map(raw)
        .join(""),
    };
  }
}
