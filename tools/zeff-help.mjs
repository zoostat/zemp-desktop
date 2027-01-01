// What the released command line gives for `zeff help <name> --format json`, kept (release
// 0.1, step 13b; open decision #388). A box is generated from a function's help page given
// as data, and the app's engine program gives that page by a message of its own (`helpData`).
// It must be the record the command line gives, for every page: so what the command line
// gives is kept here once, read from the command itself and never written out by hand.
// `tests/kept/zeff-help.json` holds, for every name asked, the kind of page the command line
// gave and a digest of the record, or a digest of what it said for a name nothing has.
// `src/boxes/codes.node.test.ts` holds the engine program to it.
//
// The names asked are every name of the engine's own function catalogue (a function the
// engine has, or one a later release brings, of which the engine gives a notice); where a
// name is of two functions, each of the two by what it is called on, as the command line
// itself names them; every package, alone and after `package`; and a few names that are no
// function's: two codes, and two names nothing has.
//
// Usage: node tools/zeff-help.mjs
//          holds what is kept to the base: it was made by the engine carried, at its commit,
//          and it holds every name of that engine's catalogue. This is the routine's part.
//        node tools/zeff-help.mjs <the zeff program>
//          asks the command line for every name and writes what is kept anew. The program
//          must be the carried engine's own command line (`zeff --version`).
//        node tools/zeff-help.mjs <the zeff program> --check
//          asks the command line and fails where it gives anything but what is kept.
// The command line is built from the engine's own repository at the commit `base.json` names:
//   cargo install --locked --git <repository> --rev <commit> zeff-cli --root <a folder>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { catalogueIn, recordDigest, sentenceDigest, zeffSource } from "../tests/zeff.ts";

/** Where the record is kept, from the repository's root. */
export const KEPT = "tests/kept/zeff-help.json";

/** The format of the records, which the kept file is of (`zeff_engine::help::FORMAT`). */
export const FORMAT = 1;

/** Names asked that are no function's: two codes, and two names nothing has. */
export const OTHERS = ["W0703", "Z0101", "no_such_name", "regress"];

/** How the command line begins what it says of a name nothing has. */
const ERROR = "error: ";

/** The names asked first, from the rows of the engine's catalogue: each once, in order. */
export function namesOf(rows) {
  const packages = [...new Set(rows.map((row) => row.package))];
  return [
    ...new Set([
      ...rows.map((row) => row.name),
      ...packages,
      ...packages.map((name) => `package ${name}`),
      ...OTHERS,
    ]),
  ].sort();
}

/**
 * Ask the command line for one name, in a folder that is no project: the kind of the page
 * and the digest of its record, with the names it offers where the name is of two functions
 * (`asks`); or the digest of what it said (`error`) for a name nothing has.
 */
export function ask(program, name, folder) {
  const ran = spawnSync(program, ["help", name, "--format", "json"], {
    cwd: folder,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (ran.error) throw new Error(`${program} help ${name} failed: ${ran.error.message}`);
  if (ran.status === 0 && ran.stderr === "") {
    if (!ran.stdout.endsWith("\n") || ran.stdout.indexOf("\n") !== ran.stdout.length - 1) {
      throw new Error(`zeff help ${name} --format json printed more or less than one line`);
    }
    const record = JSON.parse(ran.stdout);
    if (record.type !== "help" || record.format !== FORMAT || record.name !== name) {
      throw new Error(`zeff help ${name} --format json gave no record of format ${FORMAT}`);
    }
    const asks =
      record.kind === "functions" ? record.page.functions.map((one) => String(one.ask)) : [];
    return { kind: record.kind, digest: recordDigest(record), asks };
  }
  if (ran.status === 1 && ran.stdout === "" && ran.stderr.startsWith(ERROR)) {
    return { error: sentenceDigest(ran.stderr.slice(ERROR.length).replace(/\n$/, "")) };
  }
  throw new Error(
    `zeff help ${name} --format json ended with ${ran.status}, printing ${JSON.stringify(ran.stdout.slice(0, 200))} and saying ${JSON.stringify(ran.stderr.slice(0, 200))}`,
  );
}

/**
 * Ask the command line for every name, and for each function of a name of two: the pages by
 * their kind, each name with the digest of its record, and the names nothing has, each with
 * the digest of what was said. `asked` is `ask`, or another in its place for a test.
 */
export function askAll(names, asked) {
  const pages = {};
  const errors = {};
  const waiting = [...names];
  const done = new Set();
  while (waiting.length > 0) {
    const name = waiting.shift();
    if (done.has(name)) continue;
    done.add(name);
    const found = asked(name);
    if (found.error !== undefined) errors[name] = found.error;
    else {
      (pages[found.kind] ??= {})[name] = found.digest;
      waiting.push(...found.asks);
    }
  }
  const sorted = (held) =>
    Object.fromEntries(Object.entries(held).sort(([a], [b]) => (a < b ? -1 : 1)));
  return {
    pages: Object.fromEntries(
      Object.entries(pages)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([kind, held]) => [kind, sorted(held)]),
    ),
    errors: sorted(errors),
  };
}

/** Every name kept, with the kind it is kept under; a name kept twice is there twice. */
export function keptNames(kept) {
  return [
    ...Object.entries(kept.pages).flatMap(([kind, held]) =>
      Object.keys(held).map((name) => ({ name, kind })),
    ),
    ...Object.keys(kept.errors).map((name) => ({ name, kind: null })),
  ];
}

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const digests = (held) =>
  isRecord(held) && Object.values(held).every((one) => /^[0-9a-f]{64}$/.test(one));

/**
 * What is wrong with the record, as far as the base and the engine's catalogue say. `kept`
 * is the record, `zeff` what `base.json` says of the engine, and `rows` the rows of the
 * catalogue in the engine's repository.
 */
export function keptFaults(kept, zeff, rows) {
  if (
    !isRecord(kept) ||
    !isRecord(kept.pages) ||
    !Object.values(kept.pages).every(digests) ||
    !digests(kept.errors)
  ) {
    return [`${KEPT} is not there, or is not a record of help pages`];
  }
  const said = [];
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
  if (kept.format !== FORMAT) {
    said.push(
      `${KEPT} is of records of format ${kept.format}, and this tool reads format ${FORMAT}`,
    );
  }
  const names = keptNames(kept).map((one) => one.name);
  const twice = names.filter((name, at) => names.indexOf(name) !== at);
  if (twice.length > 0) said.push(`${KEPT} holds ${twice.join(", ")} more than once`);
  const lacking = namesOf(rows).filter((name) => !names.includes(name));
  if (lacking.length > 0) {
    said.push(
      `${KEPT} lacks ${lacking.length} name(s) of the engine's catalogue (${lacking.slice(0, 5).join(", ")}): make it anew`,
    );
  }
  // A function the engine has must be kept as a page: as one function's, or as a name of two.
  const kinds = new Map(keptNames(kept).map((one) => [one.name, one.kind]));
  for (const row of rows) {
    if (row.status === "roadmap" || row.status === "proposed") continue;
    const kind = kinds.get(row.name);
    if (kind !== undefined && kind !== "function" && kind !== "functions") {
      said.push(
        `${row.name} is a function of the engine (its status in the catalogue is ${row.status}), and is kept as ${kind ?? "a name nothing has"}`,
      );
    }
  }
  return [...new Set(said)];
}

/** How what the command line gave differs from what is kept, each difference a sentence. */
export function differences(kept, engine, made) {
  const said = [];
  if (engine !== kept.engine) {
    said.push(`the command line is Zeff ${engine}, and the record is of Zeff ${kept.engine}`);
  }
  const of = (held) =>
    new Map([
      ...Object.entries(held.pages).flatMap(([kind, names]) =>
        Object.entries(names).map(([name, digest]) => [
          name,
          `a page of the kind ${kind}, ${digest}`,
        ]),
      ),
      ...Object.entries(held.errors).map(([name, digest]) => [name, `no page, ${digest}`]),
    ]);
  const [before, now] = [of(kept), of(made)];
  for (const name of [...new Set([...before.keys(), ...now.keys()])].sort()) {
    if (!now.has(name)) said.push(`\`${name}\` is kept and was not asked`);
    else if (!before.has(name)) said.push(`\`${name}\` was asked and is not kept`);
    else if (before.get(name) !== now.get(name)) {
      said.push(`\`${name}\`: the command line gave ${now.get(name)}; kept is ${before.get(name)}`);
    }
  }
  return said;
}

/** The version a command line names itself by. */
export function versionOf(program) {
  const version = spawnSync(program, ["--version"], { encoding: "utf8" });
  if (version.status !== 0) {
    throw new Error(`${program} --version failed: ${version.stderr || version.error?.message}`);
  }
  return /^zeff (\S+)/.exec(version.stdout.trim())?.[1] ?? null;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const { zeff } = read("base.json");
  const [program, mode] = process.argv.slice(2);
  const failing = (said) => {
    console.error(
      `the engine's help pages as data, as the command line gives them: ${said.length} fault(s)`,
    );
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  };
  const rows = catalogueIn(zeffSource(root));
  const asking = (program) => {
    // A folder that is no project: inside one, a project's own functions have pages too.
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zeff-help-"));
    try {
      return askAll(namesOf(rows), (name) => ask(path.resolve(program), name, folder));
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  };
  const counted = (kept) =>
    Object.entries(kept.pages)
      .map(([kind, held]) => `${Object.keys(held).length} of the kind ${kind}`)
      .join(", ");

  if (program !== undefined && mode !== "--check") {
    const engine = versionOf(path.resolve(program));
    if (engine !== zeff.version) {
      failing([
        `${program} is Zeff ${engine}, and the engine carried is ${zeff.version} (base.json)`,
      ]);
    }
    const kept = {
      made_by: "zeff help <name> --format json, outside any project, a name at a time",
      engine,
      commit: zeff.commit,
      format: FORMAT,
      ...asking(program),
    };
    const said = keptFaults(kept, zeff, rows);
    if (said.length > 0) failing(said);
    fs.mkdirSync(path.dirname(path.join(root, KEPT)), { recursive: true });
    fs.writeFileSync(path.join(root, KEPT), `${JSON.stringify(kept, null, 2)}\n`);
    console.log(`${KEPT} written from \`zeff help\` of Zeff ${engine}: ${counted(kept)}`);
    return;
  }

  let kept = null;
  try {
    kept = read(KEPT);
  } catch {
    // Not there, or not JSON: the faults say so.
  }
  const said = keptFaults(kept, zeff, rows);
  if (said.length === 0 && program !== undefined) {
    said.push(...differences(kept, versionOf(path.resolve(program)), asking(program)));
  }
  if (said.length > 0) failing(said);
  const nothing = Object.keys(kept.errors).length;
  console.log(
    program === undefined
      ? `the engine's help pages as data: kept for Zeff ${kept.engine}, the engine carried: ${counted(kept)}, and ${nothing} names nothing has`
      : `the engine's help pages as data: the command line of Zeff ${kept.engine} gives what is kept: ${counted(kept)}, and ${nothing} names nothing has`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
