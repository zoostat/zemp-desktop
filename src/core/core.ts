// What the page asks of the app's core, and all of it: the commands of
// `src-tauri/commands.in`, each with the shape of its answer. The page reaches the core through
// nothing else, and the core reaches the page only to say "ask again" (`TOLD`), "give what
// you hold: the window is closing" (`LEAVING`) and "open Help" (`HELPED`).
import { invoke } from "@tauri-apps/api/core";
import type { Entry } from "$lite/project/folder";
import type { EngineCommands, Taken } from "../engine/piped";
import { OVER_HEADER, sentOf, type Disk } from "./kept";

/** A place for a new project: the folder, and the same as a window shows it. */
export interface Place {
  /** Where the place lies. */
  folder: string;
  /** The same, from the reader's own folder (`~/…`). */
  shown: string;
}

/** What the start window is asked to begin when New project is chosen from the menu. */
export const NEW_PROJECT = "new-project";

/** What it is asked to begin when Open a zip is chosen from the menu: the choice of a zip. */
export const OPEN_ZIP = "open-zip";

/** The start window, as the core says what this window is. */
/**
 * How the reader chose to see the app, in every window of it: light, dark or as the computer
 * is, and the size of the text. The words are Zemp Lite's own (`$lite/theme/theme.ts`,
 * `$lite/theme/textsize.ts`) and the core's (`src-tauri/core/src/view.rs`).
 */
export interface View {
  theme: "computer" | "light" | "dark";
  text: "standard" | "large" | "larger";
}

export interface StartWindow {
  kind: "start";
  /** What its foot says of the projects open, each in a window of its own. */
  open: string;
  /**
   * Where a new project is made unless the reader chooses another place; `null` where the
   * system names no folder of documents.
   */
  place: Place | null;
  /** What the window is to begin, said once: `NEW_PROJECT` or `OPEN_ZIP`, asked for from the menu. */
  begin: string | null;
  /** How the reader chose to see the app. */
  view: View;
  /** Whether the app is checking itself, and wants to be told what was drawn. */
  checking: boolean;
}

/** The window of a project. */
export interface ProjectWindow {
  kind: "project";
  /** Where the project lies. */
  folder: string;
  /** The same, as the window shows it: from the reader's own folder (`~/…`). */
  shown: string;
  /** What the project is called. */
  name: string;
  /** The text of its `zeff.toml` as it stands, or `null` if it can no longer be read. */
  manifest: string | null;
  /** What this window is to say, each given once. */
  notes: string[];
  /** How the reader chose to see the app. */
  view: View;
  checking: boolean;
}

export type ThisWindow = StartWindow | ProjectWindow;

/** A project opened before, as the start window lists it. */
export interface Recent {
  folder: string;
  shown: string;
  /** The text of its `zeff.toml`, or `null` if the folder is no project now. */
  manifest: string | null;
  /** Why the folder is no project now, in a few words, where it is not. */
  missing: string | null;
  /** When it was last opened, in milliseconds since the start of 1970. */
  opened: number;
}

/** What came of opening a folder. */
export interface Opening {
  /** `forward`: it was open already, and its window was brought forward. */
  outcome: "opened" | "forward" | "refused" | "cancelled";
  label: string | null;
  /** What the app said, where it refused. The app has said it; the page need not. */
  said: { title: string; body: string } | null;
}

/** What the core says when it does not do what a window asked. */
export interface Refusal {
  /** The kind of refusal, by a short name: `link-out`, `read-only`, `bad-name` and the rest. */
  code: string;
  /** The sentence for the reader: what lies there, and what to do. */
  said: string;
}

/** Whether what a command failed with is a refusal of the core's, with its sentence. */
export function isRefusal(thrown: unknown): thrown is Refusal {
  if (typeof thrown !== "object" || thrown === null) return false;
  const given = thrown as Partial<Refusal>;
  return typeof given.code === "string" && typeof given.said === "string";
}

type Kind = Entry["kind"];

/**
 * The six actions on the files of the project this window holds: Zemp Lite's own six
 * (`lite/src/project/folder.ts`), answered by the core over the project's folder on the disk.
 * A path is written from the project's folder, with `/` between its parts. The core holds
 * every action inside that folder, and a window is given no other: a command names no folder.
 * What the core does not do fails with a `Refusal`.
 */
export interface Files {
  /** What the folder at `path` holds, by name; nothing where there is none. */
  list(path: string): Promise<Entry[]>;
  /** What is at `path`: a file, a folder, or nothing. */
  kind(path: string): Promise<Kind | null>;
  /** The bytes of a file, or `null` where there is none. */
  read(path: string): Promise<Uint8Array | null>;
  /** Write a file whole, making the folders above it. */
  write(path: string, bytes: Uint8Array): Promise<void>;
  /** Make a folder, and the folders above it. */
  make(path: string): Promise<void>;
  /** Remove a file, or a folder with all it holds. */
  remove(path: string): Promise<void>;
}

/**
 * Where a written file's path travels: beside the file's bytes, which are the message itself
 * and are not turned into text on the way. A header holds plain letters and digits alone, so
 * the path goes as the hexadecimal digits of its bytes.
 */
export const PATH_HEADER = "zemp-path";

const hex = (text: string): string =>
  [...new TextEncoder().encode(text)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** A file's bytes as the core gives them: as they are, or as a list of numbers. */
function bytesOf(given: unknown): Uint8Array | null {
  if (given === null || given === undefined) return null;
  if (given instanceof Uint8Array) return given;
  if (given instanceof ArrayBuffer) return new Uint8Array(given);
  if (Array.isArray(given)) return Uint8Array.from(given as number[]);
  throw new Error("the core gave a file in a form the page does not know");
}

/**
 * What the core does with what is typed in a file of this window's project
 * (`src-tauri/core/src/keeping.rs`). The window gives the text as it is typed; the core keeps
 * the latest and writes it when the typing pauses, and before the window closes. It writes a
 * text over what the window last saw of the file and over nothing else: where another program
 * has changed the file since, it writes nothing, and says so.
 */
export interface Keeping {
  /**
   * Keep the bytes a file is now to hold. It answers as soon as the core holds them. `over`
   * is what the file held when the window read it: its bytes, or `null` where no file was
   * there. The first text typed over a reading says it; a text that leaves it out was typed
   * over what the core knows the file to hold.
   */
  keep(path: string, bytes: Uint8Array, over?: Disk): Promise<void>;
  /**
   * Answers once what was kept for a file is on the disk. Where it could not be written it
   * fails with the `Refusal`, and the core keeps the text still.
   */
  kept(path: string): Promise<void>;
  /**
   * Forget what was kept for a file: its reader took the file as the disk has it, in place
   * of what was typed. Nothing of that text is written afterwards.
   */
  forget(path: string): Promise<void>;
}

const keeping: Keeping = {
  keep: async (path, bytes, over) => {
    const sent = sentOf(bytes, over);
    const headers: Record<string, string> = { [PATH_HEADER]: hex(path) };
    if (sent.over !== undefined) headers[OVER_HEADER] = sent.over;
    await invoke<null>("files_keep", sent.body, { headers });
  },
  kept: async (path) => {
    await invoke<null>("files_kept", { path });
  },
  forget: async (path) => {
    await invoke<null>("files_forget", { path });
  },
};

const files: Files = {
  list: (path) => invoke<Entry[]>("files_list", { path }),
  kind: (path) => invoke<Kind | null>("files_kind", { path }),
  read: async (path) => bytesOf(await invoke<unknown>("files_read", { path })),
  write: async (path, bytes) => {
    await invoke<null>("files_write", bytes, { headers: { [PATH_HEADER]: hex(path) } });
  },
  make: async (path) => {
    await invoke<null>("files_make", { path });
  },
  remove: async (path) => {
    await invoke<null>("files_remove", { path });
  },
};

/**
 * Open a zip, as the core does its part of it (`src-tauri/core/src/zipped.rs`): the choice
 * of the file, and the folder made of what the start window's reader proved of it
 * (`src/start/zip.ts`). The start window alone is answered.
 */
export interface Zips {
  /**
   * The system's own choice of a file: the file chosen, as it crosses in one message with
   * what it is called and the most a zip may hold here, or `null` where none was chosen.
   * A file that is not read fails with a `Refusal`.
   */
  choose(): Promise<Uint8Array | null>;
  /**
   * The zip of an example project the app carries, by the project's name among them, as it
   * crosses for a chosen file. One that is not there fails with a `Refusal`.
   */
  example(name: string): Promise<Uint8Array>;
  /**
   * Begin the folder of a zip's project in `place`, one the core gave: the usual place, or
   * one the reader chose. It is built beside its place until it is whole.
   */
  begin(place: string): Promise<void>;
  /** A file of the project, by its path in it. Refused, the whole folder is given up. */
  file(path: string, bytes: Uint8Array): Promise<void>;
  /** A folder of the project that holds nothing. Refused, the whole folder is given up. */
  folder(path: string): Promise<void>;
  /**
   * The project is whole: its folder is given its name, with a number after it where a
   * folder of that name is there, and opened in a window of its own. `zip` is what the zip
   * is called.
   */
  finish(zip: string): Promise<Opening>;
}

const zips: Zips = {
  choose: async () => bytesOf(await invoke<unknown>("choose_zip")),
  example: async (name) => {
    const zip = bytesOf(await invoke<unknown>("example_zip", { name }));
    if (zip === null) throw new Error("the core gave no zip of an example project");
    return zip;
  },
  begin: async (place) => {
    await invoke<null>("zip_begin", { place });
  },
  file: async (path, bytes) => {
    await invoke<null>("zip_file", bytes, { headers: { [PATH_HEADER]: hex(path) } });
  },
  folder: async (path) => {
    await invoke<null>("zip_folder", { path });
  },
  finish: (zip) => invoke<Opening>("zip_finish", { zip }),
};

/** A zip that was saved: where, as a window shows a place, and how many bytes. */
export interface Saved {
  shown: string;
  bytes: number;
}

/**
 * Share, as the core does its part of it (`src-tauri/src/sharing.rs`): a project's window
 * writes the zip of its project, and the core saves it where the reader chooses.
 */
export interface Sharing {
  /**
   * Export project: the system's own choice of where a file is saved, offered under `name`,
   * and the zip put there, whole or not at all. What was saved, or `null` where no place was
   * chosen. A zip that is not saved fails with a `Refusal`.
   */
  exportProject(name: string, zip: Uint8Array): Promise<Saved | null>;
  /** Open a zip: the start window is shown, and asked to begin the choice of a zip. */
  askForZip(): Promise<void>;
  /**
   * Export, of one result in Output: the reader is asked where it is to be saved, under
   * `name` unless they name it otherwise, and the bytes are put there, whole or not at all.
   * What was saved, or `null` where no place was chosen. One that is not saved fails with a
   * `Refusal`. The name ends as its kind does: `.txt`, `.svg` or `.md`.
   */
  exportResult(name: string, bytes: Uint8Array): Promise<Saved | null>;
}

const sharing: Sharing = {
  exportProject: async (name, zip) =>
    (await invoke<Saved | null>("export_project", zip, {
      headers: { [PATH_HEADER]: hex(name) },
    })) ?? null,
  askForZip: async () => {
    await invoke<null>("ask_for_zip");
  },
  exportResult: async (name, bytes) =>
    (await invoke<Saved | null>("export_result", bytes, {
      headers: { [PATH_HEADER]: hex(name) },
    })) ?? null,
};

/**
 * Beside the bytes for an engine program: which program they are for, by the number it was
 * started under, and which piece they are, counted from 0 (`src-tauri/core/src/engine.rs`).
 */
export const ENGINE_HEADER = "zemp-engine";
export const PIECE_HEADER = "zemp-piece";

/** What the core gives of what an engine program wrote: its bytes, or that it has ended. */
function takenOf(given: unknown): Taken {
  if (typeof given === "object" && given !== null && !Array.isArray(given)) {
    const ended = (given as { ended?: unknown }).ended;
    if (typeof ended === "string") return { ended };
  }
  const bytes = bytesOf(given);
  if (bytes === null) throw new Error("the core gave nothing of what the engine program wrote");
  return bytes;
}

/**
 * The window's two engine programs, as the core keeps them (`src-tauri/core/src/engine.rs`):
 * one for the reader's runs, one for the editor's checks. Each is started on the project's
 * folder, which it reads itself, and is spoken to in bytes: the page sends each piece of its
 * input with its number, and asks for what it has written, which the core answers as soon as
 * there is any. Both end with the window.
 */
const engine: EngineCommands = {
  start: (which) => invoke<number>("engine_start", { which }),
  send: async (number, piece, bytes) => {
    await invoke<null>("engine_send", bytes, {
      headers: { [ENGINE_HEADER]: String(number), [PIECE_HEADER]: String(piece) },
    });
  },
  take: async (number) => takenOf(await invoke<unknown>("engine_take", { number })),
  end: async (number) => {
    await invoke<null>("engine_end", { number });
  },
};

/**
 * The event by which the core tells a window's page that there is something new to ask for
 * (`src-tauri/src/windows.rs`). It carries nothing: the page asks what this window is, again.
 */
export const TOLD = "zemp-desktop:told";

/**
 * The event by which the core asks a project's window, which is about to close, for whatever
 * was typed in it that the core does not yet hold (`src-tauri/src/leaving.rs`). The page gives
 * it, and then says that it has (`leavingGiven`); the window closes when all of it is written.
 */
export const LEAVING = "zemp-desktop:leaving";

/**
 * The event by which the core tells a project's window that Help was chosen from the Mac's own
 * menu bar (`src-tauri/src/windows.rs`): the window opens its Help, at Help's first page.
 */
export const HELPED = "zemp-desktop:help";

/**
 * The event by which the core tells a project's window that a method of **Data files** was
 * chosen from the Mac's own File menu (`src-tauri/src/windows.rs`), with its code: the window
 * opens its box, or says why it cannot.
 */
export const BOXED = "zemp-desktop:box";

export const core = {
  /** What this window is, and what it is to say. */
  thisWindow: (): Promise<ThisWindow> => invoke<ThisWindow>("this_window"),
  /** The projects opened last, the latest first. */
  recentProjects: (): Promise<Recent[]> => invoke<Recent[]>("recent_projects"),
  /** Open folder: the system's own choice of a folder, then the project in its own window. */
  openFolder: (): Promise<Opening> => invoke<Opening>("open_folder"),
  /** Open a project the start window lists. */
  openProject: (folder: string): Promise<Opening> => invoke<Opening>("open_project", { folder }),
  /**
   * Choose place: the system's own choice of a folder for a new project to be made in. The
   * place chosen, or `null` where none was.
   */
  choosePlace: (): Promise<Place | null> => invoke<Place | null>("choose_place"),
  /**
   * New project: a project called `name` made in `place`, as `zeff new` makes one, and opened
   * in a window of its own. `place` is one the core gave: the usual place, or one the reader
   * chose. Where the project is not made it fails with a `Refusal`, whose sentence says why.
   */
  newProject: (name: string, place: string): Promise<Opening> =>
    invoke<Opening>("new_project", { name, place }),
  /** Open a zip: the choice of the file, and the folder made of what was proved of it. */
  zips,
  /** In a check of the app by itself: what this window drew. */
  checkDrawn: (drawn: unknown): Promise<void> => invoke<undefined>("check_drawn", { drawn }),
  /** The files of the project this window holds. */
  files,
  /** What is typed in them, kept and written by the core. */
  keeping,
  /** The window's two engine programs. */
  engine,
  /** Share: a project's zip saved where the reader chooses, and the way to open one. */
  sharing,
  /**
   * View: the theme and the size of the text, chosen for every window of the app. The core
   * keeps it, dresses the Mac's own parts of the windows in it, and tells every window to
   * ask again; the view as it then stands is given back.
   */
  setView: (view: View): Promise<View> => invoke<View>("set_view", { view }),
  /**
   * Put a text on the clipboard. A web view lets a page do so only in the moment of a press,
   * and the text may have been asked of the engine first. A text that could not be put there
   * fails with a `Refusal`.
   */
  copyText: async (text: string): Promise<void> => {
    await invoke<null>("copy_text", { text });
  },
  /** The answer to `LEAVING`: the core holds everything typed in this window. */
  leavingGiven: async (): Promise<void> => {
    await invoke<null>("leaving_given");
  },
};
