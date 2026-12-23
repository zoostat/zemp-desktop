// What is typed in a project's window, on its way to the disk (release 0.1, step 4b).
//
// The window gives the app's core the text of a file as it is typed, and the core writes it
// when the typing pauses and before the window closes (`src-tauri/core/src/keeping.rs`). This
// is the window's side of that. It gives each file's text one message at a time, so that an
// older text can never reach the core after a newer. It asks the core when the file is on the
// disk, and counts an answer only where nothing was typed since the question was asked. And
// it knows of each file whether what the window shows is saved, on its way, or refused. A
// text is held here only until the core says it is on the disk.
import { isRefusal, type Keeping } from "../core/core";
import { written, type Form } from "./reading";

/** How a file stands: what the window shows of it is on the disk, on its way there, or refused. */
export type Saved =
  | { state: "saved" }
  | { state: "saving" }
  /** `said` is why the file was not written, in the core's words. */
  | { state: "refused"; said: string };

/** What was typed in a file and is not yet known to be on the disk. */
export interface Unsaved {
  /** The text, as the editor holds it. */
  text: string;
  /** How the file lay on the disk when it was read: it is written back the same. */
  form: Form;
}

interface One extends Unsaved {
  /** The text the core holds, as far as it has said; `null` before any, and where the text is to be given again. */
  given: string | null;
  /** A text is on its way to the core. */
  giving: boolean;
  /** Counts the texts sent to the core, so that an answer of the core's is known to be of the latest. */
  sent: number;
  /** The core is being asked when the file is on the disk. */
  asking: boolean;
  /** Why the file was not written, where it was not. */
  refused: string | null;
}

/**
 * What a window adds where a file could not be written, after the reason: that nothing typed
 * has gone, and when the file is tried again.
 */
export const STAYS =
  "What was typed stays in this window, and is tried again when more is typed and when the window is come back to.";

const saidOf = (why: unknown): string =>
  isRefusal(why) ? why.said : why instanceof Error ? why.message : String(why);

export class Saving {
  readonly #core: Keeping;
  readonly #changed: () => void;
  readonly #files = new Map<string, One>();
  /** Who waits until nothing is on its way to the core, and who until nothing is on its way to the disk. */
  #untilGiven: (() => void)[] = [];
  #untilIdle: (() => void)[] = [];
  #typed = 0;

  /** `changed` is called whenever a file's standing may have changed. */
  constructor(core: Keeping, changed: () => void = () => undefined) {
    this.#core = core;
    this.#changed = changed;
  }

  /**
   * How many times something was typed, in any file. What was read from the disk before the
   * last of them is older than what the window shows, and is not shown over it.
   */
  get typed(): number {
    return this.#typed;
  }

  /** How a file stands. */
  state(path: string): Saved {
    const one = this.#files.get(path);
    if (one === undefined) return { state: "saved" };
    return one.refused === null ? { state: "saving" } : { state: "refused", said: one.refused };
  }

  /** What was typed in a file and is not yet known to be on the disk; `null` where the disk holds what the window shows. */
  unsaved(path: string): Unsaved | null {
    const one = this.#files.get(path);
    return one === undefined ? null : { text: one.text, form: one.form };
  }

  /** The files that could not be written. */
  refused(): string[] {
    return [...this.#files].filter(([, one]) => one.refused !== null).map(([path]) => path);
  }

  /** Something was typed: `text` is what the file is now to hold. */
  edit(path: string, text: string, form: Form): void {
    this.#typed += 1;
    let one = this.#files.get(path);
    if (one === undefined) {
      one = { text, form, given: null, giving: false, sent: 0, asking: false, refused: null };
      this.#files.set(path, one);
    }
    one.text = text;
    one.form = form;
    one.refused = null;
    this.#told();
    void this.#give(path, one);
  }

  /** Try again what was refused: the reason may have been mended since. */
  retry(): void {
    for (const [path, one] of this.#files) {
      if (one.refused === null) continue;
      one.refused = null;
      one.given = null;
      void this.#give(path, one);
    }
    this.#told();
  }

  /**
   * Answers once the core holds everything typed so far. A window that is about to close
   * waits for this, and then tells the core so. A text the core did not take is offered once
   * more first.
   */
  async given(): Promise<void> {
    for (const [path, one] of this.#files) {
      if (one.given === one.text || one.giving) continue;
      one.refused = null;
      void this.#give(path, one);
    }
    while (this.#giving()) {
      await new Promise<void>((done) => this.#untilGiven.push(done));
    }
  }

  /** Answers once every file is on the disk or refused: nothing is on its way any more. */
  async idle(): Promise<void> {
    while (this.#busy()) {
      await new Promise<void>((done) => this.#untilIdle.push(done));
    }
  }

  #giving(): boolean {
    return [...this.#files.values()].some((one) => one.giving);
  }

  #busy(): boolean {
    return [...this.#files.values()].some((one) => one.refused === null);
  }

  /** Tell whoever waits, and the window. */
  #told(): void {
    if (!this.#giving()) for (const done of this.#untilGiven.splice(0)) done();
    if (!this.#busy()) for (const done of this.#untilIdle.splice(0)) done();
    this.#changed();
  }

  /** Give the core the file's text, and again for as long as more is typed meanwhile. */
  async #give(path: string, one: One): Promise<void> {
    if (one.giving) return;
    one.giving = true;
    try {
      while (one.given !== one.text) {
        const text = one.text;
        one.sent += 1;
        await this.#core.keep(path, written(text, one.form));
        one.given = text;
      }
    } catch (why) {
      // The core did not take the text. It is held here, and said not to be saved.
      one.refused = saidOf(why);
    }
    one.giving = false;
    this.#told();
    if (one.refused === null) void this.#ask(path, one);
  }

  /** Ask the core when the file is on the disk, and note what it answers. */
  async #ask(path: string, one: One): Promise<void> {
    if (one.asking) return;
    one.asking = true;
    const asked = one.sent;
    let refused: string | null = null;
    try {
      await this.#core.kept(path);
    } catch (why) {
      refused = saidOf(why);
    }
    one.asking = false;
    if (one.giving) {
      // More was typed, and is on its way to the core: the answer is of an older text. The
      // question is asked again when the newer has arrived.
      return;
    }
    if (one.sent !== asked) {
      // More was typed and has arrived since the question was asked: the answer may be of
      // the older text, so the core is asked again.
      void this.#ask(path, one);
      return;
    }
    if (refused === null) this.#files.delete(path);
    else one.refused = refused;
    this.#told();
  }
}
