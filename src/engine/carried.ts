// The engine program as a worker of Zemp Lite's (release 0.1, step 5a). Lite's engine class
// (`lite/src/engine/engine.ts`) speaks to a Web Worker: it posts messages and hears messages.
// `Carried` is such a worker to it, and carries each message to the engine program as a
// frame, and each frame of the program back as a message; so that Lite's class stands above
// the desktop app's engine unchanged.
//
// Three things do not cross as they are, and are carried in another form:
//
// - Bytes. A message that holds bytes (`file` and `supply` to the program; `frame` and `read`
//   from it) crosses with the bytes as its frame's body, and `"bytes": true` in its head.
// - The cancel flag. In a browser the page and the worker share four bytes of memory, which
//   the page writes and the engine reads before each step. Two programs share none: the flag
//   stays here, and its value is sent as a frame of its own before each run and example, and
//   whenever it changes while one is going. Each project that is opened brings a flag of its
//   own, and each example another; so a value is sent with the number of what it belongs to,
//   the project or the example, and that number is written into the `open` and the `example`
//   message itself (`flag`), so that the two sides never count apart. A Mac's web view gives
//   a page no memory to share, set apart or not; so Lite's class is given its flags by the
//   carrier (`flag()`, which the class asks for each project it opens and each example it
//   runs: Zemp Lite 0.5, step 7), and raises and lowers them as it does a browser's: a run
//   is cancelled between two steps without any shared memory. Memory that a message brings
//   all the same is read as before: Lite's own tests of its worker's messages bring it, and
//   are run against the program as Lite wrote them (`tools/lite-messages.mjs`).
// - What the program says and takes of its own, which Lite's worker does not know and Lite
//   is not given: the files of the project's folder it did not bring into the engine
//   (`unread`, given to `onleft`); which budget stands for a run (`budget`, given to
//   `onbudget`); what the program is at before work that may be long (`at`, given to `onat`,
//   which is given `null` once the program says anything else); whether the project's files
//   have changed since the last run (`changed`, given to `onchanged`); the keeping of
//   files a run wrote (`keep`, asked through `keep()`); a page of the engine's help as
//   data (`helpData`, asked through `helpData()`; step 13b); a text of Zeff read into its
//   calls by the engine's own parser (`calls`, asked through `calls()`; step 14a); and a
//   text run apart with the hash of each statement's result, which only the parity check
//   asks (`hashed`, asked through `hashed()`; step 15).
//
// A text that is no sound text (half of a pair of code units, which a page can hold and no
// file can) crosses with U+FFFD in the place of each half, as a browser gives it to Lite's
// worker.
//
// The frames and the worker are one module, which imports no other of the app's: the tests of
// the engine program load it under Node itself, which finds a module only by its whole name.
import type { CancelFlag, WorkerLike } from "$lite/engine/engine";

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
  /** The whole frames that came in the same piece, before the one that cannot be read. */
  before: Frame[] = [];
}

const NOTHING = new Uint8Array(0);

/** Half of a pair of code units with no other half beside it. */
const HALF = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** A text with U+FFFD in the place of each half pair: the text a file can hold. */
export const soundText = (text: string): string => text.replace(HALF, "\uFFFD");

/** A message as JSON, every text of it sound: its values, and the names of its members. */
function written(head: Record<string, unknown>): string {
  return JSON.stringify(head, (_name, value: unknown) => {
    if (typeof value === "string") return soundText(value);
    if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
    const names = Object.keys(value);
    if (names.every((name) => soundText(name) === name)) return value;
    return Object.fromEntries(
      names.map((name) => [soundText(name), (value as Record<string, unknown>)[name]]),
    );
  });
}

/** One frame as its bytes. */
export function framed(head: Record<string, unknown>, body: Uint8Array = NOTHING): Uint8Array {
  const text = new TextEncoder().encode(written(head));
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
  /** What has come and is not yet a whole frame, piece by piece, and how much that is. */
  #pieces: Uint8Array[] = [];
  #held = 0;
  /** How much must have come before there is more to read: 8, the two lengths, or a frame. */
  #needed = 8;

  /** How many bytes have come of a frame that is not yet whole: 0 between two frames. */
  get waiting(): number {
    return this.#held;
  }

  /**
   * The frames that are whole now that `piece` has come, in order. Where one cannot be read,
   * a `FrameError` is thrown that carries the whole frames before it (`before`): they came,
   * and are not lost with the one that broke.
   */
  push(piece: Uint8Array): Frame[] {
    if (piece.length === 0) return [];
    // The piece is the caller's, who may write over it: what is kept is kept apart.
    this.#pieces.push(piece.slice());
    this.#held += piece.length;
    // Nothing is put together before all of a frame has come: a frame that comes in many
    // pieces is copied once, not once for each piece.
    if (this.#held < this.#needed) return [];
    const [only] = this.#pieces;
    const held =
      this.#pieces.length === 1 && only !== undefined ? only : joined(this.#pieces, this.#held);
    const frames: Frame[] = [];
    const broken = (message: string): FrameError => {
      const error = new FrameError(message);
      error.before = frames;
      return error;
    };
    let at = 0;
    this.#needed = 8;
    while (held.length - at >= 8) {
      const lengths = new DataView(held.buffer, held.byteOffset + at, 8);
      const head = lengths.getUint32(0, true);
      const body = lengths.getUint32(4, true);
      if (head > HEAD_MOST) {
        throw broken(
          `a frame's head is said to be ${head} bytes, more than the ${HEAD_MOST} a head may be`,
        );
      }
      if (held.length - at < 8 + head + body) {
        this.#needed = 8 + head + body;
        break;
      }
      let text: string;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(
          held.subarray(at + 8, at + 8 + head),
        );
      } catch {
        throw broken("a frame's head is not text in UTF-8");
      }
      let read: unknown;
      try {
        read = JSON.parse(text);
      } catch {
        read = null;
      }
      if (typeof read !== "object" || read === null || Array.isArray(read)) {
        throw broken("a frame's head is not a JSON object");
      }
      frames.push({
        head: read as Record<string, unknown>,
        // The body's own bytes, in memory of their own: whoever is given them may pass them on.
        body: held.slice(at + 8 + head, at + 8 + head + body),
      });
      at += 8 + head + body;
    }
    const left = held.length - at;
    this.#pieces = left === 0 ? [] : [at === 0 ? held : held.slice(at)];
    this.#held = left;
    return frames;
  }
}

/** Pieces put together, in order: `length` bytes in all. */
function joined(pieces: Uint8Array[], length: number): Uint8Array {
  const whole = new Uint8Array(length);
  let at = 0;
  for (const piece of pieces) {
    whole.set(piece, at);
    at += piece.length;
  }
  return whole;
}

// The worker.

/**
 * How the bytes travel: to the program, and from it. The app's and the tests' differ. What
 * `Carried` relies on, of either:
 *
 * - `send` takes the bytes of each call whole, and the program is given them in the order
 *   of the calls; it does not throw. Bytes for a program that has gone are dropped.
 * - `onbytes` is given every byte the program has written since it started, in order, cut
 *   into pieces anywhere; also what the program wrote before a listener was set, which may
 *   be given at the very moment the listener is set.
 * - `onend` is called once, after the last piece has been given, where the program ends
 *   without having been asked to.
 * - `end` ends the program; nothing is heard after it. It may be called from inside
 *   `onbytes` or `onend`, and is called at most once.
 */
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
  /** The kind of reason, by a short name: `too-large`, `link-out`, `read-only` and the rest. */
  why: string;
  /** The reason, in words. */
  said: string;
}

/**
 * The files of the project's folder the program did not bring into the engine. It is told
 * whenever the list is another than was last told: also an empty one, once nothing is left
 * out any more.
 */
export interface LeftFiles {
  type: "unread";
  files: Left[];
}

/** Which budget stands for a run of the project, told whenever it is another than before. */
export interface Budget {
  type: "budget";
  /**
   * Whose it is: `desktop` (the program's own, a share of the computer's memory), `project`
   * (the project's own `memory`), `browser` (Lite's own, where the program's could not be
   * set); `null` where the project's file cannot be read.
   */
  whose: "desktop" | "project" | "browser" | null;
  /** The budget in megabytes of a million bytes, where it is the program's own. */
  megabytes: number | null;
  /** Why the program's own does not stand, where it does not. */
  said: string;
}

/** What became of the files a run wrote that were to be kept in the project's folder. */
export interface Kept {
  /** The paths written. */
  written: string[];
  /** The files not written, each with the reason; they stay in the engine until the next run. */
  unwritten: Left[];
}

/**
 * What the engine's help has under a name, as data: the record `zeff help <name> --format
 * json` prints (open decision #388), as the engine wrote it; or no record, and the engine's
 * sentence, for a name nothing has.
 */
export type HelpData = { record: unknown; message: null } | { record: null; message: string };

/** How often a flag is looked at while a run or an example is going, in milliseconds. */
export const LOOK_EVERY = 15;

/** What the program is at, before work that may be long: a look at the folder, or a keeping. */
export interface At {
  what: "folder" | "keep";
  /** How many files are being kept; 0 for a look. */
  files: number;
}

/**
 * A flag, the number of the project or example it belongs to, and its value as last sent.
 * `shared` is the memory its message brought, where it brought any; `raised` is whether the
 * flag given to Lite's class for it was raised, which stands until the next run is asked for.
 */
interface Flag {
  of: "run" | "example";
  number: number;
  shared: Int32Array | null;
  raised: boolean;
  sent: number | null;
}

/**
 * A flag given to Lite's class: whether it is raised, and the flag of the project or of the
 * example it was asked for, once the message that opens the one or runs the other is posted.
 */
interface Given {
  raised: boolean;
  flag: Flag | null;
}

/** A run, a filter or an example asked for and not yet answered: the `id` it was asked with, and its flag. */
interface Asked {
  id: unknown;
  flag: Flag | null;
}

const sharedOf = (cancel: unknown): Int32Array | null =>
  typeof SharedArrayBuffer !== "undefined" && cancel instanceof SharedArrayBuffer
    ? new Int32Array(cancel)
    : null;

/** A flag of a project or of an example, with the memory its message brought, where it brought some. */
const flagOf = (of: Flag["of"], number: number, cancel: unknown): Flag => ({
  of,
  number,
  shared: sharedOf(cancel),
  raised: false,
  sent: null,
});

/** The value a flag stands at: 0, or 1 for anything else. */
const valueOf = (flag: Flag): number =>
  flag.raised || (flag.shared !== null && Atomics.load(flag.shared, 0) !== 0) ? 1 : 0;

/** The bytes a `file` message carries, however the page holds them. */
function bytesOf(given: unknown): Uint8Array {
  if (given instanceof Uint8Array) return given;
  if (ArrayBuffer.isView(given)) {
    return new Uint8Array(given.buffer, given.byteOffset, given.byteLength);
  }
  if (given instanceof ArrayBuffer) return new Uint8Array(given);
  throw new TypeError("the bytes of a file are to be given as bytes");
}

/** What marks the `id` of a question the carrier asks for itself, which Lite never hears of. */
const OWN = "zemp-keep-";

/** The same, of a page of the help asked as data. */
const OWN_HELP = "zemp-help-";

/** The same, of a text read into its calls. */
const OWN_CALLS = "zemp-calls-";

/** The same, of a text run with the hash of each statement's result. */
const OWN_HASHED = "zemp-hashed-";

export class Carried implements WorkerLike {
  // Lite's two listeners. Lite's class makes its worker first and sets the listeners after,
  // and a pipe may give what the program has said already at the moment it is made: so a
  // message, or the program's end, that comes while there is no listener is held, and given
  // to the listener when one is set.
  #onmessage: ((event: { data: unknown }) => void) | null = null;
  #onerror: ((event: { message?: string }) => void) | null = null;
  #unheard: Record<string, unknown>[] = [];
  #untold: string | null = null;

  get onmessage(): ((event: { data: unknown }) => void) | null {
    return this.#onmessage;
  }
  set onmessage(listener: ((event: { data: unknown }) => void) | null) {
    this.#onmessage = listener;
    if (listener === null) return;
    for (const said of this.#unheard.splice(0)) this.#unfailing(() => listener({ data: said }));
  }

  get onerror(): ((event: { message?: string }) => void) | null {
    return this.#onerror;
  }
  set onerror(listener: ((event: { message?: string }) => void) | null) {
    this.#onerror = listener;
    if (listener === null || this.#untold === null) return;
    const message = this.#untold;
    this.#untold = null;
    listener({ message });
  }

  /** Hears which files of the folder the program did not bring into the engine. */
  onleft: ((left: LeftFiles) => void) | null = null;
  /** Hears which budget stands for a run. */
  onbudget: ((budget: Budget) => void) | null = null;
  /** Hears what the program is at before work that may be long, and `null` once that is over. */
  onat: ((at: At | null) => void) | null = null;
  /** Hears whether the project's files have changed since the last run that was not made aside. */
  onchanged: ((changed: boolean) => void) | null = null;
  /** Hears, once, that the program has ended of itself, or cannot be read on: how, in words. */
  ongone: ((said: string) => void) | null = null;

  readonly #pipe: Pipe;
  readonly #frames = new Frames();
  readonly #every: number;
  #ended = false;
  /** How many projects have been opened, and how many examples asked for. */
  #projects = 0;
  #exampled = 0;
  /** The flag of the project last opened: a run belongs to the project opened before it. */
  #project: Flag | null = null;
  /** The flags given to Lite's class whose `open` or `example` has not been posted yet. */
  #waiting: Given[] = [];
  /** Whether the program last said what it is at, and has said nothing since. */
  #at = false;
  /** The runs, the filters of rows and the examples asked for and not yet answered. */
  #runs: Asked[] = [];
  #filters: Asked[] = [];
  #examples: Asked[] = [];
  #looking: ReturnType<typeof setInterval> | null = null;
  /** The keepings asked for and not yet answered, by their `id`. */
  #keepings = 0;
  readonly #keeping = new Map<
    string,
    { resolve: (kept: Kept) => void; reject: (error: Error) => void }
  >();
  /** The pages of the help asked as data and not yet answered, by their `id`. */
  #helpings = 0;
  readonly #helping = new Map<
    string,
    { resolve: (found: HelpData) => void; reject: (error: Error) => void }
  >();

  /** The texts asked to be read into their calls and not yet answered, by their `id`. */
  #readings = 0;
  readonly #reading = new Map<
    string,
    { resolve: (read: unknown) => void; reject: (error: Error) => void }
  >();

  /** The texts asked to be run with their hashes and not yet answered, by their `id`. */
  #hashings = 0;
  readonly #hashing = new Map<
    string,
    { resolve: (ran: unknown) => void; reject: (error: Error) => void }
  >();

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
    // Everything is made ready first, and noted only once it is a frame: a message that
    // cannot be put into one leaves the carrier as it was. (A pipe's `send` does not throw.)
    let body: Uint8Array | undefined;
    let flag: Flag | null = null;
    if (said.type === "file") {
      body = bytesOf(said.bytes);
      said.bytes = true;
    }
    if (said.type === "supply") {
      // A file of the engine's build, which Lite's worker takes as empty where none is given.
      body = bytesOf(said.bytes ?? new Uint8Array(0));
      said.bytes = true;
    }
    if (said.type === "open") {
      // A project has a flag whether or not Lite's class brought memory for one.
      flag = flagOf("run", this.#projects + 1, said.cancel);
      delete said.cancel;
      said.flag = this.#projects + 1;
    }
    if (said.type === "example") {
      flag = flagOf("example", this.#exampled + 1, said.cancel);
      delete said.cancel;
      said.flag = this.#exampled + 1;
    }
    // The flag as it stands now, before the run: the page clears it before it asks.
    if (said.type === "run") flag = this.#project;
    const frame = framed(said, body);
    // What the carrier was asked to cancel was the run before this one.
    if (said.type === "run" && flag !== null) flag.raised = false;
    if (said.type === "open") {
      this.#projects += 1;
      this.#project = flag;
      // The class asks for a project's flag and posts its `open` in one breath: the flag
      // last given is this project's.
      this.#take(this.#waiting.pop(), flag);
    } else if (said.type === "example") {
      this.#exampled += 1;
      // An example's flag may have waited, and is the oldest of those given.
      this.#take(this.#waiting.shift(), flag);
      this.#tell(flag);
      this.#examples.push({ id: said.id, flag });
    } else if (said.type === "run") {
      this.#tell(flag);
      this.#runs.push({ id: said.id, flag });
    } else if (said.type === "filter") {
      // A filter is stopped by the flag a run is stopped by (Zemp Lite 0.5), as it stands.
      this.#tell(this.#project);
      this.#filters.push({ id: said.id, flag: this.#project });
    }
    this.#pipe.send(frame);
    this.#look();
  }

  /**
   * Keep in the project's folder files that a run wrote, by their paths as the run's outcome
   * names them: each is written from the engine's memory, whole or not at all. A run by
   * itself writes nothing into the folder.
   */
  keep(paths: string[]): Promise<Kept> {
    if (this.#ended) return Promise.reject(new Error("the engine program has ended"));
    const id = `${OWN}${this.#keepings + 1}`;
    const frame = framed({ type: "keep", paths, id });
    this.#keepings += 1;
    return new Promise<Kept>((resolve, reject) => {
      this.#keeping.set(id, { resolve, reject });
      this.#pipe.send(frame);
    });
  }

  /**
   * What the engine's help has under `name`, as data: a function's page in its parts, with
   * each argument's name, type, default and text, or a page of another kind. It needs no
   * project, and the engine's own functions are asked, not a project's.
   */
  helpData(name: string): Promise<HelpData> {
    if (this.#ended) return Promise.reject(new Error("the engine program has ended"));
    const id = `${OWN_HELP}${this.#helpings + 1}`;
    const frame = framed({ type: "helpData", name, id });
    this.#helpings += 1;
    return new Promise<HelpData>((resolve, reject) => {
      this.#helping.set(id, { resolve, reject });
      this.#pipe.send(frame);
    });
  }

  /**
   * A text of Zeff read into its calls by the engine's own parser: the program's message as
   * it gave it, which `src/boxes/calls.ts` reads and holds to the text. It needs no project
   * and runs nothing. With `ask`, the place of a question mark typed inside a call, the text
   * is read without the mark, and the message says what was taken out (`src/boxes/asked.ts`).
   */
  calls(text: string, ask?: number): Promise<unknown> {
    if (this.#ended) return Promise.reject(new Error("the engine program has ended"));
    const id = `${OWN_CALLS}${this.#readings + 1}`;
    const frame = framed(
      ask === undefined ? { type: "calls", text, id } : { type: "calls", text, ask, id },
    );
    this.#readings += 1;
    return new Promise<unknown>((resolve, reject) => {
      this.#reading.set(id, { resolve, reject });
      this.#pipe.send(frame);
    });
  }

  /**
   * The text of a script run apart, on a copy of the project in memory, with the hash of
   * each statement's result: the program's message as it gave it, which
   * `src/boxes/parity.ts` reads. Nothing of the window's last run is touched, and nothing is
   * written. Asked by the parity check alone (step 15); a project must be open.
   */
  hashed(script: string, text: string): Promise<unknown> {
    if (this.#ended) return Promise.reject(new Error("the engine program has ended"));
    const id = `${OWN_HASHED}${this.#hashings + 1}`;
    const frame = framed({ type: "hashed", script, text, id });
    this.#hashings += 1;
    return new Promise<unknown>((resolve, reject) => {
      this.#hashing.set(id, { resolve, reject });
      this.#pipe.send(frame);
    });
  }

  /**
   * A cancel flag for Lite's engine class, which asks for one for each project it opens and
   * for each example it runs, just before it posts the message that opens the one or runs
   * the other (`Given.flag` of `$lite/engine/engine`). Raised, it asks the run of that
   * project, or that example, to end before its next step: the engine answers with its own
   * message, and the project stays as it is. It lies in no shared memory: its value crosses
   * as a frame. (The class asks an example again under the flag it has only after it has
   * fetched a file of the engine's build, which it never does here: the engine in the
   * program is whole.)
   */
  flag(): CancelFlag {
    const given: Given = { raised: false, flag: null };
    this.#waiting.push(given);
    const set = (raised: boolean): void => {
      given.raised = raised;
      const flag = given.flag;
      if (this.#ended || flag === null) return;
      flag.raised = raised;
      // Told at once while what it stops is going; else with the next, before it.
      if (this.#going.some((asked) => asked.flag === flag)) this.#tell(flag);
    };
    return { raise: () => set(true), lower: () => set(false), shared: null };
  }

  /** A flag given to Lite's class is that of the project now opened, or of the example now asked for. */
  #take(given: Given | undefined, flag: Flag | null): void {
    if (given === undefined || flag === null) return;
    given.flag = flag;
    flag.raised = given.raised;
  }

  terminate(): void {
    if (this.#ended) return;
    this.#ended = true;
    this.#still();
    this.#pipe.onbytes = null;
    this.#pipe.onend = null;
    // What was held for a listener that never came is let go: an ended worker says no more.
    this.#unheard = [];
    this.#untold = null;
    if (this.#at) {
      this.#at = false;
      this.#unfailing(() => this.onat?.(null));
    }
    try {
      this.#pipe.end();
    } finally {
      this.#unkept("the engine program was ended");
    }
  }

  /** All that is going and can be stopped by a flag. */
  get #going(): Asked[] {
    return [...this.#runs, ...this.#filters, ...this.#examples];
  }

  /** Send a flag's value, where it is not the value last sent. */
  #tell(flag: Flag | null): void {
    if (flag === null) return;
    const value = valueOf(flag);
    if (flag.sent === value) return;
    this.#pipe.send(framed({ type: "flag", of: flag.of, number: flag.number, value }));
    flag.sent = value;
  }

  /** Look at the flags from time to time while a run, a filter or an example is going. */
  #look(): void {
    // Only memory that a message brought needs looking at: a flag given to Lite's class is
    // told the moment it is raised.
    const going = this.#going.some((asked) => asked.flag !== null && asked.flag.shared !== null);
    if (!going) {
      this.#still();
      return;
    }
    if (this.#looking !== null) return;
    this.#looking = setInterval(() => {
      for (const asked of this.#going) this.#tell(asked.flag);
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
    let frames: Frame[];
    let broken: string | null = null;
    try {
      frames = this.#frames.push(bytes);
    } catch (error) {
      // The whole frames that came before the one that cannot be read are given first.
      frames = error instanceof FrameError ? error.before : [];
      broken = error instanceof FrameError ? error.message : String(error);
    }
    for (const frame of frames) {
      if (this.#ended) return;
      this.#unfailing(() => this.#given(frame));
    }
    if (broken !== null && !this.#ended) this.#fail(broken);
  }

  /**
   * Whoever hears a message may fail at it. That is theirs, and is told as a failure nobody
   * caught; the messages that follow are given all the same.
   */
  #unfailing(give: () => void): void {
    try {
      give();
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
  }

  /** Give a message to Lite's listener, or hold it until there is one. */
  #hears(said: Record<string, unknown>): void {
    if (this.#onmessage === null) this.#unheard.push(said);
    else this.#onmessage({ data: said });
  }

  /** Give one message of the program to whoever hears it. */
  #given(frame: Frame): void {
    const said = frame.head;
    if (said.type === "at") {
      this.#at = true;
      const what = said.what === "keep" ? "keep" : "folder";
      this.onat?.({ what, files: typeof said.files === "number" ? said.files : 0 });
      return;
    }
    // Whatever the program says next, the work it named is over.
    if (this.#at) {
      this.#at = false;
      this.onat?.(null);
    }
    if (said.type === "unread") {
      this.onleft?.(said as unknown as LeftFiles);
      return;
    }
    if (said.type === "budget") {
      this.onbudget?.(said as unknown as Budget);
      return;
    }
    if (said.type === "changed") {
      this.onchanged?.(said.changed === true);
      return;
    }
    if (typeof said.id === "string" && said.id.startsWith(OWN)) {
      const asked = this.#keeping.get(said.id);
      this.#keeping.delete(said.id);
      if (said.type === "kept") {
        asked?.resolve({
          written: said.written as string[],
          unwritten: said.unwritten as Left[],
        });
      } else {
        asked?.reject(new Error(typeof said.message === "string" ? said.message : "not kept"));
      }
      return;
    }
    if (typeof said.id === "string" && said.id.startsWith(OWN_HELP)) {
      const asked = this.#helping.get(said.id);
      this.#helping.delete(said.id);
      if (said.type !== "helpData") {
        asked?.reject(new Error(typeof said.message === "string" ? said.message : "not answered"));
      } else if (said.record === null || said.record === undefined) {
        asked?.resolve({ record: null, message: String(said.message) });
      } else asked?.resolve({ record: said.record, message: null });
      return;
    }
    if (typeof said.id === "string" && said.id.startsWith(OWN_CALLS)) {
      const asked = this.#reading.get(said.id);
      this.#reading.delete(said.id);
      if (said.type !== "calls") {
        asked?.reject(new Error(typeof said.message === "string" ? said.message : "not answered"));
      } else asked?.resolve(said);
      return;
    }
    if (typeof said.id === "string" && said.id.startsWith(OWN_HASHED)) {
      const asked = this.#hashing.get(said.id);
      this.#hashing.delete(said.id);
      if (said.type !== "hashed") {
        asked?.reject(new Error(typeof said.message === "string" ? said.message : "not answered"));
      } else asked?.resolve(said);
      return;
    }
    if (said.bytes === true) said.bytes = frame.body;
    this.#answered(said);
    this.#hears(said);
  }

  /**
   * A run, a filter or an example has its answer: its outcome, or the program's refusal of it, which
   * carries its `id`. Asked without an `id`, it is known by its outcome alone; one that was
   * refused is then looked at until the worker is ended (Lite's class gives every message
   * an `id`).
   */
  #answered(said: Record<string, unknown>): void {
    const outcome = ["done", "filter", "exampleDone"].includes(String(said.type));
    if (!outcome && (said.type !== "error" || said.id === undefined)) return;
    for (const [asked, kind] of [
      [this.#runs, "done"],
      [this.#filters, "filter"],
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

  /** Nothing the carrier asked for itself will be answered any more. */
  #unkept(why: string): void {
    const waiting = [
      ...this.#keeping.values(),
      ...this.#helping.values(),
      ...this.#reading.values(),
      ...this.#hashing.values(),
    ];
    this.#keeping.clear();
    this.#helping.clear();
    this.#reading.clear();
    this.#hashing.clear();
    for (const one of waiting) one.reject(new Error(why));
  }

  /** The program is no worker any more: Lite is told as a worker's failure is told. */
  #fail(message: string): void {
    this.#ended = true;
    this.#still();
    this.#pipe.onbytes = null;
    this.#pipe.onend = null;
    try {
      this.#pipe.end();
    } finally {
      this.#unkept(message);
      if (this.#at) {
        this.#at = false;
        this.#unfailing(() => this.onat?.(null));
      }
      this.#unfailing(() => this.ongone?.(message));
      if (this.#onerror === null) this.#untold = message;
      else this.#onerror({ message });
    }
  }
}
