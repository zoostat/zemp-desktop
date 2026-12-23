// The bridge of the tests, from the tests' side (release 0.1, step 4a). A page tested in a
// browser has no app behind it; the bridge stands there in the app's place: a small program
// (`src-tauri/bridge`) that opens one project as a window of the app does and answers the
// page's commands on its files, by the core's own code. This module makes a project in a
// temporary folder of the computer, starts the bridge on it, and carries questions to it and
// answers back. The unit tests use it under Zemp Lite's own code, and the browser tests under
// the page itself (`browser/core.ts`).
//
// `npm run build:bridge` builds the program; the routine does so before the tests that use it.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import type { Entry } from "../lite/src/project/folder";
import type { Files, Keeping, Refusal } from "../src/core/core";
import kept from "./kept/zeff-new.json" with { type: "json" };

/** The bridge's program, as `npm run build:bridge` leaves it. */
export const PROGRAM = fileURLToPath(
  new URL("../src-tauri/target/release/bridge", import.meta.url),
);

/** One answer of the bridge, as it writes it: done, refused as the app refuses, or not a question. */
export type Answer = { ok: unknown } | { refused: Refusal } | { error: string };

/** Bytes as hexadecimal digits, the form in which a file crosses the bridge. */
export const hexOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");
export const bytesOf = (hex: string): Uint8Array => new Uint8Array(Buffer.from(hex, "hex"));

/** The bridge, started on one project and holding it as a window of the app would. */
export class Bridge {
  /** The project's folder, by its one true path, as the bridge says it. */
  readonly root: string;
  /** What the project is called. */
  readonly name: string;
  readonly #program: ChildProcessWithoutNullStreams;
  /** Who waits for an answer, by the number of the question. */
  readonly #waiting: Map<number, (answer: Answer) => void>;
  readonly #ended: Promise<void>;
  #asked = 0;

  private constructor(
    program: ChildProcessWithoutNullStreams,
    ready: { root: string; name: string },
    waiting: Map<number, (answer: Answer) => void>,
    ended: Promise<void>,
  ) {
    this.#program = program;
    this.root = ready.root;
    this.name = ready.name;
    this.#waiting = waiting;
    this.#ended = ended;
  }

  /** Start the bridge on a project's folder. It fails, with the app's words, where the app would not open it. */
  static open(folder: string): Promise<Bridge> {
    if (!fs.existsSync(PROGRAM)) {
      return Promise.reject(
        new Error(`the bridge is not built: ${PROGRAM} is not there (npm run build:bridge)`),
      );
    }
    return new Promise((opened, failed) => {
      const program = spawn(PROGRAM, [folder], { stdio: ["pipe", "pipe", "pipe"] });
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
            const ready = said["ready"] as { root: string; name: string };
            bridge = new Bridge(program, ready, waiting, ended);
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

  /** Ask the bridge one question; `hex` is a file's bytes, for a file to be written. */
  ask(command: string, at: string, hex?: string): Promise<Answer> {
    const id = ++this.#asked;
    return new Promise((answered) => {
      this.#waiting.set(id, answered);
      this.#program.stdin.write(`${JSON.stringify({ id, command, path: at, hex })}\n`);
    });
  }

  /** End the bridge, which gives the project up. */
  async close(): Promise<void> {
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
 * `core.keeping` is in the app. The bridge keeps and writes by the core's own code.
 */
export function keepingOver(bridge: Bridge): Keeping {
  const ask = async (command: string, at: string, bytes?: Uint8Array): Promise<void> => {
    const answer = await bridge.ask(command, at, bytes === undefined ? undefined : hexOf(bytes));
    if ("refused" in answer) throw answer.refused;
    if ("error" in answer) throw new Error(answer.error);
  };
  return {
    keep: (at, bytes) => ask("files_keep", at, bytes),
    kept: (at) => ask("files_kept", at),
  };
}

/** What a test puts in a project: each file by its path, with its text or its bytes. */
export type Given = Record<string, string | Uint8Array>;

/** What `zeff new` makes, as it is kept (`tools/zeff-new.mjs`): its files, and its folders. */
export const ZEFF_NEW: { name: string; engine: string; folders: string[]; files: Given } = kept;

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
  readonly #top: string;

  private constructor(top: string, root: string, bridge: Bridge) {
    this.#top = top;
    this.root = root;
    this.elsewhere = path.join(top, "elsewhere");
    this.bridge = bridge;
  }

  /**
   * Make a project and open it. `files` are its files beside its `zeff.toml`, which names it
   * `name`; the folders above each are made. `folder` is what its folder is called.
   */
  static async make(
    files: Given = {},
    { name = "Wages panel", folder = "wages-panel", folders = [] as string[] } = {},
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
      return new OnDisk(top, root, await Bridge.open(root));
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

  /**
   * Everything under a folder of the disk, each by its path from it, in order: a file as it
   * is, a folder that holds nothing with `/` after it, and a link with ` -> ` and where it
   * leads. The project's own folder, where none is named.
   */
  all(from = this.root): string[] {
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

  /** End the bridge and take the temporary folder away. */
  async close(): Promise<void> {
    await this.bridge.close();
    fs.rmSync(this.#top, { recursive: true, force: true });
  }
}
