// The tool that runs Zemp Lite's tests of its worker's messages against the engine program
// (`lite-messages.mjs`): what it takes of Lite's file and what it changes, and that it
// refuses a file of Lite's that is no longer laid out as it reads it, since a test lost in
// the taking would pass unseen.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  composed,
  countFaults,
  countsOf,
  DEFINED,
  DIFFERS,
  FROM,
  LEFT_OUT,
  LITE_TESTS,
  LITES,
  machine,
  RUNNER,
  UNDEFINED_HERE,
  without,
} from "./lite-messages.mjs";

const HEAD = `import { Worker } from "node:worker_threads";
const fileOf = (which) => new Uint8Array(0);
function started(t, deviceBytes, clock) {
  return new Worker("./worker.node.mjs");
}
async function given({ worker, next }, which = ["help", "data"]) {}
async function begun(t, deviceBytes, which, clock) {
  return started(t, deviceBytes, clock);
}
async function opened(t, deviceBytes, which, clock) {
  return begun(t, deviceBytes, which, clock);
}
`;
const TESTS = `${FROM}

test("a report names its machine", async (t) => {
  assert.match(text, /- platform: wasm32 browser\\n/);
});

test("another", async (t) => {
  const { worker } = await opened(t);
});
`;
const LITE = HEAD + TESTS;

test("Lite's tests are taken whole from the marked line on, under a head that starts the program", () => {
  const made = composed(LITE, "/lite/worker/js/worker.test.mjs", "/desktop/tests/engine.ts", 2, []);
  const at = made.indexOf(`${FROM}\n`);
  const head = made.slice(0, at);
  // The head is this tool's: it starts no worker thread, and reads the samples beside Lite's file.
  assert.doesNotMatch(head, /worker_threads|new Worker/);
  assert.match(head, /import \{ engineWorker \} from "file:\/\/\/desktop\/tests\/engine\.ts";/);
  assert.match(head, /const here = "\/lite\/worker\/js";/);
  // What Lite's head defines for its tests, the head here defines too, but for the giving of
  // a file of the engine's build: the engine in the program has them inside.
  for (const defined of ["function started(", "async function begun(", "async function opened("]) {
    assert.ok(
      DEFINED.some((one) => one.startsWith(defined)),
      defined,
    );
    assert.ok(head.includes(defined), defined);
  }
  assert.ok(DEFINED.includes("async function given("));
  assert.doesNotMatch(head, UNDEFINED_HERE);
  // The rest is Lite's, but for the one line that names the machine.
  const lines = made.slice(at).split("\n");
  const lites = TESTS.split("\n");
  const changed = lines.flatMap((line, row) => (line === lites[row] ? [] : [row]));
  assert.equal(lines.length, lites.length);
  assert.equal(changed.length, DIFFERS.length);
  assert.equal(lines[changed[0]], `  assert.match(text, /- platform: ${machine()}\\n/);`);
});

test("the machine is named as the engine names it in a report", () => {
  assert.equal(machine("arm64", "darwin"), "aarch64 macos");
  assert.equal(machine("x64", "darwin"), "x86_64 macos");
  assert.equal(machine("x64", "linux"), "x86_64 linux");
  assert.equal(machine("riscv64", "freebsd"), "riscv64 freebsd");
});

test("a file of Lite's that is laid out otherwise is refused, and not half taken", () => {
  const refused = (text, said, expected = 2) =>
    assert.throws(() => composed(text, "/l/worker.test.mjs", "/d/engine.ts", expected, []), said);
  // The marked line is gone, or there twice.
  refused(LITE.replace(FROM, "const bytes = encode;"), /do not hold the line/);
  refused(`${LITE}\n${FROM}\n`, /do not hold the line/);
  // The head no longer defines what the tests use, or the tests define it again.
  refused(
    LITE.replace("function started(t, deviceBytes, clock)", "function begins(t)"),
    /does not define `function started/,
  );
  refused(
    `${LITE}\nasync function opened(t, deviceBytes, which, clock) {}\n`,
    /does not define `async function opened/,
  );
  // A test that is not left out gives the engine a file of its build, or reads one.
  for (const line of [
    'await given(one, ["readers"]);',
    'const bytes = fileOf("help");',
    "assert.equal(files[which].bytes, 1);",
    "assert.ok(files.help.travels > 0);",
  ]) {
    refused(
      LITE.replace("const { worker } = await opened(t);", line),
      /give the engine a file of its build in a test that is not left out/,
    );
  }
  // A test starts a worker thread of its own.
  refused(
    `${LITE}\nconst other = new Worker("./worker.node.mjs");\n`,
    /name a worker thread below their head/,
  );
  // A test more, or a test fewer, than this base is known to hold.
  refused(LITE, /hold 2 tests, and 3 are expected at this base/, 3);
  refused(`${LITE}\ntest("a third", () => {});\n`, /hold 3 tests, and 2 are expected/);
  // The line that is changed is gone, or there twice.
  refused(LITE.replace("wasm32 browser", "a browser"), /do not hold `\/- platform: wasm32 browser/);
  refused(
    `${LITE}\n// assert.match(text, /- platform: wasm32 browser\\n/);\n`,
    /do not hold `\/- platform: wasm32 browser/,
  );
});

test("a test left out is cut whole, from its first line to its last, and the others stay as they are", () => {
  const three = `${FROM}

test("one", async (t) => {
  assert.ok(true);
});

test("two: it's \`given\` a file", async () => {
  await given(one, ["data"]);
  for (const which of []) {
    assert.ok(which);
  }
});

const BETWEEN = 1;

test("three", async (t) => {
  assert.ok(BETWEEN);
});
`;
  assert.equal(
    without(three, ["two: it's `given` a file"]),
    `${FROM}

test("one", async (t) => {
  assert.ok(true);
});

const BETWEEN = 1;

test("three", async (t) => {
  assert.ok(BETWEEN);
});
`,
  );
  assert.equal(without(three, []), three);
  assert.equal(
    without(three, ["one", "three"])
      .split("\n")
      .filter((line) => line.startsWith("test(")).length,
    1,
  );
  // A name that is no test's, or the name of two, is refused; and so is the beginning of a
  // name, which is not the name.
  assert.throws(() => without(three, ["four"]), /hold the test `four` 0 times, not once/);
  assert.throws(() => without(three, ["t"]), /hold the test `t` 0 times, not once/);
  assert.throws(
    () => without(`${three}\ntest("one", async (t) => {\n});\n`, ["one"]),
    /hold the test `one` 2 times, not once/,
  );
  // A test whose end is not found before the next test begins is not cut by guessing.
  const open = three.replace("  assert.ok(true);\n});\n", "  assert.ok(true);\n  });\n");
  assert.throws(() => without(open, ["one"]), /`one` does not end where this tool reads its end/);
  assert.throws(
    () => without(`${FROM}\n\ntest("last", async (t) => {\n  assert.ok(1);\n`, ["last"]),
    /`last` does not end where this tool reads its end/,
  );
});

test("the tests left out are named whole, each with its reason, and are counted with Lite's", () => {
  const made = (leftOut) =>
    composed(LITE, "/lite/worker/js/worker.test.mjs", "/desktop/tests/engine.ts", 2, leftOut);
  const one = made([{ name: "another", why: "for the test" }]);
  assert.equal(one.split("\n").filter((line) => line.startsWith("test(")).length, 1);
  assert.match(one, /test\("a report names its machine"/);
  // The file still holds the two tests this base is known to hold: the count is Lite's.
  assert.throws(
    () => composed(LITE, "/l/worker.test.mjs", "/d/engine.ts", 1, [{ name: "another", why: "x" }]),
    /hold 2 tests, and 1 are expected at this base/,
  );
  // A test left out that Lite's file does not hold is told: a name that Lite changed would
  // otherwise leave the test in, or out, unseen.
  assert.throws(() => made([{ name: "a third", why: "x" }]), /`a third` 0 times, not once/);
  // The line that differs must be in a test that is kept.
  assert.throws(
    () => made([{ name: "a report names its machine", why: "x" }]),
    /do not hold `\/- platform: wasm32 browser/,
  );
  for (const one of LEFT_OUT) {
    assert.ok(one.name.length > 20 && one.why.length > 20, one.name);
  }
  assert.equal(new Set(LEFT_OUT.map((one) => one.name)).size, LEFT_OUT.length);
});

test("Lite's own file, at the base carried, is laid out as the tool reads it", () => {
  const lites = fs.readFileSync(LITES, "utf8");
  const made = composed(lites, LITES, "/desktop/tests/engine.ts");
  const tests = (text) => text.split("\n").filter((line) => line.startsWith("test("));
  assert.equal(tests(lites).length, LITE_TESTS);
  assert.equal(tests(made).length, LITE_TESTS - LEFT_OUT.length);
  // Every test kept is Lite's, in Lite's order, and the ones gone are the ones named.
  const gone = tests(lites).filter((line) => !tests(made).includes(line));
  assert.deepEqual(
    gone,
    tests(lites).filter((line) =>
      LEFT_OUT.some((one) => line.startsWith(`test(${JSON.stringify(one.name)}, `)),
    ),
  );
  assert.equal(gone.length, LEFT_OUT.length);
  assert.doesNotMatch(made, /wasm32 browser/);
  assert.doesNotMatch(made.slice(made.indexOf(FROM)), UNDEFINED_HERE);
});

test("each test is given two minutes and no more, so that one that hangs fails", () => {
  assert.deepEqual(RUNNER, ["--test", "--test-timeout=120000", "--test-reporter=tap"]);
});

test("the runner's own counts are read, and every test must have run and passed", () => {
  const outcome = (skipped, todo = 0) =>
    `ok 1 - a\n# tests 29\n# suites 0\n# pass ${29 - skipped - todo}\n# fail 0\n# cancelled 0\n# skipped ${skipped}\n# todo ${todo}\n# duration_ms 12.5\n`;
  assert.deepEqual(countsOf(outcome(0)), {
    tests: 29,
    pass: 29,
    fail: 0,
    cancelled: 0,
    skipped: 0,
    todo: 0,
  });
  assert.deepEqual(countFaults(countsOf(outcome(0)), 29), []);
  assert.deepEqual(countFaults(countsOf(outcome(2)), 29), [
    "the runner counts 27 pass, and 29 are expected",
    "the runner counts 2 skipped, and 0 are expected",
  ]);
  assert.deepEqual(countFaults(countsOf(outcome(0, 1)), 29), [
    "the runner counts 28 pass, and 29 are expected",
    "the runner counts 1 todo, and 0 are expected",
  ]);
  assert.equal(countFaults(countsOf(outcome(0)), 30).length, 2);
  // An outcome with no counts at all is no outcome.
  assert.equal(countFaults(countsOf("ok 1 - a\n"), 1).length, 6);
});

// The tool as a program, on files of tests made here in the place of Lite's: where every
// test passes it ends with 0 and says so, and where one fails it ends with 1 and says that.
// A tool that ended with 0 whatever the tests did would pass every test above.
test(
  "the tool itself ends with 1 where a test fails, and with 0 where all pass",
  { timeout: 300_000 },
  () => {
    const tool = fileURLToPath(new URL("./lite-messages.mjs", import.meta.url));
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-lite-messages-"));
    try {
      const given = (name, second) => {
        const file = path.join(folder, `${name}.mjs`);
        fs.writeFileSync(
          file,
          `${HEAD}${FROM}

test("a report names its machine", () => {
  assert.match("- platform: ${machine()}\\n", /- platform: wasm32 browser\\n/);
});

test("another", () => {
  ${second}
});
`,
        );
        return spawnSync(process.execPath, [tool, file, "2"], { encoding: "utf8" });
      };
      const passing = given("passing", 'assert.equal(bytes("a").length, 1);');
      assert.equal(passing.status, 0, passing.stdout + passing.stderr);
      assert.match(
        passing.stdout,
        /Zemp Lite's 2 tests of its worker's messages pass against the engine program/,
      );
      const failing = given("failing", 'assert.equal(bytes("a").length, 2);');
      assert.equal(failing.status, 1, failing.stdout + failing.stderr);
      assert.match(
        failing.stderr,
        /Zemp Lite's tests of the messages do not pass against the engine program\./,
      );
      assert.doesNotMatch(failing.stdout, /pass against the engine program/);
      // A test that is passed over is no test passed: the runner ends with 0, the tool with 1.
      const skipped = path.join(folder, "skipped.mjs");
      fs.writeFileSync(
        skipped,
        fs
          .readFileSync(path.join(folder, "passing.mjs"), "utf8")
          .replace('test("another", () => {', 'test("another", { skip: true }, () => {'),
      );
      const passedOver = spawnSync(process.execPath, [tool, skipped, "2"], { encoding: "utf8" });
      assert.equal(passedOver.status, 1, passedOver.stdout + passedOver.stderr);
      assert.match(passedOver.stderr, /the runner counts 1 skipped, and 0 are expected/);
      assert.doesNotMatch(passedOver.stdout, /pass against the engine program/);
      // And where the file holds another number of tests than is expected, nothing is run.
      const fewer = spawnSync(process.execPath, [tool, path.join(folder, "passing.mjs"), "3"], {
        encoding: "utf8",
      });
      assert.notEqual(fewer.status, 0);
      assert.match(fewer.stderr, /hold 2 tests, and 3 are expected at this base/);
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  },
);
