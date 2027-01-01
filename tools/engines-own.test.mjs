// The check that the app's lock and the texts of a new project are the engine's own
// (`engines-own.mjs`): the two as they stand have no fault, and a fault put into a copy of
// either is found and named.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { zeffSource } from "../tests/zeff.ts";
import {
  APPS_OWN,
  code,
  FOUND,
  items,
  LOCK,
  lockFaults,
  MACHINE,
  MAKING,
  makingFaults,
  signatureOf,
  STARTED,
  workspaceVersion,
} from "./engines-own.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (folder, file) => fs.readFileSync(path.join(folder, file), "utf8");
const source = zeffSource(ROOT);
const base = JSON.parse(read(ROOT, "base.json")).zeff;
const lock = { engines: read(source, LOCK.engines), apps: read(ROOT, LOCK.apps) };
const making = { engines: read(source, MAKING.engines), apps: read(ROOT, MAKING.apps) };

/** A text with one piece of it, which stands in it once, written otherwise. */
function with_(text, was, is) {
  assert.equal(text.split(was).length, 2, `${JSON.stringify(was)} does not stand once`);
  return text.replace(was, is);
}

test("the code of a source is all of it up to its tests, and its items are cut at the margin", () => {
  const text =
    "//! The head.\n//! More of it.\n\nuse std::fs;\nuse std::io;\n\nuse std::path::Path;\n\n" +
    '/// A constant.\npub const A: &str = "a";\n\n/// A type.\n#[derive(Debug)]\npub struct B {\n    one: u32,\n}\n\n' +
    "impl B {\n    fn one(&self) -> u32 {\n        let a = 1;\n\n        a\n    }\n\n    fn two() {}\n}\n\n" +
    "#[cfg(test)]\nmod tests {\n    #[test]\n    fn a() {}\n}\n";
  assert.equal(code(text).endsWith("    fn two() {}\n}\n\n"), true);
  assert.equal(code(text).includes("cfg(test)"), false);
  assert.equal(code("fn a() {}\n"), "fn a() {}\n");
  assert.deepEqual(items(code(text)), [
    "//! The head.\n//! More of it.",
    "use std::fs;\nuse std::io;",
    "use std::path::Path;",
    '/// A constant.\npub const A: &str = "a";',
    "/// A type.\n#[derive(Debug)]\npub struct B {\n    one: u32,\n}",
    "impl B {\n    fn one(&self) -> u32 {\n        let a = 1;\n\n        a\n    }\n\n    fn two() {}\n}",
  ]);
  assert.deepEqual(items(code(text)).map(signatureOf), [
    "",
    "use std::fs;",
    "use std::path::Path;",
    'pub const A: &str = "a";',
    "pub struct B {",
    "impl B {",
  ]);
  assert.deepEqual(items(""), []);
});

test("the app's lock, as it stands, is the engine's own at the commit carried", () => {
  assert.deepEqual(lockFaults(lock.engines, lock.apps), []);
  // The engine's lock is what this check was written for: fourteen items under its head, the
  // machine's name among them; and the app adds seven of its own.
  const theirs = items(code(lock.engines));
  assert.equal(theirs.length, 15);
  assert.equal(theirs.filter((item) => signatureOf(item) === MACHINE).length, 1);
  assert.equal(APPS_OWN.size, 7);
  // The engine held to itself has no item out of place, and lacks each of the app's own.
  assert.deepEqual(
    lockFaults(lock.engines, lock.engines),
    [...APPS_OWN.keys()].map(
      (signature) => `the app's own \`${signature}\` stands 0 times in its lock, not once`,
    ),
  );
});

test("an item of the engine's written otherwise in the app, in its code or in a comment, is found", () => {
  const stands = (signature) =>
    `the engine's \`${signature}\` does not stand in the app's lock as the engine writes it (${LOCK.engines})`;
  const neither = (signature) =>
    `the app's lock holds \`${signature}\`, which is neither the engine's text nor an addition of the app's that this check knows`;
  // The lock given up without the file being emptied.
  assert.deepEqual(
    lockFaults(
      lock.engines,
      with_(
        lock.apps,
        "        let _ = self.file.set_len(0);\n        let _ = self.file.unlock();",
        "        let _ = self.file.unlock();",
      ),
    ),
    [stands("impl Drop for Lock {"), neither("impl Drop for Lock {")],
  );
  // A line of the file written otherwise: the command line would then not read the holder.
  assert.deepEqual(
    lockFaults(lock.engines, with_(lock.apps, "process = {}\\nsince", "pid = {}\\nsince")),
    [stands("impl Holder {"), "the app's own `impl Holder {` stands 2 times in its lock, not once"],
  );
  // A comment of the engine's reworded.
  assert.deepEqual(
    lockFaults(
      lock.engines,
      with_(
        lock.apps,
        "/// The lock file, in the project's `.zeff/` folder.",
        "/// The lock file.",
      ),
    ),
    [
      stands('pub const LOCK_FILE: &str = "open.lock";'),
      neither('pub const LOCK_FILE: &str = "open.lock";'),
    ],
  );
  // An item of the engine's left out.
  const cleared = items(code(lock.apps)).find((item) =>
    signatureOf(item).startsWith("pub fn clear("),
  );
  assert.deepEqual(lockFaults(lock.engines, with_(lock.apps, `${cleared}\n\n`, "")), [
    stands("pub fn clear(root: &Path) -> Result<Option<Holder>, Held> {"),
  ]);
});

test("an item that is neither the engine's nor a known addition of the app's, or an addition that is gone, is found", () => {
  assert.deepEqual(
    lockFaults(
      lock.engines,
      with_(
        lock.apps,
        "\nfn path_of(",
        "\npub fn forced(root: &Path) {\n    let _ = root;\n}\n\nfn path_of(",
      ),
    ),
    [
      "the app's lock holds `pub fn forced(root: &Path) {`, which is neither the engine's text nor an addition of the app's that this check knows",
    ],
  );
  const now = items(code(lock.apps)).find(
    (item) => signatureOf(item) === "pub fn now() -> String {",
  );
  assert.deepEqual(lockFaults(lock.engines, with_(lock.apps, `${now}\n\n`, "")), [
    "the app's own `pub fn now() -> String {` stands 0 times in its lock, not once",
  ]);
  // An item of the engine's put before others that the engine writes first.
  const named = items(code(lock.apps)).find((item) =>
    signatureOf(item).startsWith("pub fn named("),
  );
  const moved = with_(
    with_(lock.apps, `${named}\n\n`, ""),
    "\nfn path_of(",
    `\n${named}\n\nfn path_of(`,
  );
  assert.deepEqual(lockFaults(lock.engines, moved), [
    "the engine's `pub fn named(root: &Path) -> Option<Holder> {` stands in the app's lock out of the engine's order",
  ]);
});

test("the machine's name is the engine's text but for how its programs are started, and is held so", () => {
  // The app's way of finding it changed in one word.
  assert.deepEqual(
    lockFaults(lock.engines, with_(lock.apps, '"an unnamed machine"', '"a machine"')),
    [
      `the app's \`${FOUND}\` is not the engine's \`${MACHINE}\` but for how its programs are started`,
    ],
  );
  // Its programs started as the engine starts them, and not through the app's one place.
  assert.deepEqual(lockFaults(lock.engines, with_(lock.apps, STARTED.apps, STARTED.engines)), [
    `the app's \`${FOUND}\` is not the engine's \`${MACHINE}\` but for how its programs are started`,
  ]);
  // The name not kept once found.
  assert.deepEqual(
    lockFaults(
      lock.engines,
      with_(
        lock.apps,
        "    NAME.get_or_init(found_machine_name).clone()",
        "    found_machine_name()",
      ),
    ),
    [
      `the app's \`${MACHINE}\` is not the engine's comment, the line that it is asked for once, and the name found once and kept`,
    ],
  );
  // An engine that finds the name otherwise: the app's text is no longer its own.
  assert.deepEqual(
    lockFaults(with_(lock.engines, '"an unnamed machine"', '"a machine with no name"'), lock.apps),
    [
      `the app's \`${FOUND}\` is not the engine's \`${MACHINE}\` but for how its programs are started`,
    ],
  );
  // An engine that starts its programs otherwise, or has no such function: the check says
  // that it no longer knows the text, and passes nothing.
  assert.deepEqual(
    lockFaults(with_(lock.engines, "            .output()\n", "            .spawn()\n"), lock.apps),
    ["the engine no longer starts the programs that say the machine's name as this check has it"],
  );
  assert.deepEqual(
    lockFaults(with_(lock.engines, MACHINE, "pub fn machine() -> String {"), lock.apps),
    [
      "the engine's `pub fn machine() -> String {` does not stand in the app's lock as the engine writes it (crates/zeff-engine/src/lock.rs)",
      `the engine's lock has no \`${MACHINE}\`: this check no longer knows its text`,
    ],
  );
});

test("a new project's three texts, as they stand, are the engine's, and it is pinned to the engine carried", () => {
  assert.equal(workspaceVersion(read(source, "Cargo.toml")), base.version);
  assert.equal(
    workspaceVersion(
      '[workspace]\nmembers = []\n\n[workspace.package]\nedition = "2024"\nversion = "1.2.3"\n',
    ),
    "1.2.3",
  );
  assert.equal(workspaceVersion('[package]\nversion = "1.2.3"\n'), null);
  assert.deepEqual(makingFaults(making.engines, making.apps, base.version, base.version), []);
});

test("a text of a new project written otherwise than the engine's, or pinned to another engine, is found", () => {
  const faults = (
    apps,
    { engines = making.engines, version = base.version, named = base.version } = {},
  ) => makingFaults(engines, apps, version, named);
  assert.deepEqual(faults(with_(making.apps, ".zeff/runs/\\n", "")), [
    `the app's \`pub const GITIGNORE: &str =\` is not the engine's, to the letter (${MAKING.apps}; ${MAKING.engines})`,
  ]);
  assert.deepEqual(
    faults(with_(making.apps, "the script `zeff run` starts from", "the first script")),
    [
      `the app's \`pub const MAIN_SCRIPT: &str =\` is not the engine's, to the letter (${MAKING.apps}; ${MAKING.engines})`,
    ],
  );
  assert.deepEqual(
    faults(with_(making.apps, "{setting:<26}# {comment}", "{setting:<24}# {comment}")),
    [
      "the app's `pub fn manifest_text(name: &str) -> String {` is not the engine's, to the letter but for the engine's version",
    ],
  );
  assert.deepEqual(
    faults(
      with_(
        making.apps,
        `pub const ENGINE: &str = "${base.version}";`,
        'pub const ENGINE: &str = "0.10.0";',
      ),
    ),
    [
      `a new project is not pinned to the engine carried: ${MAKING.apps} does not hold \`pub const ENGINE: &str = "${base.version}";\``,
    ],
  );
  assert.deepEqual(faults(making.apps, { named: "0.12.0" }), [
    `the engine's source names itself Zeff 0.12.0, and the engine carried is ${base.version} (base.json)`,
  ]);
  // An engine that writes a text otherwise, or no longer has it.
  assert.deepEqual(
    faults(making.apps, { engines: with_(making.engines, ".zeff/session.zeff\\n", "") }),
    [
      `the app's \`pub const GITIGNORE: &str =\` is not the engine's, to the letter (${MAKING.apps}; ${MAKING.engines})`,
    ],
  );
  assert.deepEqual(
    faults(making.apps, {
      engines: with_(
        making.engines,
        "pub const MAIN_SCRIPT: &str = ",
        "pub const FIRST_SCRIPT: &str = ",
      ),
    }),
    [`the engine's ${MAKING.engines} has no \`pub const MAIN_SCRIPT: &str =\``],
  );
  assert.deepEqual(
    faults(making.apps, {
      engines: with_(
        making.engines,
        'format!("zeff = \\"{VERSION}\\"")',
        'format!("zeff = \\"{}\\"", VERSION)',
      ),
    }),
    [
      "the engine's `pub fn manifest_text(name: &str) -> String {` is not written as this check has it",
    ],
  );
});

test("the tool itself passes on the repository as it stands, and says what it held", () => {
  const ran = spawnSync(process.execPath, [path.join(ROOT, "tools", "engines-own.mjs")], {
    encoding: "utf8",
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(
    ran.stdout,
    `the app's lock is the engine's own at ${base.commit.slice(0, 8)}: 13 of its 14 items stand in the app's as the engine writes them, the machine's name but for how its programs are started, beside 7 of the app's own; a new project's three texts are the engine's, to the letter, pinned to Zeff ${base.version}\n`,
  );
});
