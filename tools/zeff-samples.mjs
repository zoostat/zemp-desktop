// What the released command line prints and writes for the engine's own sample projects, kept
// (release 0.1, step 5d; #443, rule 7: the same results as the browser and the command
// line). The engine's repository holds eleven sample projects, one from each of its releases,
// and the app's engine program must give for each what `zeff run` gives: the same bytes
// printed and said, the same exit code, and the same bytes in every file written. So what
// the command line does is kept here once, read from the command itself and never written
// out by hand: `tests/kept/zeff-samples.json` holds, for each sample, how the run ended,
// and the size and two digests of what it printed, of what it said and of every file it
// wrote. `src/engine/zeff-samples.node.test.ts` holds the engine program to it.
//
// The record is held to two things that are not of this repository's making. What a sample
// must print and say is kept in the sample itself (`expected/`), in the engine's repository
// at the commit the app carries: the record's digests are of those very bytes. And the
// engine published, with its release, the digest of everything each sample prints and
// writes when it is run in memory (the list `zeff selftest` holds an installation to): the
// record's digests are those too, file for file. So the command line this record was read
// from, which is built here from the engine's source and is no official build, is shown to
// give the published results.
//
// Usage: node tools/zeff-samples.mjs
//          holds what is kept to the base, to the samples as the engine's repository has
//          them, and to the engine's published list. This is the routine's part.
//        node tools/zeff-samples.mjs <the zeff program>
//          runs every sample with `zeff run` and writes what is kept anew. The program must
//          be the carried engine's own command line (`zeff --version`).
//        node tools/zeff-samples.mjs <the zeff program> --check
//          runs every sample and fails where the command line does anything but what is kept.
//        node tools/zeff-samples.mjs --kept <a file> ...
//          before any of the above: reads that file as the record, and writes none. For this
//          tool's own test, which gives it a record with a fault put in.
// The command line is built from the engine's own repository at the commit `base.json` names:
//   cargo install --locked --git <repository> --rev <commit> zeff-cli --root <a folder>
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import {
  caseOf,
  digestOf,
  digestOfNumber,
  EXPECTED,
  published,
  sampleAt,
  sampleNames,
  SCRIPT,
  zeffSource,
} from "../tests/zeff.ts";

/** Where the record is kept, from the repository's root. */
export const KEPT = "tests/kept/zeff-samples.json";

/** The folder of a project that is the engine's own, and no part of what a run wrote. */
export const ENGINES_OWN = ".zeff";

/** Of some bytes: how many, their SHA-256, and their digest as the engine's list gives it. */
export const of = (bytes) => ({
  bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
  digest: digestOf(bytes),
});

/** Every file of a folder, by its path from it, with its bytes; the engine's own folder left out. */
export function filesOf(folder) {
  const files = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, entry.name);
      const from = path.relative(folder, at).split(path.sep).join("/");
      if (from === ENGINES_OWN) continue;
      if (entry.isDirectory()) walk(at);
      else files.set(from, fs.readFileSync(at));
    }
  };
  walk(folder);
  return files;
}

/** How the closing line of a run begins, which names the run's record (Zeff 0.11.0). */
export const RECORDED = "run recorded: ";

/**
 * What a run said, apart from its closing line. From Zeff 0.11.0 every `zeff run` keeps a
 * record of itself in the engine's own folder of the project and names it in the last line
 * it says (`run recorded: .zeff/runs/2026-12-19T14-03-22`; the engine's
 * `docs/spec/zeff_run_record.md`, section 1). The name is the time of the run, so the line is
 * no part of what a sample must say, and the engine's own tests of its command line set it
 * aside as this does (`crates/zeff-cli/tests/cli.rs`). Gives what was said without the line,
 * and the record it names by its path from the project's folder; throws where what was said
 * does not end with exactly one such line, naming a record by the time it was made.
 */
export function closing(said) {
  const text = said.toString("latin1");
  const from = text.lastIndexOf("\n", text.length - 2) + 1;
  const last = text.slice(from);
  const record = /^run recorded: (\.zeff\/runs\/\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d(?:-\d+)?)\n$/.exec(
    last,
  )?.[1];
  const rest = said.subarray(0, from);
  const others = rest
    .toString("latin1")
    .split("\n")
    .filter((line) => line.startsWith(RECORDED));
  if (record === undefined || others.length > 0) {
    throw new Error(
      `what the run said does not end with the one line that names its record: ${JSON.stringify(last)}`,
    );
  }
  return { said: rest, record };
}

/**
 * Run one sample with the command line, in a copy of its folder made for it: how the run
 * ended, what it printed and said (its closing line set aside, and the record that line
 * names found where it says), and every file that is there afterwards and was not before,
 * or holds other bytes than before.
 */
export function run(program, source, name) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "zeff-samples-"));
  try {
    const folder = path.join(work, name);
    fs.cpSync(sampleAt(source, name), folder, { recursive: true });
    const before = filesOf(folder);
    const ran = spawnSync(program, ["run", SCRIPT], { cwd: folder, maxBuffer: 256 * 1024 * 1024 });
    if (ran.error) throw new Error(`${program} run failed on ${name}: ${ran.error.message}`);
    let told;
    try {
      told = closing(ran.stderr);
    } catch (why) {
      throw new Error(`${name}: ${why.message}`, { cause: why });
    }
    if (!fs.existsSync(path.join(folder, told.record, "run.json"))) {
      throw new Error(`${name}: the run named the record ${told.record}, and none is there`);
    }
    const written = {};
    for (const [file, bytes] of [...filesOf(folder)].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const was = before.get(file);
      if (was === undefined || !was.equals(bytes)) written[file] = of(bytes);
    }
    const gone = [...before.keys()].filter((file) => !fs.existsSync(path.join(folder, file)));
    if (gone.length > 0) {
      throw new Error(`${program} run removed ${gone.join(", ")} from the sample ${name}`);
    }
    return {
      name,
      exit_code: ran.status,
      stdout: of(ran.stdout),
      stderr: of(told.said),
      written,
    };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/** The version a command line names itself by. */
export function versionOf(program) {
  const version = spawnSync(program, ["--version"], { encoding: "utf8" });
  if (version.status !== 0) {
    throw new Error(`${program} --version failed: ${version.stderr || version.error?.message}`);
  }
  return /^zeff (\S+)/.exec(version.stdout.trim())?.[1] ?? null;
}

const shaped = (one) =>
  one !== null &&
  typeof one === "object" &&
  Number.isInteger(one.bytes) &&
  one.bytes >= 0 &&
  /^[0-9a-f]{64}$/.test(one.sha256 ?? "") &&
  /^[0-9a-f]{16}$/.test(one.digest ?? "");

/**
 * What is wrong with the record, as far as the base, the engine's repository and its
 * published list say. `kept` is the record, `zeff` what `base.json` says of the engine,
 * `samples` the sample projects of the engine's repository, each with what it must print
 * and say (`{ name, stdout, stderr }`, the two as bytes), and `list` the published list.
 */
export function keptFaults(kept, zeff, samples, list) {
  if (kept === null || typeof kept !== "object" || !Array.isArray(kept.samples)) {
    return [`${KEPT} is not there, or is not a record of samples`];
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
  const names = kept.samples.map((one) => one?.name);
  const theirs = samples.map((one) => one.name);
  if (!isDeepStrictEqual(names, theirs)) {
    said.push(
      `${KEPT} holds the samples ${JSON.stringify(names)}, and the engine's repository has ${JSON.stringify(theirs)}: make it anew`,
    );
    return said;
  }
  if (theirs.length === 0) said.push("the engine's repository holds no sample project");
  for (const one of kept.samples) {
    const sample = samples.find((theirs) => theirs.name === one.name);
    const written = one.written;
    const whole =
      Number.isInteger(one.exit_code) &&
      shaped(one.stdout) &&
      shaped(one.stderr) &&
      written !== null &&
      typeof written === "object" &&
      Object.values(written).every(shaped);
    if (!whole) {
      said.push(`${KEPT} holds the sample ${one.name} and not all that is kept of one`);
      continue;
    }
    // What the sample itself keeps: the very bytes it must print and say.
    for (const stream of ["stdout", "stderr"]) {
      const must = of(sample[stream]);
      if (!isDeepStrictEqual(one[stream], must)) {
        said.push(
          `${one.name}: what is kept of ${stream} (${one[stream].bytes} bytes, ${one[stream].sha256}) is not the sample's own ${EXPECTED[stream]} (${must.bytes} bytes, ${must.sha256})`,
        );
      }
    }
    // The engine's published list: what the sample prints, says and writes, and how it ends.
    const prefix = `${caseOf(one.name)}/`;
    const expect = (what, name, digest) => {
      const theirs = list.get(`${prefix}${name}`);
      if (theirs === undefined) {
        said.push(`${one.name}: the engine's published list has no case ${prefix}${name}`);
      } else if (theirs !== digest) {
        said.push(
          `${one.name}: ${what} has the digest ${digest}, and the engine published ${theirs} (${prefix}${name})`,
        );
      }
    };
    expect("what is kept of stdout", "stdout", one.stdout.digest);
    expect("what is kept of stderr", "stderr", one.stderr.digest);
    expect(`the exit code ${one.exit_code}`, "exit_code", digestOfNumber(one.exit_code));
    for (const [file, holds] of Object.entries(written)) {
      if (file !== `output/${path.posix.basename(file)}`) {
        said.push(
          `${one.name}: the run wrote ${file}, and a sample writes only in its output folder`,
        );
      } else expect(`the file ${file}`, file, holds.digest);
    }
    for (const name of list.keys()) {
      const file = name.startsWith(`${prefix}output/`) ? name.slice(prefix.length) : null;
      if (file !== null && !Object.hasOwn(written, file)) {
        said.push(`${one.name}: the engine published ${name}, and no such file is kept as written`);
      }
    }
  }
  return said;
}

/** How what the command line did differs from what is kept, each difference a sentence. */
export function differences(kept, engine, ran) {
  const said = [];
  if (engine !== kept.engine) {
    said.push(`the command line is Zeff ${engine}, and the record is of Zeff ${kept.engine}`);
  }
  for (const now of ran) {
    const before = kept.samples.find((one) => one.name === now.name);
    if (before === undefined) {
      said.push(`${now.name} was run and is not kept`);
      continue;
    }
    for (const part of ["exit_code", "stdout", "stderr"]) {
      if (!isDeepStrictEqual(now[part], before[part])) {
        said.push(
          `${now.name}: ${part} is ${JSON.stringify(now[part])}, not ${JSON.stringify(before[part])}`,
        );
      }
    }
    const files = [...new Set([...Object.keys(before.written), ...Object.keys(now.written)])];
    for (const file of files.sort()) {
      if (now.written[file] === undefined) {
        said.push(`${now.name}: ${file} is kept and was not written`);
      } else if (before.written[file] === undefined) {
        said.push(`${now.name}: ${file} was written and is not kept`);
      } else if (!isDeepStrictEqual(now.written[file], before.written[file])) {
        said.push(
          `${now.name}: ${file} was written as ${JSON.stringify(now.written[file])}, not ${JSON.stringify(before.written[file])}`,
        );
      }
    }
  }
  for (const before of kept.samples) {
    if (!ran.some((now) => now.name === before.name)) {
      said.push(`${before.name} is kept and was not run`);
    }
  }
  return said;
}

/** The engine's sample projects, each with what it must print and say. */
export function samplesIn(source) {
  return sampleNames(source).map((name) => ({
    name,
    stdout: fs.readFileSync(path.join(sampleAt(source, name), EXPECTED.stdout)),
    stderr: fs.readFileSync(path.join(sampleAt(source, name), EXPECTED.stderr)),
  }));
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const { zeff } = read("base.json");
  const words = process.argv.slice(2);
  const others = words[0] === "--kept" ? path.resolve(words[1] ?? "") : null;
  const [program, mode] = others === null ? words : words.slice(2);
  const failing = (said) => {
    console.error(
      `the engine's sample projects, as the command line runs them: ${said.length} fault(s)`,
    );
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  };
  const source = zeffSource(root);
  const samples = samplesIn(source);
  const list = published(source);
  const runAll = (program) => samples.map((sample) => run(program, source, sample.name));

  if (program !== undefined && mode !== "--check") {
    if (others !== null) failing(["with `--kept` nothing is written: add `--check`"]);
    const engine = versionOf(path.resolve(program));
    if (engine !== zeff.version) {
      failing([
        `${program} is Zeff ${engine}, and the engine carried is ${zeff.version} (base.json)`,
      ]);
    }
    const kept = {
      made_by: `zeff run ${SCRIPT}, in a copy of each sample project of the engine's repository`,
      engine,
      commit: zeff.commit,
      samples: runAll(path.resolve(program)),
    };
    // Nothing is kept that the engine's repository and its published list do not bear out.
    const said = keptFaults(kept, zeff, samples, list);
    if (said.length > 0) failing(said);
    fs.mkdirSync(path.dirname(path.join(root, KEPT)), { recursive: true });
    fs.writeFileSync(path.join(root, KEPT), `${JSON.stringify(kept, null, 2)}\n`);
    console.log(`${KEPT} written from \`zeff run\` of Zeff ${engine}`);
    return;
  }

  let kept = null;
  try {
    kept = others === null ? read(KEPT) : JSON.parse(fs.readFileSync(others, "utf8"));
  } catch {
    // Not there, or not JSON: the faults say so.
  }
  const said = keptFaults(kept, zeff, samples, list);
  if (said.length === 0 && program !== undefined) {
    said.push(
      ...differences(kept, versionOf(path.resolve(program)), runAll(path.resolve(program))),
    );
  }
  if (said.length > 0) failing(said);
  const files = kept.samples.reduce((sum, one) => sum + Object.keys(one.written).length, 0);
  console.log(
    program === undefined
      ? `the engine's sample projects, as the command line runs them: kept for Zeff ${kept.engine}, the engine carried: ${kept.samples.length} samples, each printing and saying what it keeps as its own, and ${files} files written, every digest the one the engine published`
      : `the engine's sample projects, as the command line runs them: the command line of Zeff ${kept.engine} does what is kept, for ${kept.samples.length} samples and the ${files} files they write`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
