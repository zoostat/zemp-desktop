// The tool that runs Zemp Lite's tests of its worker's messages against the engine program
// (`lite-messages.mjs`): what it takes of Lite's file and what it changes, and that it
// refuses a file of Lite's that is no longer laid out as it reads it, since a test lost in
// the taking would pass unseen.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { composed, DEFINED, DIFFERS, FROM, LITE_TESTS, LITES, machine } from "./lite-messages.mjs";

const HEAD = `import { Worker } from "node:worker_threads";
function started(t, deviceBytes) {
  return new Worker("./worker.node.mjs");
}
async function opened(t, deviceBytes) {
  return started(t, deviceBytes);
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
  const made = composed(LITE, "/lite/worker/js/worker.test.mjs", "/desktop/tests/engine.ts", 2);
  const at = made.indexOf(`${FROM}\n`);
  const head = made.slice(0, at);
  // The head is this tool's: it starts no worker thread, and reads the samples beside Lite's file.
  assert.doesNotMatch(head, /worker_threads|new Worker/);
  assert.match(head, /import \{ engineWorker \} from "file:\/\/\/desktop\/tests\/engine\.ts";/);
  assert.match(head, /const here = "\/lite\/worker\/js";/);
  for (const defined of DEFINED) assert.ok(head.includes(defined), defined);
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
    assert.throws(() => composed(text, "/l/worker.test.mjs", "/d/engine.ts", expected), said);
  // The marked line is gone, or there twice.
  refused(LITE.replace(FROM, "const bytes = encode;"), /do not hold the line/);
  refused(`${LITE}\n${FROM}\n`, /do not hold the line/);
  // The head no longer defines what the tests use, or the tests define it again.
  refused(
    LITE.replace("function started(t, deviceBytes)", "function begun(t)"),
    /does not define `function started/,
  );
  refused(
    `${LITE}\nasync function opened(t, deviceBytes) {}\n`,
    /does not define `async function opened/,
  );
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

test("Lite's own file, at the base carried, is laid out as the tool reads it", () => {
  const made = composed(fs.readFileSync(LITES, "utf8"), LITES, "/desktop/tests/engine.ts");
  assert.equal(made.split("\n").filter((line) => line.startsWith("test(")).length, LITE_TESTS);
  assert.doesNotMatch(made, /wasm32 browser/);
});
