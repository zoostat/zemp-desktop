// What `zeff new` makes, kept (release 0.1, step 4a; Engine and Project Specification,
// section 2). A project made by the app is to be what the command line makes, and the app's
// check of itself opens a project "as the command line makes one". So what the command makes
// is kept here once, read from the command itself and never written out by hand:
// `tests/kept/zeff-new.json` holds the folders and every file of `zeff new wages-panel`, made
// by the engine this app carries (`base.json`).
//
// Usage: node tools/zeff-new.mjs
//          holds the kept listing to the base: it was made by the engine carried, at its
//          commit, and it is whole. This is the routine's part.
//        node tools/zeff-new.mjs <the zeff program>
//          runs `zeff new` and writes the listing anew. The program must be the carried
//          engine's own command line (`zeff --version`).
//        node tools/zeff-new.mjs <the zeff program> --check
//          runs `zeff new` and fails where it makes anything but what is kept.
// The command line is built from the engine's own repository at the commit `base.json` names:
//   cargo install --locked --git <repository> --rev <commit> zeff-cli --root <a folder>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

/** The project the listing is of: a name the command line takes as it is. */
export const NAME = "wages-panel";

/** Where the listing is kept, from the repository's root. */
export const KEPT = "tests/kept/zeff-new.json";

/** What a folder holds: its folders, and every file with its text, each by its path. */
export function holds(folder) {
  const folders = [];
  const files = {};
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const at = path.join(dir, entry.name);
      const from = path.relative(folder, at).split(path.sep).join("/");
      if (entry.isDirectory()) {
        folders.push(from);
        walk(at);
      } else {
        files[from] = fs.readFileSync(at, "utf8");
      }
    }
  };
  walk(folder);
  return { folders, files };
}

/** Run `zeff new` in a folder made for it, and say what it made. */
export function make(program) {
  const version = spawnSync(program, ["--version"], { encoding: "utf8" });
  if (version.status !== 0) {
    throw new Error(`${program} --version failed: ${version.stderr || version.error?.message}`);
  }
  const engine = /^zeff (\S+)/.exec(version.stdout.trim())?.[1] ?? null;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "zeff-new-"));
  try {
    const ran = spawnSync(program, ["new", NAME], { cwd: work, encoding: "utf8" });
    if (ran.status !== 0) {
      throw new Error(`${program} new ${NAME} failed: ${ran.stderr || ran.error?.message}`);
    }
    return { engine, ...holds(path.join(work, NAME)) };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/**
 * What is wrong with the kept listing, as far as the base says: `kept` is the listing and
 * `zeff` what `base.json` says of the engine.
 */
export function listingFaults(kept, zeff) {
  const said = [];
  if (kept === null || typeof kept !== "object")
    return [`${KEPT} is not there, or is not a listing`];
  if (kept.name !== NAME) said.push(`${KEPT} is of the project ${kept.name}, not ${NAME}`);
  if (kept.engine !== zeff.version) {
    said.push(
      `${KEPT} was made by Zeff ${kept.engine}, and the engine carried is ${zeff.version}: make it anew with that engine's command line`,
    );
  }
  if (kept.commit !== zeff.commit) {
    said.push(
      `${KEPT} names the engine's commit ${kept.commit}, and base.json names ${zeff.commit}`,
    );
  }
  const files = kept.files ?? {};
  if (typeof files["zeff.toml"] !== "string") {
    said.push(`${KEPT} holds no zeff.toml: it is no project`);
  } else {
    if (!files["zeff.toml"].includes(`name = "${NAME}"`)) {
      said.push(`the zeff.toml of ${KEPT} does not name the project ${NAME}`);
    }
    if (!files["zeff.toml"].includes(`zeff = "${zeff.version}"`)) {
      said.push(`the zeff.toml of ${KEPT} does not name the engine ${zeff.version}`);
    }
  }
  if (!Array.isArray(kept.folders)) said.push(`${KEPT} does not list the folders made`);
  for (const [file, text] of Object.entries(files)) {
    if (typeof text !== "string") said.push(`${KEPT} holds ${file} and not its text`);
    const above = file.split("/").slice(0, -1).join("/");
    if (above !== "" && Array.isArray(kept.folders) && !kept.folders.includes(above)) {
      said.push(`${KEPT} holds ${file} and does not list the folder ${above}`);
    }
  }
  return said;
}

/** How what a command made differs from what is kept, each difference a sentence. */
export function differences(kept, made) {
  const said = [];
  if (made.engine !== kept.engine) {
    said.push(`the command line is Zeff ${made.engine}, and the listing is of Zeff ${kept.engine}`);
  }
  if (!isDeepStrictEqual(made.folders, kept.folders)) {
    said.push(
      `the folders made are ${JSON.stringify(made.folders)}, not ${JSON.stringify(kept.folders)}`,
    );
  }
  const names = [...new Set([...Object.keys(kept.files), ...Object.keys(made.files)])].sort();
  for (const name of names) {
    if (made.files[name] === undefined) said.push(`${name} is kept and was not made`);
    else if (kept.files[name] === undefined) said.push(`${name} was made and is not kept`);
    else if (made.files[name] !== kept.files[name]) {
      said.push(
        `${name} was made as ${JSON.stringify(made.files[name])}, not ${JSON.stringify(kept.files[name])}`,
      );
    }
  }
  return said;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const { zeff } = read("base.json");
  const [program, mode] = process.argv.slice(2);
  const failing = (said) => {
    console.error(`what \`zeff new\` makes: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  };

  if (program !== undefined && mode !== "--check") {
    const made = make(path.resolve(program));
    if (made.engine !== zeff.version) {
      failing([
        `${program} is Zeff ${made.engine}, and the engine carried is ${zeff.version} (base.json)`,
      ]);
    }
    const kept = {
      made_by: `zeff new ${NAME}`,
      engine: made.engine,
      commit: zeff.commit,
      name: NAME,
      folders: made.folders,
      files: made.files,
    };
    fs.mkdirSync(path.dirname(path.join(root, KEPT)), { recursive: true });
    fs.writeFileSync(path.join(root, KEPT), `${JSON.stringify(kept, null, 2)}\n`);
    console.log(`${KEPT} written from \`zeff new ${NAME}\` of Zeff ${made.engine}`);
    return;
  }

  let kept = null;
  try {
    kept = read(KEPT);
  } catch {
    // Not there, or not JSON: the faults say so.
  }
  const said = listingFaults(kept, zeff);
  if (said.length === 0 && program !== undefined) {
    said.push(...differences(kept, make(path.resolve(program))));
  }
  if (said.length > 0) failing(said);
  const count = Object.keys(kept.files).length;
  console.log(
    program === undefined
      ? `what \`zeff new\` makes: kept for Zeff ${kept.engine}, the engine carried: ${kept.folders.length} folders and ${count} files`
      : `what \`zeff new\` makes: the command line of Zeff ${kept.engine} makes what is kept, ${kept.folders.length} folders and ${count} files`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
