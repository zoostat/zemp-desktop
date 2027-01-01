// The lock of an open project and the texts of a new one are the engine's own (release 0.1,
// step 13a; Engine and Project Specification, section 2, "No duplicate opening" and `zeff
// new`; open decision #231, L16 to L18).
//
// The app and the command line keep each other out of a project by one lock: the same file,
// the same lines in it, the same lock of the operating system. And a project the app makes is
// what `zeff new` makes. Both are code of the engine (`lock.rs` and `create.rs` of its crate
// `zeff-engine`), and the window's program does not link the engine: the engine is a program
// of its own (step 5a), and a workspace that builds it must put the engine's three crates in
// the place of those of crates.io, one of which the window library itself uses
// (`docs/decisions.md`, 1 January 2027). So the app's core holds that code as text, and this
// check holds the text to the engine's source at the commit the app carries, which Cargo has
// checked out to build the engine program. It fails where:
//   1. an item of the engine's lock (a type, a function, a constant, with its comments) does
//      not stand in the app's lock exactly as the engine writes it. One item is written
//      otherwise, and is held by a rule of its own: the machine's name, which the app asks
//      for once and through its one place for starting a program; its text is the engine's
//      but for the recorded lines;
//   2. the app's lock holds an item that is neither the engine's nor one of the app's own
//      additions named here, or one of those additions is not there;
//   3. one of a new project's three texts (its `zeff.toml`, its `.gitignore`, its first
//      script) is not written as the engine writes it, to the letter;
//   4. the engine the app pins a new project to is not the engine carried (`base.json`), or
//      the engine's source names itself by another version.
// The rule of a project's name and the folder a new project is are held by what they do, not
// by their text: to what the engine's own command line made and said
// (`tests/kept/zeff-new.json`, `tests/kept/zeff-names.json`; `tools/zeff-new.mjs`).
//
// Usage: node tools/engines-own.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zeffSource } from "../tests/zeff.ts";

/** The engine's lock and the app's, each from its repository's root. */
export const LOCK = {
  engines: "crates/zeff-engine/src/lock.rs",
  apps: "src-tauri/core/src/lock.rs",
};

/** The engine's making of a project and the app's, each from its repository's root. */
export const MAKING = {
  engines: "crates/zeff-engine/src/create.rs",
  apps: "src-tauri/core/src/making.rs",
};

/** The code of a Rust source: all of it up to its tests. */
export function code(text) {
  const at = text.indexOf("\n#[cfg(test)]\n");
  return at < 0 ? text : text.slice(0, at + 1);
}

/**
 * The items of a Rust source as `rustfmt` lays it out: each from a line at the margin to the
 * blank line before the next line at the margin that does not close something. An item comes
 * with the comments and attributes above it; lines of `use` that stand together are one.
 */
export function items(source) {
  const found = [];
  let one = [];
  const lines = source.split("\n");
  lines.forEach((line, at) => {
    const next = lines[at + 1];
    if (line === "" && next !== undefined && next !== "" && !/^[\s})\]]/.test(next)) {
      if (one.length > 0) found.push(one.join("\n"));
      one = [];
    } else {
      one.push(line);
    }
  });
  const last = one.join("\n").replace(/\n+$/, "");
  if (last !== "") found.push(last);
  return found;
}

/** The line an item is known by: its first that is no comment and no attribute. */
export const signatureOf = (item) =>
  item.split("\n").find((line) => !/^\s*(\/\/|#\[)/.test(line)) ?? "";

/** Whether an item is the comment at the head of a file, which is each file's own. */
const isHead = (item) => item.split("\n").every((line) => line.startsWith("//!"));

/** The engine's function that names the machine, and the app's two that stand for it. */
export const MACHINE = "pub fn machine_name() -> String {";
export const FOUND = "fn found_machine_name() -> String {";

/**
 * How the engine starts the programs that say the machine's name, and how the app does: through
 * its one place for starting a program, which starts one at a time (`programs.rs`; the check of
 * the core, rule 11).
 */
export const STARTED = {
  engines:
    "        std::process::Command::new(program)\n            .args(arguments)\n            .output()\n",
  apps: "        crate::programs::output(std::process::Command::new(program).args(arguments))\n",
};

/** The line the app adds to the engine's comment on the machine's name. */
export const ONCE =
  "/// It is asked for once: the app takes many locks, and the name does not change under it.";

/** What the app's `machine_name` is: the name found once, and kept. */
export const KEPT_NAME =
  "    static NAME: OnceLock<String> = OnceLock::new();\n    NAME.get_or_init(found_machine_name).clone()\n}";

/**
 * The items of the app's lock that are the app's own, each by the line it is known by, with
 * why it is there.
 */
export const APPS_OWN = new Map([
  ["use std::sync::OnceLock;", "the machine's name is asked for once"],
  ['pub const PROGRAM: &str = "Zemp Desktop";', "the name the app takes a project under"],
  ["impl Holder {", "this app as a holder, now"],
  [
    "impl Lock {",
    "whether the folder at a path is still the one that is held, which the app asks before it acts there (step 4d)",
  ],
  ["pub fn now() -> String {", "the time as the lock writes it, which the engine is given"],
  [MACHINE, "the machine's name, asked for once"],
  [FOUND, "the engine's way of finding it, its programs started through the app's one place"],
]);

/** What is wrong with the app's lock, held to the engine's. Both are given as their whole text. */
export function lockFaults(engines, apps) {
  const said = [];
  const theirs = items(code(engines)).filter((item) => !isHead(item));
  const ours = items(code(apps)).filter((item) => !isHead(item));
  const own = ours.filter((item) => !theirs.includes(item));

  let before = -1;
  for (const item of theirs) {
    const signature = signatureOf(item);
    if (signature === MACHINE) continue;
    const at = ours.indexOf(item);
    if (at < 0) {
      said.push(
        `the engine's \`${signature}\` does not stand in the app's lock as the engine writes it (${LOCK.engines})`,
      );
    } else if (at < before) {
      said.push(`the engine's \`${signature}\` stands in the app's lock out of the engine's order`);
    } else {
      before = at;
    }
  }

  // The machine's name: the engine's text, but for how its programs are started.
  const machine = theirs.find((item) => signatureOf(item) === MACHINE);
  const name = own.find((item) => signatureOf(item) === MACHINE);
  const found = own.find((item) => signatureOf(item) === FOUND);
  if (machine === undefined) {
    said.push(`the engine's lock has no \`${MACHINE}\`: this check no longer knows its text`);
  } else if (name !== undefined && found !== undefined) {
    const comment = machine.slice(0, machine.indexOf(MACHINE));
    if (name !== `${comment}${ONCE}\n${MACHINE}\n${KEPT_NAME}`) {
      said.push(
        `the app's \`${MACHINE}\` is not the engine's comment, the line that it is asked for once, and the name found once and kept`,
      );
    }
    const body = machine.slice(machine.indexOf(MACHINE) + MACHINE.length);
    if (body.split(STARTED.engines).length !== 2) {
      said.push(
        "the engine no longer starts the programs that say the machine's name as this check has it",
      );
    } else if (found !== `${FOUND}${body.replace(STARTED.engines, STARTED.apps)}`) {
      said.push(
        `the app's \`${FOUND}\` is not the engine's \`${MACHINE}\` but for how its programs are started`,
      );
    }
  }

  const seen = new Map();
  for (const item of own) {
    const signature = signatureOf(item);
    seen.set(signature, (seen.get(signature) ?? 0) + 1);
    if (!APPS_OWN.has(signature)) {
      said.push(
        `the app's lock holds \`${signature}\`, which is neither the engine's text nor an addition of the app's that this check knows`,
      );
    }
  }
  for (const signature of APPS_OWN.keys()) {
    if (seen.get(signature) !== 1) {
      said.push(
        `the app's own \`${signature}\` stands ${seen.get(signature) ?? 0} times in its lock, not once`,
      );
    }
  }
  return said;
}

/** The two constants of a new project, and the function of its `zeff.toml`. */
export const TEXTS = ["pub const GITIGNORE: &str = ", "pub const MAIN_SCRIPT: &str = "];
export const MANIFEST = "pub fn manifest_text(name: &str) -> String {";

/** How the engine names its own version in that function, and how the app names the engine's. */
export const VERSIONS = { engines: '"zeff = \\"{VERSION}\\""', apps: '"zeff = \\"{ENGINE}\\""' };

/** A line of a source that begins so, or `null`. */
const lineOf = (text, begins) => text.split("\n").find((line) => line.startsWith(begins)) ?? null;

/** A function of a source, from the line it is known by to the brace that closes it. */
function functionOf(text, signature) {
  const from = text.indexOf(`\n${signature}\n`);
  const to = from < 0 ? -1 : text.indexOf("\n}\n", from);
  return to < 0 ? null : text.slice(from + 1, to + 2);
}

/**
 * What is wrong with the texts of a new project, held to the engine's. `engines` and `apps`
 * are the two sources, `version` the engine carried, and `named` the version the engine's own
 * repository names itself by.
 */
export function makingFaults(engines, apps, version, named) {
  const said = [];
  for (const begins of TEXTS) {
    const theirs = lineOf(engines, begins);
    if (theirs === null) {
      said.push(`the engine's ${MAKING.engines} has no \`${begins.trim()}\``);
    } else if (lineOf(apps, begins) !== theirs) {
      said.push(
        `the app's \`${begins.trim()}\` is not the engine's, to the letter (${MAKING.apps}; ${MAKING.engines})`,
      );
    }
  }
  const theirs = functionOf(engines, MANIFEST);
  if (theirs === null || theirs.split(VERSIONS.engines).length !== 2) {
    said.push(`the engine's \`${MANIFEST}\` is not written as this check has it`);
  } else if (functionOf(apps, MANIFEST) !== theirs.replace(VERSIONS.engines, VERSIONS.apps)) {
    said.push(
      `the app's \`${MANIFEST}\` is not the engine's, to the letter but for the engine's version`,
    );
  }
  const pinned = `pub const ENGINE: &str = "${version}";`;
  if (lineOf(apps, "pub const ENGINE: &str = ") !== pinned) {
    said.push(
      `a new project is not pinned to the engine carried: ${MAKING.apps} does not hold \`${pinned}\``,
    );
  }
  if (named !== version) {
    said.push(
      `the engine's source names itself Zeff ${named}, and the engine carried is ${version} (base.json)`,
    );
  }
  return said;
}

/** The version a Cargo workspace gives its packages, or `null`. */
export const workspaceVersion = (manifest) =>
  /^\[workspace\.package\]\n(?:(?!\[).*\n)*?version = "([^"]+)"/m.exec(manifest)?.[1] ?? null;

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const read = (folder, file) => fs.readFileSync(path.join(folder, file), "utf8");
  const { zeff } = JSON.parse(read(root, "base.json"));
  const source = zeffSource(root);
  const lock = { engines: read(source, LOCK.engines), apps: read(root, LOCK.apps) };
  const said = [
    ...lockFaults(lock.engines, lock.apps),
    ...makingFaults(
      read(source, MAKING.engines),
      read(root, MAKING.apps),
      zeff.version,
      workspaceVersion(read(source, "Cargo.toml")),
    ),
  ];
  if (said.length > 0) {
    console.error(`the engine's own lock and new project, in the app: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  }
  const theirs = items(code(lock.engines)).filter((item) => !isHead(item)).length;
  console.log(
    `the app's lock is the engine's own at ${zeff.commit.slice(0, 8)}: ${theirs - 1} of its ${theirs} items stand in the app's as the engine writes them, the machine's name but for how its programs are started, beside ${APPS_OWN.size} of the app's own; a new project's three texts are the engine's, to the letter, pinned to Zeff ${zeff.version}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
