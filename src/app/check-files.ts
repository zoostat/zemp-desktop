// In a check of the app by itself (`--check`): the six actions on a project's files, each
// carried out through the real window, and what came of each. A Mac's own web view cannot be
// driven by a test tool, so the page does this itself when the app says it is being checked,
// and the check holds the answers to what they must be (`tools/check-app.mjs`). A file's
// bytes cross to the core as they are, and its path beside them: every value a byte can take
// is sent and read back, under a name with a space and an accent in it.
//
// It works in `.zemp/check`, a folder of the interface's own in the project, and takes away
// what it made. Outside a check nothing here runs.
import { isRefusal, type Files } from "../core/core";

/** What came of the actions. */
export interface FileActions {
  /** What the folder made is, once made. */
  made: string | null;
  /** Whether every byte written was read back the same. */
  bytes: "the same" | "not the same" | "not read";
  /** How long the file written empty is, read back: 0, or `null` where the core said there was none. */
  empty: number | null;
  /** What a file that is not there reads as: nothing. */
  absent: "nothing" | "something";
  /** What the folder holds, each with its size. */
  listed: [string, number][];
  /** How a path that leaves the project's folder is refused. */
  outside: string;
  /** How a write in the engine's own folder is refused. */
  engines: string;
  /** What is at the folder once it is removed. */
  removed: string | null;
  /** What went wrong, where an action failed that should not have. */
  failed: string | null;
}

const FOLDER = ".zemp/check";
const NAMED = `${FOLDER}/every byte é.bin`;

/** How an action is refused: the core's short name for the refusal, or that it was not. */
async function refusal(action: () => Promise<unknown>): Promise<string> {
  try {
    await action();
    return "not refused";
  } catch (thrown) {
    return isRefusal(thrown) ? thrown.code : `failed: ${String(thrown)}`;
  }
}

export async function fileActions(files: Files): Promise<FileActions> {
  const done: FileActions = {
    made: null,
    bytes: "not read",
    empty: null,
    absent: "something",
    listed: [],
    outside: "not asked",
    engines: "not asked",
    removed: "not asked",
    failed: null,
  };
  try {
    const ours = (await files.kind(".zemp")) === null;
    await files.make(FOLDER);
    done.made = await files.kind(FOLDER);

    const every = Uint8Array.from({ length: 256 }, (_, at) => at);
    await files.write(NAMED, every);
    const back = await files.read(NAMED);
    if (back !== null) {
      const same = back.length === every.length && back.every((byte, at) => byte === every[at]);
      done.bytes = same ? "the same" : "not the same";
    }

    await files.write(`${FOLDER}/empty.txt`, new Uint8Array());
    done.empty = (await files.read(`${FOLDER}/empty.txt`))?.length ?? null;
    done.absent = (await files.read(`${FOLDER}/none.txt`)) === null ? "nothing" : "something";
    done.listed = (await files.list(FOLDER)).map((entry) => [entry.name, entry.size]);

    done.outside = await refusal(() => files.read("../outside.txt"));
    done.engines = await refusal(() => files.write(".zeff/open.lock", new Uint8Array()));

    await files.remove(ours ? ".zemp" : FOLDER);
    done.removed = await files.kind(FOLDER);
  } catch (thrown) {
    done.failed = isRefusal(thrown) ? thrown.said : String(thrown);
  }
  return done;
}
