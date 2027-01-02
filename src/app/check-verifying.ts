// In a check of the app by itself (`--check-examples`): a project's window is asked to verify
// the replication package its project came as. The engine runs every script again from
// nothing, in a place of its own, and compares each result with the record of its author's
// run, which lies in the project's folder. Outside a check nothing here is listened for: no
// window of release 0.1 offers a reader **Verify**.
import { PACKAGE, readOpened } from "$lite/project/package";
import type { Files } from "../core/core";
import type { WindowEngines } from "../engine/engines";

/** The event by which a window is asked, in a check, to verify its project's package. */
export const CHECK_VERIFY = "zemp-desktop:check-verify";

/** What the engine answered of the package, as a check is told it. */
export interface Verified {
  /** The engine's verdict, in its words; `null` where it gave none. */
  verdict: string | null;
  /** What `zeff verify` prints of it, or why the package was not verified. */
  said: string;
}

/** Verify the package the project came as, by the note the start window wrote of it. */
export async function verifyPackage(files: Files, engines: WindowEngines): Promise<Verified> {
  try {
    const note = await files.read(PACKAGE);
    const opened = readOpened(note === null ? null : new TextDecoder().decode(note));
    if (opened === null) return { verdict: null, said: "the project did not come as a package" };
    const found = await engines.verify(opened.file, opened.runs);
    return found.ok
      ? { verdict: found.verdict, said: found.text }
      : { verdict: null, said: found.message };
  } catch (why) {
    return { verdict: null, said: why instanceof Error ? why.message : String(why) };
  }
}
