// The page's carrier of the engine program's messages (release 0.1, step 5a), over a pipe
// that is none: what is sent is kept, and what is heard is put in by the test.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Carried,
  Frames,
  framed,
  LOOK_EVERY,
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
  const failed: string[] = [];
  worker.onmessage = (event) => heard.push(event.data as Record<string, unknown>);
  worker.onleft = (files) => left.push(files);
  worker.onerror = (event) => failed.push(event.message ?? "");
  return { pipe, worker, heard, left, failed };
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

  it("what the program says of the folder goes to its own listener, and not to Lite", () => {
    const { pipe, heard, left } = carried();
    const unread = {
      type: "unread",
      files: [{ path: "data/big.csv", why: "too-large", said: "it is 9.0 GB" }],
    };
    const unwritten = {
      type: "unwritten",
      files: [{ path: "output/a.svg", why: "unwritten", said: "it could not be written" }],
    };
    pipe.says(unread);
    pipe.says(unwritten);
    expect(left).toEqual([unread, unwritten]);
    expect(heard).toEqual([]);
  });
});

describe("the cancel flag crosses as its value, with the number of what it belongs to", () => {
  it("is sent before a run, and again only when it has changed", () => {
    const { pipe, worker } = carried();
    const { shared, view } = flag();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: shared });
    // The shared memory itself does not cross, and no value is sent before a run.
    expect(pipe.heads()).toEqual([{ type: "open", id: 1, name: "wages" }]);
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

  it("a project opened with no flag sends none, and its runs are not watched for one", () => {
    const { pipe, worker } = carried();
    worker.postMessage({ type: "open", id: 1, name: "wages", cancel: null });
    worker.postMessage({ type: "run", id: 2, script: "s", text: "t" });
    vi.advanceTimersByTime(LOOK_EVERY * 5);
    expect(pipe.heads().map((head) => head.type)).toEqual(["open", "run"]);
  });

  it("each example has its own, sent before it and while it goes", () => {
    const { pipe, worker } = carried();
    const first = flag();
    const second = flag();
    worker.postMessage({ type: "example", id: 1, text: "t", limit: 10_000, cancel: first.shared });
    expect(pipe.heads()).toEqual([
      { type: "flag", of: "example", number: 1, value: 0 },
      { type: "example", id: 1, text: "t", limit: 10_000 },
    ]);
    worker.postMessage({ type: "example", id: 2, text: "t" });
    worker.postMessage({ type: "example", id: 3, text: "t", cancel: second.shared });
    expect(pipe.heads().filter((head) => head.type === "flag")).toEqual([
      { type: "flag", of: "example", number: 3, value: 0 },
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
