// Zemp Lite's own tests of its worker's messages, run against the desktop app's engine
// program (release 0.1, step 5a). Lite tests the messages of its worker in
// `lite/worker/js/worker.test.mjs`, under a worker thread of Node on the WebAssembly build.
// The engine program answers the same messages; so the same tests are run against it, each
// as Lite wrote it. Only the head of Lite's file is another: where Lite's starts a worker
// thread, the head written here starts the engine program and speaks to it through the
// page's own carrier (`src/engine/carried.ts`).
//
// One line of one test is changed, and it is the one thing the program says otherwise on
// purpose: the report of a failure names the machine, which in a browser is "wasm32 browser"
// and here is this computer, as `zeff report-bug` names it (`DIFFERS`).
//
// The file put together is written under `engine/target/`, which is not kept, and run by
// Node's own test runner. `LITE_TESTS` is how many tests Lite's file holds at the base
// carried: a test that went missing would otherwise pass unseen.
//
// Usage: node tools/lite-messages.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

/** Lite's tests of the messages. */
export const LITES = path.join(root, "lite", "worker", "js", "worker.test.mjs");
/** The first line of Lite's file that is taken as it is, with everything after it. */
export const FROM = "const bytes = (text) => new TextEncoder().encode(text);";
/** What Lite's own head defines, and the head written here defines in its place. */
export const DEFINED = [
  "function started(t, deviceBytes)",
  "async function opened(t, deviceBytes)",
];
/** How many tests Lite's file holds at the base carried. */
export const LITE_TESTS = 29;

/** This machine as the engine names it in a report: `aarch64 macos`. */
export function machine(arch = process.arch, platform = process.platform) {
  const kinds = { arm64: "aarch64", x64: "x86_64" };
  const systems = { darwin: "macos", linux: "linux", win32: "windows" };
  return `${kinds[arch] ?? arch} ${systems[platform] ?? platform}`;
}

/**
 * The lines of Lite's tests that are changed, each of which Lite's file holds once: what
 * Lite expects of its worker in a browser, and what is expected of the program here.
 */
export const DIFFERS = [
  {
    why: "a report names the machine it was made on",
    lites: "/- platform: wasm32 browser\\n/",
    here: () => `/- platform: ${machine()}\\n/`,
  },
];

/** The head that starts the engine program where Lite's starts a worker thread. */
export function headOf(lites, engine) {
  return `// Put together by tools/lite-messages.mjs: its head, then Zemp Lite's tests as Lite wrote them.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { engineWorker } from ${JSON.stringify(pathToFileURL(engine).href)};

// Lite's tests read their samples from beside Lite's own file.
const here = ${JSON.stringify(path.dirname(lites))};

// The engine program as a worker, what it has said since it was last asked, and a way to wait
// for a message; ended with its test.
function started(t, deviceBytes) {
  const { worker, said, next } = engineWorker({ deviceBytes });
  t.after(() => worker.terminate());
  return { worker, said, next };
}

// A worker with a project open.
async function opened(t, deviceBytes) {
  const { worker, said, next } = started(t, deviceBytes);
  const ready = await next("ready");
  const cancel = new SharedArrayBuffer(4);
  worker.postMessage({ type: "open", name: "demo", cancel });
  await next("opened");
  return { worker, said, next, ready, flag: new Int32Array(cancel) };
}

`;
}

/**
 * Lite's tests under the head written here: everything of Lite's file from `FROM` on, as it
 * is. Refused where Lite's file is not laid out as this tool reads it.
 */
export function composed(text, lites, engine, expected = LITE_TESTS) {
  const at = text.indexOf(`\n${FROM}\n`);
  if (at < 0 || text.indexOf(`\n${FROM}\n`, at + 1) >= 0) {
    throw new Error(`Lite's tests of the messages do not hold the line \`${FROM}\` once`);
  }
  const head = text.slice(0, at + 1);
  const rest = text.slice(at + 1);
  for (const defined of DEFINED) {
    if (!head.includes(defined) || rest.includes(defined)) {
      throw new Error(`the head of Lite's tests of the messages does not define \`${defined}\``);
    }
  }
  if (/\bWorker\b|worker_threads|\bpkg\b/.test(rest)) {
    throw new Error("Lite's tests of the messages name a worker thread below their head");
  }
  const tests = rest.split("\n").filter((line) => line.startsWith("test(")).length;
  if (tests !== expected) {
    throw new Error(
      `Lite's tests of the messages hold ${tests} tests, and ${expected} are expected at this base`,
    );
  }
  let changed = rest;
  for (const one of DIFFERS) {
    if (changed.split(one.lites).length !== 2) {
      throw new Error(`Lite's tests of the messages do not hold \`${one.lites}\` once`);
    }
    changed = changed.replace(one.lites, one.here);
  }
  return headOf(lites, engine) + changed;
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const out = path.join(root, "engine", "target", "lite-messages");
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, "worker.test.mjs");
  fs.writeFileSync(
    file,
    composed(fs.readFileSync(LITES, "utf8"), LITES, path.join(root, "tests", "engine.ts")),
  );
  const done = spawnSync(process.execPath, ["--test", file], { stdio: "inherit" });
  if (done.status !== 0) {
    console.error("Zemp Lite's tests of the messages do not pass against the engine program.");
    process.exit(done.status ?? 1);
  }
  console.log(
    `Zemp Lite's ${LITE_TESTS} tests of its worker's messages pass against the engine program, each as Lite wrote it but for ${DIFFERS.length} line (${DIFFERS.map((one) => one.why).join("; ")}).`,
  );
}
