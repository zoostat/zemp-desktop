// The boxes of a project's window (release 0.1, step 14c): which box is open, what opens one
// from its item of a menu, and what **Insert**, **Run** and Esc do. The window gives what a
// box needs of it (`Around`), as it gives Data and Paper theirs.
//
// A box opened from a menu is a new statement under the script that Code shows, made on the
// frame in front where its method is made on a frame. The three other ways a box opens are
// step 16's; the codes whose boxes are built are listed in `BUILT`, and each later step adds
// its own with its parity case.
import type { Deed } from "../shell/menus";
import { methodOf, type Method } from "./methods";
import { NotOpened, openedUnder, type Asks, type OpenBox } from "./open.svelte";
import type { Listed } from "./variables";

/** The codes whose boxes are built, and so stand in their menus. */
export const BUILT: readonly string[] = ["su"];

/** Why a box cannot be opened where no script is shown. */
export const NO_SCRIPT = "Open a script in Code first. A box writes its line there.";
/** Why a box made on a frame cannot be opened before the script has run. */
export const NO_FRAME = "Run the script first. This is made on its data.";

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
  /** Run a script, whose text is given, and show what it came to. */
  run(script: string, text: string): Promise<unknown>;
  /** Show the help page of a name. */
  help(name: string): void;
  /** Say something in the window's notes. */
  note(sentence: string): void;
}

/** A box that is open, and the script it writes into. */
export interface Shown {
  open: OpenBox;
  script: string;
}

export class Boxes {
  readonly #around: Around;
  shown = $state.raw<Shown | null>(null);
  /** The variables of the frame the open box is made on. */
  variables = $state.raw<Listed[]>([]);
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
    const on = this.shown.open.layout.on?.shown;
    const made = on?.kind === "frame" ? on.name : null;
    return made !== null && names.includes(made) ? made : front;
  }

  /** Open the box of a code, from its item of a menu. */
  async open(code: string): Promise<void> {
    const method = methodOf(code);
    const script = this.#around.script();
    if (method === null || script === null || this.unable(method) !== null) return;
    try {
      const text = await this.#around.text(script);
      if (text === null) throw new NotOpened(NO_SCRIPT);
      const { front } = this.#around.frames(script);
      const on = method.on === "frame" ? front : null;
      this.variables = [];
      this.shown = { open: await openedUnder(this.#around.asks(script), method, text, on), script };
    } catch (why) {
      this.#around.note(why instanceof Error ? why.message : String(why));
    }
  }

  /** The variables of a frame are asked for the list of the open box. */
  async list(frame: string | null): Promise<void> {
    const count = ++this.#listed;
    const shown = this.shown;
    const found =
      shown === null || frame === null
        ? []
        : await this.#around.variables(shown.script, frame).catch(() => []);
    if (count === this.#listed) this.variables = found;
  }

  /** Esc, Cancel and the cross: nothing is written, and the script is as it was. */
  cancel(): void {
    this.shown = null;
  }

  /** Help: the box is closed, and the page of its function is shown. */
  help(): void {
    const name = this.shown?.open.method.page ?? null;
    this.shown = null;
    if (name !== null) this.#around.help(name);
  }

  /** Insert: the box's lines are written into Code. Run: and the script is run. */
  async insert(run = false): Promise<void> {
    const shown = this.shown;
    if (shown === null) return;
    const { open, script } = shown;
    await open.settled();
    if (open.unable !== null || (run && this.#around.busy() !== null)) return;
    const { after, lines, ends, below } = open.written;
    const text = open.text;
    this.shown = null;
    if (!(await this.#around.write(script, after, lines, ends, below))) {
      this.#around.note(`The line could not be written in ${script}.`);
      return;
    }
    if (run) await this.#around.run(script, text);
  }
}
