// A stand-in for the app's core, for the tests of the page in a browser (release 0.1, steps 3
// to 4d). The page asks the core through Tauri's one way in, and a test puts this in its
// place: it answers as it was scripted, notes everything asked, and refuses any command that
// is not one of the core's, so that a page reaching for anything else fails its test.
//
// A new project is made the same way: where a test puts the bridge behind the start window,
// **Create** is carried to it, and the core's own code makes the project in a real folder.
// The choice of a place, which in the app is the reader's in the system's own dialog, is the
// test's here; the bridge is told of it as the core is. A zip is opened the same way: the
// file the test's reader chooses is read by the bridge, proved by the page itself, and made a
// real folder by the core's own code behind the bridge.
//
// What the page asks of a project's files is not scripted. It is carried to the bridge of the
// tests (`../bridge.ts`), behind which the app's core holds a real folder: so what a test
// sees of a folder is what the app does with one, and what is typed is kept and written by
// the core's own code. A file crosses here as Tauri carries it in the app: its bytes as they
// are, and the path of a file to be written beside them. What a text to be kept was typed
// over crosses as the page sent it, untouched: the bridge reads it by the core's own code.
//
// The window's engine programs are behind the bridge too (step 5b): the core's own code
// starts the real engine program on the project's folder, and its bytes cross here as Tauri
// carries them in the app. What the page asks of them is noted apart from the rest
// (`engineAsked`), since a page asks for what its program wrote for as long as it lives; and
// the bytes that cross to the page are counted, by the command that gave them (`given`).
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { TOKENS, type Token } from "../../lite/src/theme/tokens";
import lite from "../../lite/package.json" with { type: "json" };
import manifest from "../../package.json" with { type: "json" };
import kept from "../kept/zeff-new.json" with { type: "json" };
import type {
  Opening,
  Place,
  Recent,
  Refusal,
  StartWindow,
  ThisWindow,
  View,
} from "../../src/core/core";
import type { Answer, Bridge, EngineAsked } from "../bridge";

/** Where the core says a new project is made, to the tests' reader: Zeff, in the documents. */
export const USUAL: Place = { folder: "/Users/reader/Documents/Zeff", shown: "~/Documents/Zeff" };

/** The view where the reader has chosen nothing: as the computer is, and the standard size. */
export const USUAL_VIEW: View = { theme: "computer", text: "standard" };

/** The start window as the core describes it when no project is open. */
export const START: StartWindow = {
  kind: "start",
  open: "No project open",
  place: USUAL,
  begin: null,
  view: USUAL_VIEW,
  checking: false,
};

/** Where the build writes the zips of the example projects (`tools/examples.mjs`). */
export const EXAMPLES = fileURLToPath(new URL("../../target/examples", import.meta.url));

/** What the stand-in answers. */
export interface Script {
  window: ThisWindow;
  /**
   * How late each coming answer to `this_window` is, in milliseconds and in the order asked;
   * at once, where nothing is given. What is answered is what held when it was asked.
   */
  late?: number[];
  recents?: Recent[];
  /** What `open_folder` answers; the choice given up, by default. */
  folderOpening?: Opening;
  /** What `open_project` answers, by folder; opened, by default. */
  openings?: Record<string, Opening>;
  /**
   * The place the reader chooses in the system's dialog when **Choose place** is pressed;
   * the choice given up, by default.
   */
  placeChosen?: Place | null;
  /**
   * The file the reader chooses in the system's dialog when **Open a zip** is pressed, by its
   * place on the disk; the choice given up, by default. The bridge reads it, as the core does.
   */
  zipChosen?: string | null;
  /** The folder in which the build wrote the zips of the example projects; set by `standIn`. */
  examples?: string;
  /**
   * Where the reader chooses to save the zip in the system's dialog when **Export project**
   * is chosen, as a window shows a place; the choice given up, by default.
   */
  exportPlace?: string | null;
  /** What `export_project` is refused with, where the zip cannot be written there. */
  exportRefused?: Refusal;
  /**
   * Where the reader chooses to save a result of Output, as the core shows a place; `null`,
   * or nothing given, where no place is chosen. And what `export_result` is refused with.
   */
  resultPlace?: string | null;
  resultRefused?: Refusal;
  /**
   * Where no bridge stands behind the start window: what `new_project` answers, by the name
   * asked for, an opening or the core's refusal. Made and opened, by default.
   */
  makings?: Record<string, Opening | { refused: Refusal }>;
  /**
   * What `engine_start` is refused with, where the engine program cannot be started: the
   * core's own refusal. Started by the bridge, where nothing is given.
   */
  engineRefused?: Refusal;
  /** Commands that fail, as the core fails one: with words. */
  fails?: string[];
  /**
   * How late the answer to a command is, in milliseconds: to one on a file by the command
   * and the path, as `files_read notes.txt`, and to one that makes a project by the command
   * alone, as `new_project`; at once, where nothing is given.
   */
  slow?: Record<string, number>;
}

export interface Asked {
  command: string;
  args: Record<string, unknown>;
}

interface Held extends Script {
  asked: Asked[];
  /** How many times `this_window` has been answered. */
  answered: number;
  /**
   * The commands on files that have been answered, each with its path, in the order answered;
   * and among them `leaving_given`, the page's word that the core holds everything typed.
   */
  filesAnswered: string[];
  /** How many texts of each file are on their way to the core now, and the most there were at once. */
  keeping: Record<string, number>;
  mostKeeping: number;
  /** The folders of the projects the bridge made, in the order made. */
  made: string[];
  /** What the page asked of its engine programs, in order: the command, and what went with it. */
  engineAsked: { command: string; which?: string; number?: number; piece?: number }[];
  /** The zips the page gave to be saved, in order: the name each was offered under, and its bytes. */
  exported: { name: string; hex: string }[];
  /** The results of Output that were exported: each by its name, its bytes as hexadecimal digits. */
  results: { name: string; hex: string }[];
  /** The bytes given to the page, counted by the command that gave them. */
  given: Record<string, number>;
  /** The most bytes one answer gave the page. */
  mostGiven: number;
}

declare global {
  interface Window {
    __core: Held;
    /** The bridge of the tests, where a test has put a real folder behind the stand-in. */
    __bridge?: (
      command: string,
      path: string,
      hex?: string,
      name?: string,
      over?: string,
    ) => Promise<Answer>;
    /** The bridge's keeping of the window's engine programs, where a test has put it there. */
    __engine?: (command: string, given: EngineAsked) => Promise<Answer>;
  }
}

/**
 * Put the stand-in in the core's place, before the page starts. `behind` is the bridge that
 * holds the project's folder, for a window of a project, or that makes new projects, for the
 * start window; without it the stand-in has no folder, and a page that asks for a file fails
 * its test.
 */
export async function standIn(page: Page, script: Script, behind?: Bridge): Promise<void> {
  if (behind !== undefined) {
    await page.exposeFunction(
      "__bridge",
      (command: string, path: string, hex?: string, name?: string, over?: string) =>
        behind.ask(command, path, hex ?? undefined, name ?? undefined, over ?? undefined),
    );
    await page.exposeFunction("__engine", (command: string, given: EngineAsked) =>
      behind.engine(command, given),
    );
  }
  await page.addInitScript(
    (given) => {
      const held: Held = {
        ...given,
        asked: [],
        answered: 0,
        filesAnswered: [],
        keeping: {},
        mostKeeping: 0,
        made: [],
        exported: [],
        results: [],
        engineAsked: [],
        given: {},
        mostGiven: 0,
      };
      window.__core = held;
      const hexOf = (bytes: Uint8Array): string =>
        [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      const bytesOf = (hex: string): Uint8Array =>
        Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
      /** Count the bytes an answer gives the page. */
      const counted = (command: string, bytes: Uint8Array): Uint8Array => {
        held.given[command] = (held.given[command] ?? 0) + bytes.length;
        held.mostGiven = Math.max(held.mostGiven, bytes.length);
        return bytes;
      };
      /**
       * A command on the window's engine programs, carried to the bridge and back as Tauri
       * carries it: the bytes for a program as they are, with the program's number and the
       * piece's beside them; and what a program wrote as its bytes, or `{ended}`.
       */
      const engine = async (
        command: string,
        args: unknown,
        options?: { headers?: Record<string, string> },
      ): Promise<unknown> => {
        const asked: EngineAsked = {};
        if (command === "engine_send") {
          if (!(args instanceof Uint8Array)) throw "engine_send was not given bytes";
          const number = options?.headers?.["zemp-engine"];
          const piece = options?.headers?.["zemp-piece"];
          if (!/^\d+$/.test(number ?? "") || !/^\d+$/.test(piece ?? "")) {
            throw "engine_send was not given the program's number and the piece's";
          }
          asked.number = Number(number);
          asked.piece = Number(piece);
          asked.hex = hexOf(args);
        } else if (command === "engine_start") {
          asked.which = String((args as Record<string, unknown>)["which"]);
        } else {
          asked.number = Number((args as Record<string, unknown>)["number"]);
        }
        const noted: Held["engineAsked"][number] = { command };
        if (asked.which !== undefined) noted.which = asked.which;
        if (asked.number !== undefined) noted.number = asked.number;
        if (asked.piece !== undefined) noted.piece = asked.piece;
        held.engineAsked.push(noted);
        if (held.fails?.includes(command)) throw `the core could not answer ${command}`;
        if (command === "engine_start" && held.engineRefused !== undefined)
          throw held.engineRefused;
        if (window.__engine === undefined) {
          throw `this test put no engine behind the core, and the page asked ${command}`;
        }
        const late = held.slow?.[command] ?? 0;
        if (late > 0) await new Promise((wait) => setTimeout(wait, late));
        const answer = await window.__engine(command, asked);
        if ("refused" in answer) throw answer.refused;
        if ("error" in answer) throw answer.error;
        if (command === "engine_take") {
          const taken = answer.ok as { bytes?: string; ended?: string };
          if (taken.bytes === undefined) return { ended: taken.ended ?? "" };
          return counted(command, bytesOf(taken.bytes)).buffer;
        }
        return answer.ok;
      };
      /** A command on the project's files, carried to the bridge and back as Tauri carries it. */
      const files = async (
        command: string,
        args: unknown,
        options?: { headers?: Record<string, string> },
      ): Promise<unknown> => {
        let path: string;
        let hex: string | undefined;
        // Beside a text to be kept: what the page says of what it was typed over, as it says it.
        let over: string | undefined;
        if (command === "files_write" || command === "files_keep") {
          // The message is the file's bytes themselves; its path travels beside them, as the
          // hexadecimal digits of its bytes.
          if (!(args instanceof Uint8Array)) throw `${command} was not given a file's bytes`;
          const sent = options?.headers?.["zemp-path"];
          if (typeof sent !== "string" || !/^([0-9a-f]{2})*$/.test(sent)) {
            throw `${command} was not given its path as hexadecimal digits`;
          }
          path = new TextDecoder("utf-8", { fatal: true }).decode(bytesOf(sent));
          hex = hexOf(args);
          if (command === "files_keep") over = options?.headers?.["zemp-over"];
        } else {
          path = String((args as Record<string, unknown>)["path"]);
        }
        held.asked.push({ command, args: over === undefined ? { path } : { path, over } });
        if (held.fails?.includes(command)) throw `the core could not answer ${command}`;
        if (window.__bridge === undefined) {
          throw `this test put no folder behind the core, and the page asked ${command}`;
        }
        if (command === "files_keep") {
          const now = (held.keeping[path] ?? 0) + 1;
          held.keeping[path] = now;
          held.mostKeeping = Math.max(held.mostKeeping, now);
        }
        const answer = await window.__bridge(command, path, hex, undefined, over);
        const late = held.slow?.[`${command} ${path}`] ?? 0;
        if (late > 0) await new Promise((wait) => setTimeout(wait, late));
        if (command === "files_keep") held.keeping[path] = (held.keeping[path] ?? 1) - 1;
        held.filesAnswered.push(`${command} ${path}`);
        if ("refused" in answer) throw answer.refused;
        if ("error" in answer) throw answer.error;
        // A file is given as its bytes, as they are.
        if (command === "files_read") {
          return answer.ok === null ? null : counted(command, bytesOf(answer.ok as string)).buffer;
        }
        return answer.ok;
      };
      /**
       * A command by which a project is made. With the bridge behind the start window, the
       * core's own code answers: the place the test's reader chooses is told to it as the core
       * is told of a choice in the system's dialog, and the project is made on the disk.
       * Without it, the answer is the one scripted.
       */
      const starting = async (
        command: string,
        args: Record<string, unknown> | Uint8Array,
        options?: { headers?: Record<string, string> },
      ): Promise<unknown> => {
        // A file of a zip crosses as a file to be written does: its bytes, and its path beside
        // them. It is noted by its path and its size.
        let file: { path: string; hex: string } | undefined;
        if (command === "zip_file") {
          if (!(args instanceof Uint8Array)) throw "zip_file was not given a file's bytes";
          const sent = options?.headers?.["zemp-path"];
          if (typeof sent !== "string" || !/^([0-9a-f]{2})*$/.test(sent)) {
            throw "zip_file was not given its path as hexadecimal digits";
          }
          file = {
            path: new TextDecoder("utf-8", { fatal: true }).decode(bytesOf(sent)),
            hex: hexOf(args),
          };
          args = { path: file.path, size: args.length };
        } else if (args instanceof Uint8Array) {
          throw `${command} was given bytes, and takes none`;
        }
        held.asked.push({ command, args });
        if (held.fails?.includes(command)) throw `the core could not answer ${command}`;
        const late = held.slow?.[command] ?? 0;
        if (late > 0) await new Promise((wait) => setTimeout(wait, late));
        const carried = async (path: string, name?: string, hex?: string): Promise<unknown> => {
          if (window.__bridge === undefined) throw "no bridge stands behind this start window";
          const answer = await window.__bridge(command, path, hex, name);
          if ("refused" in answer) throw answer.refused;
          if ("error" in answer) throw answer.error;
          return answer.ok;
        };
        if (command === "choose_place") {
          const chosen = held.placeChosen ?? null;
          if (chosen === null || window.__bridge === undefined) return chosen;
          return carried(chosen.folder);
        }
        const opened: Opening = { outcome: "opened", label: "project-1", said: null };
        switch (command) {
          case "choose_zip": {
            const chosen = held.zipChosen ?? null;
            if (chosen === null || window.__bridge === undefined) return null;
            // The file as it crosses in the app: its bytes, as they are.
            return bytesOf((await carried(chosen)) as string).buffer;
          }
          // An example project: its zip as the build wrote it, where the app has it among its
          // own files.
          case "example_zip":
            return bytesOf((await carried(held.examples ?? "", String(args["name"]))) as string)
              .buffer;
          case "zip_begin":
            return carried(String(args["place"]));
          case "zip_file":
            return carried(file?.path ?? "", undefined, file?.hex);
          case "zip_folder":
            return carried(String(args["path"]));
          case "zip_finish": {
            const made = (await carried("", String(args["zip"]))) as { folder: string };
            held.made.push(made.folder);
            return opened;
          }
        }
        const name = String(args["name"]);
        if (window.__bridge === undefined) {
          const scripted = held.makings?.[name] ?? opened;
          if ("refused" in scripted) throw scripted.refused;
          return scripted;
        }
        const made = (await carried(String(args["place"]), name)) as { folder: string };
        held.made.push(made.folder);
        return opened;
      };
      const STARTING = [
        "choose_place",
        "new_project",
        "choose_zip",
        "example_zip",
        "zip_begin",
        "zip_file",
        "zip_folder",
        "zip_finish",
      ];
      const FILES = [
        "files_list",
        "files_kind",
        "files_read",
        "files_write",
        "files_make",
        "files_remove",
        "files_keep",
        "files_kept",
        "files_forget",
      ];
      const ENGINE = ["engine_start", "engine_send", "engine_take", "engine_end"];
      /**
       * Export project, as the core answers it: the zip is the message itself, and the name it
       * is offered under travels beside it. Nothing is written here: the zip is kept for the
       * test to read, and the answer says where the reader chose, or that none was chosen.
       */
      const exporting = (
        args: unknown,
        options?: { headers?: Record<string, string> },
      ): unknown => {
        if (!(args instanceof Uint8Array)) throw "export_project was not given a zip's bytes";
        const sent = options?.headers?.["zemp-path"];
        if (sent === undefined || !/^([0-9a-f]{2})+$/.test(sent)) {
          throw "export_project was not given its name as hexadecimal digits";
        }
        const name = new TextDecoder().decode(bytesOf(sent));
        held.asked.push({ command: "export_project", args: { name, bytes: args.length } });
        if (held.exportRefused !== undefined) throw held.exportRefused;
        const place = held.exportPlace ?? null;
        if (place === null) return null;
        held.exported.push({ name, hex: hexOf(args) });
        return { shown: place, bytes: args.length };
      };
      /** Export of one result, as the core answers it: its bytes are kept for the test to read. */
      const exportingResult = (
        args: unknown,
        options?: { headers?: Record<string, string> },
      ): unknown => {
        if (!(args instanceof Uint8Array)) throw "export_result was not given the result's bytes";
        const sent = options?.headers?.["zemp-path"];
        if (sent === undefined || !/^([0-9a-f]{2})+$/.test(sent)) {
          throw "export_result was not given its name as hexadecimal digits";
        }
        const name = new TextDecoder().decode(bytesOf(sent));
        held.asked.push({ command: "export_result", args: { name, bytes: args.length } });
        if (!/^[^/\\.][^/\\]*\.(txt|svg|md|pdf)$/.test(name)) {
          throw {
            code: "ill-asked",
            said: "Zemp Desktop asked for something without saying what the result is to be called.",
          };
        }
        if (held.resultRefused !== undefined) throw held.resultRefused;
        const place = held.resultPlace ?? null;
        if (place === null) return null;
        held.results.push({ name, hex: hexOf(args) });
        return { shown: place, bytes: args.length };
      };
      const invoke = (
        command: string,
        args: Record<string, unknown> = {},
        options?: { headers?: Record<string, string> },
      ): Promise<unknown> => {
        if (command === "export_project") {
          return new Promise((answer) => answer(exporting(args, options)));
        }
        if (command === "export_result") {
          return new Promise((answer) => answer(exportingResult(args, options)));
        }
        if (FILES.includes(command)) return files(command, args, options);
        if (ENGINE.includes(command)) return engine(command, args, options);
        if (STARTING.includes(command)) return starting(command, args, options);
        held.asked.push({ command, args });
        if (held.fails?.includes(command)) {
          return Promise.reject(`the core could not answer ${command}`);
        }
        switch (command) {
          case "this_window": {
            const told = held.window;
            // The notes of a window are given once, and so is what the start window is to begin.
            if (told.kind === "project") held.window = { ...told, notes: [] };
            else held.window = { ...told, begin: null };
            const late = held.late?.shift() ?? 0;
            return new Promise((answer) => {
              const give = (): void => {
                held.answered += 1;
                answer(told);
              };
              if (late === 0) give();
              else setTimeout(give, late);
            });
          }
          case "recent_projects":
            return Promise.resolve(held.recents ?? []);
          case "open_folder":
            return Promise.resolve(
              held.folderOpening ?? { outcome: "cancelled", label: null, said: null },
            );
          case "open_project":
            return Promise.resolve(
              held.openings?.[String(args["folder"])] ?? {
                outcome: "opened",
                label: "project-1",
                said: null,
              },
            );
          case "check_drawn":
            return Promise.resolve(undefined);
          case "ask_for_zip":
            return Promise.resolve(null);
          case "set_view": {
            // The view is the whole app's: the window is told to ask again, as every window
            // of the app is, and what it is then told holds the view chosen.
            const view = args["view"] as ThisWindow["view"];
            held.window = { ...held.window, view };
            setTimeout(() => window.dispatchEvent(new Event("zemp-desktop:told")), 0);
            return Promise.resolve(view);
          }
          case "copy_text":
            // What was asked is noted with the rest; no clipboard is written to.
            return Promise.resolve(null);
          case "leaving_given":
            // The page's word that the core holds everything typed. No window closes here: it
            // is noted among the commands on files, in its order.
            held.filesAnswered.push("leaving_given");
            return Promise.resolve(null);
          default:
            return Promise.reject(`the core has no command ${command}`);
        }
      };
      Object.defineProperty(window, "__TAURI_INTERNALS__", { value: { invoke } });
    },
    { examples: EXAMPLES, ...script },
  );
}

/** The start window's table of the projects opened last, and not that of its examples. */
export const projects = (page: Page): Locator => page.locator("table:not([data-examples])");

/** Everything the page has asked of the core, in order. */
export const asked = (page: Page): Promise<Asked[]> => page.evaluate(() => window.__core.asked);

/** How many times the page has been answered what its window is. */
export const answered = (page: Page): Promise<number> =>
  page.evaluate(() => window.__core.answered);

/** The commands on files the page has been answered, each with its path, in the order answered. */
export const filesAnswered = (page: Page): Promise<string[]> =>
  page.evaluate(() => window.__core.filesAnswered);

/** The folders of the projects the bridge behind the start window made, in the order made. */
export const made = (page: Page): Promise<string[]> => page.evaluate(() => window.__core.made);

/** The zips the page gave to be saved, in order: the name each was offered under, and its bytes. */
export const exported = async (page: Page): Promise<{ name: string; bytes: Uint8Array }[]> =>
  (await page.evaluate(() => window.__core.exported)).map((one) => ({
    name: one.name,
    bytes: Uint8Array.from(one.hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16)),
  }));

/** What the page asked of its engine programs, in order. */
export const engineAsked = (page: Page): Promise<Held["engineAsked"]> =>
  page.evaluate(() => window.__core.engineAsked);

/** The bytes given to the page, counted by the command that gave them, and the most in one answer. */
export const given = (page: Page): Promise<{ by: Record<string, number>; most: number }> =>
  page.evaluate(() => ({ by: window.__core.given, most: window.__core.mostGiven }));

/** The most texts of one file that were on their way to the core at once. */
export const mostKeeping = (page: Page): Promise<number> =>
  page.evaluate(() => window.__core.mostKeeping);

/** The commands the page has asked for, in order. */
export const commands = async (page: Page): Promise<string[]> =>
  (await asked(page)).map((one) => one.command);

/** Change what the stand-in answers from now on. */
export const rescript = (page: Page, next: Partial<Script>): Promise<void> =>
  page.evaluate((given) => {
    Object.assign(window.__core, given);
  }, next);

/** A colour of Lite's table as a browser reports a computed colour. */
export function colour(token: Token, theme: "light" | "dark"): string {
  const value = Number.parseInt(TOKENS[token][theme].slice(1), 16);
  return `rgb(${value >> 16}, ${(value >> 8) & 255}, ${value & 255})`;
}

/** A `zeff.toml`, as `zeff new` writes one. */
export const zeffToml = (name: string, zeff = "0.11.0"): string =>
  `[project]\nname = ${JSON.stringify(name)}\nzeff = "${zeff}"\nedition = "preview"\n`;

/** The versions as the status bar writes them: a patch of 0 is left out. */
const shown = (version: string): string => version.replace(/^(\d+\.\d+)\.0(?=$|-)/, "$1");
export const RUNNING = [
  `Zemp Desktop ${shown(manifest.version)}`,
  `Zemp Lite ${shown(lite.version)}`,
];

/** The engine as the foot of a project's window names it, from what its program reports. */
export const ZEFF = `Zeff ${shown(kept.engine)}`;

/** The memory a run may use, as the foot of a project's window says it on this computer. */
export const BUDGET = /^A run may use [\d,]+ MB$/;

/**
 * Note every address the page loads from, and every fault it throws. A page of the app loads
 * its own files and nothing else (Zemp Specification, section 13).
 */
export function watch(page: Page): { faults: string[]; outside: () => string[] } {
  const faults: string[] = [];
  const loaded: string[] = [];
  page.on("pageerror", (error) => faults.push(error.message));
  page.on("request", (request) => loaded.push(request.url()));
  return {
    faults,
    outside: () => {
      const own = new URL(page.url()).origin;
      return loaded.filter((url) => !url.startsWith(`${own}/`) && !url.startsWith("data:"));
    },
  };
}

/** The results of Output the page exported, each by its name, with its text. */
export const exportedResults = async (page: Page): Promise<{ name: string; text: string }[]> =>
  (await page.evaluate(() => window.__core.results)).map((one) => ({
    name: one.name,
    text: Buffer.from(one.hex, "hex").toString("utf8"),
  }));
