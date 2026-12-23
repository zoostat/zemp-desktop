// What the page asks of the app's core, and all of it: the five commands of
// `src-tauri/commands.in`, each with the shape of its answer. The page reaches the core through
// nothing else, and the core reaches the page only to say "ask again" (`TOLD`).
import { invoke } from "@tauri-apps/api/core";

/** The start window, as the core says what this window is. */
export interface StartWindow {
  kind: "start";
  /** What its foot says of the projects open, each in a window of its own. */
  open: string;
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

/**
 * The event by which the core tells a window's page that there is something new to ask for
 * (`src-tauri/src/windows.rs`). It carries nothing: the page asks what this window is, again.
 */
export const TOLD = "zemp-desktop:told";

export const core = {
  /** What this window is, and what it is to say. */
  thisWindow: (): Promise<ThisWindow> => invoke<ThisWindow>("this_window"),
  /** The projects opened last, the latest first. */
  recentProjects: (): Promise<Recent[]> => invoke<Recent[]>("recent_projects"),
  /** Open folder: the system's own choice of a folder, then the project in its own window. */
  openFolder: (): Promise<Opening> => invoke<Opening>("open_folder"),
  /** Open a project the start window lists. */
  openProject: (folder: string): Promise<Opening> => invoke<Opening>("open_project", { folder }),
  /** In a check of the app by itself: what this window drew. */
  checkDrawn: (drawn: unknown): Promise<void> => invoke<undefined>("check_drawn", { drawn }),
};
