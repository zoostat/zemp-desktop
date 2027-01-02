// The list of a project's files, as its window shows it (release 0.1, step 4a): what each
// folder holds, a folder's own files shown once it is opened. The project's folder is listed
// when the window opens, and another folder only when the reader opens it, so a project with
// a great many files opens as quickly as a small one.
import { firstScript } from "$lite/app/views";
import type { Entry } from "$lite/project/folder";

/** A row of the list. */
export interface Row {
  /** Its path from the project's folder. */
  path: string;
  name: string;
  kind: "file" | "folder";
  /** How deep it lies: 0 in the project's own folder. */
  depth: number;
  /** For a folder: whether what it holds is shown under it. */
  open: boolean;
  /** For a file: its size in bytes. */
  size: number;
}

/**
 * What the list leaves out of the project's own folder: the engine's own folder and the
 * interface's (Zemp Lite's list leaves out the second), and the folder Git keeps its records
 * in. They are on the disk all the same, and nothing here hides them from the app itself.
 */
export const LEFT_OUT_AT_TOP: readonly string[] = [".zeff", ".zemp", ".git"];

/** What it leaves out of every folder: the Finder's own note of how the folder is shown. */
export const LEFT_OUT: readonly string[] = [".DS_Store"];

/**
 * The Mac's own companion of another file of the folder: `._name` beside `name`. On a disk
 * that keeps nothing but a file's bytes (a WebDAV share, a memory stick in the common format)
 * the Mac puts what else it knows of a file into such a second file, for every file any
 * program writes there (release 0.1, step 5e, where it was seen). It is the system's, like
 * the Finder's note, and the list leaves it out. A file so named with no file to belong to is
 * the reader's own and is shown.
 */
export const COMPANION = "._";

/** Whether an entry is the Mac's companion of something else the folder holds. */
export function isCompanion(entry: Entry, entries: readonly Entry[]): boolean {
  if (entry.kind !== "file" || !entry.name.startsWith(COMPANION)) return false;
  const of = entry.name.slice(COMPANION.length);
  return of !== "" && entries.some((other) => other.name === of);
}

/** The path of a name in a folder; `""` is the project's own folder. */
export const inside = (folder: string, name: string): string =>
  folder === "" ? name : `${folder}/${name}`;

/** The folder a path lies in, and its name there. */
export function placeOf(path: string): { folder: string; name: string } {
  const cut = path.lastIndexOf("/");
  return cut < 0
    ? { folder: "", name: path }
    : { folder: path.slice(0, cut), name: path.slice(cut + 1) };
}

/** The folders a path lies in, the outermost first: `a` and `a/b` for `a/b/c.txt`. */
export function foldersAbove(path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return parts.map((_, at) => parts.slice(0, at + 1).join("/"));
}

/** What a folder holds, as the list shows it: folders first and each by name, as Lite's tree. */
export function listedIn(folder: string, entries: readonly Entry[]): Entry[] {
  return entries
    .filter(
      (entry) =>
        !LEFT_OUT.includes(entry.name) &&
        !isCompanion(entry, entries) &&
        !(folder === "" && LEFT_OUT_AT_TOP.includes(entry.name)),
    )
    .sort((a, b) =>
      a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "folder" ? -1 : 1,
    );
}

/**
 * The rows of the list, in the order they are drawn. `held` is what each folder that has been
 * listed holds, by its path; `open` is the folders the reader has opened.
 */
export function rowsOf(
  held: Readonly<Record<string, readonly Entry[]>>,
  open: readonly string[],
): Row[] {
  const rows: Row[] = [];
  const walk = (folder: string, depth: number): void => {
    for (const entry of listedIn(folder, held[folder] ?? [])) {
      const path = inside(folder, entry.name);
      const unfolded = entry.kind === "folder" && open.includes(path) && held[path] !== undefined;
      rows.push({
        path,
        name: entry.name,
        kind: entry.kind,
        depth,
        open: unfolded,
        size: entry.size,
      });
      if (unfolded) walk(path, depth + 1);
    }
  };
  walk("", 0);
  return rows;
}

/** A record without one of its keys. */
export const without = <T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([one]) => one !== key));

/** Whether a path lies in a folder, however deep. */
export const liesIn = (path: string, folder: string): boolean =>
  folder === "" || path.startsWith(`${folder}/`);

/** What is listed at a path, where its folder has been listed and holds it. */
export function entryAt(
  held: Readonly<Record<string, readonly Entry[]>>,
  path: string,
): Entry | null {
  const { folder, name } = placeOf(path);
  return held[folder]?.find((entry) => entry.name === name) ?? null;
}

/** The folder of a project's scripts, and the script a run starts from. */
export const SCRIPTS = "scripts";
const MAIN = `${SCRIPTS}/main.zeff`;
const MANIFEST = "zeff.toml";

/**
 * The file a window shows when it opens, of what has been listed: the script a run starts
 * from; where the project has none, as an example project has none, the first of its scripts
 * by name (Lite's `firstScript`); and otherwise the file that makes its folder a project.
 */
export function firstOf(held: Readonly<Record<string, readonly Entry[]>>): string | null {
  const files = (folder: string): string[] =>
    (held[folder] ?? [])
      .filter((entry) => entry.kind === "file" && !isCompanion(entry, held[folder] ?? []))
      .map((entry) => inside(folder, entry.name));
  const scripts = files(SCRIPTS);
  if (scripts.includes(MAIN)) return MAIN;
  return firstScript(scripts) ?? (files("").includes(MANIFEST) ? MANIFEST : null);
}
