// Open a zip (release 0.1, step 4e; Zemp Specification, sections 4 and 10): what the start
// window does with the file the reader chose. The zip is one exported from Zemp Lite, or a
// project's folder zipped on the computer, and it is read by Zemp Lite's own reader, which
// proves it before anything is written: every file is held to what the zip says of it, a zip
// that would write outside its folder is refused, and so is one that holds no project. What
// was proved is then given to the core file by file, and the core makes the folder: whole,
// beside its place, and under its name only when it is whole
// (`src-tauri/core/src/zipped.rs`).
import { count, size } from "$lite/app/format";
import { ProjectError } from "$lite/project/error";
import { projectOf } from "$lite/project/from-zip";
import { readZip, ZipError, type ZipFile } from "$lite/project/zip";
import type { Opening } from "../core/core";

/** The most a zip may hold here, as the core says it with the zip. */
export interface Limits {
  /** The bytes of all its files together, unpacked. */
  whole: number;
  /** The bytes of one file, unpacked. */
  file: number;
  /** How many files and folders. */
  entries: number;
}

/** The file the reader chose, as the core gives it. */
export interface Chosen {
  /** What the file is called. */
  name: string;
  limits: Limits;
  /** What the file holds. */
  bytes: Uint8Array;
}

/** A zip that is not opened, with the reason as a sentence for the reader. */
export class NotOpened extends Error {
  override name = "NotOpened";
}

/**
 * The chosen file out of the one message it crosses in: four bytes that count the bytes of a
 * head (the least first), the head, which is JSON, and then the file's bytes as they are
 * (`framed` of the core's `zipped.rs`).
 */
export function unframed(given: Uint8Array): Chosen {
  const ill = (): Error => new Error("the core gave a zip in a form the page does not know");
  if (given.length < 4) throw ill();
  const head = new DataView(given.buffer, given.byteOffset, 4).getUint32(0, true);
  if (4 + head > given.length) throw ill();
  let said: unknown;
  try {
    said = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(given.subarray(4, 4 + head)),
    );
  } catch {
    throw ill();
  }
  const { name, limits } = (said ?? {}) as { name?: unknown; limits?: Partial<Limits> | null };
  const whole = (value: unknown): value is number =>
    Number.isSafeInteger(value) && Number(value) >= 0;
  if (
    typeof name !== "string" ||
    typeof limits !== "object" ||
    limits === null ||
    !whole(limits.whole) ||
    !whole(limits.file) ||
    !whole(limits.entries)
  ) {
    throw ill();
  }
  return {
    name,
    limits: { whole: limits.whole, file: limits.file, entries: limits.entries },
    bytes: given.subarray(4 + head),
  };
}

/** The way out for a zip that is more than the app opens as one. */
const UNZIP_IT = "Unzip it in the Finder, and open its folder with Open folder.";

/** The app's name, as a refusal of Zemp Lite's reader says it. */
const APP = "Zemp Desktop";

/**
 * What the limits are limits of, as the reader's sentences name it after "more than the …"
 * and "the most …". In a browser they are what a project may hold; here a project may hold
 * whatever the disk does, and they are what the app opens from a zip.
 */
const LIMIT_OF = `${APP} opens from a zip`;

/**
 * A sentence of Zemp Lite's reader as it is said here. The reader is told the app's name and
 * what its limits are limits of (Zemp Lite 0.5, step 7), and says both itself; what it
 * cannot know is the way out here, for a zip that is too much to be opened as one: it is
 * unzipped in the Finder. That is said after a sentence that names a limit.
 */
export function saidHere(said: string): string {
  return said.includes(LIMIT_OF) ? `${said} ${UNZIP_IT}` : said;
}

/** A zip that was proved to hold a project. */
export interface Proved {
  /** What the zip is called. */
  zip: string;
  /** Every file of the project, `zeff.toml` among them, by its path from the project's folder. */
  files: ZipFile[];
  /** The folders that hold nothing. */
  folders: string[];
  /** The bytes of all its files together. */
  size: number;
}

/**
 * Prove the chosen file: that it is a zip, whole and undamaged, that nothing in it would be
 * written outside its folder, that it holds a project, and that it is no more than a zip may
 * hold here. Nothing is written meanwhile. A file that is not all of that fails with
 * `NotOpened`, whose sentence says why: Zemp Lite's own, as it is said here.
 *
 * A replication package is a project too, with the record of its author's runs, which goes
 * into the folder with it, and a note of the zip it came as. `example` says that the zip is
 * an example project of the app's own, which the note then says.
 */
export async function proved(chosen: Chosen, example = false): Promise<Proved> {
  const { limits } = chosen;
  try {
    const held = await readZip(chosen.bytes, {
      whole: limits.whole,
      entries: limits.entries,
      app: APP,
      limitOf: LIMIT_OF,
    });
    const { files, folders } = projectOf(held, chosen.name, example);
    const large = files.find((file) => file.bytes.length > limits.file);
    if (large !== undefined) {
      throw new NotOpened(
        `That zip holds \`${large.path}\`, which unpacks to ${size(large.bytes.length)}, more than ${LIMIT_OF} in one file (${size(limits.file)}). ${UNZIP_IT}`,
      );
    }
    return {
      zip: chosen.name,
      files,
      folders,
      size: files.reduce((sum, file) => sum + file.bytes.length, 0),
    };
  } catch (why) {
    if (why instanceof ZipError || why instanceof ProjectError) {
      throw new NotOpened(saidHere(why.message));
    }
    throw why;
  }
}

/** What a proved zip holds, in a few words: "14 files, 56 kB". */
export function heldSaid(zip: Proved): string {
  const files = zip.files.length;
  return `${count(files)} ${files === 1 ? "file" : "files"}, ${size(zip.size)}`;
}

/** Where what was proved goes: the core's commands for a zip (`core.zips`). */
export interface Unpacker {
  /** Begin the folder in `place`. */
  begin(place: string): Promise<void>;
  /** A file of the project, by its path in it. */
  file(path: string, bytes: Uint8Array): Promise<void>;
  /** A folder of the project that holds nothing. */
  folder(path: string): Promise<void>;
  /** The project is whole: its folder is named and opened. `zip` is what the zip is called. */
  finish(zip: string): Promise<Opening>;
}

/**
 * Give the core what was proved, to be made a folder in `place` and opened: the project's
 * `zeff.toml` first, then its other files in the zip's order, then the folders that hold
 * nothing. Where the core refuses anything, it has given the whole folder up, and its
 * refusal is thrown on.
 */
export async function unpack(to: Unpacker, zip: Proved, place: string): Promise<Opening> {
  await to.begin(place);
  const first = (file: ZipFile): number => (file.path === "zeff.toml" ? 0 : 1);
  for (const file of [...zip.files].sort((a, b) => first(a) - first(b))) {
    await to.file(file.path, file.bytes);
  }
  for (const folder of zip.folders) await to.folder(folder);
  return to.finish(zip.zip);
}
