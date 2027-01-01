// The bridge of the tests, from the tests' side (release 0.1, steps 4a to 4d). A page tested
// in a browser has no app behind it; the bridge stands there in the app's place: a small
// program (`src-tauri/bridge`) that opens one project as a window of the app does and answers
// the page's commands on its files, by the core's own code. This module makes a project in a
// temporary folder of the computer, starts the bridge on it, and carries questions to it and
// answers back. The unit tests use it under Zemp Lite's own code, and the browser tests under
// the page itself (`browser/core.ts`). Behind the start window the bridge holds no project:
// it makes a new one as the app does, in a reader's own folder that is a temporary one
// (`Home`).
//
// The bridge keeps the window's engine programs too, as the app's core does (step 5b): the
// engine program lies beside it, where `npm run build:engine` leaves a copy.
//
// `npm run build:bridge` builds the program; the routine does so before the tests that use it.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import type { Entry } from "../lite/src/project/folder";
import type { Files, Keeping, Place, Refusal } from "../src/core/core";
import type { EngineCommands } from "../src/engine/piped";
import { sentOf } from "../src/core/kept";
import kept from "./kept/zeff-new.json" with { type: "json" };

/** The bridge's program, as `npm run build:bridge` leaves it. */
export const PROGRAM = fileURLToPath(
  new URL("../src-tauri/target/release/bridge", import.meta.url),
);

/** The engine program the bridge starts: the one beside it, where `npm run build:engine` leaves a copy. */
export const ENGINE = path.join(path.dirname(PROGRAM), "zemp-engine");

/**
 * A program that starts the engine program with words more, after those it is itself started
 * with, written into `folder` (which is made). The bridge starts the engine by the core's own
 * code, which gives it the folder and no other word; so a test that wants the engine started
 * with one names this program in the engine's place (`Bridge.open`; `OnDisk.make` does both
 * for its `engineWords`). It is a script of the shell's.
 */
export function engineWith(words: string[], folder: string): string {
  const quoted = (word: string): string => `'${word.replaceAll("'", `'\\''`)}'`;
  fs.mkdirSync(folder, { recursive: true });
  const program = path.join(folder, "zemp-engine");
  fs.writeFileSync(
    program,
    `#!/bin/sh\nexec ${quoted(ENGINE)} "$@" ${words.map(quoted).join(" ")}\n`,
    { mode: 0o755 },
  );
  return program;
}

/**
 * The words that start the engine program with a clock that cannot be read
 * (`engine/src/clock.rs`). Under it a call of `today()` is a failure of the engine's own
 * making (Z9001), which no script brings about by itself: how a test comes by one, to
 * report a problem of.
 */
export const NO_CLOCK = ["--clock", "none"];

/** One answer of the bridge, as it writes it: done, refused as the app refuses, or not a question. */
export type Answer = { ok: unknown } | { refused: Refusal } | { error: string };

/** Bytes as hexadecimal digits, the form in which a file crosses the bridge. */
export const hexOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");
export const bytesOf = (hex: string): Uint8Array => new Uint8Array(Buffer.from(hex, "hex"));

/** What travels with a command on an engine program (`Bridge.engine`). */
export interface EngineAsked {
  which?: string;
  number?: number;
  piece?: number;
  hex?: string;
}

/** What the bridge says when it is ready: the project it holds, or the usual place of new ones. */
type Ready = { root: string; name: string } | { place: Place };

/**
 * The bridge, started on one project and holding it as a window of the app would; or started
 * behind the start window, where it holds none and makes new ones.
 */
export class Bridge {
  /** The project's folder, by its one true path, as the bridge says it; behind the start window, the usual place of new projects. */
  readonly root: string;
  /** What the project is called; nothing, behind the start window. */
  readonly name: string;
  /** Behind the start window: the usual place of new projects, as the core says it. `null` on a project. */
  readonly place: Place | null;
  readonly #program: ChildProcessWithoutNullStreams;
  /** Who waits for an answer, by the number of the question. */
  readonly #waiting: Map<number, (answer: Answer) => void>;
  readonly #ended: Promise<void>;
  #asked = 0;
  /** Whether the bridge was asked to end: nothing more is written to it. */
  #closed = false;

  private constructor(
    program: ChildProcessWithoutNullStreams,
    ready: Ready,
    waiting: Map<number, (answer: Answer) => void>,
    ended: Promise<void>,
  ) {
    this.#program = program;
    this.place = "place" in ready ? ready.place : null;
    this.root = "place" in ready ? ready.place.folder : ready.root;
    this.name = "place" in ready ? "" : ready.name;
    this.#waiting = waiting;
    this.#ended = ended;
  }

  /** The bridge's number in this computer: the engine programs it started are its children. */
  get pid(): number {
    const pid = this.#program.pid;
    if (pid === undefined) throw new Error("the bridge was not started");
    return pid;
  }

  /**
   * Start the bridge on a project's folder. It fails, with the app's words, where the app
   * would not open it. `engine` is a program the bridge starts in the engine program's
   * place, by its whole path: one that starts the engine with words more (`engineWith`).
   */
  static open(folder: string, engine?: string): Promise<Bridge> {
    return Bridge.#begin([folder], engine);
  }

  /**
   * Start the bridge behind the start window: `place` is where a new project is made unless
   * another place is chosen, and `home` the reader's own folder, from which a place is shown.
   */
  static start(place: string, home: string): Promise<Bridge> {
    return Bridge.#begin(["--start", place, "--home", home]);
  }

  static #begin(given: string[], engine?: string): Promise<Bridge> {
    if (!fs.existsSync(PROGRAM)) {
      return Promise.reject(
        new Error(`the bridge is not built: ${PROGRAM} is not there (npm run build:bridge)`),
      );
    }
    return new Promise((opened, failed) => {
      const program = spawn(PROGRAM, given, {
        stdio: ["pipe", "pipe", "pipe"],
        env:
          engine === undefined
            ? process.env
            : { ...process.env, ZEMP_DESKTOP_BRIDGE_ENGINE: engine },
      });
      let bridge: Bridge | null = null;
      const waiting = new Map<number, (answer: Answer) => void>();
      let complained = "";
      program.stderr.setEncoding("utf8").on("data", (said: string) => (complained += said));
      const ended = new Promise<void>((over) => {
        program.on("close", () => {
          // Whoever still waits is told: the bridge answers nothing more.
          for (const answer of waiting.values()) {
            answer({ error: `the bridge ended: ${complained.trim() || "no reason given"}` });
          }
          waiting.clear();
          over();
          if (bridge === null) failed(new Error(`the bridge did not start: ${complained.trim()}`));
        });
      });
      program.on("error", failed);
      createInterface({ input: program.stdout }).on("line", (line) => {
        const said = JSON.parse(line) as Record<string, unknown>;
        if (bridge === null) {
          if (said["ready"] !== undefined) {
            bridge = new Bridge(program, said["ready"] as Ready, waiting, ended);
            opened(bridge);
          } else {
            const why = said["refused"] as { title: string; body: string } | undefined;
            failed(new Error(why === undefined ? line : `${why.title}: ${why.body}`));
          }
          return;
        }
        const answer = waiting.get(Number(said["id"]));
        waiting.delete(Number(said["id"]));
        answer?.(said as Answer);
      });
    });
  }

  /**
   * Ask the bridge one question; `hex` is a file's bytes, for a file to be written, `name`
   * what a new project is to be called, and `over` what the page says, beside a text to be
   * kept, of what the text was typed over (`src/core/kept.ts`).
   */
  ask(command: string, at: string, hex?: string, name?: string, over?: string): Promise<Answer> {
    return this.#put(command, { path: at, hex, name, over });
  }

  /**
   * Write one question, and wait for its answer. A page may still ask when its test is over
   * and the bridge has been ended (a window's engine is asked without pause): such a question
   * is answered here, since nothing can be written to a bridge that has ended.
   */
  #put(command: string, given: object): Promise<Answer> {
    if (this.#closed) return Promise.resolve({ error: "the bridge has ended" });
    const id = ++this.#asked;
    return new Promise((answered) => {
      this.#waiting.set(id, answered);
      this.#program.stdin.write(`${JSON.stringify({ id, command, ...given })}\n`);
    });
  }

  /**
   * Ask the bridge of one of the window's engine programs: `which` of the two is started,
   * or the `number` of the one spoken to, with the `piece` and its bytes as `hex` where bytes
   * are sent.
   */
  engine(command: string, given: EngineAsked): Promise<Answer> {
    return this.#put(command, given);
  }

  /** End the bridge, which gives the project up. */
  async close(): Promise<void> {
    this.#closed = true;
    this.#program.stdin.end();
    await this.#ended;
  }
}

/**
 * The six actions on a project's files, asked of the bridge: what the page's own `core.files`
 * is in the app. What the core refuses fails as it does in the app, with the refusal itself.
 */
export function filesOver(bridge: Bridge): Files {
  const ask = async (command: string, at: string, bytes?: Uint8Array): Promise<unknown> => {
    const answer = await bridge.ask(command, at, bytes === undefined ? undefined : hexOf(bytes));
    if ("refused" in answer) throw answer.refused;
    if ("error" in answer) throw new Error(answer.error);
    return answer.ok;
  };
  return {
    list: async (at) => (await ask("files_list", at)) as Entry[],
    kind: async (at) => (await ask("files_kind", at)) as Entry["kind"] | null,
    read: async (at) => {
      const hex = (await ask("files_read", at)) as string | null;
      return hex === null ? null : bytesOf(hex);
    },
    write: async (at, bytes) => {
      await ask("files_write", at, bytes);
    },
    make: async (at) => {
      await ask("files_make", at);
    },
    remove: async (at) => {
      await ask("files_remove", at);
    },
  };
}

/**
 * What the core does with what is typed, asked of the bridge: what the page's own
 * `core.keeping` is in the app. The bridge keeps and writes by the core's own code, and a
 * text crosses to it as the page sends one to the app: what it was typed over before it, and
 * the word of that beside it (`sentOf`).
 */
export function keepingOver(bridge: Bridge): Keeping {
  const ask = async (
    command: string,
    at: string,
    bytes?: Uint8Array,
    over?: string,
  ): Promise<void> => {
    const hex = bytes === undefined ? undefined : hexOf(bytes);
    const answer = await bridge.ask(command, at, hex, undefined, over);
    if ("refused" in answer) throw answer.refused;
    if ("error" in answer) throw new Error(answer.error);
  };
  return {
    keep: (at, bytes, over) => {
      const sent = sentOf(bytes, over);
      return ask("files_keep", at, sent.body, sent.over);
    },
    kept: (at) => ask("files_kept", at),
    forget: (at) => ask("files_forget", at),
  };
}

/**
 * The window's engine programs, asked of the bridge: what the page's own `core.engine` is in
 * the app. The bridge keeps them by the core's own code, and starts the engine program that
 * lies beside it, as the app starts the one beside itself.
 */
export function engineOver(bridge: Bridge): EngineCommands {
  const ask = async (command: string, given: EngineAsked): Promise<unknown> => {
    const answer = await bridge.engine(command, given);
    if ("refused" in answer) throw answer.refused;
    if ("error" in answer) throw new Error(answer.error);
    return answer.ok;
  };
  return {
    start: async (which) => (await ask("engine_start", { which })) as number,
    send: async (number, piece, bytes) => {
      await ask("engine_send", { number, piece, hex: hexOf(bytes) });
    },
    take: async (number) => {
      const given = (await ask("engine_take", { number })) as { bytes?: string; ended?: string };
      return given.bytes === undefined ? { ended: given.ended ?? "" } : bytesOf(given.bytes);
    },
    end: async (number) => {
      await ask("engine_end", { number });
    },
  };
}

/** What a test puts in a project: each file by its path, with its text or its bytes. */
export type Given = Record<string, string | Uint8Array>;

/** What `zeff new` makes, as it is kept (`tools/zeff-new.mjs`): its files, and its folders. */
export const ZEFF_NEW: { name: string; engine: string; folders: string[]; files: Given } = kept;

/**
 * Everything under a folder of the disk, each by its path from it, in order: a file as it is,
 * a folder that holds nothing with `/` after it, and a link with ` -> ` and where it leads.
 */
export function allUnder(from: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    if (entries.length === 0 && dir !== from) found.push(`${path.relative(from, dir)}/`);
    for (const entry of entries) {
      const here = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        found.push(`${path.relative(from, here)} -> ${fs.readlinkSync(here)}`);
      } else if (entry.isDirectory()) walk(here);
      else found.push(path.relative(from, here));
    }
  };
  walk(from);
  return found.sort();
}

/**
 * A reader's own folder in a temporary place of this computer, with the bridge started behind
 * the start window. As in the app, a new project is made in `Documents/Zeff` of it unless
 * another place is chosen; the folder is not there until a project is made in it, as on a Mac
 * that has never held one.
 */
export class Home {
  /** The reader's own folder, by its one true path. */
  readonly home: string;
  /** Where a new project is made unless another place is chosen: `Documents/Zeff`. */
  readonly place: Place;
  readonly bridge: Bridge;

  private constructor(home: string, bridge: Bridge) {
    this.home = home;
    this.bridge = bridge;
    if (bridge.place === null) throw new Error("the bridge was not started behind a start window");
    this.place = bridge.place;
  }

  static async make(): Promise<Home> {
    const home = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "zemp-desktop-home-"));
    fs.mkdirSync(path.join(home, "Documents"));
    try {
      return new Home(home, await Bridge.start(path.join(home, "Documents", "Zeff"), home));
    } catch (why) {
      fs.rmSync(home, { recursive: true, force: true });
      throw why;
    }
  }

  /** The place on the disk of a path of the reader's own folder. */
  at(inside: string): string {
    return path.join(this.home, inside);
  }

  /** A place of the reader's own folder as the core says one: the folder, and the same as a window shows it. */
  placeAt(inside: string): Place {
    return { folder: this.at(inside), shown: `~/${inside}` };
  }

  /** Everything under the reader's own folder, or under a folder of it (`allUnder`). */
  all(inside = ""): string[] {
    return allUnder(this.at(inside));
  }

  /** The text of a file of the reader's own folder, or `null` where there is none. */
  text(inside: string): string | null {
    try {
      return fs.readFileSync(this.at(inside), "utf8");
    } catch {
      return null;
    }
  }

  /** Write a file of the reader's own folder, as another program would. */
  put(inside: string, content: string | Uint8Array): void {
    fs.mkdirSync(path.dirname(this.at(inside)), { recursive: true });
    fs.writeFileSync(this.at(inside), content);
  }

  /** Make a folder of the reader's own folder, as another program would. */
  folder(inside: string): void {
    fs.mkdirSync(this.at(inside), { recursive: true });
  }

  /** Take a file or a folder of the reader's own folder away, as another program would. */
  remove(inside: string): void {
    fs.rmSync(this.at(inside), { recursive: true, force: true });
  }

  /** Mark a folder read only, as Get Info in the Finder does, or give it back to be written. */
  readOnly(inside: string, marked = true): void {
    fs.chmodSync(this.at(inside), marked ? 0o555 : 0o755);
  }

  /** End the bridge and take the temporary folder away. */
  async close(): Promise<void> {
    await this.bridge.close();
    // A folder a test marked read only is given back first, so that it can be taken away.
    const give = (dir: string): void => {
      fs.chmodSync(dir, 0o755);
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory() && !entry.isSymbolicLink()) give(path.join(dir, entry.name));
      }
    };
    give(this.home);
    fs.rmSync(this.home, { recursive: true, force: true });
  }
}

/**
 * A project in a temporary folder of this computer, with the bridge started on it. The folder
 * beside it, `elsewhere`, is not the project's: a link may lead there. What a test holds the
 * bridge's answers to is the disk itself, read here without the bridge; and a test changes the
 * disk here as another program would.
 */
export class OnDisk {
  /** The project's folder, by its one true path. */
  readonly root: string;
  /** A folder beside the project that is not the project's. */
  readonly elsewhere: string;
  readonly bridge: Bridge;
  /** The temporary folder that is this project's to take away; `null` where the project was there already. */
  readonly #top: string | null;

  private constructor(top: string | null, root: string, bridge: Bridge) {
    this.#top = top;
    this.root = root;
    this.elsewhere = path.join(top ?? path.dirname(root), "elsewhere");
    this.bridge = bridge;
  }

  /**
   * Open a project that is on the disk already, as the app opens the one it has just made.
   * Its folder is whoever made it's to take away.
   */
  static async at(root: string): Promise<OnDisk> {
    const bridge = await Bridge.open(root);
    return new OnDisk(null, bridge.root, bridge);
  }

  /**
   * Make a project and open it. `files` are its files beside its `zeff.toml`, which names it
   * `name`; the folders above each are made. `folder` is what its folder is called. With
   * `engineWords`, the window's engine programs are started with those words more
   * (`NO_CLOCK`).
   */
  static async make(
    files: Given = {},
    {
      name = "Wages panel",
      folder = "wages-panel",
      folders = [] as string[],
      engineWords = undefined as string[] | undefined,
    } = {},
  ): Promise<OnDisk> {
    const top = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "zemp-desktop-"));
    const root = path.join(top, folder);
    fs.mkdirSync(root);
    fs.mkdirSync(path.join(top, "elsewhere"));
    const all: Given = {
      "zeff.toml": `[project]\nname = ${JSON.stringify(name)}\nzeff = "${ZEFF_NEW.engine}"\nedition = "preview"\n`,
      ...files,
    };
    for (const [at, content] of Object.entries(all)) {
      fs.mkdirSync(path.dirname(path.join(root, at)), { recursive: true });
      fs.writeFileSync(path.join(root, at), content);
    }
    for (const at of folders) fs.mkdirSync(path.join(root, at), { recursive: true });
    try {
      // The program that starts the engine with those words lies beside the project, and
      // goes with it.
      const engine =
        engineWords === undefined
          ? undefined
          : engineWith(engineWords, path.join(top, "engine-with"));
      return new OnDisk(top, root, await Bridge.open(root, engine));
    } catch (why) {
      fs.rmSync(top, { recursive: true, force: true });
      throw why;
    }
  }

  /** A project as the command line makes one: what `zeff new wages-panel` leaves, and nothing else. */
  static asZeffNew(): Promise<OnDisk> {
    return OnDisk.make(ZEFF_NEW.files, {
      name: ZEFF_NEW.name,
      folder: ZEFF_NEW.name,
      folders: ZEFF_NEW.folders,
    });
  }

  /** The place on the disk of a path of the project. */
  at(inside: string): string {
    return path.join(this.root, inside);
  }

  /** The text of a file of the project, or `null` where there is none. */
  text(inside: string): string | null {
    return this.bytes(inside)?.toString("utf8") ?? null;
  }

  /** The bytes of a file of the project, or `null` where there is none. */
  bytes(inside: string): Buffer | null {
    try {
      return fs.readFileSync(this.at(inside));
    } catch {
      return null;
    }
  }

  /** What lies at a path of the project, a link not followed. */
  what(inside: string): "file" | "folder" | "link" | null {
    const about = fs.lstatSync(this.at(inside), { throwIfNoEntry: false });
    if (about === undefined) return null;
    return about.isSymbolicLink() ? "link" : about.isDirectory() ? "folder" : "file";
  }

  /** Everything under a folder of the disk (`allUnder`): the project's own, where none is named. */
  all(from = this.root): string[] {
    return allUnder(from);
  }

  /** Write a file of the project as another program would: in place, with no word to the app. */
  put(inside: string, content: string | Uint8Array): void {
    fs.mkdirSync(path.dirname(this.at(inside)), { recursive: true });
    fs.writeFileSync(this.at(inside), content);
  }

  /** Write a file beside the project, in the folder that is not the project's. */
  putElsewhere(name: string, content: string | Uint8Array): string {
    const at = path.join(this.elsewhere, name);
    fs.mkdirSync(path.dirname(at), { recursive: true });
    fs.writeFileSync(at, content);
    return at;
  }

  /** Make a link in the project that leads to `target`, a place on the disk. */
  link(target: string, inside: string): void {
    fs.mkdirSync(path.dirname(this.at(inside)), { recursive: true });
    fs.symlinkSync(target, this.at(inside));
  }

  /**
   * Mark a file or a folder of the project read only, as Get Info in the Finder does, or
   * give it back to be written.
   */
  readOnly(inside: string, marked = true): void {
    const folder = fs.statSync(this.at(inside)).isDirectory();
    fs.chmodSync(this.at(inside), marked ? (folder ? 0o555 : 0o444) : folder ? 0o755 : 0o644);
  }

  /** Make a folder of the project, as another program would. */
  folder(inside: string): void {
    fs.mkdirSync(this.at(inside), { recursive: true });
  }

  /** Remove a file or a folder of the project, as another program would. */
  remove(inside: string): void {
    fs.rmSync(this.at(inside), { recursive: true, force: true });
  }

  /** Move the project's folder away, as a reader might in the Finder while it is open. */
  moveAway(): string {
    const moved = `${this.root}-moved`;
    fs.renameSync(this.root, moved);
    return moved;
  }

  /** End the bridge and take the temporary folder away, where it is this project's. */
  async close(): Promise<void> {
    await this.bridge.close();
    if (this.#top !== null) fs.rmSync(this.#top, { recursive: true, force: true });
  }
}
