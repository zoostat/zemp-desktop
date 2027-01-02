// A project that names another engine than the one this app carries (release 0.1, step 27b;
// Engine Specification, section 2). A project runs on the engine its `zeff.toml` names and on
// no other, and the app carries one: so the engine refuses the run in its own words (Z0710),
// whose advice names two commands of the command line. The window says what is the matter in
// plain words, as Zemp Lite does under its bar, and offers the one way on: the version in the
// one line of the manifest rewritten, and nothing else. The reading of that line and its
// rewriting are Lite's own (`engineIn`, `movedTo`).
import { engineIn } from "$lite/project/projects";

export { movedTo } from "$lite/project/projects";

/** The file that names a project's engine. */
export const MANIFEST = "zeff.toml";

/**
 * The other engine a project names; `null` where it names this one, where it names none that
 * can be read (which the engine itself says at a run), and while this one is not yet known.
 */
export function otherEngine(manifest: string | null, carried: string | null): string | null {
  const named = manifest === null ? null : engineIn(manifest);
  return named === null || carried === null || named === carried ? null : named;
}

/** What is said of it, and what the button beside it is called and does. */
export const otherSaid = (named: string, carried: string): string =>
  `This project names Zeff ${named} in its zeff.toml, and Zemp Desktop runs Zeff ${carried}. A project runs only on the engine it names.`;
export const moveTo = (carried: string): string => `Move to Zeff ${carried}`;
export const MOVE_DOES =
  "Writes this version in the line of zeff.toml that names the engine, and changes nothing else.";

/** What is said once the project is moved. */
export const movedSaid = (from: string, carried: string): string =>
  `This project now names Zeff ${carried}. It named ${from}. Run it to see its results on this engine.`;
