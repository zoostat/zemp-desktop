// The example projects in the start window (release 0.1, step 27; #443, third amendment;
// #433): eight complete studies, which the app carries. The list is Zemp Lite's own, made at
// the build from the studies it keeps (`$lite/studies/list`), with the words the owner
// approved there. A study is opened as a copy: its zip, one of the app's own files, is proved
// by the reader that proves any zip, and the core makes a new folder of it, in the usual place
// of new projects, with a number after its name where a folder of that name is there. So the
// one the app carries is never changed, and each press gives the study as it was published.
import { STUDIES, type Study } from "$lite/studies/list";
import type { Opening, Zips } from "../core/core";
import { proved, unframed, unpack } from "./zip";

export { STUDIES as EXAMPLES, type Study as Example };

/** Open an example project as a new folder in `place`. What is refused is thrown on. */
export async function openExample(zips: Zips, example: Study, place: string): Promise<Opening> {
  const zip = await proved(unframed(await zips.example(example.name)), true);
  return unpack(zips, zip, place);
}
