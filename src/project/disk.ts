// A project's folder on this computer's disk, as Zemp Lite's code is given a folder
// (`lite/src/project/folder.ts`): the same six actions, each asked of the app's core, which
// holds every one inside the project's folder (`src-tauri/core/src/folder.rs`). Lite's own
// code, which was written over the browser's private files, works a real folder through this
// and is not changed for it.
//
// Nothing is kept here and nothing is hidden: each answer is the disk's own, at the moment it
// is asked. What a window leaves out of what it shows is the window's own matter.
import { ProjectError } from "$lite/project/error";
import type { Entry, Folder } from "$lite/project/folder";
import { isRefusal, type Files, type Refusal } from "../core/core";

/**
 * What the core did not do, as Lite's own kind of error: its words are a sentence for the
 * reader, and Lite's code shows such an error as it is written.
 */
export class Refused extends ProjectError {
  /** The kind of refusal, by the core's short name for it. */
  readonly code: string;
  constructor(refusal: Refusal) {
    super(refusal.said);
    this.code = refusal.code;
  }
}

async function asked<T>(ask: () => Promise<T>): Promise<T> {
  try {
    return await ask();
  } catch (thrown) {
    throw isRefusal(thrown) ? new Refused(thrown) : thrown;
  }
}

/** The folder of the project a window holds. */
export class DiskFolder implements Folder {
  readonly #files: Files;

  constructor(files: Files) {
    this.#files = files;
  }

  list(path: string): Promise<Entry[]> {
    return asked(() => this.#files.list(path));
  }

  kind(path: string): Promise<"file" | "folder" | null> {
    return asked(() => this.#files.kind(path));
  }

  read(path: string): Promise<Uint8Array | null> {
    return asked(() => this.#files.read(path));
  }

  write(path: string, bytes: Uint8Array): Promise<void> {
    return asked(() => this.#files.write(path, bytes));
  }

  make(path: string): Promise<void> {
    return asked(() => this.#files.make(path));
  }

  remove(path: string): Promise<void> {
    return asked(() => this.#files.remove(path));
  }
}
