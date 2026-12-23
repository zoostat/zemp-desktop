// The rows of the start window's list: each project opened before, as its line reads. The name
// and the engine are read from the project's own `zeff.toml` by Zemp Lite's readers, and the
// time is said as Lite's welcome screen says it.
import { engineIn, nameIn, when } from "$lite/project/projects";
import type { Recent } from "../core/core";

export interface Row {
  /** Where the project lies: what the core is asked to open. */
  folder: string;
  /** The folder as it is shown, from the reader's own folder. */
  shown: string;
  /** What the project is called: by its `zeff.toml`, or else by its folder. */
  name: string;
  /** The engine its `zeff.toml` names, as "Zeff 0.10.0"; empty where it names none. */
  engine: string;
  /** When it was last opened: "today, 10:42", "yesterday", "3 November". */
  opened: string;
  /** Why it does not open now, in a few words; `null` where it does. */
  missing: string | null;
}

/** The last part of a folder's path: the folder's own name. */
export function folderName(folder: string): string {
  const parts = folder.split("/").filter((part) => part !== "");
  return parts.at(-1) ?? folder;
}

/** The rows, in the order given: the core lists the project opened last first. */
export function rowsOf(recents: readonly Recent[], now: number): Row[] {
  return recents.map((recent) => {
    const engine = recent.manifest === null ? null : engineIn(recent.manifest);
    return {
      folder: recent.folder,
      shown: recent.shown,
      name:
        (recent.manifest === null ? null : nameIn(recent.manifest)) ?? folderName(recent.folder),
      engine: engine === null ? "" : `Zeff ${engine}`,
      opened: when(recent.opened, now),
      missing: recent.missing,
    };
  });
}
