// The identity check of the engine program (release 0.1, step 5d; #443, rule 7: the same
// results as the browser and the command line; Engine and Project Specification, section
// 8.3, point 3, "Proof"; testing handbook, section 1, "Cross-platform identity").
//
// The engine has cases of its own, each a computation reduced to a digest of its bits, and
// published the digest of each with its release. `zemp-engine --selftest` runs every case
// inside the engine program, the one the app starts for a window, and holds each to the
// published digest. This tool asks the program that was built to do so, and holds what it
// answers:
//
//   1. the program is built for one kind of processor, and for the kind that is meant;
//   2. it names itself and the engine carried (`base.json`);
//   3. asked to prove itself, it ends with 0, says nothing beside, and prints the one
//      sentence of `zeff selftest`: every case matches, the cases are as many as the engine
//      published at the commit the app carries, and the engine and the processor are named.
//
// Usage: node tools/identity.mjs
//          the program built for this Mac (`npm run build:engine`). The routine's part.
//        node tools/identity.mjs --intel
//          the program built for Macs with Intel's processor (`npm run build:engine:intel`).
//          On a Mac with Apple's chip the system runs it through its translator.
//        node tools/identity.mjs <a program>
//          any engine program.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { published, zeffSource } from "../tests/zeff.ts";

/** The engine program as it is built for this Mac, from the repository's root. */
export const BUILT = "engine/target/release/zemp-engine";
/** The engine program as it is built for Macs with Intel's processor. */
export const BUILT_FOR_INTEL = "engine/target/x86_64-apple-darwin/release/zemp-engine";

/** The kinds of processor a Mac has, each with the name the engine's sentence gives it. */
export const PROCESSORS = { arm64: "ARM64", x86_64: "x86-64" };

/**
 * The kinds of processor a program of the Mac is built for, read from the head of its file:
 * one kind for a plain program, several for one that holds a program for each; none where
 * the file is no program of a Mac. A kind this tool does not know is given by its number.
 */
export function builtFor(bytes) {
  const kind = (type) => ({ 0x0100000c: "arm64", 0x01000007: "x86_64" })[type] ?? `kind ${type}`;
  if (bytes.length < 8) return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // A plain program of 64 bits, its numbers written from the lowest byte.
  if (view.getUint32(0, true) === 0xfeedfacf) return [kind(view.getUint32(4, true))];
  // Several programs in one file, the list written from the highest byte.
  if (view.getUint32(0, false) === 0xcafebabe) {
    const count = view.getUint32(4, false);
    const kinds = [];
    for (let at = 0; at < count && 8 + at * 20 + 4 <= bytes.length; at += 1) {
      kinds.push(kind(view.getUint32(8 + at * 20, false)));
    }
    return kinds;
  }
  return [];
}

/** The sentence of a program that matches every case, as `zeff selftest` words it. */
export const conformant = (cases, engine, processor) =>
  `conformant: ${cases} of ${cases} cases match the published results of Zeff ${engine} on this machine (${processor})\n`;

/**
 * What is wrong with what a program answered. `facts`: `program`, as it is named to a
 * reader; `kinds`, what `builtFor` read of its file; `meant`, the kind of processor it must
 * be built for, or `null` where any one kind will do; `version`, how `--version` ended and
 * what it printed; `proof`, how `--selftest` ended (`code`, `signal`), what it printed
 * (`stdout`) and what it said beside (`stderr`); `cases`, how many cases the engine
 * published; `engine`, the engine's version, and `app`, the app's, both as the repository
 * names them.
 */
export function identityFaults(facts) {
  const said = [];
  const { program, kinds, meant } = facts;
  if (kinds.length === 0) return [`${program} is no program of a Mac`];
  if (kinds.length !== 1) {
    said.push(
      `${program} holds programs for ${kinds.join(" and ")}: the check is of one kind of processor at a time`,
    );
  }
  const [kind] = kinds;
  if (PROCESSORS[kind] === undefined) {
    return [...said, `${program} is built for a processor this check does not know (${kind})`];
  }
  if (meant !== null && kind !== meant) {
    said.push(`${program} is built for ${kind}, not for ${meant}`);
  }
  if (!Number.isInteger(facts.cases) || facts.cases < 1) {
    said.push(`the engine published ${facts.cases} cases, which is no list to hold a program to`);
  }
  const named = `zemp-engine ${facts.app}, Zeff ${facts.engine}\n`;
  if (facts.version.code !== 0 || facts.version.stdout !== named) {
    said.push(
      `asked which program it is, ${program} ended with ${facts.version.code} and said ${JSON.stringify(facts.version.stdout)}, not ${JSON.stringify(named)}`,
    );
  }
  const { proof } = facts;
  if (proof.why !== null) {
    said.push(`${program} could not be asked to prove itself: ${proof.why}`);
    return said;
  }
  if (proof.code !== 0) {
    said.push(
      `asked to prove itself, ${program} ended with ${proof.code ?? `the signal ${proof.signal}`}, not with 0`,
    );
  }
  const sentence = conformant(facts.cases, facts.engine, PROCESSORS[kind]);
  if (proof.stdout !== sentence) {
    said.push(
      `asked to prove itself, ${program} said ${JSON.stringify(proof.stdout)}, not ${JSON.stringify(sentence)}`,
    );
  }
  if (proof.stderr !== "") {
    said.push(`asked to prove itself, ${program} said beside: ${JSON.stringify(proof.stderr)}`);
  }
  return said;
}

/** A program asked one word, and what it answered. A proof is given ten minutes. */
function asked(program, word) {
  const ran = spawnSync(program, [word], {
    encoding: "utf8",
    timeout: 600_000,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
  return {
    code: ran.status,
    signal: ran.signal,
    stdout: ran.stdout ?? "",
    stderr: ran.stderr ?? "",
    why: ran.error?.message ?? null,
  };
}

/** What the system says of one of its own settings, or nothing. */
function system(name) {
  const said = spawnSync("/usr/sbin/sysctl", ["-n", name], { encoding: "utf8" });
  return said.status === 0 ? said.stdout.trim() : null;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const [given] = process.argv.slice(2);
  const intel = given === "--intel";
  const program =
    given === undefined || intel
      ? path.join(root, intel ? BUILT_FOR_INTEL : BUILT)
      : path.resolve(given);
  const named = path.relative(root, program).startsWith("..")
    ? program
    : path.relative(root, program);
  const failing = (said) => {
    console.error(`the identity check of the engine program: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  };
  if (!fs.existsSync(program)) {
    failing([
      `${named} is not there: build it first (npm run ${intel ? "build:engine:intel" : "build:engine"})`,
    ]);
  }
  // What this Mac's own processor is: Apple's chip says so itself, and Intel's has no such word.
  const apples = system("hw.optional.arm64") === "1";
  const facts = {
    program: named,
    kinds: builtFor(fs.readFileSync(program)),
    // The program built for this Mac is built for this Mac's processor.
    meant: intel ? "x86_64" : given === undefined ? (apples ? "arm64" : "x86_64") : null,
    cases: published(zeffSource(root)).size,
    engine: read("base.json").zeff.version,
    app: read("package.json").version,
  };
  if (facts.kinds.length === 0) failing(identityFaults(facts));
  facts.version = asked(program, "--version");
  const began = Date.now();
  facts.proof = asked(program, "--selftest");
  const seconds = Math.round((Date.now() - began) / 1000);
  const said = identityFaults(facts);
  if (said.length > 0) failing(said);
  const [kind] = facts.kinds;
  const how =
    kind === "x86_64" && apples
      ? "built for Intel's processor and run on this Mac, which has Apple's chip, through the system's translator"
      : `built for this Mac's own processor (${system("machdep.cpu.brand_string") ?? kind})`;
  console.log(
    `the identity check of the engine program: ${named}, ${how}, ran the engine's own ${facts.cases} cases in ${seconds} seconds and matched the published result of every one: ${facts.proof.stdout.trim()}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
