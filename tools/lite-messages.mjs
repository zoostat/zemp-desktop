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
// And some of Lite's tests are not run here, each named with its reason (`LEFT_OUT`). From
// Zeff 0.11.0 the engine a browser is sent is without its help pages, its sample datasets
// and its readers, which come as three files of the same build; the engine linked into the
// program has them inside. So the head written here gives the engine no file where Lite's
// gives two, and Lite's tests of the three files themselves cannot be run on it: what the
// program answers in their place is held by a test of its own (`engine/src/serve.rs`).
//
// The file put together is written under `engine/target/`, which is not kept, and run by
// Node's own test runner, each test within two minutes: a test that waits for an answer that
// never comes fails, and does not hold the routine for good. `LITE_TESTS` is how many tests
// Lite's file holds at the base carried: a test that went missing would otherwise pass unseen.
// The runner's own count is read too: every one of them must have run and passed, and none
// may have been skipped, left to do, or cut off.
//
// Usage: node tools/lite-messages.mjs [a file of tests in the place of Lite's, and how many it holds]
//
// The two words are for this tool's own test, which runs it on files of its own making.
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
/**
 * What Lite's own head defines, as Lite writes it. The head written here defines each in its
 * place but `given`, which gives the engine files of its build: nothing kept of Lite's tests
 * may name it.
 */
export const DEFINED = [
  "function started(t, deviceBytes, clock)",
  "async function given(",
  "async function begun(t, deviceBytes, which, clock)",
  "async function opened(t, deviceBytes, which, clock)",
];
/** How many tests Lite's file holds at the base carried. */
export const LITE_TESTS = 45;

const WHOLE =
  "the engine in the program is whole: it has its help pages, its sample datasets and its readers inside, and is given no file of its build";
/**
 * The tests of Lite's file that are not run against the program, each by its whole name,
 * with the reason. Each must be in Lite's file, once.
 */
export const LEFT_OUT = [
  {
    name: "the engine is without three files of its build, asks for each by its name, and takes each",
    why: WHOLE,
  },
  {
    name: "a file that is not the build's is refused in the engine's words, and changes nothing",
    why: WHOLE,
  },
  {
    name: "a run that wants a file of the build that has not come says so, and goes once the file is there",
    why: WHOLE,
  },
  {
    name: "a Parquet file or a workbook put into the project wants the readers, and a Stata file is read without them",
    why: WHOLE,
  },
  {
    name: "a workbook's preview says it wants the readers, and then has the names of the sheets",
    why: WHOLE,
  },
  {
    name: "a damaged Arrow file ends the engine in its preview, and a new worker goes on",
    why: "it is how the engine ends in a browser, where it cannot refuse the file; what the program does with such a file is held by a test of its own",
  },
  {
    name: "the device's clock is the wall's: the instant's count less the zone's offset then, in microseconds",
    why: "it is a test of a function of Lite's worker script, which the program does not run",
  },
];
/** What the head written here does not define: named only by the tests left out. */
export const UNDEFINED_HERE = /\bfileOf\b|\bgiven\(|\bfiles\[|\bfiles\./;
/**
 * How Node's test runner is asked to run the file put together: each test within two minutes,
 * and its outcome written so that its counts can be read.
 */
export const RUNNER = ["--test", "--test-timeout=120000", "--test-reporter=tap"];

/** The counts the runner writes at the end of its outcome: `# pass 29` and the like. */
export function countsOf(outcome) {
  const counts = {};
  for (const found of outcome.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)) {
    counts[found[1]] = Number(found[2]);
  }
  return counts;
}

/** What the runner's counts say is wrong, where `expected` tests were to run and pass. */
export function countFaults(counts, expected) {
  const said = [];
  for (const [name, wanted] of [
    ["tests", expected],
    ["pass", expected],
    ["fail", 0],
    ["cancelled", 0],
    ["skipped", 0],
    ["todo", 0],
  ]) {
    if (counts[name] !== wanted) {
      said.push(`the runner counts ${counts[name] ?? "no"} ${name}, and ${wanted} are expected`);
    }
  }
  return said;
}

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
// for a message; ended with its test. \`clock\`, where a test sets the time of a project's
// runs: \`{ from, step }\`, in microseconds, as Lite's own head gives it to its worker.
function started(t, deviceBytes, clock) {
  const { worker, said, next } = engineWorker({ deviceBytes, clock });
  t.after(() => worker.terminate());
  return { worker, said, next };
}

// A worker started and ready. Lite's own gives its engine files of its build here (\`which\`
// says which: the help pages and the sample datasets, unless a test names others); the engine
// in the program has them inside, with its readers, and is given none.
async function begun(t, deviceBytes, which, clock) {
  const one = started(t, deviceBytes, clock);
  const ready = await one.next("ready");
  return { ...one, ready };
}

// A worker with a project open.
async function opened(t, deviceBytes, which, clock) {
  const { worker, said, next, ready } = await begun(t, deviceBytes, which, clock);
  const cancel = new SharedArrayBuffer(4);
  worker.postMessage({ type: "open", name: "demo", cancel });
  await next("opened");
  return { worker, said, next, ready, flag: new Int32Array(cancel) };
}

`;
}

/**
 * A file of tests without the tests of those names: each from the line that opens it to the
 * line that closes it, which is the first `});` at the margin after it. Refused where a name
 * is not the name of one test, or where a test does not end before the next begins.
 */
export function without(text, names) {
  const lines = text.split("\n");
  const kept = [];
  const cut = new Map(names.map((name) => [name, 0]));
  for (let at = 0; at < lines.length; at += 1) {
    const name = names.find((one) => lines[at].startsWith(`test(${JSON.stringify(one)}, `));
    if (name === undefined) {
      kept.push(lines[at]);
      continue;
    }
    const end = lines.indexOf("});", at);
    const next = lines.findIndex((line, row) => row > at && line.startsWith("test("));
    if (end < 0 || (next >= 0 && next < end)) {
      throw new Error(`Lite's test \`${name}\` does not end where this tool reads its end`);
    }
    cut.set(name, cut.get(name) + 1);
    // The empty line that parts it from the next goes with it.
    at = lines[end + 1] === "" ? end + 1 : end;
  }
  for (const [name, times] of cut) {
    if (times !== 1) {
      throw new Error(
        `Lite's tests of the messages hold the test \`${name}\` ${times} times, not once`,
      );
    }
  }
  return kept.join("\n");
}

/**
 * Lite's tests under the head written here: everything of Lite's file from `FROM` on, as it
 * is, but for the tests left out. Refused where Lite's file is not laid out as this tool
 * reads it. `expected` is how many tests Lite's file holds, those left out among them.
 */
export function composed(text, lites, engine, expected = LITE_TESTS, leftOut = LEFT_OUT) {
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
  const tests = rest.split("\n").filter((line) => line.startsWith("test(")).length;
  if (tests !== expected) {
    throw new Error(
      `Lite's tests of the messages hold ${tests} tests, and ${expected} are expected at this base`,
    );
  }
  let changed = without(
    rest,
    leftOut.map((one) => one.name),
  );
  if (/\bWorker\b|worker_threads|\bpkg\b/.test(changed)) {
    throw new Error("Lite's tests of the messages name a worker thread below their head");
  }
  if (UNDEFINED_HERE.test(changed)) {
    throw new Error(
      "Lite's tests of the messages give the engine a file of its build in a test that is not left out",
    );
  }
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
  const tests = process.argv[2] === undefined ? LITES : path.resolve(process.argv[2]);
  const expected = process.argv[3] === undefined ? LITE_TESTS : Number(process.argv[3]);
  // The tests left out are Lite's own: a file given in the place of Lite's has none of them.
  const leftOut = tests === LITES ? LEFT_OUT : [];
  const run = expected - leftOut.length;
  const out = path.join(root, "engine", "target", "lite-messages");
  fs.mkdirSync(out, { recursive: true });
  // Lite's own under its own name; a file given in its place under a name of its own.
  const file = path.join(
    out,
    tests === LITES ? "worker.test.mjs" : `given-${path.basename(tests, ".mjs")}.test.mjs`,
  );
  fs.writeFileSync(
    file,
    composed(
      fs.readFileSync(tests, "utf8"),
      tests,
      path.join(root, "tests", "engine.ts"),
      expected,
      leftOut,
    ),
  );
  // Run from within a test of Node's own runner, the runner started here would take itself
  // for a part of that one, and end with 0 whatever its tests did: so it is told nothing of it.
  const environment = { ...process.env };
  delete environment.NODE_TEST_CONTEXT;
  const done = spawnSync(process.execPath, [...RUNNER, file], {
    stdio: ["ignore", "pipe", "inherit"],
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: environment,
  });
  process.stdout.write(done.stdout ?? "");
  const miscounted = countFaults(countsOf(done.stdout ?? ""), run);
  if (done.status !== 0 || miscounted.length > 0) {
    console.error("Zemp Lite's tests of the messages do not pass against the engine program.");
    for (const fault of miscounted) console.error(`  ${fault}`);
    process.exit(done.status || 1);
  }
  console.log(
    `Zemp Lite's ${run} tests of its worker's messages pass against the engine program, each as Lite wrote it but for ${DIFFERS.length} line (${DIFFERS.map((one) => one.why).join("; ")}).`,
  );
  if (leftOut.length > 0) {
    console.log(`${leftOut.length} more of Lite's ${expected} are not run here:`);
    for (const one of leftOut) console.log(`  "${one.name}": ${one.why}`);
  }
}
