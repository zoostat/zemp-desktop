// Share, Export project (release 0.1, step 7b; `docs/design/window.md`, "Share, View and
// Help"): the whole project as one zip, written by Zemp Lite's own writer
// (`lite/src/project/export.ts`) from the files of the project's folder, as the disk has them
// at that moment. The zip is `<the project's name>.zip` with one folder of that name in it,
// holding the project as the `zeff` command line would find it; unpacked, or opened with
// **Open a zip**, it is a project.
//
// The zip holds what the window's list of files shows: Lite's writer leaves out the engine's
// own folder and the interface's, and the folder is given to it as the list reads one, so
// that Git's records, the Finder's notes and the Mac's companion files stay out too
// (`listing.ts`). The window writes the zip; the core saves it where the reader chooses
// (`src-tauri/core/src/exported.rs`).
import { size } from "$lite/app/format";
import { exportProject, type Exported } from "$lite/project/export";
import type { Entry, Folder } from "$lite/project/folder";
import { Project, type TreeNode } from "$lite/project/projects";
import { isCompanion, LEFT_OUT, LEFT_OUT_AT_TOP } from "./listing";

/**
 * The most a project may hold, in bytes, to be exported as a zip: what **Open a zip** takes
 * unpacked (`LARGEST_UNPACKED` of `src-tauri/core/src/zipped.rs`, held to this by a test), so
 * that a zip exported here can be opened here. The zip is built in the window's memory.
 */
export const MOST_EXPORTED = 1_000_000_000;

/** A project that is not exported, with the reason as a sentence for the reader. */
export class NotExported extends Error {
  override name = "NotExported";
}

/** A folder as the window's list of files reads it: without what the list leaves out. */
export class Listed implements Folder {
  readonly #folder: Folder;

  constructor(folder: Folder) {
    this.#folder = folder;
  }

  async list(path: string): Promise<Entry[]> {
    const entries = await this.#folder.list(path);
    return entries.filter(
      (entry) =>
        !(path === "" && LEFT_OUT_AT_TOP.includes(entry.name)) &&
        !LEFT_OUT.includes(entry.name) &&
        !isCompanion(entry, entries),
    );
  }

  kind(path: string): Promise<"file" | "folder" | null> {
    return this.#folder.kind(path);
  }

  read(path: string): Promise<Uint8Array | null> {
    return this.#folder.read(path);
  }

  write(path: string, bytes: Uint8Array): Promise<void> {
    return this.#folder.write(path, bytes);
  }

  make(path: string): Promise<void> {
    return this.#folder.make(path);
  }

  remove(path: string): Promise<void> {
    return this.#folder.remove(path);
  }
}

/** The bytes of all the files under some nodes of a project's tree. */
const bytesUnder = (nodes: TreeNode[]): number =>
  nodes.reduce(
    (sum, node) => sum + (node.kind === "file" ? node.size : bytesUnder(node.children)),
    0,
  );

/** What is said of a project that holds more than is exported as a zip. */
export function tooLargeSaid(bytes: number): string {
  const [holds, most] = [size(bytes), size(MOST_EXPORTED)];
  // A size a little over the most rounds to the most, and is said as what it is.
  const said = holds === most ? `a little more than ${most}` : holds;
  return `The project holds ${said}, more than Zemp Desktop exports as a zip (${most}). Zip its folder in the Finder.`;
}

/**
 * The project of a folder as a zip, written at the moment `at` (milliseconds since 1970).
 * `name` is what the project is called. A project that holds too much is refused before a
 * file of it is read.
 */
export async function zipOf(folder: Folder, name: string, at: number): Promise<Exported> {
  const project = new Project(
    { folder: name, name, opened: null, exported: null, made: null },
    new Listed(folder),
  );
  const bytes = bytesUnder(await project.tree());
  if (bytes > MOST_EXPORTED) throw new NotExported(tooLargeSaid(bytes));
  return exportProject(project, at);
}

/** What the window says of a zip that was saved: where, and how large. */
export const exportedSaid = (shown: string, bytes: number): string =>
  `Exported as \`${shown}\` (${size(bytes)}).`;
