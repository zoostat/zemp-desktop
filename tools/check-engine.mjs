// The check of the engine program (release 0.1, step 5a; `engine/`). The program is Zemp
// Lite's host linked natively, and what it computes must be what the engine computes
// everywhere else. So it is held to be built from the very sources, with the very options, by
// the very compiler:
//
//   1. its lock file is Zemp Lite's own for the host (`lite/worker/Cargo.lock`): every crate
//      at the same version, from the same source, with the same checksum and the same
//      dependencies, and nothing more but the program itself;
//   2. the engine is the commit `base.json` names, in the program's manifest and in its lock;
//   3. its release profile is the engine's own, as the Zeff repository and Lite's host write it;
//   4. the compiler is the one the Zeff repository pins for that engine, and it is the one in use;
//   5. on each kind of Mac, every crate is built with the options (features) Lite's host
//      builds it with: the program switches none on for the engine;
//   6. every crate linked into the program is under a permissive licence, and so is every
//      tool of its build that is not linked.
//
// Usage: node tools/check-engine.mjs [the repository's folder]
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crates } from "./check-core.mjs";
import { permissive } from "./licences.mjs";

/** The program's own package, the one crate that is not Lite's. */
export const OWN = "zemp-engine";
/** Lite's host, the package Lite's lock file is the lock file of. */
export const HOST = "zemp-worker";
/** The crate of the engine, by which its commit is named. */
export const ENGINE = "zeff-engine";
/** The two kinds of Mac the app is built for. */
export const TARGETS = ["aarch64-apple-darwin", "x86_64-apple-darwin"];

const key = (crate) => `${crate.name} ${crate.version}`;

/** The packages of a lock file, as Cargo writes one. */
export function lockOf(text) {
  const packages = [];
  for (const block of text.split(/^\[\[package\]\]\s*$/m).slice(1)) {
    const value = (name) => new RegExp(`^${name} = "([^"]*)"\\s*$`, "m").exec(block)?.[1] ?? null;
    const listed = /^dependencies = \[\n([\s\S]*?)^\]/m.exec(block)?.[1] ?? "";
    packages.push({
      name: value("name"),
      version: value("version"),
      source: value("source"),
      checksum: value("checksum"),
      dependencies: [...listed.matchAll(/^\s*"([^"]*)",\s*$/gm)].map((found) => found[1]),
    });
  }
  return packages;
}

/** A table of a TOML file as it is written: each key with its value, comments left out. */
export function tableOf(text, name) {
  const lines = text.split("\n");
  const from = lines.findIndex((line) => line.trim() === `[${name}]`);
  if (from < 0) return null;
  const table = {};
  for (const line of lines.slice(from + 1)) {
    if (/^\s*\[/.test(line)) break;
    const read = /^\s*([A-Za-z0-9_-]+)\s*=\s*(.*?)\s*(?:#.*)?$/.exec(line);
    if (read !== null) table[read[1]] = read[2];
  }
  return table;
}

const written = (table) =>
  table === null
    ? "none"
    : Object.keys(table)
        .sort()
        .map((name) => `${name} = ${table[name]}`)
        .join(", ");

/**
 * 1. The lock file against Lite's own for the host. A lock file lists, for the package it is
 * the lock file of, also what its tests alone depend on (`testsOnly`); here the host is a
 * crate depended on, and its tests are not built: so of the host's dependencies those, and
 * only those, are not listed here.
 */
export function lockFaults(lock, lites, testsOnly = []) {
  const said = [];
  const ours = new Map(lock.map((crate) => [key(crate), crate]));
  const theirs = new Map(lites.map((crate) => [key(crate), crate]));
  for (const [name, crate] of theirs) {
    const here = ours.get(name);
    if (here === undefined) {
      said.push(`${name} is in the lock file of Lite's host and not in the engine program's`);
      continue;
    }
    for (const part of ["source", "checksum"]) {
      if (here[part] !== crate[part]) {
        said.push(
          `${name} has the ${part} ${here[part] ?? "none"} in the engine program's lock file and ${crate[part] ?? "none"} in that of Lite's host`,
        );
      }
    }
    const theirs =
      crate.name === HOST
        ? crate.dependencies.filter((named) => !testsOnly.includes(named.split(" ")[0]))
        : crate.dependencies;
    if (here.dependencies.join(" | ") !== theirs.join(" | ")) {
      said.push(
        `${name} depends on other crates in the engine program's lock file than in that of Lite's host`,
      );
    }
  }
  const more = [...ours.keys()].filter((name) => !theirs.has(name));
  const own = more.filter((name) => name.startsWith(`${OWN} `));
  for (const name of more) {
    if (!own.includes(name)) {
      said.push(`${name} is in the engine program's lock file and not in that of Lite's host`);
    }
  }
  if (own.length !== 1) {
    said.push(`the engine program's lock file holds ${own.length} packages named ${OWN}, not one`);
  }
  return said;
}

/** 2. The engine's commit, in the base, the manifest and the lock. */
export function commitFaults({ base, manifest, lock }) {
  const said = [];
  if (!/^[0-9a-f]{40}$/.test(base ?? "")) {
    return [`base.json names no commit of the engine (${base ?? "nothing"})`];
  }
  if (manifest !== base) {
    said.push(
      `the engine program's manifest takes the engine at ${manifest ?? "no commit"}, and base.json names ${base}`,
    );
  }
  const locked = lock.filter((crate) => crate.name === ENGINE);
  const source = `git+https://github.com/zoostat/zeff?rev=${base}#${base}`;
  if (locked.length !== 1 || locked[0].source !== source) {
    said.push(
      `the engine program's lock file takes ${ENGINE} from ${locked.map((crate) => crate.source).join(" and ") || "nowhere"}, not from the commit base.json names`,
    );
  }
  return said;
}

/** 3. The release profile against the engine's own. */
export function profileFaults({ program, zeffs, lites }) {
  const said = [];
  if (program === null) return ["the engine program's manifest has no release profile"];
  for (const [whose, profile] of [
    ["the Zeff repository's", zeffs],
    ["that of Lite's host", lites],
  ]) {
    if (written(profile) !== written(program)) {
      said.push(
        `the engine program's release profile (${written(program)}) is not ${whose} (${written(profile)})`,
      );
    }
  }
  return said;
}

/** 4. The compiler against the one the Zeff repository pins, and the one in use. */
export function compilerFaults({ pinned, zeffs, inUse }) {
  const said = [];
  if (pinned !== zeffs) {
    said.push(
      `rust-toolchain.toml pins the compiler ${pinned ?? "none"}, and the Zeff repository pins ${zeffs ?? "none"} for this engine`,
    );
  }
  if (!String(inUse).startsWith(`rustc ${pinned} `)) {
    said.push(
      `the engine program is built by \`${inUse}\`, not by the compiler pinned (${pinned})`,
    );
  }
  return said;
}

/**
 * 5. The options of each crate against those of Lite's host. `program` and `lites` map a
 * crate, by name and version, to its features in order.
 */
export function featureFaults(target, program, lites) {
  const said = [];
  for (const [name, features] of program) {
    if (name.startsWith(`${OWN} `)) continue;
    const theirs = lites.get(name);
    if (theirs === undefined) {
      said.push(
        `${name} is built into the engine program for ${target}, and Lite's host builds none`,
      );
    } else if (theirs.join(",") !== features.join(",")) {
      said.push(
        `${name} is built for ${target} with the options [${features.join(", ")}], and by Lite's host with [${theirs.join(", ")}]`,
      );
    }
  }
  return said;
}

/** 6. The licences: of what is linked, and of the tools of the build. */
export function licenceFaults(target, linked, built) {
  const said = [];
  const isLinked = new Set(linked.map(key));
  for (const crate of linked) {
    if (!permissive(crate.licence)) {
      said.push(
        `${key(crate)} is linked into the engine program for ${target} under ${crate.licence || "no licence named"}, which is not permissive`,
      );
    }
  }
  for (const crate of built) {
    if (isLinked.has(key(crate)) || permissive(crate.licence)) continue;
    said.push(
      `${key(crate)}, a tool of the engine program's build for ${target}, is under ${crate.licence || "no licence named"}, which is not permissive`,
    );
  }
  return said;
}

/** Every fault of the facts gathered. */
export function faults(facts) {
  const said = [
    ...lockFaults(facts.lock, facts.litesLock, facts.hostsTestsOnly),
    ...commitFaults({ base: facts.base, manifest: facts.commit, lock: facts.lock }),
    ...profileFaults(facts.profiles),
    ...compilerFaults(facts.compilers),
  ];
  for (const target of facts.targets) {
    said.push(...featureFaults(target.name, target.features, target.litesFeatures));
    said.push(...licenceFaults(target.name, target.linked, target.built));
  }
  return said;
}

function cargo(folder, words) {
  const ran = spawnSync("cargo", words, {
    cwd: folder,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (ran.status !== 0) {
    throw new Error(`cargo ${words.join(" ")} failed: ${ran.stderr || ran.error?.message}`);
  }
  return ran.stdout;
}

/** What Cargo resolves for a manifest on a target: each crate with its features, and where it lies. */
function resolved(folder, target) {
  const told = JSON.parse(
    cargo(folder, ["metadata", "--locked", "--format-version", "1", "--filter-platform", target]),
  );
  const packages = new Map(told.packages.map((one) => [one.id, one]));
  const features = new Map();
  for (const node of told.resolve.nodes) {
    const one = packages.get(node.id);
    features.set(`${one.name} ${one.version}`, [...node.features].sort());
  }
  return { features, packages: told.packages };
}

function tree(folder, target, edges) {
  return crates(
    cargo(folder, [
      "tree",
      "--locked",
      "--target",
      target,
      "--edges",
      edges,
      "--prefix",
      "none",
      "--format",
      "{p}|{l}",
    ]),
  );
}

function main() {
  const root = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const text = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const channel = (toml) => /^channel\s*=\s*"([^"]+)"/m.exec(toml)?.[1] ?? null;
  const program = path.join(root, "engine");
  const hosts = path.join(root, "lite", "worker");

  const targets = TARGETS.map((name) => {
    const ours = resolved(program, name);
    return {
      name,
      features: ours.features,
      litesFeatures: resolved(hosts, name).features,
      linked: tree(program, name, "normal,no-proc-macro"),
      built: tree(program, name, "normal,build"),
      packages: ours.packages,
    };
  });
  // The Zeff repository as Cargo checked it out at the engine's commit: the folder above
  // the engine's own crate that holds the workspace.
  const engines = targets[0].packages.find((one) => one.name === ENGINE);
  const holdsWorkspace = (folder) => {
    const file = path.join(folder, "Cargo.toml");
    return fs.existsSync(file) && /^\[workspace\]\s*$/m.test(fs.readFileSync(file, "utf8"));
  };
  let zeffs = path.dirname(engines.manifest_path);
  while (!holdsWorkspace(zeffs)) {
    const above = path.dirname(zeffs);
    if (above === zeffs) {
      throw new Error("the Zeff repository was not found above its engine's crate");
    }
    zeffs = above;
  }
  const manifest = text("engine/Cargo.toml");
  const hostsManifest = text("lite/worker/Cargo.toml");
  const inUse = spawnSync("rustc", ["--version"], { cwd: program, encoding: "utf8" });

  const facts = {
    lock: lockOf(text("engine/Cargo.lock")),
    litesLock: lockOf(text("lite/worker/Cargo.lock")),
    hostsTestsOnly: Object.keys(tableOf(hostsManifest, "dev-dependencies") ?? {}).filter(
      (name) => !Object.hasOwn(tableOf(hostsManifest, "dependencies") ?? {}, name),
    ),
    base: JSON.parse(text("base.json")).zeff?.commit,
    commit: new RegExp(`^${ENGINE}\\s*=\\s*\\{[^}\\n]*\\brev\\s*=\\s*"([^"]+)"`, "m").exec(
      manifest,
    )?.[1],
    profiles: {
      program: tableOf(manifest, "profile.release"),
      zeffs: tableOf(fs.readFileSync(path.join(zeffs, "Cargo.toml"), "utf8"), "profile.release"),
      lites: tableOf(hostsManifest, "profile.release"),
    },
    compilers: {
      pinned: channel(text("rust-toolchain.toml")),
      zeffs: channel(fs.readFileSync(path.join(zeffs, "rust-toolchain.toml"), "utf8")),
      inUse: (inUse.stdout ?? "").trim() || "no compiler",
    },
    targets,
  };
  const said = faults(facts);
  if (said.length > 0) {
    console.error(`the check of the engine program: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  }
  const [arm, intel] = targets;
  const count = (target) =>
    `${target.linked.length} linked and ${target.built.length - target.linked.length} tools of the build`;
  const counted =
    count(arm) === count(intel)
      ? `${count(arm)} on each kind of Mac`
      : `${count(arm)} on a Mac with Apple's chip, ${count(intel)} on one with Intel's`;
  console.log(
    `the check of the engine program: its ${facts.lock.length - 1} crates are those of Zemp Lite's host, each at the same version from the same source, and the program itself; the engine is the commit base.json names; the release profile is the engine's own (${written(facts.profiles.program)}); the compiler is the one the Zeff repository pins (${facts.compilers.pinned}); every crate is built with the options Lite's host builds it with; ${counted}, every one under a permissive licence`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
