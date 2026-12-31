// The check of unsafe code (`unsafe-code.mjs`): each way the one line could become more
// than one line is told as what it is.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ALLOWED, CALL, crateFaults, CRATES, PLACE, ruleOf, sameFaults } from "./unsafe-code.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The module as the repository has it. */
const FLUSH = fs.readFileSync(path.join(ROOT, "src-tauri/core", PLACE), "utf8");

const OTHER = { file: "src/folder.rs", text: "fn keep() {}\n" };

/** A crate that has the line, as it should be. */
const good = (changes = {}) => ({
  name: "engine",
  rule: "deny",
  held: "deny",
  place: PLACE,
  sources: [{ file: PLACE, text: FLUSH }, OTHER],
  ...changes,
});

/** A crate that has no unsafe code, as it should be. */
const plain = (changes = {}) => ({
  name: "src-tauri",
  rule: "forbid",
  held: "forbid",
  sources: [OTHER],
  ...changes,
});

test("the rule a manifest sets is read from its own table, or from its workspace's", () => {
  assert.equal(ruleOf('[lints.rust]\nunsafe_code = "deny"\n'), "deny");
  assert.equal(
    ruleOf('[package]\nname = "a"\n\n[lints.rust]\nunsafe_code = "forbid" # all of it\n\n[lib]\n'),
    "forbid",
  );
  const workspace =
    '[workspace]\nmembers = ["."]\n\n[workspace.lints.rust]\nunsafe_code = "forbid"\n';
  assert.equal(ruleOf("[lints]\nworkspace = true\n", workspace), "forbid");
  // No rule: none written, one written in a comment, one in another table, the workspace's
  // not taken, or two that disagree.
  assert.equal(ruleOf('[package]\nname = "a"\n'), null);
  assert.equal(ruleOf('[lints.rust]\n# unsafe_code = "deny"\n'), null);
  assert.equal(ruleOf('[lints.clippy]\nunsafe_code = "deny"\n'), null);
  assert.equal(ruleOf('[package]\nname = "a"\n', workspace), null);
  assert.equal(ruleOf("[lints]\nworkspace = true\n", '[workspace]\nmembers = ["."]\n'), null);
  assert.equal(ruleOf('[lints.rust]\nunsafe_code = "deny"\nunsafe_code = "allow"\n'), null);
});

test("the crates as they are pass", () => {
  assert.deepEqual(crateFaults(good()), []);
  assert.deepEqual(crateFaults(plain()), []);
});

test("a crate under another rule than the one it is held to is told so", () => {
  assert.deepEqual(crateFaults(good({ rule: "allow" })), [
    'engine: unsafe code is set to "allow" in the manifest, not "deny"',
  ]);
  assert.deepEqual(crateFaults(good({ rule: "warn" })).length, 1);
  assert.deepEqual(crateFaults(good({ rule: null })), [
    'engine: unsafe code is under no rule in the manifest, not "deny"',
  ]);
  assert.deepEqual(crateFaults(plain({ rule: "deny" })), [
    'src-tauri: unsafe code is set to "deny" in the manifest, not "forbid"',
  ]);
});

test("the word anywhere else is told, in code or in a comment", () => {
  const elsewhere = (text) =>
    crateFaults(
      good({
        sources: [
          { file: PLACE, text: FLUSH },
          { file: "src/main.rs", text },
        ],
      }),
    );
  assert.deepEqual(elsewhere("#![allow(unsafe_code)]\nfn main() {}\n"), [
    'engine/src/main.rs holds the word "unsafe"; the one line of it is in src/flush.rs, and the word is written nowhere else',
  ]);
  assert.equal(elsewhere("fn f() { unsafe { g() } }\n").length, 1);
  assert.equal(elsewhere("// nothing unsafe here\nfn main() {}\n").length, 1);
  assert.deepEqual(
    crateFaults(plain({ sources: [{ file: "src/lib.rs", text: "unsafe impl Send for A {}\n" }] })),
    [
      'src-tauri/src/lib.rs holds the word "unsafe"; this crate has no unsafe code, and the word is written nowhere else',
    ],
  );
  // A crate that is held to have none has no place for it either.
  assert.equal(crateFaults(plain({ sources: [{ file: PLACE, text: FLUSH }] })).length, 1);
});

test("a second line of it in the module is told", () => {
  const withMore = (more) => crateFaults(good({ sources: [{ file: PLACE, text: FLUSH + more }] }));
  assert.deepEqual(withMore("\npub fn other() {\n    unsafe { libc::sync() };\n}\n"), [
    'engine/src/flush.rs: a line of code holds the word "unsafe" that is neither the one allowance nor the one call: unsafe { libc::sync() };',
  ]);
  assert.deepEqual(withMore(`\n${ALLOWED[0]}\npub fn other() {}\n`), [
    "engine/src/flush.rs: the allowance is written 2 times, not once",
  ]);
  assert.deepEqual(withMore(`\nfn again(file: &File) {\n    ${CALL}\n}\n`), [
    "engine/src/flush.rs: the call is written 2 times, not once",
  ]);
  assert.equal(withMore("\n#![allow(unsafe_code)]\n").length, 1);
  assert.equal(withMore("\nlet a = 1; // unsafe?\n").length, 1);
  // A comment of the module may speak of it: its own header does.
  assert.deepEqual(withMore("\n// The unsafe line is above.\n"), []);
});

test("the allowance moved, the call changed, or the module gone is told", () => {
  const changed = (from, to) => {
    assert.ok(FLUSH.includes(from), from);
    return crateFaults(good({ sources: [{ file: PLACE, text: FLUSH.replace(from, to) }] }));
  };
  // The allowance over another function, or over the whole module.
  assert.equal(
    changed(`${ALLOWED[0]}\n${ALLOWED[1]}`, `${ALLOWED[0]}\npub fn other() {}\n${ALLOWED[1]}`)
      .length,
    1,
  );
  assert.equal(changed(`${ALLOWED[0]}\n`, "").length, 1);
  // Another call of the system's in the place of the plain flush.
  const other = changed("libc::fsync(file.as_raw_fd())", "libc::close(file.as_raw_fd())");
  assert.equal(other.length, 2);
  assert.match(other[0], /the call is not the plain flush as written/);
  assert.deepEqual(crateFaults(good({ sources: [OTHER] })), ["engine/src/flush.rs is not there"]);
});

test("the module differing between the crates is told", () => {
  const core = { file: "src-tauri/core/src/flush.rs", text: FLUSH };
  assert.deepEqual(sameFaults([core, { file: "engine/src/flush.rs", text: FLUSH }]), []);
  assert.deepEqual(sameFaults([core, { file: "engine/src/flush.rs", text: `${FLUSH}\n` }]), [
    "engine/src/flush.rs is not src-tauri/core/src/flush.rs byte for byte",
  ]);
});

test("the crates held are the app's four, two of them with the line", () => {
  assert.deepEqual(
    CRATES.map(({ at, rule, place }) => [at, rule, place ?? null]),
    [
      ["src-tauri", "forbid", null],
      ["src-tauri/bridge", "forbid", null],
      ["src-tauri/core", "deny", PLACE],
      ["engine", "deny", PLACE],
    ],
  );
});
