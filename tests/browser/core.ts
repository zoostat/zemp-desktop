// A stand-in for the app's core, for the tests of the page in a browser (release 0.1, step 3).
// The page asks the core through Tauri's one way in, and a test puts this in its place: it
// answers as it was scripted, notes everything asked, and refuses any command that is not one
// of the core's five, so that a page reaching for anything else fails its test. From step 4 a
// small program holds a real folder behind it; at this step what the core does with a folder
// is tested in the core itself (`src-tauri/core`) and in the built app (`npm run check:app`).
import type { Page } from "@playwright/test";
import { TOKENS, type Token } from "../../lite/src/theme/tokens";
import lite from "../../lite/package.json" with { type: "json" };
import manifest from "../../package.json" with { type: "json" };
import type { Opening, Recent, StartWindow, ThisWindow } from "../../src/core/core";

/** The start window as the core describes it when no project is open. */
export const START: StartWindow = { kind: "start", open: "No project open", checking: false };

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
  /** Commands that fail, as the core fails one: with words. */
  fails?: string[];
}

export interface Asked {
  command: string;
  args: Record<string, unknown>;
}

interface Held extends Script {
  asked: Asked[];
  /** How many times `this_window` has been answered. */
  answered: number;
}

declare global {
  interface Window {
    __core: Held;
  }
}

/** Put the stand-in in the core's place, before the page starts. */
export async function standIn(page: Page, script: Script): Promise<void> {
  await page.addInitScript((given) => {
    const held: Held = { ...given, asked: [], answered: 0 };
    window.__core = held;
    const invoke = (command: string, args: Record<string, unknown> = {}): Promise<unknown> => {
      held.asked.push({ command, args });
      if (held.fails?.includes(command)) {
        return Promise.reject(`the core could not answer ${command}`);
      }
      switch (command) {
        case "this_window": {
          const told = held.window;
          // The notes of a window are given once.
          if (told.kind === "project") held.window = { ...told, notes: [] };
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
        default:
          return Promise.reject(`the core has no command ${command}`);
      }
    };
    Object.defineProperty(window, "__TAURI_INTERNALS__", { value: { invoke } });
  }, script);
}

/** Everything the page has asked of the core, in order. */
export const asked = (page: Page): Promise<Asked[]> => page.evaluate(() => window.__core.asked);

/** How many times the page has been answered what its window is. */
export const answered = (page: Page): Promise<number> =>
  page.evaluate(() => window.__core.answered);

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
export const zeffToml = (name: string, zeff = "0.10.0"): string =>
  `[project]\nname = ${JSON.stringify(name)}\nzeff = "${zeff}"\nedition = "preview"\n`;

/** The versions as the status bar writes them: a patch of 0 is left out. */
const shown = (version: string): string => version.replace(/^(\d+\.\d+)\.0(?=$|-)/, "$1");
export const RUNNING = [
  `Zemp Desktop ${shown(manifest.version)}`,
  `Zemp Lite ${shown(lite.version)}`,
];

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
