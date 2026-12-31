// The check of unsafe code (release 0.1, step 5e). The app's Rust is safe Rust, with one line
// excepted: the plain flush, one call of the system's that the standard library does not
// offer on a Mac, by which a written file is made safe on a disk that refuses the full flush
// (a WebDAV share). The app's core saves what is typed and the engine program keeps what a
// run writes; they share no code, so each has the line, in a module of its own that is the
// same in both. This check holds that it stays one line:
//
//   1. the two crates that have the line deny unsafe code, each in its own manifest, and the
//      other crates forbid it, by the workspace's rule;
//   2. no Rust source of any of them but the two `flush.rs` holds the word at all, not in a
//      comment either: a reader who searches for it finds the one place;
//   3. in `flush.rs` the code holds the word twice, once where the one function is allowed
//      it by name, and once at the call, which is the plain flush of the file given and
//      nothing else;
//   4. the two `flush.rs` are the same byte for byte.
//
// Usage: node tools/unsafe-code.mjs [the repository's folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The word. */
const WORD = "unsafe";

/** The module that has the line, in each crate that has one. */
export const PLACE = "src/flush.rs";

/** The line that allows the one function its call, and the function's first line under it. */
export const ALLOWED = ["#[allow(unsafe_code)]", "pub fn plain(file: &File) -> io::Result<()> {"];

/** The call. */
export const CALL = "let done = unsafe { libc::fsync(file.as_raw_fd()) };";

/**
 * The crates of the app: where each lies, the rule it is held to, and whether it has the
 * line. A crate that takes its rule from its workspace names the workspace's manifest.
 */
export const CRATES = [
  {
    at: "src-tauri",
    rule: "forbid",
    workspace: "src-tauri/Cargo.toml",
    sources: ["src", "build.rs"],
  },
  { at: "src-tauri/bridge", rule: "forbid", workspace: "src-tauri/Cargo.toml", sources: ["src"] },
  { at: "src-tauri/core", rule: "deny", place: PLACE, sources: ["src"] },
  { at: "engine", rule: "deny", place: PLACE, sources: ["src"] },
];

/** The lines of one table of a manifest, without its comments; `null` where it has none. */
function table(manifest, name) {
  const lines = manifest.split("\n").map((line) => line.replace(/#.*$/, "").trim());
  const from = lines.indexOf(`[${name}]`);
  if (from < 0) return null;
  const rest = lines.slice(from + 1);
  const to = rest.findIndex((line) => line.startsWith("["));
  return (to < 0 ? rest : rest.slice(0, to)).filter((line) => line !== "");
}

/**
 * The rule on unsafe code a manifest sets: the level it names, or the level of its workspace
 * where it says that it takes the workspace's rules; `null` where it sets none.
 */
export function ruleOf(manifest, workspace = null) {
  const level = (lines) => {
    const found = (lines ?? [])
      .map((line) => /^unsafe_code\s*=\s*"([a-z]+)"$/.exec(line)?.[1])
      .filter((value) => value !== undefined);
    return found.length === 1 ? found[0] : null;
  };
  const own = level(table(manifest, "lints.rust"));
  if (own !== null) return own;
  const taken = table(manifest, "lints") ?? [];
  if (taken.some((line) => /^workspace\s*=\s*true$/.test(line)) && workspace !== null) {
    return level(table(workspace, "workspace.lints.rust"));
  }
  return null;
}

/** The lines of a source that are code: not empty, and not a comment's. */
function code(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("//"));
}

/**
 * What is wrong with one crate: `name` is where it lies, `rule` the level its manifest sets,
 * `held` the level it is held to, `place` the source that has the line (or none), and
 * `sources` every Rust source of it, each with its path from the crate and its text.
 */
export function crateFaults({ name, rule, held, place = null, sources }) {
  const faults = [];
  if (rule !== held) {
    faults.push(
      `${name}: unsafe code is ${rule === null ? "under no rule" : `set to "${rule}"`} in the manifest, not "${held}"`,
    );
  }
  for (const { file, text } of sources) {
    if (file !== place && text.includes(WORD)) {
      faults.push(
        `${name}/${file} holds the word "${WORD}"; ${place === null ? "this crate has no unsafe code" : `the one line of it is in ${place}`}, and the word is written nowhere else`,
      );
    }
  }
  if (place === null) return faults;
  const there = sources.find(({ file }) => file === place);
  if (there === undefined) {
    faults.push(`${name}/${place} is not there`);
    return faults;
  }
  const lines = code(there.text);
  const withWord = lines.filter((line) => line.includes(WORD));
  const [allow, first] = ALLOWED;
  const allowedAt = lines.indexOf(allow);
  if (allowedAt < 0 || lines[allowedAt + 1] !== first) {
    faults.push(
      `${name}/${place}: the one function is not allowed its call as written: ${allow} over ${first}`,
    );
  }
  if (!lines.includes(CALL)) {
    faults.push(`${name}/${place}: the call is not the plain flush as written: ${CALL}`);
  }
  for (const line of withWord) {
    if (line !== allow && line !== CALL) {
      faults.push(
        `${name}/${place}: a line of code holds the word "${WORD}" that is neither the one allowance nor the one call: ${line}`,
      );
    }
  }
  for (const [what, line] of [
    ["the allowance", allow],
    ["the call", CALL],
  ]) {
    const times = lines.filter((other) => other === line).length;
    if (times > 1) faults.push(`${name}/${place}: ${what} is written ${times} times, not once`);
  }
  return faults;
}

/** What is wrong where the module is not the same in every crate that has it. */
export function sameFaults(places) {
  const [first, ...others] = places;
  return others
    .filter((other) => other.text !== first.text)
    .map((other) => `${other.file} is not ${first.file} byte for byte`);
}

/** Every Rust source under the folders and files given, with its path from the crate. */
function sourcesOf(root, crate) {
  const found = [];
  const walk = (at) => {
    const whole = path.join(root, crate.at, at);
    if (!fs.existsSync(whole)) return;
    if (fs.statSync(whole).isDirectory()) {
      for (const name of fs.readdirSync(whole).sort()) walk(`${at}/${name}`);
    } else if (at.endsWith(".rs")) {
      found.push({ file: at, text: fs.readFileSync(whole, "utf8") });
    }
  };
  for (const source of crate.sources) walk(source);
  return found;
}

function main() {
  const root = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const text = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const faults = [];
  const places = [];
  let read = 0;
  for (const crate of CRATES) {
    const sources = sourcesOf(root, crate);
    read += sources.length;
    faults.push(
      ...crateFaults({
        name: crate.at,
        rule: ruleOf(
          text(`${crate.at}/Cargo.toml`),
          crate.workspace === undefined ? null : text(crate.workspace),
        ),
        held: crate.rule,
        place: crate.place ?? null,
        sources,
      }),
    );
    const place = sources.find(({ file }) => file === crate.place);
    if (place !== undefined) places.push({ file: `${crate.at}/${place.file}`, text: place.text });
  }
  faults.push(...sameFaults(places));
  if (faults.length > 0) {
    console.error(`the check of unsafe code: ${faults.length} fault(s)`);
    for (const fault of faults) console.error(`  ${fault}`);
    process.exit(1);
  }
  console.log(
    `the check of unsafe code: ${read} Rust sources of ${CRATES.length} crates read; the app and the bridge of the tests forbid unsafe code; the core and the engine program deny it but for one function each, the plain flush of ${PLACE}, which is the same file in both, byte for byte, and holds the one call; the word is written nowhere else`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
