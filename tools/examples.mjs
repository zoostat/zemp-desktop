// The eight example projects, as the app carries them (release 0.1, step 27; #443, third
// amendment; #433). Each is a study Zemp Lite keeps in `lite/examples/studies/`, made one zip
// by Lite's own tool (`lite/tools/studies-lib.mjs`): the project its reader is given, with
// the record of its author's runs, so that the zip is a replication package itself. Lite's
// tool makes no zip of a study whose author's package is not of the study as it is kept, or
// of which the released `zeff verify` did not answer *identical*; and a zip is the same bytes
// whenever it is made.
//
// They are written into `target/examples/`, from where the app's builder lays them among the
// app's own files (`src-tauri/tauri.conf.json`), once for both kinds of Mac. A zip that is
// there as it would be written is left alone, so that the app is not built again for nothing.
//
// Usage: node tools/examples.mjs   (`npm run build` runs it)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listOf } from "../lite/tools/studies-lib.mjs";

/** Where the zips are written, from the repository's root. */
export const EXAMPLES = "target/examples";

/** What the zip of an example project is called, by the project's name among them. */
export const zipName = (name) => `study-${name}.zip`;

/** The example projects, in the order of their places: what each is called and its zip. */
export async function examplesOf(root) {
  const { list, zips } = await listOf(path.join(root, "lite"));
  return list.map((one) => ({ ...one, zip: zips.get(one.url) }));
}

/** Write the zips into `folder`, and take away any file there that is none of them. */
export function write(folder, examples) {
  fs.mkdirSync(folder, { recursive: true });
  const names = examples.map((one) => zipName(one.name));
  for (const file of fs.readdirSync(folder)) {
    if (!names.includes(file)) fs.rmSync(path.join(folder, file), { recursive: true });
  }
  let written = 0;
  for (const one of examples) {
    const file = path.join(folder, zipName(one.name));
    if (fs.existsSync(file) && Buffer.from(one.zip).equals(fs.readFileSync(file))) continue;
    fs.writeFileSync(file, one.zip);
    written += 1;
  }
  return written;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const examples = await examplesOf(root);
  const written = write(path.join(root, EXAMPLES), examples);
  const bytes = examples.reduce((sum, one) => sum + one.zip.length, 0);
  console.log(
    `the example projects: ${examples.length} zips, ${(bytes / 1e6).toFixed(1)} MB, in ${EXAMPLES} (${written} written)`,
  );
}
