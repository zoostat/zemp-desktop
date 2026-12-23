// The engine program as a worker of Zemp Lite's (release 0.1, step 5a). Lite's engine class
// (`lite/src/engine/engine.ts`) speaks to a Web Worker: it posts messages and hears messages.
// `Carried` is such a worker to it, and carries each message to the engine program as a
// frame, and each frame of the program back as a message; so that Lite's class stands above
// the desktop app's engine unchanged.
//
// Three things do not cross as they are, and are carried in another form:
//
// - Bytes. A message that holds bytes (`file` to the program; `frame` and `read` from it)
//   crosses with the bytes as its frame's body, and `"bytes": true` in its head.
// - The cancel flag. In a browser the page and the worker share four bytes of memory, which
//   the page writes and the engine reads before each step. Two programs share none: the flag
//   stays here, and its value is sent as a frame of its own before each run and example, and
//   whenever it changes while one is going. Each project that is opened brings a flag of its
//   own, and each example another; so a value is sent with the number of what it belongs to,
//   the project or the example, counted as their messages are posted.
// - What the program says of its own: the files of the project's folder it did not bring into
//   the engine (`unread`), and the files a run wrote that it could not write into the folder
//   (`unwritten`). Lite's worker says neither; they are given to `onleft`, and not to Lite.
//
// The frames and the worker are one module, which imports no other of the app's: the tests of
// the engine program load it under Node itself, which finds a module only by its whole name.
import type { WorkerLike } from "$lite/engine/engine";

// The frames. In a browser a message of Zemp Lite's worker is an object the browser itself
// passes between the page and the worker. The engine of the desktop app is a program of its
// own, and a message crosses to it as a frame, on the program's standard input and output:
//
//   the length of the head, 4 bytes, the least first
//   the length of the body, 4 bytes, the least first
//   the head: the message as a JSON object, in UTF-8
//   the body: the bytes the message carries (a file, a frame), or nothing
//
// This is the page's side; the program's is `engine/src/frames.rs`, and the two are held to
// the same bytes by their tests.

/** The most a head may be, in bytes: a gigabyte, as the program has it. */
export const HEAD_MOST = 2 ** 30;

/** One frame: the message, and the bytes it carries. */
export interface Frame {
  head: Record<string, unknown>;
  body: Uint8Array;
}

/** A stream of frames that cannot be read on. */
export class FrameError extends Error {
  override name = "FrameError";
}

const NOTHING = new Uint8Array(0);

/** One frame as its bytes. */
export function framed(head: Record<string, unknown>, body: Uint8Array = NOTHING): Uint8Array {
  const text = new TextEncoder().encode(JSON.stringify(head));
  if (text.length > HEAD_MOST) {
    throw new FrameError("the head of a frame is too long to be sent");
  }
  if (body.length > 0xffff_ffff) {
    throw new FrameError("the body of a frame is too long to be sent");
  }
  const bytes = new Uint8Array(8 + text.length + body.length);
  const lengths = new DataView(bytes.buffer);
  lengths.setUint32(0, text.length, true);
  lengths.setUint32(4, body.length, true);
  bytes.set(text, 8);
  bytes.set(body, 8 + text.length);
  return bytes;
}

/**
 * The frames of a stream that comes in pieces, cut anywhere: each piece is given as it comes,
 * and each frame is given back once all of it has come.
 */
export class Frames {
  /** What has come and is not yet a whole frame. */
  #held: Uint8Array = NOTHING;

  /** How many bytes have come of a frame that is not yet whole: 0 between two frames. */
  get waiting(): number {
    return this.#held.length;
  }

  /** The frames that are whole now that `piece` has come, in order. */
  push(piece: Uint8Array): Frame[] {
    let held: Uint8Array = piece;
    if (this.#held.length > 0) {
      held = new Uint8Array(this.#held.length + piece.length);
      held.set(this.#held, 0);
      held.set(piece, this.#held.length);
    }
    const frames: Frame[] = [];
    let at = 0;
    while (held.length - at >= 8) {
      const lengths = new DataView(held.buffer, held.byteOffset + at, 8);
      const head = lengths.getUint32(0, true);
      const body = lengths.getUint32(4, true);
      if (head > HEAD_MOST) {
        throw new FrameError(
          `a frame's head is said to be ${head} bytes, more than the ${HEAD_MOST} a head may be`,
        );
      }
      if (held.length - at < 8 + head + body) break;
      let text: string;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(
          held.subarray(at + 8, at + 8 + head),
        );
      } catch {
        throw new FrameError("a frame's head is not text in UTF-8");
      }
      let read: unknown;
      try {
        read = JSON.parse(text);
      } catch {
        read = null;
      }
      if (typeof read !== "object" || read === null || Array.isArray(read)) {
        throw new FrameError("a frame's head is not a JSON object");
      }
      frames.push({
        head: read as Record<string, unknown>,
        // The body's own bytes, in memory of their own: whoever is given them may pass them on.
        body: held.slice(at + 8 + head, at + 8 + head + body),
      });
      at += 8 + head + body;
    }
    // What is left is kept apart from the piece, which is the caller's.
    this.#held = at === held.length ? NOTHING : held.slice(at);
    return frames;
  }
}

// The worker.

/** How the bytes travel: to the program, and from it. The app's and the tests' differ. */
export interface Pipe {
  /** Send bytes to the program's standard input. */
  send(bytes: Uint8Array): void;
  /** Hears each piece of the program's standard output, in order. */
  onbytes: ((bytes: Uint8Array) => void) | null;
  /** Hears, once, that the program has ended of itself: what it said as it did. */
  onend: ((said: string) => void) | null;
  /** End the program. */
  end(): void;
}

/** A file the program left, and why. */
export interface Left {
  /** Its path from the project's folder. */
  path: string;
  /** The kind of reason, by a short name: `too-large`, `link-out`, `unwritten` and the rest. */
  why: string;
  /** The reason, in words. */
  said: string;
}

/** What the program says of its own: files not brought into the engine, or not written. */
export interface LeftFiles {
  type: "unread" | "unwritten";
  files: Left[];
}

/** How often a flag is looked at while a run or an example is going, in milliseconds. */
export const LOOK_EVERY = 15;

/** A flag, the number of the project or example it belongs to, and its value as last sent. */
interface Flag {
  of: "run" | "example";
  number: number;
  shared: Int32Array;
  sent: number | null;
}

/** A run or an example asked for and not yet answered: the `id` it was asked with, and its flag. */
interface Asked {
  id: unknown;
  flag: Flag | null;
}

const flagOf = (of: Flag["of"], number: number, cancel: unknown): Flag | null =>
  typeof SharedArrayBuffer !== "undefined" && cancel instanceof SharedArrayBuffer
    ? { of, number, shared: new Int32Array(cancel), sent: null }
    : null;

export class Carried implements WorkerLike {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message?: string }) => void) | null = null;
  /** Hears what the program says of its own (see the head of this file). */
  onleft: ((left: LeftFiles) => void) | null = null;

  readonly #pipe: Pipe;
  readonly #frames = new Frames();
  readonly #every: number;
  #ended = false;
  /** How many projects have been opened, and how many examples asked for. */
  #projects = 0;
  #exampled = 0;
  /** The flag of the project last opened: a run belongs to the project opened before it. */
  #project: Flag | null = null;
  /** The runs and the examples asked for and not yet answered. */
  #runs: Asked[] = [];
  #examples: Asked[] = [];
  #looking: ReturnType<typeof setInterval> | null = null;

  constructor(pipe: Pipe, every: number = LOOK_EVERY) {
    this.#pipe = pipe;
    this.#every = every;
    pipe.onbytes = (bytes) => this.#heard(bytes);
    pipe.onend = (said) => {
      if (this.#ended) return;
      this.#fail(said === "" ? "the engine program ended" : `the engine program ended: ${said}`);
    };
  }

  postMessage(message: unknown): void {
    if (this.#ended) return;
    const said = { ...(message as Record<string, unknown>) };
    let body: Uint8Array | undefined;
    if (said.type === "file") {
      body = said.bytes instanceof Uint8Array ? said.bytes : new Uint8Array(0);
      said.bytes = true;
    }
    if (said.type === "open") {
      this.#projects += 1;
      this.#project = flagOf("run", this.#projects, said.cancel);
      delete said.cancel;
    }
    if (said.type === "example") {
      this.#exampled += 1;
      const flag = flagOf("example", this.#exampled, said.cancel);
      delete said.cancel;
      this.#tell(flag);
      this.#examples.push({ id: said.id, flag });
    }
    if (said.type === "run") {
      // The flag as it stands now, before the run: the page clears it before it asks.
      this.#tell(this.#project);
      this.#runs.push({ id: said.id, flag: this.#project });
    }
    this.#pipe.send(framed(said, body));
    this.#look();
  }

  terminate(): void {
    if (this.#ended) return;
    this.#ended = true;
    this.#still();
    this.#pipe.onbytes = null;
    this.#pipe.onend = null;
    this.#pipe.end();
  }

  /** Send a flag's value, where it is not the value last sent. */
  #tell(flag: Flag | null): void {
    if (flag === null) return;
    const value = Atomics.load(flag.shared, 0) === 0 ? 0 : 1;
    if (flag.sent === value) return;
    flag.sent = value;
    this.#pipe.send(framed({ type: "flag", of: flag.of, number: flag.number, value }));
  }

  /** Look at the flags from time to time while a run or an example is going. */
  #look(): void {
    const going = this.#runs.length > 0 || this.#examples.length > 0;
    if (!going) {
      this.#still();
      return;
    }
    if (this.#looking !== null) return;
    this.#looking = setInterval(() => {
      for (const asked of [...this.#runs, ...this.#examples]) this.#tell(asked.flag);
    }, this.#every);
    // Under Node, a timer of this kind keeps no test from ending.
    (this.#looking as { unref?: () => void }).unref?.();
  }

  #still(): void {
    if (this.#looking !== null) clearInterval(this.#looking);
    this.#looking = null;
  }

  #heard(bytes: Uint8Array): void {
    if (this.#ended) return;
    let frames;
    try {
      frames = this.#frames.push(bytes);
    } catch (error) {
      this.#fail(error instanceof FrameError ? error.message : String(error));
      return;
    }
    for (const frame of frames) {
      if (this.#ended) return;
      const said = frame.head;
      if (said.type === "unread" || said.type === "unwritten") {
        this.onleft?.(said as unknown as LeftFiles);
        continue;
      }
      if (said.bytes === true) said.bytes = frame.body;
      this.#answered(said);
      this.onmessage?.({ data: said });
    }
  }

  /**
   * A run or an example has its answer: its outcome, or the program's refusal of it, which
   * carries its `id`. Asked without an `id`, it is known by its outcome alone.
   */
  #answered(said: Record<string, unknown>): void {
    const outcome = said.type === "done" || said.type === "exampleDone";
    if (!outcome && (said.type !== "error" || said.id === undefined)) return;
    for (const [asked, kind] of [
      [this.#runs, "done"],
      [this.#examples, "exampleDone"],
    ] as const) {
      const at = asked.findIndex((one) => one.id === said.id);
      if (at >= 0 && (said.type === kind || said.type === "error")) {
        asked.splice(at, 1);
        break;
      }
    }
    this.#look();
  }

  /** The program is no worker any more: Lite is told as a worker's failure is told. */
  #fail(message: string): void {
    this.#ended = true;
    this.#still();
    this.#pipe.onbytes = null;
    this.#pipe.onend = null;
    this.#pipe.end();
    this.onerror?.({ message });
  }
}
