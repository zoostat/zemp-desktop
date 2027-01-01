// What is typed in a project's window, on its way to the disk (release 0.1, steps 4b and 4d).
//
// The window gives the app's core the text of a file as it is typed, and the core writes it
// when the typing pauses and before the window closes (`src-tauri/core/src/keeping.rs`). This
// is the window's side of that. It gives each file's text one message at a time, so that an
// older text can never reach the core after a newer. It asks the core when the file is on the
// disk, and counts an answer only where nothing was typed since the question was asked. And
// it knows of each file whether what the window shows is saved, on its way, or refused. A
// text is held here only until the core says it is on the disk.
//
// The core writes a text over what the window last saw of its file, and over nothing else. So
// this also knows what the window last saw of the file it shows: the bytes it read, or the
// bytes the core has written for it since. The first text typed over a reading tells the core
// what that reading was; the texts after it say nothing of it, since the core knows what it
// wrote itself. Where the core finds that another program has changed the file meanwhile, or
// taken it away, it writes nothing, and the reader is asked which of the two to keep: what
// was typed, or the file as the disk has it.
import { isRefusal, type Keeping } from "../core/core";
import { CHANGED_OUTSIDE, REMOVED_OUTSIDE, sameBytes, type Disk } from "../core/kept";
import { written, type Form } from "./reading";

/** How a file stands: what the window shows of it is on the disk, on its way there, or refused. */
export type Saved =
  | { state: "saved" }
  | { state: "saving" }
  /** `said` is why the file was not written, in the core's words. */
  | { state: "refused"; said: string }
  /**
   * Another program has changed the file, or taken it away, since the window last saw it:
   * what was typed was not written, and the reader is asked which to keep. `said` is the
   * core's sentence, and `gone` says that no file is there any more.
   */
  | { state: "asked"; said: string; gone: boolean };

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
  /** The bytes of the text the core holds: what the file holds once the core says it is written. */
  bytes: Uint8Array | null;
  /** A text is on its way to the core. */
  giving: boolean;
  /** Counts the texts sent to the core, so that an answer of the core's is known to be of the latest. */
  sent: number;
  /** The core is being asked when the file is on the disk. */
  asking: boolean;
  /** Why the file was not written, where it was not; `null` while it is on its way. */
  refused: string | null;
  /**
   * The question the reader is asked about the file, where another program changed it. It
   * stands while the file is tried again, so that it does not come and go under the reader's
   * eyes, and falls when the reader answers or the file is written after all.
   */
  question: { said: string; gone: boolean } | null;
  /** The reader gave the text up: nothing more of it is given to the core. */
  going: boolean;
}

/**
 * What a window adds where a file could not be written, after the reason: that nothing typed
 * has gone, and when the file is tried again.
 */
export const STAYS =
  "What was typed stays in this window, and is tried again when more is typed and when the window is come back to.";

/**
 * The reader's answers where another program changed a file while text typed in it waited:
 * the name of each, and what it does, said where the pointer rests on it.
 */
export const KEEP_TYPED = "Keep what was typed";
export const SHOW_CHANGED = "Show the changed file";
export const LEAVE_REMOVED = "Leave it removed";
export const KEEP_TYPED_DOES =
  "Saves what was typed in this window over the file as the other program left it.";
export const KEEP_TYPED_AGAIN_DOES = "Saves what was typed in this window as the file again.";
export const SHOW_CHANGED_DOES =
  "Shows the file as the other program left it. What was typed in this window is not saved, and Undo brings it back.";
export const LEAVE_REMOVED_DOES =
  "Leaves the file removed. What was typed in this window is not saved.";

const saidOf = (why: unknown): string =>
  isRefusal(why) ? why.said : why instanceof Error ? why.message : String(why);

export class Saving {
  readonly #core: Keeping;
  readonly #changed: () => void;
  readonly #files = new Map<string, One>();
  /**
   * What the window last saw of a file: the bytes it read, or the bytes the core wrote for it
   * since; `null`, that no file was there. Kept for the file the window shows and for every
   * file with text that waits, and for no other.
   */
  readonly #disk = new Map<string, Disk>();
  /**
   * The files of `#disk` that the core has yet to be told of: the next text of one says what
   * it was typed over. A file that is not here is known to the core as it is known here.
   */
  readonly #untold = new Set<string>();
  /** The files another place of the window shows beside the one in Code (Paper, from step 11c). */
  readonly #beside = new Set<string>();
  /** Who waits to hear that something has changed: each looks again at what it waits for. */
  #waiting: (() => void)[] = [];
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
    if (one.question !== null) return { state: "asked", ...one.question };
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

  /**
   * The window read a file, and shows what it read: `bytes` is what the file holds. What is
   * typed next in the file is typed over that, and the core is told so with the text. A
   * window shows one file at a time in Code: what it knew of another file, with nothing typed
   * in it that waits, is let go, and is read again when that file is shown again. A file that
   * another place shows beside it (`readBeside`) is kept.
   *
   * A file with text that waits is not read over: what the window shows of it is what was
   * typed, until the text is on the disk or its reader gives it up.
   */
  read(path: string, bytes: Disk): void {
    if (this.#files.has(path)) return;
    this.#saw(path, bytes);
    for (const other of [...this.#disk.keys()]) {
      if (other === path || this.#files.has(other) || this.#beside.has(other)) continue;
      this.#disk.delete(other);
      this.#untold.delete(other);
    }
  }

  /** Another place of the window read a file, and shows it beside the one in Code until `leave`. */
  readBeside(path: string, bytes: Disk): void {
    this.#beside.add(path);
    if (!this.#files.has(path)) this.#saw(path, bytes);
  }

  /** That place shows the file no longer. */
  leave(path: string): void {
    this.#beside.delete(path);
  }

  /** What a file holds, as the window saw it: the core is told with the next text typed in it. */
  #saw(path: string, bytes: Disk): void {
    const known = this.#disk.get(path);
    if (known !== undefined && sameBytes(known, bytes)) return;
    this.#disk.set(path, bytes);
    this.#untold.add(path);
  }

  /** Something was typed: `text` is what the file is now to hold. */
  edit(path: string, text: string, form: Form): void {
    this.#typed += 1;
    let one = this.#files.get(path);
    // A key in the instant in which its reader gave the text up goes with the text.
    if (one?.going === true) return;
    if (one === undefined) {
      one = {
        text,
        form,
        given: null,
        bytes: null,
        giving: false,
        sent: 0,
        asking: false,
        refused: null,
        question: null,
        going: false,
      };
      this.#files.set(path, one);
    }
    one.text = text;
    one.form = form;
    one.refused = null;
    this.#told();
    void this.#give(path, one);
  }

  /**
   * Try again what was refused: the reason may have been mended since. A file its reader is
   * asked about is tried too, and the question stands until it is known what came of it.
   */
  retry(): void {
    for (const [path, one] of this.#files) {
      if (one.refused === null || one.going) continue;
      one.refused = null;
      one.given = null;
      void this.#give(path, one);
    }
    this.#told();
  }

  /**
   * The reader keeps what was typed in a file that another program changed. `read` reads the
   * file as it is now: the text is written over that, which is the change the reader was
   * told of, and over nothing else. Should the file change once more before it is written,
   * the reader is asked once more. Where the file cannot be read, nothing is written over it,
   * and the reason is said in place of the question.
   */
  async keepTyped(path: string, read: () => Promise<Disk>): Promise<void> {
    const one = this.#files.get(path);
    if (one === undefined || one.going) return;
    let now: Disk;
    try {
      now = await read();
    } catch (why) {
      if (this.#files.get(path) === one && !one.going) {
        one.refused = saidOf(why);
        one.question = null;
        this.#told();
      }
      return;
    }
    // The file was written after all while it was read, or given up: there is nothing to keep.
    if (this.#files.get(path) !== one || one.going) return;
    this.#disk.set(path, now);
    this.#untold.add(path);
    one.question = null;
    one.refused = null;
    this.#told();
    void this.#give(path, one);
  }

  /**
   * The reader takes a file as the disk has it, in place of what was typed: the text is given
   * up, here and in the core, and nothing of it is written afterwards. Whether it was given
   * up: where the core could not be told, the text stays, and the reason is said. The window
   * then reads the file anew.
   */
  async letGo(path: string): Promise<boolean> {
    const one = this.#files.get(path);
    if (one === undefined || one.going) return false;
    one.going = true;
    // A text on its way to the core arrives first, so that the core forgets that one too.
    while (one.giving) await this.#next();
    try {
      await this.#core.forget(path);
    } catch (why) {
      one.going = false;
      one.refused = saidOf(why);
      one.question = null;
      this.#told();
      return false;
    }
    this.#files.delete(path);
    // The core knows the file no longer: it is told again with the next text typed in it.
    if (this.#disk.has(path)) this.#untold.add(path);
    this.#told();
    return true;
  }

  /**
   * Answers once the core holds everything typed so far. A window that is about to close
   * waits for this, and then tells the core so. A text the core did not take is offered once
   * more first.
   */
  async given(): Promise<void> {
    for (const [path, one] of this.#files) {
      if (one.given === one.text || one.giving || one.going) continue;
      one.refused = null;
      void this.#give(path, one);
    }
    while (this.#giving()) await this.#next();
  }

  /** Answers once every file is on the disk or refused: nothing is on its way any more. */
  async idle(): Promise<void> {
    while (this.#busy()) await this.#next();
  }

  #giving(): boolean {
    return [...this.#files.values()].some((one) => one.giving);
  }

  #busy(): boolean {
    return [...this.#files.values()].some((one) => one.refused === null);
  }

  /** Answers the next time something has changed. */
  #next(): Promise<void> {
    return new Promise<void>((done) => this.#waiting.push(done));
  }

  /** Tell whoever waits, and the window. */
  #told(): void {
    for (const done of this.#waiting.splice(0)) done();
    this.#changed();
  }

  /**
   * What the next text of a file is said to be typed over: what the window last saw of the
   * file, where the core has yet to be told of it; nothing, where the core knows.
   */
  #over(path: string): Disk | undefined {
    if (!this.#untold.has(path)) return undefined;
    const disk = this.#disk.get(path);
    if (disk === undefined) this.#untold.delete(path);
    return disk;
  }

  /**
   * Give the core the file's text, and again for as long as more is typed meanwhile, or the
   * window has since read the file anew.
   */
  async #give(path: string, one: One): Promise<void> {
    if (one.giving || one.going) return;
    one.giving = true;
    try {
      while (!one.going && (one.given !== one.text || this.#untold.has(path))) {
        const text = one.text;
        const bytes = written(text, one.form);
        const over = this.#over(path);
        one.sent += 1;
        await this.#core.keep(path, bytes, over);
        one.given = text;
        one.bytes = bytes;
        // The core has been told, unless the window read the file anew meanwhile.
        if (over !== undefined && this.#disk.get(path) === over) this.#untold.delete(path);
      }
    } catch (why) {
      // The core did not take the text. It is held here, and said not to be saved.
      one.refused = saidOf(why);
      one.question = null;
    }
    one.giving = false;
    this.#told();
    if (one.refused === null && !one.going) void this.#ask(path, one);
  }

  /** Ask the core when the file is on the disk, and note what it answers. */
  async #ask(path: string, one: One): Promise<void> {
    if (one.asking) return;
    one.asking = true;
    const asked = one.sent;
    let refused: { why: unknown } | null = null;
    try {
      await this.#core.kept(path);
    } catch (why) {
      refused = { why };
    }
    one.asking = false;
    // The reader gave the text up meanwhile: the answer is about nothing.
    if (one.going || this.#files.get(path) !== one) return;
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
    if (refused === null) {
      // The file is on the disk as the core was given it: that is what it holds now, as the
      // core knows too.
      if (one.bytes !== null) {
        this.#disk.set(path, one.bytes);
        this.#untold.delete(path);
      }
      this.#files.delete(path);
    } else {
      const code = isRefusal(refused.why) ? refused.why.code : null;
      one.refused = saidOf(refused.why);
      // Another program changed the file, or took it away: the reader is asked which to keep.
      one.question =
        code === CHANGED_OUTSIDE || code === REMOVED_OUTSIDE
          ? { said: one.refused, gone: code === REMOVED_OUTSIDE }
          : null;
    }
    this.#told();
  }
}
