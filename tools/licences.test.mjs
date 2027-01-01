// The reading of a licence (`licences.mjs`): as a package or a crate writes it, brackets and
// all. Run with `check:bundle`; `check:core` rests on the same reading.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mayCarry, PERMISSIVE, permissive, READ } from "./licences.mjs";

test("each licence the project links is permissive, and the others are not", () => {
  for (const licence of PERMISSIVE) assert.equal(permissive(licence), true, licence);
  for (const licence of [
    "GPL-3.0-only",
    "GPL-2.0-or-later",
    "LGPL-2.1",
    "AGPL-3.0",
    "MPL-2.0",
    "CC0-1.0",
    "Unlicense",
    "BSL-1.0",
    "EPL-2.0",
    "UNLICENSED",
    "SEE LICENSE IN LICENSE.txt",
  ]) {
    assert.equal(permissive(licence), false, licence);
  }
});

test("a licence that names a family and no one licence is taken of the packages read, and no other", () => {
  for (const [name, stated] of Object.entries(READ)) {
    assert.equal(permissive(stated), false, stated);
    assert.equal(mayCarry(name, stated), true, name);
    assert.equal(mayCarry(name, "GPL-3.0-only"), false, name);
    assert.equal(mayCarry("another", stated), false, stated);
  }
  assert.equal(mayCarry("another", "MIT"), true);
  assert.equal(mayCarry("toString", "(MIT AND BSD)"), false);
});

test("either of several: one permissive licence among them is enough", () => {
  assert.equal(permissive("MIT OR Apache-2.0"), true);
  assert.equal(permissive("(MIT OR GPL-3.0-only)"), true);
  assert.equal(permissive("CC0-1.0 OR MIT-0 OR Apache-2.0"), true);
  assert.equal(permissive("0BSD OR MIT OR Apache-2.0"), true);
  assert.equal(permissive("Unlicense OR MIT"), true);
  assert.equal(permissive("GPL-2.0-or-later OR LGPL-3.0"), false);
  // The stroke some crates still write for "either".
  assert.equal(permissive("MIT/Apache-2.0"), true);
  assert.equal(permissive("GPL-2.0/LGPL-3.0"), false);
});

test("all of several: each must be permissive", () => {
  assert.equal(permissive("MIT AND Apache-2.0"), true);
  assert.equal(permissive("(MIT AND GPL-3.0-only)"), false);
  assert.equal(permissive("MPL-2.0 AND MIT"), false);
});

test("brackets are read as they are written", () => {
  assert.equal(permissive("(MIT OR Apache-2.0) AND Unicode-3.0"), true);
  assert.equal(permissive("Unicode-3.0 AND (MIT OR Apache-2.0)"), true);
  // All of several binds closer than either: MIT, or both of the others.
  assert.equal(permissive("MIT OR GPL-3.0-only AND GPL-2.0-only"), true);
  assert.equal(permissive("MIT AND GPL-3.0-only OR GPL-2.0-only"), false);
  // The brackets change it: one of the first two, and the third as well.
  assert.equal(permissive("(MIT OR GPL-3.0-only) AND GPL-2.0-only"), false);
  assert.equal(permissive("(MIT OR GPL-3.0-only) AND (Apache-2.0 OR MPL-2.0)"), true);
  assert.equal(permissive("((MIT))"), true);
});

test("an exception added to a licence does not change how it is judged", () => {
  assert.equal(permissive("Apache-2.0 WITH LLVM-exception"), true);
  assert.equal(permissive("Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT"), true);
  assert.equal(permissive("GPL-2.0-only WITH Classpath-exception-2.0"), false);
});

test("what cannot be read is not permissive", () => {
  for (const licence of [
    "",
    "   ",
    "MIT OR",
    "OR MIT",
    "MIT AND",
    "(MIT",
    "MIT)",
    "MIT Apache-2.0",
    "MIT WITH",
    "MIT WITH OR Apache-2.0",
    "()",
    undefined,
    null,
    { type: "MIT" },
    ["MIT"],
  ]) {
    assert.equal(permissive(licence), false, JSON.stringify(licence));
  }
});
