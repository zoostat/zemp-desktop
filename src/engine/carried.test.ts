// The page's carrier of the engine program's messages (release 0.1, step 5a), over a pipe
// that is none: what is sent is kept, and what is heard is put in by the test.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Carried,
  Frames,
  framed,
  LOOK_EVERY,
  type Budget,
  type Frame,
  type LeftFiles,
  type Pipe,
} from "./carried";

/** A pipe to nothing: the frames sent through it, read back; and whether it was ended. */
class Kept implements Pipe {
  onbytes: ((bytes: Uint8Array) => void) | null = null;
  onend: ((said: string) => void) | null = null;
  ended = 0;
  readonly sent: Frame[] = [];
  readonly #frames = new Frames();

  send(bytes: Uint8Array): void {
    this.sent.push(...this.#frames.push(bytes));
  }
  end(): void {
    this.ended += 1;
  }
  /** The program says something. */
  says(head: Record<string, unknown>, body?: Uint8Array): void {
    this.onbytes?.(framed(head, body));
  }
  /** The heads sent since they were last taken. */
  heads(): Record<string, unknown>[] {
    return this.sent.splice(0).map((frame) => frame.head);
  }
}

function carried() {
  const pipe = new Kept();
  const worker = new Carried(pipe);
  const heard: Record<string, unknown>[] = [];
  const left: LeftFiles[] = [];
  const budgets: Budget[] = [];
  const failed: string[] = [];
  worker.onmessage = (event) => heard.push(event.data as Record<string, unknown>);
  worker.onleft = (files) => left.push(files);
  worker.onbudget = (budget) => budgets.push(budget);
  worker.onerror = (event) => failed.push(event.message ?? "");
  return { pipe, worker, heard, left, budgets, failed };
}

const flag = (): { shared: SharedArrayBuffer; view: Int32Array } => {
  const shared = new SharedArrayBuffer(4);
  return { shared, view: new Int32Array(shared) };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a message crosses as a frame", () => {
  it("as it is, where it holds no bytes and no flag", () => {
    const { pipe, worker, heard } = carried();
    worker.postMessage({ type: "check", id: 7, script: "scripts/main.zeff", text: "print(1)\n" });
    expect(pipe.sent.map((frame) => [frame.head, frame.body.length])).toEqual([
      [{ type: "check", id: 7, script: "scripts/main.zeff", text: "print(1)\n" }, 0],
    ]);
    pipe.says({ type: "checked", id: 7, exit_code: 0, said: "", bytes: null });
    expect(heard).toEqual([{ type: "checked", id: 7, exit_code: 0, said: "", bytes: null }]);
  });

  it("a file's bytes go as the frame's body, and bytes come back as bytes", () => {
    const { pipe, worker, heard } = carried();
    const bytes = Uint8Array.of(0, 255, 10, 13);
    worker.postMessage({ type: "file", id: 1, path: "data/pay.csv", bytes });
    expect(pipe.sent[0]?.head).toEqual({ type: "file", id: 1, path: "data/pay.csv", bytes: true });
    expect(pipe.sent[0]?.body).toEqual(bytes);
    // What the page gave is not changed by the sending.
    expect(bytes).toEqual(Uint8Array.of(0, 255, 10, 13));
    pipe.says({ type: "read", id: 2, path: "data/pay.csv", bytes: true }, Uint8Array.of(9, 8, 7));
    pipe.says({ type: "read", id: 3, path: "none", bytes: null });
    pipe.says({ type: "frame", id: 4, bytes: true }, new Uint8Array(0));
    expect(heard).toEqual([
      { type: "read", id: 2, path: "data/pay.csv", bytes: Uint8Array.of(9, 8, 7) },
      { type: "read", id: 3, path: "none", bytes: null },
      { type: "frame", id: 4, bytes: new Uint8Array(0) },
    ]);
  });

  it("messages that come in one piece of bytes, or in many, are each heard once and in order", () => {
    const { pipe, heard } = carried();
    const three = [1, 2, 3].map((id) => framed({ type: "codes", id }, new Uint8Array(id)));
    const all = new Uint8Array(three.reduce((sum, one) => sum + one.length, 0));
    let at = 0;
    for (const one of three) {
      all.set(one, at);
      at += one.length;
    }
    pipe.onbytes?.(all);
    for (const byte of all) pipe.onbytes?.(Uint8Array.of(byte));
    expect(heard.map((one) => one.id)).toEqual([1, 2, 3, 1, 2, 3]);
  });

  it("what the program says of its own goes to its own listeners, and not to Lite", () => {
    const { pipe, heard, left, budgets } = carried();
    const unread = {
      type: "unread",
      files: [{ path: "data/big.csv", why: "too-large", said: "it is 9.0 GB" }],
    };
    const budget = { type: "budget", whose: "desktop", megabytes: 6442, said: "" };
    pipe.says(unread);
    pipe.says(budget);
    pipe.says({ type: "unread", files: [] });
    expect(left).toEqual([unread, { type: "unread", files: [] }]);
    expect(budgets).toEqual([budget]);
    expect(heard).toEqual([]);
  });

  it("the bytes of a file cross however the page holds them, and what is no bytes is refused", () => {
    const { pipe, worker } = carried();
    const under = Uint8Array.of(9, 1, 2, 3, 4, 9);
    for (const bytes of [
      under.subarray(1, 5),
      new DataView(under.buffer, 1, 4),
      under.slice(1, 5).buffer,
    ]) {
      worker.postMessage({ type: "file", id: 1, path: "a", bytes });
      expect([...(pipe.sent.pop() as Frame).body]).toEqual([1, 2, 3, 4]);
    }
    const words = new Uint16Array([0x0201, 0x0403]);
    worker.postMessage({ type: "file", id: 1, path: "a", bytes: words });
    expect([...(pipe.sent.pop() as Frame).body]).toEqual([1, 2, 3, 4]);
    for (const bytes of [undefined, null, "text", [1, 2, 3], { length: 3 }]) {
      expect(() => worker.postMessage({ type: "file", id: 1, path: "a", bytes })).toThrow(
        "the bytes of a file are to be given as bytes",
      );
    }
    expect(pipe.sent).toEqual([]);
  });

  it("a text that is no sound text crosses as a browser gives it to a worker", () => {
    const { pipe, worker } = carried();
    worker.postMessage({ type: "run", id: 1, script: "s", text: 'print("a\uD83Db")\n' });
    expect(pipe.sent[0]?.head.text).toBe('print("a\uFFFDb")\n');
  });

  it("a message that cannot be made a frame is refused, and leaves the carrier as it was", () => {
    const { pipe, worker } = carried();
    const round: Record<string, unknown> = { type: "open", id: 1, name: "wages" };
    round.itself = round;
    expect(() => worker.postMessage(round)).toThrow(TypeError);
    expect(() =>
      worker.postMessage({ type: "example", id: 2, text: "t", limit: 10n, cancel: flag().shared }),
    ).toThrow(TypeError);
    expect(() => worker.postMessage({ type: "run", id: 3, script: "s", text: 1n })).toThrow(
      TypeError,
    );
    expect(pipe.sent).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
    // The project and the example that follow are the first.
    worker.postMessage({ type: "open", id: 4, name: "wages", cancel: flag().shared });
    worker.postMessage({ type: "example", id: 5, text: "t", cancel: flag().shared });
    expect(pipe.heads().map((head) => [head.type, head.flag ?? head.number])).toEqual([
      ["open", 1],
      ["flag", 1],
      ["example", 1],
    ]);
  });

  it("whoever hears a message and fails at it loses none of the messages that follow", () => {
    const { pipe, worker } = carried();
    const failures: unknown[] = [];
    vi.stubGlobal("queueMicrotask", (later: () => void) => {
      try {
        later();
      } catch (error) {
        failures.push(error);
      }
    });
    try {
      const heard: unknown[] = [];
      worker.onmessage = (event) => {
        const said = event.data as { id: number };
        if (said.id === 2) throw new Error("the listener failed at the second");
        heard.push(said.id);
      };
      const three = [1, 2, 3].map((id) => framed({ type: "codes", id }));
      const all = new Uint8Array(three.reduce((sum, one) => sum + one.length, 0));
      let at = 0;
      for (const one of three) {
        all.set(one, at);
        at += one.length;
      }
      // The three come in one piece of bytes: the third is heard though the second failed.
      pipe.onbytes?.(all);
      expect(heard).toEqual([1, 3]);
      // And the failure is not swallowed: it is thrown where nobody catches it.
      expect(failures.map((error) => (error as Error).message)).toEqual([
        "the listener failed at the second",
      ]);
      pipe.says({ type: "codes", id: 4 });
      expect(heard).toEqual([1, 3, 4]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("what the program is at, before work that may be long", () => {
  it("is told to its own listener and not to Lite, and is over when the program says anything else", () => {
    const { pipe, worker, heard, left } = carried();
    const at: unknown[] = [];
    worker.onat = (now) => at.push(now);
    pipe.says({ type: "at", what: "folder", files: 0 });
    expect(at).toEqual([{ what: "folder", files: 0 }]);
    pipe.says({ type: "unread", files: [] });
    expect(at).toEqual([{ what: "folder", files: 0 }, null]);
    expect(left).toEqual([{ type: "unread", files: [] }]);
    // What follows says nothing more of it.
    pipe.says({ type: "opened", id: 1, name: "wages" });
    expect(at.length).toBe(2);
    pipe.says({ type: "at", what: "keep", files: 3 });
    pipe.says({ type: "kept", id: "zemp-keep-9", written: [], unwritten: [] });
    expect(at.slice(2)).toEqual([{ what: "keep", files: 3 }, null]);
    expect(heard).toEqual([{ type: "opened", id: 1, name: "wages" }]);
  });

  it("is over when the worker is ended, and when the program ends of itself", () => {
    const first = carried();
    const at: unknown[] = [];
    first.worker.onat = (now) => at.push(now);
    first.pipe.says({ type: "at", what: "folder", files: 0 });
    first.worker.terminate();
    expect(at).toEqual([{ what: "folder", files: 0 }, null]);

    const second = carried();
    const gone: string[] = [];
    second.worker.onat = (now) => at.push(now);
    second.worker.ongone = (said) => gone.push(said);
    second.pipe.says({ type: "at", what: "keep", files: 1 });
    second.pipe.onend?.("killed by signal 9");
    expect(at.slice(2)).toEqual([{ what: "keep", files: 1 }, null]);
    // That the program has gone is told once, in the words Lite is told.
    expect(gone).toEqual(["the engine program ended: killed by signal 9"]);
    expect(second.failed).toEqual(["the engine program ended: killed by signal 9"]);
    // A worker that was ended by its window has not gone of itself.
    expect(first.pipe.ended).toBe(1);
  });
});

describe("what the program says before anyone listens", () => {
  /** A pipe that gives what the program has said already at the moment a listener is set. */
  class Early extends Kept {
    #hears: ((bytes: Uint8Array) => void) | null = null;
    readonly #said: Uint8Array;
    constructor(said: Uint8Array) {
      super();
      this.#said = said;
      Object.defineProperty(this, "onbytes", {
        get: (): ((bytes: Uint8Array) => void) | null => this.#hears,
        set: (hears: ((bytes: Uint8Array) => void) | null) => {
          this.#hears = hears;
          hears?.(this.#said);
        },
      });
    }
  }

  it("is held for the listener Lite sets after it has made its worker, in order", () => {
    const early = [framed({ type: "ready", version: "0.11.0" }), framed({ type: "codes", id: 1 })];
    const all = new Uint8Array(early.reduce((sum, one) => sum + one.length, 0));
    all.set(early[0] ?? new Uint8Array(0), 0);
    all.set(early[1] ?? new Uint8Array(0), early[0]?.length ?? 0);
    const pipe = new Early(all);
    const worker = new Carried(pipe);
    const heard: unknown[] = [];
    worker.onmessage = (event) => heard.push((event.data as { type: string }).type);
    expect(heard).toEqual(["ready", "codes"]);
    // Given once: a listener set anew hears only what comes after.
    worker.onmessage = (event) => heard.push((event.data as { type: string }).type);
    pipe.says({ type: "pass", id: 2 });
    expect(heard).toEqual(["ready", "codes", "pass"]);
  });

  it("the program's end before anyone listens is told to the listener when it is set, once", () => {
    const pipe = new Kept();
    const worker = new Carried(pipe);
    pipe.onend?.("zemp-engine: no such folder");
    const failed: string[] = [];
    worker.onerror = (event) => failed.push(event.message ?? "");
    worker.onerror = (event) => failed.push(event.message ?? "");
    expect(failed).toEqual(["the engine program ended: zemp-engine: no such folder"]);
  });

  it("a worker that is ended lets go of what it held for a listener", () => {
    const pipe = new Kept();
    const worker = new Carried(pipe);
    pipe.says({ type: "ready", version: "0.11.0" });
    worker.terminate();
    const heard: unknown[] = [];
    worker.onmessage = (event) => heard.push(event.data);
    expect(heard).toEqual([]);
  });
});

describe("what comes in one piece of bytes", () => {
  const together = (frames: Uint8Array[]): Uint8Array => {
    const all = new Uint8Array(frames.reduce((sum, one) => sum + one.length, 0));
    let at = 0;
    for (const one of frames) {
      all.set(one, at);
      at += one.length;
    }
    return all;
  };

  it("the whole messages before bytes that are no frame are heard, and then the failure", () => {
    const { pipe, heard, failed } = carried();
    pipe.onbytes?.(
      together([
        framed({ type: "codes", id: 1 }),
        framed({ type: "pass", id: 2 }),
        Uint8Array.of(2, 0, 0, 0, 0, 0, 0, 0, 0x5b, 0x5d),
        framed({ type: "codes", id: 3 }),
      ]),
    );
    expect(heard.map((said) => said.id)).toEqual([1, 2]);
    expect(failed).toEqual(["a frame's head is not a JSON object"]);
    expect(pipe.ended).toBe(1);
  });

  it("a listener that ends the worker hears nothing of what follows in the piece", () => {
    const { pipe, worker, failed } = carried();
    const heard: unknown[] = [];
    worker.onmessage = (event) => {
      heard.push((event.data as { id: number }).id);
      worker.terminate();
    };
    pipe.onbytes?.(together([1, 2, 3].map((id) => framed({ type: "codes", id }))));
    expect(heard).toEqual([1]);
    expect(pipe.ended).toBe(1);
    expect(failed).toEqual([]);
  });
});

describe("the files a run wrote are kept when the page asks", () => {
  it("by a question of the carrier's own, of which Lite hears nothing", async () => {
    const { pipe, worker, heard } = carried();
    const first = worker.keep(["output/a.svg", "output/b.svg"]);
    const second = worker.keep([]);
    expect(pipe.heads()).toEqual([
      { type: "keep", paths: ["output/a.svg", "output/b.svg"], id: "zemp-keep-1" },
      { type: "keep", paths: [], id: "zemp-keep-2" },
    ]);
    const unwritten = [
      { path: "output/b.svg", why: "read-only", said: "the file that is there may not be written" },
    ];
    // Answered in the other order, each has its own answer.
    pipe.says({ type: "kept", id: "zemp-keep-2", written: [], unwritten: [] });
    pipe.says({ type: "kept", id: "zemp-keep-1", written: ["output/a.svg"], unwritten });
    expect(await second).toEqual({ written: [], unwritten: [] });
    expect(await first).toEqual({ written: ["output/a.svg"], unwritten });
    expect(heard).toEqual([]);
  });

  it("a page of the help is asked as data by a question of the carrier's own", async () => {
    const { pipe, worker, heard, failed } = carried();
    const reg = worker.helpData("reg");
    const none = worker.helpData("no_such");
    const refused = worker.helpData("reg");
    expect(pipe.heads()).toEqual([
      { type: "helpData", name: "reg", id: "zemp-help-1" },
      { type: "helpData", name: "no_such", id: "zemp-help-2" },
      { type: "helpData", name: "reg", id: "zemp-help-3" },
    ]);
    const record = { type: "help", format: 1, name: "reg", kind: "function", page: {} };
    pipe.says({
      type: "helpData",
      id: "zemp-help-2",
      record: null,
      message: "no function or package is called `no_such`",
    });
    pipe.says({ type: "helpData", id: "zemp-help-1", record });
    // A program that does not know the question says so, and the asking fails in its words.
    pipe.says({ type: "error", id: "zemp-help-3", message: "unknown message" });
    expect(await reg).toEqual({ record, message: null });
    expect(await none).toEqual({
      record: null,
      message: "no function or package is called `no_such`",
    });
    await expect(refused).rejects.toThrow("unknown message");
    // Lite hears of none of it, and a page asked of a program that has ended is not waited for.
    expect(heard).toEqual([]);
    expect(failed).toEqual([]);
    const waiting = worker.helpData("glm");
    worker.terminate();
    await expect(waiting).rejects.toThrow("the engine program was ended");
    await expect(worker.helpData("glm")).rejects.toThrow("the engine program has ended");
  });

  it("a text is asked to be read into its calls by a question of the carrier's own", async () => {
    const { pipe, worker, heard, failed } = carried();
    const one = worker.calls("staff.head(3)\n");
    const refused = worker.calls("");
    // With the place of a question mark typed inside a call.
    const asked = worker.calls("staff.head(?)\n", 11);
    expect(pipe.heads()).toEqual([
      { type: "calls", text: "staff.head(3)\n", id: "zemp-calls-1" },
      { type: "calls", text: "", id: "zemp-calls-2" },
      { type: "calls", text: "staff.head(?)\n", ask: 11, id: "zemp-calls-3" },
    ]);
    const mended = { type: "calls", id: "zemp-calls-3", asked: { found: false } };
    pipe.says(mended);
    expect(await asked).toEqual(mended);
    // The answers come in another order than the askings, and each finds its own.
    pipe.says({ type: "error", id: "zemp-calls-2", message: "unknown message" });
    const said = { type: "calls", id: "zemp-calls-1", statements: [], calls: [], faults: 0 };
    pipe.says(said);
    expect(await one).toEqual(said);
    await expect(refused).rejects.toThrow("unknown message");
    // Lite hears of none of it, and a reading asked of a program that has ended is not waited for.
    expect(heard).toEqual([]);
    expect(failed).toEqual([]);
    const waiting = worker.calls("print(1)\n");
    worker.terminate();
    await expect(waiting).rejects.toThrow("the engine program was ended");
    await expect(worker.calls("print(1)\n")).rejects.toThrow("the engine program has ended");
  });

  it("a text is asked to be run with its hashes by a question of the carrier's own", async () => {
    const { pipe, worker, heard, failed } = carried();
    const one = worker.hashed("scripts/main.zeff", "print(1)\n");
    const refused = worker.hashed("scripts/main.zeff", "print(2)\n");
    expect(pipe.heads()).toEqual([
      { type: "hashed", script: "scripts/main.zeff", text: "print(1)\n", id: "zemp-hashed-1" },
      { type: "hashed", script: "scripts/main.zeff", text: "print(2)\n", id: "zemp-hashed-2" },
    ]);
    // The answers come in another order than the askings, and each finds its own.
    pipe.says({
      type: "error",
      id: "zemp-hashed-2",
      message: "a text was to be run with its hashes before a project was opened",
    });
    const said = {
      type: "hashed",
      id: "zemp-hashed-1",
      script: "scripts/main.zeff",
      exitCode: 0,
      stdout: "1\n",
      stderr: "",
      statements: [{ line: 1, stdout: "1\n", stderr: "", hash: "a".repeat(64) }],
    };
    pipe.says(said);
    expect(await one).toEqual(said);
    await expect(refused).rejects.toThrow("before a project was opened");
    // Lite hears of none of it, and a run asked of a program that has ended is not waited for.
    expect(heard).toEqual([]);
    expect(failed).toEqual([]);
    const waiting = worker.hashed("scripts/main.zeff", "print(3)\n");
    worker.terminate();
    await expect(waiting).rejects.toThrow("the engine program was ended");
    await expect(worker.hashed("scripts/main.zeff", "print(3)\n")).rejects.toThrow(
      "the engine program has ended",
    );
  });

  it("a refusal of the program is the keeping's failure, in the program's words", async () => {
    const { pipe, worker, heard, failed } = carried();
    const asked = worker.keep(["output/a.svg"]);
    pipe.says({
      type: "error",
      id: "zemp-keep-1",
      message: "files were to be kept, and the program was started on no folder",
    });
    await expect(asked).rejects.toThrow(
      "files were to be kept, and the program was started on no folder",
    );
    expect(heard).toEqual([]);
    expect(failed).toEqual([]);
  });

  it("what was asked and not answered fails when the program ends, or is ended", async () => {
    const one = carried();
    const waiting = one.worker.keep(["output/a.svg"]);
    one.pipe.onend?.("zemp-engine: the answers could not be written, and the program ends");
    await expect(waiting).rejects.toThrow(
      "the engine program ended: zemp-engine: the answers could not be written, and the program ends",
    );
    await expect(one.worker.keep(["output/a.svg"])).rejects.toThrow("the engine program has ended");
    const other = carried();
    const also = other.worker.keep(["output/a.svg"]);
    other.worker.terminate();
    await expect(also).rejects.toThrow("the engine program was ended");
    expect(other.failed).toEqual([]);
    other.pipe.heads();
    await expect(other.worker.keep(["output/a.svg"])).rejects.toThrow(
      "the engine program has ended",
    );
    expect(other.pipe.heads()).toEqual([]);
  });
});

describe("the cancel flag crosses as its value, with the number of what it belongs to", () => {
  it("is sent before a run, and again only when it has changed", () => {
    const { pipe, worker } = carried();
    const { shared, view } = flag();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: shared });
    // The shared memory itself does not cross; the number of its flag does, in the message
    // that opens the project. No value is sent before a run.
    expect(pipe.heads()).toEqual([{ type: "open", id: 1, name: "wages", flag: 1 }]);
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "run", number: 1, value: 0 },
      { type: "run", id: 2, script: "s", text: "t" },
    ]);
    // While the run goes, the flag is looked at, and nothing is sent while it stands.
    vi.advanceTimersByTime(LOOK_EVERY * 10);
    expect(pipe.heads()).toEqual([]);
    Atomics.store(view, 0, 1);
    vi.advanceTimersByTime(LOOK_EVERY);
    expect(pipe.heads()).toEqual([{ type: "flag", of: "run", number: 1, value: 1 }]);
    vi.advanceTimersByTime(LOOK_EVERY * 10);
    expect(pipe.heads()).toEqual([]);
    // The run has its outcome: the flag is looked at no more.
    pipe.says({ type: "done", id: 2, exit_code: 1 });
    Atomics.store(view, 0, 0);
    vi.advanceTimersByTime(LOOK_EVERY * 10);
    expect(pipe.heads()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
    // The next run is told of the flag as it stands then; one after it of nothing new.
    worker.postMessage({ type: "run", id: 3, script: "s", text: "t" });
    pipe.says({ type: "done", id: 3, exit_code: 0 });
    worker.postMessage({ type: "run", id: 4, script: "s", text: "t" });
    expect(pipe.heads().map((head) => [head.type, head.value])).toEqual([
      ["flag", 0],
      ["run", undefined],
      ["run", undefined],
    ]);
  });

  it("a run that is refused is over, as one that has its outcome", () => {
    const { pipe, worker } = carried();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: flag().shared });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    expect(vi.getTimerCount()).toBe(1);
    // An answer to another message ends nothing.
    pipe.says({ type: "error", id: 9, message: "no such message: dance" });
    pipe.says({ type: "pass", id: 2, pass: 1 });
    expect(vi.getTimerCount()).toBe(1);
    pipe.says({ type: "error", id: 2, message: "run before a project was opened" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a listener that fails at a run's outcome leaves nothing looking at the flag", () => {
    const { pipe, worker } = carried();
    const failures: unknown[] = [];
    vi.stubGlobal("queueMicrotask", (later: () => void) => {
      try {
        later();
      } catch (error) {
        failures.push(error);
      }
    });
    try {
      worker.onmessage = () => {
        throw new Error("the listener failed at the outcome");
      };
      worker.postMessage({ type: "open", id: 1, name: "wages", cancel: flag().shared });
      worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
      expect(vi.getTimerCount()).toBe(1);
      pipe.says({ type: "done", id: 2, exit_code: 0 });
      expect(failures.length).toBe(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("a run that could not be made a frame is no run: nothing looks at the flag for it later", () => {
    const { pipe, worker } = carried();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: flag().shared });
    expect(() => worker.postMessage({ type: "run", id: 2, script: "s", text: 1n })).toThrow(
      TypeError,
    );
    worker.postMessage({ type: "codes", id: 3 });
    expect(vi.getTimerCount()).toBe(0);
    expect(pipe.heads().map((head) => head.type)).toEqual(["open", "codes"]);
  });

  it("a run asked with no `id` is over at an outcome that has none", () => {
    const { pipe, worker } = carried();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: flag().shared });
    worker.postMessage({ type: "run", script: "s", text: "t" });
    expect(vi.getTimerCount()).toBe(1);
    // Another run's outcome is not this one's.
    pipe.says({ type: "done", id: 7, exit_code: 0 });
    expect(vi.getTimerCount()).toBe(1);
    pipe.says({ type: "done", exit_code: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("each project has its own, and a run belongs to the project opened before it", () => {
    const { pipe, worker } = carried();
    const first = flag();
    const second = flag();
    worker.postMessage({ type: "open", id: 1, name: "a", cancel: first.shared });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    Atomics.store(first.view, 0, 1);
    // The next project is opened, and run, before the first run has its outcome.
    worker.postMessage({ type: "open", id: 3, name: "b", cancel: second.shared });
    worker.postMessage({ type: "run", id: 4, script: "s", text: "t" });
    vi.advanceTimersByTime(LOOK_EVERY);
    expect(pipe.heads().filter((head) => head.type === "flag")).toEqual([
      { type: "flag", of: "run", number: 1, value: 0 },
      { type: "flag", of: "run", number: 2, value: 0 },
      { type: "flag", of: "run", number: 1, value: 1 },
    ]);
    // The first run is over: its project's flag is looked at no more, the second's is.
    pipe.says({ type: "done", id: 2, exit_code: 1 });
    Atomics.store(first.view, 0, 0);
    Atomics.store(second.view, 0, 1);
    vi.advanceTimersByTime(LOOK_EVERY);
    expect(pipe.heads()).toEqual([{ type: "flag", of: "run", number: 2, value: 1 }]);
  });

  it("is looked at often enough for Cancel to be felt at once", () => {
    expect(LOOK_EVERY).toBeLessThanOrEqual(50);
  });

  it("a flag given to Lite's class is the flag of the project opened next, told the moment it is raised, and nothing watches it", () => {
    const { pipe, worker } = carried();
    // As the class asks: a flag, and the `open` that brings what the flag shares, which is
    // nothing.
    const given = worker.flag();
    expect(given.shared).toBeNull();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: given.shared });
    expect(pipe.heads()).toEqual([{ type: "open", id: 1, name: "wages", flag: 1 }]);
    // Nothing is going: there is nothing to tell, and the run after it is not asked to end.
    given.raise();
    expect(pipe.heads()).toEqual([]);
    given.lower();
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "run", number: 1, value: 0 },
      { type: "run", id: 2, script: "s", text: "t" },
    ]);
    // No memory is shared, so no timer looks at any.
    expect(vi.getTimerCount()).toBe(0);
    // Raised, it is told at once, and once; lowered and raised again, each is told.
    given.raise();
    expect(pipe.heads()).toEqual([{ type: "flag", of: "run", number: 1, value: 1 }]);
    given.raise();
    expect(pipe.heads()).toEqual([]);
    given.lower();
    given.raise();
    expect(pipe.heads().map((head) => head.value)).toEqual([0, 1]);
    // The run has the engine's answer: nothing is going, and nothing is told.
    pipe.says({ type: "done", id: 2, exit_code: 1 });
    given.raise();
    expect(pipe.heads()).toEqual([]);
    // The flag is down for the run after it, which was not asked to end: the class lowers it
    // before it asks, and a run asked for without that is no run to cancel either.
    worker.postMessage({ type: "run", id: 3, script: "s", text: "t" });
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "run", number: 1, value: 0 },
      { type: "run", id: 3, script: "s", text: "t" },
    ]);
    // A project opened after it has the next number and the flag given for it; the flag of
    // the project before is the flag of nothing that goes.
    pipe.says({ type: "done", id: 3, exit_code: 0 });
    const next = worker.flag();
    worker.postMessage({ type: "open", id: 4, name: "wages", cancel: next.shared });
    worker.postMessage({ type: "run", id: 5, script: "s", text: "t" });
    given.raise();
    next.raise();
    expect(pipe.heads().map((head) => [head.type, head.number, head.value])).toEqual([
      ["open", undefined, undefined],
      ["flag", 2, 0],
      ["run", undefined, undefined],
      ["flag", 2, 1],
    ]);
  });

  it("a flag given also ends a run whose project brought shared memory, and the memory is not written", () => {
    const { pipe, worker } = carried();
    const { shared, view } = flag();
    const given = worker.flag();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: shared });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    pipe.heads();
    given.raise();
    expect(pipe.heads()).toEqual([{ type: "flag", of: "run", number: 1, value: 1 }]);
    // The memory was not written: the flag is up by the asking alone.
    expect(Atomics.load(view, 0)).toBe(0);
    vi.advanceTimersByTime(LOOK_EVERY * 5);
    expect(pipe.heads()).toEqual([]);
  });

  it("a project opened with no flag asked for and no memory brought has a flag all the same, which stays down", () => {
    const { pipe, worker } = carried();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: null });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    expect(pipe.heads()).toEqual([
      { type: "open", id: 1, name: "wages", flag: 1 },
      { type: "flag", of: "run", number: 1, value: 0 },
      { type: "run", id: 2, script: "s", text: "t" },
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("the flags given wait for their messages: an `open` takes the one asked for last, an example the one that has waited longest", () => {
    const { pipe, worker } = carried();
    // An example's flag is asked for, and before its message is posted a project is
    // opened, whose flag is asked for and whose `open` is posted in one breath.
    const example = worker.flag();
    const project = worker.flag();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: null });
    worker.postMessage({ type: "example", id: 2, text: "t", cancel: null });
    worker.postMessage({ type: "run", id: 3, script: "s", text: "t" });
    pipe.heads();
    project.raise();
    expect(pipe.heads()).toEqual([{ type: "flag", of: "run", number: 1, value: 1 }]);
    example.raise();
    expect(pipe.heads()).toEqual([{ type: "flag", of: "example", number: 1, value: 1 }]);
    // One raised before its message is posted is up when the message goes.
    const early = worker.flag();
    early.raise();
    expect(pipe.heads()).toEqual([]);
    worker.postMessage({ type: "example", id: 4, text: "t", cancel: null });
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "example", number: 2, value: 1 },
      { type: "example", id: 4, text: "t", flag: 2 },
    ]);
  });

  it("a worker that was ended cancels nothing", () => {
    const { pipe, worker } = carried();
    const given = worker.flag();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: null });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    worker.terminate();
    pipe.heads();
    given.raise();
    given.lower();
    expect(pipe.heads()).toEqual([]);
  });

  it("each example has its own, sent before it and while it goes", () => {
    const { pipe, worker } = carried();
    const first = flag();
    const second = flag();
    worker.postMessage({ type: "example", id: 1, text: "t", limit: 10_000, cancel: first.shared });
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "example", number: 1, value: 0 },
      { type: "example", id: 1, text: "t", limit: 10_000, flag: 1 },
    ]);
    worker.postMessage({ type: "example", id: 2, text: "t" });
    worker.postMessage({ type: "example", id: 3, text: "t", cancel: second.shared });
    // One that brought no memory has a flag all the same.
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "example", number: 2, value: 0 },
      { type: "example", id: 2, text: "t", flag: 2 },
      { type: "flag", of: "example", number: 3, value: 0 },
      { type: "example", id: 3, text: "t", flag: 3 },
    ]);
    Atomics.store(first.view, 0, 1);
    Atomics.store(second.view, 0, 5);
    vi.advanceTimersByTime(LOOK_EVERY);
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "example", number: 1, value: 1 },
      { type: "flag", of: "example", number: 3, value: 1 },
    ]);
    for (const id of [1, 2, 3]) pipe.says({ type: "exampleDone", id, exit_code: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("stopping an example", () => {
  it("is asked by the flag given for it, while it goes and not after", () => {
    const { pipe, worker } = carried();
    const first = worker.flag();
    worker.postMessage({ type: "example", id: 1, text: "t", cancel: first.shared });
    const second = worker.flag();
    worker.postMessage({ type: "example", id: 2, text: "t", cancel: second.shared });
    pipe.heads();
    first.raise();
    expect(pipe.heads()).toEqual([{ type: "flag", of: "example", number: 1, value: 1 }]);
    second.raise();
    expect(pipe.heads()).toEqual([{ type: "flag", of: "example", number: 2, value: 1 }]);
    for (const id of [1, 2]) pipe.says({ type: "exampleDone", id, exit_code: 0 });
    first.lower();
    first.raise();
    expect(pipe.heads()).toEqual([]);
    worker.terminate();
    second.raise();
    expect(pipe.heads()).toEqual([]);
  });
});

describe("the end of the program", () => {
  it("is told to Lite as a worker's failure, once, with what the program said", () => {
    const { pipe, worker, heard, failed } = carried();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: flag().shared });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    pipe.onend?.("zemp-engine: a frame was cut short");
    expect(failed).toEqual(["the engine program ended: zemp-engine: a frame was cut short"]);
    expect(pipe.ended).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
    // Nothing more is sent, and nothing more is heard.
    pipe.heads();
    worker.postMessage({ type: "codes", id: 3 });
    expect(pipe.heads()).toEqual([]);
    expect([pipe.onbytes, pipe.onend]).toEqual([null, null]);
    expect(heard).toEqual([]);
  });

  it("with nothing said, is told plainly", () => {
    const { pipe, failed } = carried();
    pipe.onend?.("");
    expect(failed).toEqual(["the engine program ended"]);
  });

  it("bytes that are no frames end it: the program is ended and Lite is told why", () => {
    const { pipe, heard, failed } = carried();
    pipe.says({ type: "codes", id: 1 });
    pipe.onbytes?.(Uint8Array.of(2, 0, 0, 0, 0, 0, 0, 0, 0x5b, 0x5d));
    expect(heard.length).toBe(1);
    expect(failed).toEqual(["a frame's head is not a JSON object"]);
    expect(pipe.ended).toBe(1);
  });

  it("a worker told to end ends the program, hears no more and fails for nobody", () => {
    const { pipe, worker, heard, failed } = carried();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: flag().shared });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    const hear = pipe.onbytes;
    worker.terminate();
    worker.terminate();
    expect(pipe.ended).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
    hear?.(framed({ type: "done", id: 2 }));
    expect(heard).toEqual([]);
    expect(failed).toEqual([]);
  });
});
