// The identity check of the engine program (`identity.mjs`): each way a program could fail to
// show that it gives the engine's published results is told as what it is. The engine
// program itself is asked by the tool (`node tools/identity.mjs`), not here.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import {
  BUILT,
  BUILT_FOR_INTEL,
  builtFor,
  conformant,
  identityFaults,
  PROCESSORS,
} from "./identity.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");

/** The head of a plain program of the Mac, for a kind of processor by its number. */
const plain = (type) => {
  const head = Buffer.alloc(32);
  head.writeUInt32LE(0xfeedfacf, 0);
  head.writeUInt32LE(type, 4);
  return head;
};
/** The head of a file that holds a program for each of several kinds of processor. */
const several = (...types) => {
  const head = Buffer.alloc(8 + types.length * 20);
  head.writeUInt32BE(0xcafebabe, 0);
  head.writeUInt32BE(types.length, 4);
  types.forEach((type, at) => head.writeUInt32BE(type, 8 + at * 20));
  return head;
};
const ARM = 0x0100000c;
const INTEL = 0x01000007;

const SAID =
  "conformant: 765 of 765 cases match the published results of Zeff 0.10.0 on this machine (ARM64)\n";
const facts = (change = {}) => ({
  program: "engine/target/release/zemp-engine",
  kinds: ["arm64"],
  meant: "arm64",
  cases: 765,
  engine: "0.10.0",
  app: "0.1.0-dev",
  version: { code: 0, stdout: "zemp-engine 0.1.0-dev, Zeff 0.10.0\n" },
  proof: { code: 0, signal: null, stdout: SAID, stderr: "", why: null },
  ...change,
});
const proof = (change) => ({ proof: { ...facts().proof, ...change } });

test("the kinds of processor a program is built for are read from the head of its file", () => {
  assert.deepEqual(builtFor(plain(ARM)), ["arm64"]);
  assert.deepEqual(builtFor(plain(INTEL)), ["x86_64"]);
  assert.deepEqual(builtFor(several(INTEL, ARM)), ["x86_64", "arm64"]);
  // A kind this tool does not know is given by its number, and is not taken for one it knows.
  assert.deepEqual(builtFor(plain(0x01000012)), ["kind 16777234"]);
  // No program of a Mac: a text, a file too short to have a head, a program of 32 bits.
  assert.deepEqual(builtFor(Buffer.from("#!/bin/sh\necho conformant\n")), []);
  assert.deepEqual(builtFor(Buffer.from([0xcf, 0xfa])), []);
  const of32 = Buffer.alloc(32);
  of32.writeUInt32LE(0xfeedface, 0);
  assert.deepEqual(builtFor(of32), []);
  // A list that says it is longer than the file is read as far as the file goes.
  assert.deepEqual(builtFor(several(INTEL, ARM).subarray(0, 20)), ["x86_64"]);
  assert.deepEqual(PROCESSORS, { arm64: "ARM64", x86_64: "x86-64" });
  assert.equal(BUILT, "engine/target/release/zemp-engine");
  assert.equal(BUILT_FOR_INTEL, "engine/target/x86_64-apple-darwin/release/zemp-engine");
});

test("the sentence is that of `zeff selftest`, word for word", () => {
  assert.equal(conformant(765, "0.10.0", "ARM64"), SAID);
  assert.equal(
    conformant(1240, "0.11.0", "x86-64"),
    "conformant: 1240 of 1240 cases match the published results of Zeff 0.11.0 on this machine (x86-64)\n",
  );
});

test("a program built for the processor meant, that matches every published case, has no fault", () => {
  assert.deepEqual(identityFaults(facts()), []);
  // The program for Intel's processor says so in its sentence.
  assert.deepEqual(
    identityFaults(
      facts({
        kinds: ["x86_64"],
        meant: "x86_64",
        ...proof({ stdout: conformant(765, "0.10.0", "x86-64") }),
      }),
    ),
    [],
  );
  // Any program, where none in particular is meant.
  assert.deepEqual(identityFaults(facts({ meant: null })), []);
});

test("a file that is no program, or a program for another processor than is meant, is told so", () => {
  assert.deepEqual(identityFaults(facts({ kinds: [] })), [
    "engine/target/release/zemp-engine is no program of a Mac",
  ]);
  assert.deepEqual(identityFaults(facts({ meant: "x86_64" })), [
    "engine/target/release/zemp-engine is built for arm64, not for x86_64",
  ]);
  // The program for Intel's processor in the place of the one for Apple's chip: it is not
  // the one meant, though its own sentence is right for what it is.
  assert.deepEqual(
    identityFaults(
      facts({ kinds: ["x86_64"], ...proof({ stdout: conformant(765, "0.10.0", "x86-64") }) }),
    ),
    ["engine/target/release/zemp-engine is built for x86_64, not for arm64"],
  );
  assert.deepEqual(identityFaults(facts({ kinds: ["kind 16777234"] })), [
    "engine/target/release/zemp-engine is built for a processor this check does not know (kind 16777234)",
  ]);
  assert.deepEqual(identityFaults(facts({ kinds: ["arm64", "x86_64"] })), [
    "engine/target/release/zemp-engine holds programs for arm64 and x86_64: the check is of one kind of processor at a time",
  ]);
});

test("a program that names itself or its engine otherwise is told so", () => {
  assert.deepEqual(
    identityFaults(facts({ version: { code: 0, stdout: "zemp-engine 0.1.0-dev, Zeff 0.11.0\n" } })),
    [
      'asked which program it is, engine/target/release/zemp-engine ended with 0 and said "zemp-engine 0.1.0-dev, Zeff 0.11.0\\n", not "zemp-engine 0.1.0-dev, Zeff 0.10.0\\n"',
    ],
  );
  assert.equal(identityFaults(facts({ version: { code: 2, stdout: "" } })).length, 1);
});

test("a program that differs from a published result is not conformant, and is told so", () => {
  const differing =
    "not conformant: 1 of 765 cases differ from the published results of Zeff 0.10.0 on this machine (ARM64)\n  maths/exp: published 9457c494f7a03b4c, this build 9457c494f7a03b4d\n  this program does not reproduce the published results\n";
  assert.deepEqual(identityFaults(facts(proof({ code: 1, stdout: differing }))), [
    "asked to prove itself, engine/target/release/zemp-engine ended with 1, not with 0",
    `asked to prove itself, engine/target/release/zemp-engine said ${JSON.stringify(differing)}, not ${JSON.stringify(SAID)}`,
  ]);
  // A program that says it matches and ends otherwise, and one that ends well and says less.
  assert.deepEqual(identityFaults(facts(proof({ code: 1 }))), [
    "asked to prove itself, engine/target/release/zemp-engine ended with 1, not with 0",
  ]);
  assert.equal(identityFaults(facts(proof({ stdout: "" }))).length, 1);
  assert.equal(identityFaults(facts(proof({ stdout: `${SAID}more\n` }))).length, 1);
});

test("a program that ran fewer cases than the engine published, or names another engine or processor, is told so", () => {
  for (const said of [
    conformant(764, "0.10.0", "ARM64"),
    conformant(766, "0.10.0", "ARM64"),
    conformant(765, "0.11.0", "ARM64"),
    conformant(765, "0.10.0", "x86-64"),
    SAID.trimEnd(),
  ]) {
    assert.deepEqual(identityFaults(facts(proof({ stdout: said }))), [
      `asked to prove itself, engine/target/release/zemp-engine said ${JSON.stringify(said)}, not ${JSON.stringify(SAID)}`,
    ]);
  }
  // An engine that published no case is no list to hold a program to.
  assert.deepEqual(
    identityFaults(facts({ cases: 0, ...proof({ stdout: conformant(0, "0.10.0", "ARM64") }) })),
    ["the engine published 0 cases, which is no list to hold a program to"],
  );
});

test("a program that says something beside, is ended by the system, or cannot be asked, is told so", () => {
  assert.deepEqual(
    identityFaults(
      facts(
        proof({
          stderr: "zemp-engine: the program could not be started in an environment of its own\n",
        }),
      ),
    ),
    [
      'asked to prove itself, engine/target/release/zemp-engine said beside: "zemp-engine: the program could not be started in an environment of its own\\n"',
    ],
  );
  assert.deepEqual(identityFaults(facts(proof({ code: null, signal: "SIGKILL", stdout: "" }))), [
    "asked to prove itself, engine/target/release/zemp-engine ended with the signal SIGKILL, not with 0",
    `asked to prove itself, engine/target/release/zemp-engine said "", not ${JSON.stringify(SAID)}`,
  ]);
  assert.deepEqual(
    identityFaults(
      facts(proof({ code: null, stdout: "", why: "spawnSync zemp-engine ETIMEDOUT" })),
    ),
    [
      "engine/target/release/zemp-engine could not be asked to prove itself: spawnSync zemp-engine ETIMEDOUT",
    ],
  );
});

test("the tool itself, given what is no engine program, ends with 1 and names the fault", () => {
  const tool = path.join(ROOT, "tools", "identity.mjs");
  const asked = (given) => spawnSync(process.execPath, [tool, given], { encoding: "utf8" });
  // A file that is no program at all.
  const text = asked(path.join(ROOT, "package.json"));
  assert.equal(text.status, 1);
  assert.match(text.stderr, /1 fault\(s\)\n {2}package\.json is no program of a Mac/);
  // A program of the Mac that is not the engine program: it says something else, and is
  // not taken for conformant because it ended well.
  const other = asked("/bin/echo");
  assert.equal(other.status, 1);
  assert.match(
    other.stderr,
    /asked which program it is, \/bin\/echo ended with 0 and said "--version\\n"/,
  );
  assert.match(
    other.stderr,
    /asked to prove itself, \/bin\/echo said "--selftest\\n", not "conformant: /,
  );
  // A program that is not there.
  const missing = asked(path.join(ROOT, "engine", "nowhere"));
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /engine\/nowhere is not there: build it first/);
});
