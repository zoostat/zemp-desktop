// The engine program, from the tests' side (release 0.1, step 5a): the program started as the
// app starts it, and spoken to through the page's own carrier (`src/engine/carried.ts`), so
// that a test sees the messages of Zemp Lite's worker as Lite's engine class would.
//
// `npm run build:engine` builds the program; the routine does so before the tests that use it.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Carried, type Budget, type LeftFiles, type Pipe } from "../src/engine/carried.ts";

/**
 * The engine program, as `npm run build:engine` leaves it. Where the tests are started with
 * `ZEMP_DESKTOP_TEST_ENGINE` set, the program named there is tested in its place, by its
 * path from the repository's folder: the one built for Macs with Intel's processor
 * (`npm run identity:intel`), which a Mac with Apple's chip runs through its translator.
 */
export const PROGRAM = fileURLToPath(
  new URL(
    `../${process.env.ZEMP_DESKTOP_TEST_ENGINE ?? "engine/target/release/zemp-engine"}`,
    import.meta.url,
  ),
);

/** How the program is started. */
export interface Start {
  /** The project's folder on the disk; none, for a project held in memory alone, as in a browser. */
  folder?: string;
  /** The memory the device is to be taken to have, in bytes. */
  deviceBytes?: number;
  /** What the program's environment holds beside the test's own, as it is started. */
  environment?: Record<string, string>;
  /**
   * The clock of a project's runs, set in the place of the Mac's own: the time of the first
   * asking and how far it moves at each asking after, in microseconds of the wall clock's
   * time since 1970, as a test of Zemp Lite sets its worker's; or `"none"`, a clock that
   * cannot be read, under which a call of `today()` is a failure of the engine's own.
   */
  clock?: { from: number; step: number } | "none";
}

/** How a program ended. */
export interface Ended {
  code: number | null;
  signal: string | null;
  /** What it wrote on its standard error. */
  said: string;
}

/** The words the program is started with. */
export function wordsOf(start: Start): string[] {
  const words: string[] = [];
  if (start.folder !== undefined) words.push("--folder", start.folder);
  if (start.deviceBytes !== undefined && start.deviceBytes > 0) {
    words.push("--device-bytes", String(start.deviceBytes));
  }
  if (start.clock !== undefined) {
    words.push(
      "--clock",
      start.clock === "none" ? "none" : `${start.clock.from},${start.clock.step}`,
    );
  }
  return words;
}

/** The program started, as a pipe of bytes; `ended` resolves when it has gone. */
export function programPipe(
  words: string[],
  environment: Record<string, string> = {},
): Pipe & { ended: Promise<Ended>; close(): void; pid: number; closeOutput(): void } {
  if (!fs.existsSync(PROGRAM)) {
    throw new Error("the engine program is not built: run `npm run build:engine` first");
  }
  const program = spawn(PROGRAM, words, {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, ...environment },
  });
  let said = "";
  program.stderr.setEncoding("utf8");
  program.stderr.on("data", (text: string) => (said += text));
  // A program that has gone takes no more: nothing is to be said of what was still on its way.
  program.stdin.on("error", () => {});
  const pipe: Pipe & { ended: Promise<Ended>; close(): void; pid: number; closeOutput(): void } = {
    pid: program.pid ?? 0,
    // Nobody reads the program's answers any more, though its input stays open.
    closeOutput() {
      program.stdout.destroy();
    },
    onbytes: null,
    onend: null,
    send(bytes) {
      if (program.stdin.writable) program.stdin.write(bytes);
    },
    end() {
      program.kill("SIGKILL");
    },
    close() {
      program.stdin.end();
    },
    ended: new Promise<Ended>((resolve) => {
      program.on("close", (code, signal) => {
        resolve({ code, signal, said });
        pipe.onend?.(said.trim());
      });
    }),
  };
  program.stdout.on("data", (bytes: Buffer) => {
    pipe.onbytes?.(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength).slice());
  });
  return pipe;
}

/** A worker as a test of Zemp Lite's holds one: what it said, and a way to wait for a message. */
export interface Held {
  worker: Carried;
  /** The messages heard and not yet taken by `next`, in order. */
  said: Record<string, unknown>[];
  /** The next message of a type, waited for; the others stay in `said`. */
  next(type: string): Promise<Record<string, unknown>>;
  /** What the program said of the files it did not bring into the engine, in order. */
  left: LeftFiles[];
  /** What the program said of the budget that stands for a run, in order. */
  budgets: Budget[];
  /** The program's own number in the system. */
  pid: number;
  /** Resolves when the program has gone. */
  ended: Promise<Ended>;
  /** Close the program's input, as the app does when its window has gone. */
  close(): void;
  /** How the worker failed, where it did. */
  failed: string | null;
  /** Resolves when the worker next says anything, or fails. */
  heard(): Promise<void>;
}

/** The engine program as a worker, started; ended by `worker.terminate()`. */
export function engineWorker(start: Start = {}): Held {
  const pipe = programPipe(wordsOf(start), start.environment);
  const worker = new Carried(pipe);
  const said: Record<string, unknown>[] = [];
  const left: LeftFiles[] = [];
  const budgets: Budget[] = [];
  let waiting: (() => void)[] = [];
  const wake = (): void => {
    const woken = waiting;
    waiting = [];
    for (const one of woken) one();
  };
  const held: Held = {
    worker,
    said,
    left,
    budgets,
    pid: pipe.pid,
    ended: pipe.ended,
    close: () => pipe.close(),
    failed: null,
    heard: () => new Promise<void>((resolve) => waiting.push(resolve)),
    async next(type) {
      for (;;) {
        const at = said.findIndex((message) => message.type === type);
        if (at >= 0) return said.splice(at, 1)[0] as Record<string, unknown>;
        if (held.failed !== null) {
          throw new Error(
            `the engine program failed while \`${type}\` was waited for: ${held.failed}`,
          );
        }
        await held.heard();
      }
    },
  };
  worker.onmessage = (event) => {
    said.push(event.data as Record<string, unknown>);
    wake();
  };
  worker.onleft = (files) => left.push(files);
  worker.onbudget = (budget) => budgets.push(budget);
  worker.onerror = (event) => {
    held.failed = event.message ?? "no reason given";
    wake();
  };
  return held;
}

/** Where Zemp Lite lies in this repository: its samples are read from there. */
export const LITE = fileURLToPath(new URL("../lite/", import.meta.url));

/** A file of Zemp Lite's, as text. */
export const lites = (file: string): string => fs.readFileSync(path.join(LITE, file), "utf8");

/** The files of a project: each by its path from the project's folder, as text or as bytes. */
export type Files = Record<string, string | Uint8Array>;

/** The project file of a project that names the engine carried. */
export const manifestOf = (name: string, more = ""): string =>
  `[project]\nname = ${JSON.stringify(name)}\nzeff = "0.11.0"\nedition = "preview"\n${more}`;

/** A project's folder on the disk, in a temporary place of the computer. */
export class OnDisk {
  /** The folder, by its one true path. */
  readonly root: string;
  /** The temporary folder the project lies in, which holds whatever a test puts beside it. */
  readonly around: string;

  constructor(files: Files = {}, name = "wages") {
    this.around = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "zemp-engine-")));
    this.root = path.join(this.around, name);
    fs.mkdirSync(this.root);
    for (const [file, holds] of Object.entries(files)) this.write(file, holds);
  }

  /** Every file and folder of a folder of this repository, copied in. */
  copy(from: string): this {
    fs.cpSync(from, this.root, { recursive: true });
    return this;
  }

  at(file: string): string {
    return path.join(this.root, ...file.split("/"));
  }

  write(file: string, holds: string | Uint8Array): void {
    fs.mkdirSync(path.dirname(this.at(file)), { recursive: true });
    fs.writeFileSync(this.at(file), holds);
  }

  /** The bytes of a file, or `null` where there is none. */
  read(file: string): Uint8Array | null {
    try {
      return new Uint8Array(fs.readFileSync(this.at(file)));
    } catch {
      return null;
    }
  }

  text(file: string): string | null {
    const bytes = this.read(file);
    return bytes === null ? null : new TextDecoder().decode(bytes);
  }

  /** Every file of the folder, by its path, the folders' own names left out; sorted. */
  files(under = ""): string[] {
    const found: string[] = [];
    const walk = (folder: string): void => {
      for (const entry of fs.readdirSync(path.join(this.root, folder), { withFileTypes: true })) {
        const at = folder === "" ? entry.name : `${folder}/${entry.name}`;
        if (entry.isDirectory()) walk(at);
        else found.push(at);
      }
    };
    walk(under);
    return found.sort();
  }

  remove(): void {
    fs.rmSync(this.around, { recursive: true, force: true });
  }
}

/** A message asked of the program with an `id`, and its answer: the message that carries the same `id`. */
export async function asked(
  held: Held,
  message: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  asked.count += 1;
  const id = `asked-${asked.count}`;
  held.worker.postMessage({ ...message, id });
  for (;;) {
    const at = held.said.findIndex((one) => one.id === id);
    if (at >= 0) return held.said.splice(at, 1)[0] as Record<string, unknown>;
    if (held.failed !== null) {
      throw new Error(`the engine program failed while an answer was waited for: ${held.failed}`);
    }
    await held.heard();
  }
}
asked.count = 0;
