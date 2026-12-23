// What `zeff new` makes, kept (release 0.1, steps 4a and 4c; Engine and Project
// Specification, section 2). A project made by the app is to be what the command line makes,
// and the app's check of itself opens a project "as the command line makes one". So what the
// command makes is kept here once, read from the command itself and never written out by
// hand: `tests/kept/zeff-new.json` holds the folders and every file of `zeff new wages-panel`,
// made by the engine this app carries (`base.json`). And a project's name is held to the
// engine's own rule, so what the command says of each of a list of names is kept beside it:
// `tests/kept/zeff-names.json` holds, for each, whether the project was made and the name the
// command advised in its place.
//
// Usage: node tools/zeff-new.mjs
//          holds what is kept to the base: it was made by the engine carried, at its commit,
//          and it is whole. This is the routine's part.
//        node tools/zeff-new.mjs <the zeff program>
//          runs `zeff new` and writes what is kept anew. The program must be the carried
//          engine's own command line (`zeff --version`).
//        node tools/zeff-new.mjs <the zeff program> --check
//          runs `zeff new` and fails where it makes or says anything but what is kept.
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

/** Where what the command line says of each name is kept, from the repository's root. */
export const KEPT_NAMES = "tests/kept/zeff-names.json";

/**
 * The names asked of the command line, one at a time: names as they are written, names it
 * advises writing otherwise, and names it has no advice for. None begins with a hyphen, which
 * the command line reads as an option and never as a name.
 */
export const NAMES = [
  "schooling",
  NAME,
  "wages_panel",
  "2026-survey",
  "a",
  "x1",
  "a--b",
  "a_",
  "a".repeat(64),
  "a".repeat(65),
  "",
  "Wages panel",
  "WAGES",
  "Wages-Panel",
  "Wages Panel 2026",
  "wages\tpanel",
  "wages\u00a0panel",
  "wages panel ",
  " wages",
  `A${"a".repeat(64)}`,
  "_wages",
  "étude",
  "Étude",
  "wages.panel",
  "wages/panel",
  "..",
  "wages!",
  "数据",
];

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
 * Ask `zeff new` for each of the names, each in a folder made for it: whether the project was
 * made, and the name the command advised writing in its place, where it advised one.
 */
export function ask(program) {
  return NAMES.map((name) => {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "zeff-names-"));
    try {
      const ran = spawnSync(program, ["new", name], { cwd: work, encoding: "utf8" });
      if (ran.error) throw new Error(`${program} new failed: ${ran.error.message}`);
      const made = fs.readdirSync(work);
      if (ran.status === 0 && !(made.length === 1 && made[0] === name)) {
        throw new Error(`${program} new ${JSON.stringify(name)} made ${JSON.stringify(made)}`);
      }
      if (ran.status !== 0 && made.length > 0) {
        throw new Error(`${program} new ${JSON.stringify(name)} failed and left ${made}`);
      }
      return { name, made: ran.status === 0, advised: advisedIn(ran.stderr) };
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  });
}

/** The name the command line advises in what it printed, or `null` where it advises none. */
export function advisedIn(printed) {
  return /between words: `zeff new ([^`\n]+)`/.exec(printed)?.[1] ?? null;
}

/**
 * What is wrong with the kept names, as far as the base says: `kept` is what is kept and
 * `zeff` what `base.json` says of the engine.
 */
export function namesFaults(kept, zeff) {
  if (kept === null || typeof kept !== "object" || !Array.isArray(kept.names)) {
    return [`${KEPT_NAMES} is not there, or is not a list of names`];
  }
  const said = [];
  if (kept.engine !== zeff.version) {
    said.push(
      `${KEPT_NAMES} was made by Zeff ${kept.engine}, and the engine carried is ${zeff.version}: make it anew with that engine's command line`,
    );
  }
  if (kept.commit !== zeff.commit) {
    said.push(
      `${KEPT_NAMES} names the engine's commit ${kept.commit}, and base.json names ${zeff.commit}`,
    );
  }
  const asked = kept.names.map((row) => row?.name);
  if (!isDeepStrictEqual(asked, NAMES)) {
    said.push(
      `${KEPT_NAMES} holds the names ${JSON.stringify(asked)}, not the ${NAMES.length} this tool asks: make it anew`,
    );
  }
  for (const row of kept.names) {
    const shaped =
      row !== null &&
      typeof row === "object" &&
      typeof row.name === "string" &&
      typeof row.made === "boolean" &&
      (row.advised === null || typeof row.advised === "string");
    if (!shaped) said.push(`${KEPT_NAMES} holds a row that is not a name: ${JSON.stringify(row)}`);
    else if (row.made && row.advised !== null) {
      said.push(`${KEPT_NAMES} says ${JSON.stringify(row.name)} was made and advised against`);
    }
  }
  if (!kept.names.some((row) => row?.made === true)) said.push(`${KEPT_NAMES} holds no name made`);
  if (!kept.names.some((row) => row?.made === false)) {
    said.push(`${KEPT_NAMES} holds no name refused`);
  }
  return said;
}

/** How what a command said of the names differs from what is kept, each difference a sentence. */
export function nameDifferences(kept, asked) {
  const said = [];
  for (const now of asked) {
    const before = kept.names.find((row) => row.name === now.name);
    if (before === undefined) said.push(`${JSON.stringify(now.name)} was asked and is not kept`);
    else if (before.made !== now.made || before.advised !== now.advised) {
      said.push(
        `of ${JSON.stringify(now.name)} the command line says ${JSON.stringify({ made: now.made, advised: now.advised })}, not ${JSON.stringify({ made: before.made, advised: before.advised })}`,
      );
    }
  }
  return said;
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
    const names = {
      made_by: "zeff new, a name at a time",
      engine: made.engine,
      commit: zeff.commit,
      names: ask(path.resolve(program)),
    };
    fs.writeFileSync(path.join(root, KEPT_NAMES), `${JSON.stringify(names, null, 2)}\n`);
    console.log(`${KEPT_NAMES} written from \`zeff new\` of Zeff ${made.engine}`);
    return;
  }

  const kept = (file) => {
    try {
      return read(file);
    } catch {
      // Not there, or not JSON: the faults say so.
      return null;
    }
  };
  const [listing, names] = [kept(KEPT), kept(KEPT_NAMES)];
  const said = [...listingFaults(listing, zeff), ...namesFaults(names, zeff)];
  if (said.length === 0 && program !== undefined) {
    said.push(...differences(listing, make(path.resolve(program))));
    said.push(...nameDifferences(names, ask(path.resolve(program))));
  }
  if (said.length > 0) failing(said);
  const count = Object.keys(listing.files).length;
  const taken = names.names.filter((row) => row.made).length;
  console.log(
    program === undefined
      ? `what \`zeff new\` makes: kept for Zeff ${listing.engine}, the engine carried: ${listing.folders.length} folders and ${count} files, and of ${names.names.length} names the ${taken} it takes`
      : `what \`zeff new\` makes: the command line of Zeff ${listing.engine} makes what is kept, ${listing.folders.length} folders and ${count} files, and says of ${names.names.length} names what is kept, taking ${taken}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
