// The check of the base (release 0.1, step 1; open decision #443, rules 2 and 3): Zemp Desktop
// is built on Zemp Lite as it stands at one commit, in the folder `lite/`, and never changes
// it. `base.json` names that commit and the Zeff engine Lite's host is built on. The check
// reads what is there and fails where:
//   1. the commit this repository records for `lite/` is not the one `base.json` names;
//   2. `lite/` stands at another commit, or is not there;
//   3. a file in `lite/` is changed, added or removed;
//   4. Lite's version, or the engine its host pins, is not what `base.json` says;
//   5. a tool or a library this repository shares with Lite is at another version than Lite's,
//      or Node is;
//   6. a package that both lock files hold is not the same file in both, so that what a shared
//      library brings with it is Lite's too (from step 2);
//   7. the type checker is set otherwise than Lite's, but for where Lite's source is found
//      (from step 2).
//
// Usage: node tools/check-base.mjs [root]      (the root is this repository by default)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Every package of a `package.json`, by its name, with the version asked. */
export function asked(manifest) {
  return {
    ...(manifest.dependencies ?? {}),
    ...(manifest.devDependencies ?? {}),
    ...(manifest.optionalDependencies ?? {}),
  };
}

/** The commits of the Zeff repository that a `Cargo.toml` names, each once. */
export function engineCommits(cargo) {
  const found = new Set();
  for (const match of cargo.matchAll(
    /git\s*=\s*"https:\/\/github\.com\/zoostat\/zeff"\s*,\s*rev\s*=\s*"([0-9a-f]+)"/g,
  )) {
    found.add(match[1]);
  }
  return [...found];
}

/**
 * What two lock files disagree on, each fault a sentence. A package that both hold, at the same
 * place, is the same version and the same file (its digest) in both. A package that only this
 * repository holds is its own, and is not asked.
 */
export function lockFaults(ownLock, liteLock) {
  const said = [];
  const lite = liteLock.packages ?? {};
  for (const [where, mine] of Object.entries(ownLock.packages ?? {})) {
    const theirs = lite[where];
    if (where === "" || theirs === undefined) continue;
    if (theirs.version !== mine.version) {
      said.push(`${where} is locked at ${mine.version} here and ${theirs.version} in Zemp Lite`);
    } else if (theirs.integrity !== mine.integrity) {
      said.push(`${where} ${mine.version} is another file here than in Zemp Lite`);
    }
  }
  return said;
}

/** The options of a type checker, as one text, without where Lite's source is found. */
const strictness = (options) =>
  JSON.stringify(
    Object.entries(options ?? {})
      .filter(([name]) => name !== "paths")
      .sort(([a], [b]) => a.localeCompare(b)),
  );

/**
 * What is wrong with the base, each fault a sentence; none where it is as `base.json` says.
 * `facts` is what was read: `base` (the file), `recorded` (the commit this repository records
 * for `lite/`), `stands` (the commit `lite/` is at, or `null` where it is not there), `changed`
 * (the files changed in it), `liteManifest` and `ownManifest` (the two `package.json`),
 * `liteNode` and `ownNode` (the two `.nvmrc`), `hostCargo` (the text of Lite's
 * `worker/Cargo.toml`), `liteLock` and `ownLock` (the two lock files), and `liteTypes` and
 * `ownTypes` (the options of the two type checkers).
 */
export function faults(facts) {
  const { base, recorded, stands, changed, liteManifest, ownManifest, liteNode, ownNode } = facts;
  const said = [];
  const pinned = base.lite.commit;
  if (recorded !== pinned) {
    said.push(
      `this repository records lite/ at ${recorded ?? "no commit"}, and base.json names ${pinned}`,
    );
  }
  if (stands === null) {
    said.push("lite/ is not there: run `git submodule update --init`");
    return said;
  }
  if (stands !== pinned) {
    said.push(`lite/ stands at ${stands}, and base.json names ${pinned}`);
  }
  for (const file of changed) {
    said.push(`a file of lite/ is changed, which this repository never does: ${file}`);
  }
  if (liteManifest.version !== base.lite.version) {
    said.push(
      `Zemp Lite is ${liteManifest.version} at this commit, and base.json says ${base.lite.version}`,
    );
  }
  const commits = engineCommits(facts.hostCargo);
  if (commits.length !== 1 || commits[0] !== base.zeff.commit) {
    said.push(
      `Lite's host pins the engine at ${commits.join(", ") || "no commit"}, and base.json names ${base.zeff.commit}`,
    );
  }
  const lite = asked(liteManifest);
  for (const [name, version] of Object.entries(asked(ownManifest))) {
    if (name in lite && lite[name] !== version) {
      said.push(`${name} is ${version} here and ${lite[name]} in Zemp Lite`);
    }
  }
  if (ownNode !== liteNode) {
    said.push(`Node is ${ownNode} here and ${liteNode} in Zemp Lite`);
  }
  said.push(...lockFaults(facts.ownLock ?? {}, facts.liteLock ?? {}));
  if (facts.ownTypes !== undefined && strictness(facts.ownTypes) !== strictness(facts.liteTypes)) {
    said.push("the type checker is set otherwise here than in Zemp Lite (tsconfig.json)");
  }
  return said;
}

const git = (root, ...words) =>
  execFileSync("git", ["-C", root, ...words], { encoding: "utf8" }).trim();

/** What is there, read from a root. */
export function gather(root) {
  const lite = path.join(root, "lite");
  const read = (file) => fs.readFileSync(file, "utf8");
  // The commit recorded for a submodule: `160000 <commit> 0\tlite` in the index.
  const entry = git(root, "ls-files", "--stage", "--", "lite");
  const recorded = /^160000 ([0-9a-f]{40}) /.exec(entry)?.[1] ?? null;
  const there = fs.existsSync(path.join(lite, "package.json"));
  return {
    base: JSON.parse(read(path.join(root, "base.json"))),
    recorded,
    stands: there ? git(lite, "rev-parse", "HEAD") : null,
    changed: there
      ? git(lite, "status", "--porcelain")
          .split("\n")
          .filter((line) => line !== "")
      : [],
    liteManifest: there ? JSON.parse(read(path.join(lite, "package.json"))) : {},
    ownManifest: JSON.parse(read(path.join(root, "package.json"))),
    liteNode: there ? read(path.join(lite, ".nvmrc")).trim() : "",
    ownNode: read(path.join(root, ".nvmrc")).trim(),
    hostCargo: there ? read(path.join(lite, "worker", "Cargo.toml")) : "",
    liteLock: there ? JSON.parse(read(path.join(lite, "package-lock.json"))) : {},
    ownLock: JSON.parse(read(path.join(root, "package-lock.json"))),
    liteTypes: there ? JSON.parse(read(path.join(lite, "tsconfig.json"))).compilerOptions : {},
    ownTypes: fs.existsSync(path.join(root, "tsconfig.json"))
      ? JSON.parse(read(path.join(root, "tsconfig.json"))).compilerOptions
      : undefined,
  };
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const facts = gather(root);
  const said = faults(facts);
  if (said.length === 0) {
    const { lite, zeff } = facts.base;
    console.log(
      `the check of the base: Zemp Lite ${lite.version} at ${lite.commit.slice(0, 8)}, untouched, on Zeff ${zeff.version}; the shared tools at Lite's versions, down to the lock file; the type checks as strict as Lite's`,
    );
  } else {
    console.error(`the check of the base: ${said.length} fault(s)`);
    for (const one of said) console.error(`  ${one}`);
    process.exit(1);
  }
}
