// The engine's own repository, as it stands at the commit the app carries (release 0.1, step
// 5d): its sample projects, and the list of results it published with its release. Nothing of
// it is copied into this repository. Cargo fetched it to build the engine program, at the
// commit `engine/Cargo.lock` names, and it is read where Cargo keeps it; so the samples and the
// published list are those of the very engine the app carries, and move with it.
//
// The tools and the tests share this file: Node reads it as it is.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** The crate of the engine, by which Cargo is asked where the repository lies. */
const ENGINE = "zeff-engine";

/** The script every sample project runs, from the project's folder. */
export const SCRIPT = "scripts/main.zeff";

/** Where a sample keeps what it must print and say, from its folder. */
export const EXPECTED = { stdout: "expected/stdout.txt", stderr: "expected/stderr.txt" };

let found: string | null = null;

/**
 * The Zeff repository as Cargo checked it out at the engine's commit: the folder above the
 * engine's own crate that holds the workspace. `root` is this repository's folder.
 */
export function zeffSource(root: string = ROOT): string {
  if (found !== null && root === ROOT) return found;
  const ran = spawnSync("cargo", ["metadata", "--locked", "--format-version", "1"], {
    cwd: path.join(root, "engine"),
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, CARGO_TERM_COLOR: "never" },
  });
  if (ran.status !== 0) {
    throw new Error(
      `Cargo could not say where the engine's repository lies: ${ran.stderr || ran.error?.message}`,
    );
  }
  const packages = (
    JSON.parse(ran.stdout) as { packages: { name: string; manifest_path: string }[] }
  ).packages;
  const engine = packages.find((one) => one.name === ENGINE);
  if (engine === undefined) throw new Error(`the engine program does not depend on ${ENGINE}`);
  const holdsWorkspace = (folder: string): boolean => {
    const file = path.join(folder, "Cargo.toml");
    return fs.existsSync(file) && /^\[workspace\]\s*$/m.test(fs.readFileSync(file, "utf8"));
  };
  let source = path.dirname(engine.manifest_path);
  while (!holdsWorkspace(source)) {
    const above = path.dirname(source);
    if (above === source) {
      throw new Error("the Zeff repository was not found above its engine's crate");
    }
    source = above;
  }
  if (root === ROOT) found = source;
  return source;
}

/** The engine's sample projects, by the names of their folders, in order. */
export function sampleNames(source: string): string[] {
  const samples = path.join(source, "samples");
  return fs
    .readdirSync(samples, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && fs.existsSync(path.join(samples, entry.name, "zeff.toml")),
    )
    .map((entry) => entry.name)
    .sort();
}

/** Where a sample project lies in the engine's repository. */
export const sampleAt = (source: string, name: string): string =>
  path.join(source, "samples", name);

/**
 * The name a sample's cases carry in the published list: the folder's name, but for the
 * sample of the engine's first release, whose cases keep the names that release gave them.
 */
export const caseOf = (sample: string): string => (sample === "first_engine" ? "sample" : sample);

/** Where the engine keeps the list of results it published, from its repository's folder. */
export const PUBLISHED = "crates/zeff-conformance/expected.txt";

/**
 * The results the engine published with its release: each case by its name, with its digest
 * as sixteen hexadecimal digits. The lines that begin with `#` are notes on a case.
 */
export function publishedIn(text: string): Map<string, string> {
  const cases = new Map<string, string>();
  for (const line of text.split("\n")) {
    if (line === "" || line.startsWith("#")) continue;
    const read = /^(\S+) ([0-9a-f]{16})$/.exec(line);
    if (read === null) throw new Error(`a line of the published list is no case: \`${line}\``);
    if (cases.has(read[1] as string)) {
      throw new Error(`the published list holds the case ${read[1]} twice`);
    }
    cases.set(read[1] as string, read[2] as string);
  }
  return cases;
}

/** The published list of the engine whose repository lies at `source`. */
export const published = (source: string): Map<string, string> =>
  publishedIn(fs.readFileSync(path.join(source, PUBLISHED), "utf8"));

const OFFSET = 0xcbf29ce484222325n;
const PRIME = 0x100000001b3n;
const WORD = 0xffffffffffffffffn;

/**
 * The digest the engine's list gives of a file's bytes or of a text, as the engine computes
 * it (its `zeff-conformance` crate): FNV-1a of 64 bits over the bytes taken eight at a time,
 * the last eight filled up with zeros.
 */
export function digestOf(bytes: Uint8Array): string {
  let digest = OFFSET;
  const whole = Math.ceil(bytes.length / 8) * 8;
  for (let at = 0; at < whole; at += 1) {
    digest ^= BigInt(at < bytes.length ? (bytes[at] as number) : 0);
    digest = (digest * PRIME) & WORD;
  }
  return digest.toString(16).padStart(16, "0");
}

/** The digest the engine's list gives of one number: of the eight bytes of its bits. */
export function digestOfNumber(value: number): string {
  const bits = new Uint8Array(new Float64Array([value]).buffer);
  // The bytes of the bits from the lowest, whichever way this computer holds a number.
  const lowestFirst = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  return digestOf(lowestFirst ? bits : bits.reverse());
}

/** Where the function catalogue lies, from the folder of a repository that holds the specification. */
export const CATALOGUE = "docs/spec/zeff_functions.csv";

/**
 * The rows of a file of comma-separated values, each by the names of the file's first line:
 * a field may stand in quotation marks, and then holds commas, line breaks and, written
 * twice, quotation marks.
 */
export function csvRows(text: string): Record<string, string>[] {
  const lines: string[][] = [];
  let line: string[] = [];
  let field = "";
  let quoted = false;
  for (let at = 0; at < text.length; at += 1) {
    const one = text[at] as string;
    if (quoted) {
      if (one !== '"') field += one;
      else if (text[at + 1] === '"') {
        field += one;
        at += 1;
      } else quoted = false;
    } else if (one === '"' && field === "") quoted = true;
    else if (one === ",") {
      line.push(field);
      field = "";
    } else if (one === "\n" || one === "\r") {
      if (one === "\r" && text[at + 1] === "\n") at += 1;
      line.push(field);
      lines.push(line);
      [line, field] = [[], ""];
    } else field += one;
  }
  if (quoted) throw new Error("the file ends inside a field in quotation marks");
  if (field !== "" || line.length > 0) lines.push([...line, field]);
  const [head, ...rows] = lines;
  if (head === undefined) return [];
  return rows.map((row, at) => {
    if (row.length !== head.length) {
      throw new Error(
        `line ${at + 2} has ${row.length} fields, and the first line names ${head.length}`,
      );
    }
    return Object.fromEntries(head.map((name, column) => [name, row[column] as string]));
  });
}

/** The function catalogue of the repository at `folder`: this one's, or the engine's own. */
export const catalogueIn = (folder: string): Record<string, string>[] =>
  csvRows(fs.readFileSync(path.join(folder, CATALOGUE), "utf8"));

/**
 * The digest by which a record of the engine's help is held to what the command line gave
 * (`tools/zeff-help.mjs`): SHA-256 of the record written without spaces, its members in the
 * order the engine wrote them. Two records have one digest where they hold the same data.
 */
export const recordDigest = (record: unknown): string =>
  createHash("sha256").update(JSON.stringify(record), "utf8").digest("hex");

/** The digest of a sentence the engine says in the place of a record. */
export const sentenceDigest = (said: string): string =>
  createHash("sha256").update(said, "utf8").digest("hex");
