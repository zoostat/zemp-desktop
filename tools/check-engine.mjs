// The check of the engine program (release 0.1, step 5a; `engine/`). The program is Zemp
// Lite's host linked natively, and what it computes must be what the engine computes
// everywhere else. So it is held to be built from the very sources, with the very options, by
// the very compiler:
//
//   1. its lock file is Zemp Lite's own for the host (`lite/worker/Cargo.lock`): every crate
//      the host rests on at the same version, from the same source, with the same checksum
//      and the same dependencies, and nothing more but the program itself and the engine's
//      own identity cases (`zeff-conformance`, a crate of the Zeff repository that
//      `zemp-engine --selftest` runs; step 5d), which bring no crate with them. From Zeff
//      0.11.0 Lite's lock file is that of two packages: the host, and the readers' file of
//      the browser's build (`lite/worker/readers`), which the program does not link, its
//      engine having its readers inside; what only that package rests on is not the
//      program's, and is held not to be;
//   2. the engine is the commit `base.json` names, in the program's manifest and in its lock,
//      and its identity cases and its parser, which the program names to read a line into
//      its calls (step 14a), are of that very commit;
//   3. its release profile is the engine's own, as the Zeff repository and Lite's host write it;
//   4. the compiler is the one the Zeff repository pins for that engine, and it is the one in use;
//   5. on each kind of Mac, every crate linked into the program is built with the options
//      (features) it is linked into Lite's host with: the program switches none on for the
//      engine, and none for a crate that only a tool of the build has with more; and the
//      identity cases, which Lite's host does not link, are built with none;
//   6. every crate linked into the program is under a permissive licence, and so is every
//      tool of its build that is not linked;
//   7. its manifest holds nothing this check does not read: no table but the eight it knows
//      (so none that sets an option for one crate or takes crates from another place),
//      each once, no text over several lines (which could show this check a table that is
//      none), no key written with a dot or in quotes in the release profile, no script of
//      the build, and Lite's host taken from `../lite/worker` and from nowhere else. The
//      one table that puts a crate in the place of one of crates.io is that of Lite's host,
//      key for key: the three the Zeff workspace replaces from Zeff 0.11.0, which a package
//      outside that workspace must repeat, at the engine's own commit;
//   8. nothing outside the manifest changes how the program is built: no file of settings
//      for Cargo in the repository, none above it or in Cargo's own folder that sets
//      anything but what this check knows to be harmless, no file that pins a compiler in
//      the program's own folder, and no variable of the environment that does any of it;
//   9. the messages the program answers are those Lite's worker answers, name for name,
//      and its own (`keep`, `helpData` from step 13b, `calls` from step 14a and `hashed`
//      from step 15) besides.
//
// Usage: node tools/check-engine.mjs [the repository's folder]
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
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
/**
 * The engine's own identity cases, a crate of the Zeff repository: the one crate, beside the
 * program itself, that Lite's host does not link.
 */
export const CASES = "zeff-conformance";
/**
 * The engine's lexer and parser, which the host links as the engine's own and the program
 * names besides, to read a text into its calls (`engine/src/calls.rs`; step 14a).
 */
export const PARSER = "zeff-syntax";
/**
 * The packages of Lite's host's workspace beside the host, which the program does not link:
 * the readers' file of the browser's build.
 */
export const HOSTS_OTHERS = ["zemp-readers"];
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
 * The crates a package of a lock file rests on, itself among them, each by its name and
 * version. A lock file names a dependency by its name alone, or with its version (and its
 * source) where it holds the name more than once.
 */
export function restsOn(lock, from) {
  const reached = new Set();
  const still = lock.filter((crate) => crate.name === from);
  while (still.length > 0) {
    const crate = still.pop();
    if (reached.has(key(crate))) continue;
    reached.add(key(crate));
    for (const named of crate.dependencies) {
      const [name, version] = named.split(" ");
      still.push(
        ...lock.filter(
          (one) => one.name === name && (version === undefined || one.version === version),
        ),
      );
    }
  }
  return reached;
}

/**
 * 1. The lock file against Lite's own for the host. A lock file lists, for the package it is
 * the lock file of, also what its tests alone depend on (`testsOnly`); here the host is a
 * crate depended on, and its tests are not built: so of the host's dependencies those, and
 * only those, are not listed here. What Lite's lock file holds for the other packages of the
 * host's workspace alone (`HOSTS_OTHERS`) is not the program's.
 */
export function lockFaults(lock, lites, testsOnly = []) {
  const said = [];
  const ours = new Map(lock.map((crate) => [key(crate), crate]));
  const hosts = restsOn(lites, HOST);
  const others = new Set(HOSTS_OTHERS.flatMap((name) => [...restsOn(lites, name)]));
  const theirs = new Map();
  for (const crate of lites) {
    if (hosts.has(key(crate))) {
      theirs.set(key(crate), crate);
    } else if (!others.has(key(crate))) {
      said.push(
        `${key(crate)} is in the lock file of Lite's host, and neither the host nor ${HOSTS_OTHERS.join(" nor ")} rests on it: the lock file is not laid out as this check reads it`,
      );
    }
  }
  if (hosts.size === 0) {
    said.push(`the lock file of Lite's host holds no package named ${HOST}`);
  }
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
  // The identity cases depend only on crates of the lock file, as every package of one
  // does; and every other crate of it is Lite's: so they bring none.
  const cases = more.filter((name) => name.startsWith(`${CASES} `));
  for (const name of more) {
    if (!own.includes(name) && !cases.includes(name)) {
      said.push(
        `${name} is in the engine program's lock file, and Lite's host does not rest on it by its own lock file`,
      );
    }
  }
  if (own.length !== 1) {
    said.push(`the engine program's lock file holds ${own.length} packages named ${OWN}, not one`);
  }
  if (cases.length !== 1) {
    said.push(
      `the engine program's lock file holds ${cases.length} packages named ${CASES} that are not Lite's, not one`,
    );
  }
  return said;
}

/**
 * 2. The engine's commit, in the base, the manifest and the lock; and the commit of its
 * identity cases and of its parser, which are held to the same. `manifest`, `cases` and
 * `parser` are the commits the program's manifest takes the three crates at.
 */
export function commitFaults({ base, manifest, cases, parser, lock }) {
  const said = [];
  if (!/^[0-9a-f]{40}$/.test(base ?? "")) {
    return [`base.json names no commit of the engine (${base ?? "nothing"})`];
  }
  const source = `git+https://github.com/zoostat/zeff?rev=${base}#${base}`;
  for (const [crate, taken, what] of [
    [ENGINE, manifest, "the engine"],
    [CASES, cases, "the engine's identity cases"],
    [PARSER, parser, "the engine's parser"],
  ]) {
    if (taken !== base) {
      said.push(
        `the engine program's manifest takes ${what} at ${taken ?? "no commit"}, and base.json names ${base}`,
      );
    }
    const locked = lock.filter((one) => one.name === crate);
    if (locked.length !== 1 || locked[0].source !== source) {
      said.push(
        `the engine program's lock file takes ${crate} from ${locked.map((one) => one.source).join(" and ") || "nowhere"}, not from the commit base.json names`,
      );
    }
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
    // The identity cases are not Lite's, so there is nothing of Lite's to hold them to:
    // they are built as they stand, with no option switched on.
    if (name.startsWith(`${CASES} `)) {
      if (features.length > 0) {
        said.push(
          `${name} is built for ${target} with the options [${features.join(", ")}], and the engine's identity cases are taken with none`,
        );
      }
      continue;
    }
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

/** The table that puts crates in the place of those of crates.io, in a manifest. */
export const REPLACED = "patch.crates-io";

/**
 * 7, its second half. The crates the program's manifest puts in the place of those of
 * crates.io, against those of Lite's host: the same, each from the same place, or none in
 * both. (The commit is the engine's: the check of the base holds every commit of the Zeff
 * repository that the host's manifest names to the one `base.json` names.)
 */
export function replacedFaults(program, hosts) {
  if (written(program) === written(hosts)) return [];
  return [
    `the engine program's manifest puts crates in the place of those of crates.io (${written(program)}) otherwise than Lite's host does (${written(hosts)})`,
  ];
}

/** The tables the program's manifest holds: this check knows no other. */
export const TABLES = [
  "[package]",
  "[workspace]",
  "[lints.rust]",
  "[lints.clippy]",
  "[[bin]]",
  "[dependencies]",
  `[${REPLACED}]`,
  "[profile.release]",
];
/** How the program's manifest takes Lite's host: by this line, and by no other. */
export const HOSTS_LINE = `${HOST} = { path = "../lite/worker" }`;

/**
 * 7. The manifest, line by line: a table this check does not know, a key before the first
 * table, a key of the release profile that is not a plain name, and Lite's host taken
 * otherwise than from its place in the repository. `hostAt` is where Cargo found the host,
 * and `hostsPlace` where it lies in the repository.
 */
export function manifestFaults(text, hostAt, hostsPlace) {
  const said = [];
  let table = null;
  let hosts = 0;
  const opened = new Set();
  for (const [at, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const where = `line ${at + 1} of the engine program's manifest`;
    // A text over several lines may hold lines that read as a table or a key and are none.
    if (line.includes('"""') || line.includes("'''")) {
      said.push(
        `${where} opens a text over several lines, which this check cannot read past: \`${line}\``,
      );
    }
    if (line.startsWith("[")) {
      table = /^(\[\[?[^\]#]*\]\]?)\s*(#.*)?$/.exec(line)?.[1] ?? line;
      if (!TABLES.includes(table)) {
        said.push(`${where} opens the table ${table}, which this check does not know`);
      } else if (opened.has(table)) {
        said.push(`${where} opens the table ${table} a second time`);
      }
      opened.add(table);
      continue;
    }
    if (table === null) {
      said.push(`${where} sets a key before the first table: \`${line}\``);
    } else if (table === "[package]" && /^"?(build|links)"?\s*(=|\.)/.test(line)) {
      said.push(
        `${where} gives the program a script of its build or a library to link: \`${line}\``,
      );
    } else if (table === "[profile.release]" && !/^[A-Za-z0-9_-]+\s*=/.test(line)) {
      said.push(
        `${where} is in the release profile and is no plain key (written with a dot, in quotes, or over several lines): \`${line}\``,
      );
    } else if (table === "[dependencies]" && /^"?zemp-worker\b/.test(line)) {
      hosts += 1;
      if (line !== HOSTS_LINE) {
        said.push(`${where} takes Lite's host as \`${line}\`, not as \`${HOSTS_LINE}\``);
      }
    }
  }
  if (hosts !== 1) {
    said.push(`the engine program's manifest takes Lite's host on ${hosts} lines, not on one`);
  }
  if (hostAt !== hostsPlace) {
    said.push(
      `Lite's host is built from ${hostAt ?? "nowhere"}, not from its place in the repository (${hostsPlace})`,
    );
  }
  return said;
}

/** The variables of the environment by which Cargo or the compiler builds otherwise. */
export const BUILD_VARIABLES = [
  /^RUSTFLAGS$/,
  /^RUSTC$/,
  /^RUSTC_WRAPPER$/,
  /^RUSTC_WORKSPACE_WRAPPER$/,
  /^RUSTC_BOOTSTRAP$/,
  /^CARGO_ENCODED_RUSTFLAGS$/,
  /^CARGO_BUILD_(RUSTFLAGS|RUSTC|RUSTC_WRAPPER|RUSTC_WORKSPACE_WRAPPER|TARGET|TARGET_DIR)$/,
  // Built elsewhere, the program the tests start is not the one just built.
  /^CARGO_TARGET_DIR$/,
  /^CARGO_PROFILE_/,
  /^CARGO_TARGET_.*_(RUSTFLAGS|LINKER)$/,
  /^CARGO_UNSTABLE_/,
];

/**
 * The settings of Cargo that change nothing of what is built or where: how it speaks, how it
 * reaches a network, its registries and its own commands. Every other is taken to change the
 * build, whatever it is called: this check does not know the settings of Cargos to come.
 */
export const HARMLESS_SETTINGS = [
  "term",
  "net",
  "http",
  "registries",
  "registry",
  "alias",
  "cargo-new",
  "credential-alias",
  "future-incompat-report",
  "cache",
  "doc",
  "install",
];

/** Whether a key of Cargo's settings, by its whole name, is one that sets nothing of a build. */
function harmless(name) {
  return name === "build.jobs" || HARMLESS_SETTINGS.includes(name.split(".")[0]);
}

/**
 * 8. What is outside the manifest. `files` are the files of settings Cargo would read for the
 * program's build, each with whether it lies in the repository and its text; `environment`
 * is the environment the check runs in, which is the one the program is built in;
 * `pinsOwn` are the files in the program's own folder that would pin a compiler for it.
 */
export function settingFaults(files, environment, pinsOwn = []) {
  const said = [];
  const plain = (name) => name.replaceAll('"', "").replaceAll("'", "").replace(/\s+/g, "");
  for (const file of files) {
    if (file.inside) {
      said.push(
        `${file.path} is a file of settings for Cargo in the repository, which holds none: the program is built as its manifest says`,
      );
      continue;
    }
    if (file.text.includes('"""') || file.text.includes("'''")) {
      said.push(
        `${file.path} holds a text over several lines, which this check cannot read past: what it sets for the engine program's build is not known`,
      );
      continue;
    }
    const sets = new Set();
    let table = "";
    for (const raw of file.text.split("\n")) {
      const line = raw.trim();
      if (line === "" || line.startsWith("#")) continue;
      const header = /^\[\[?([^\]]*)\]\]?/.exec(line);
      if (header !== null) {
        table = plain(header[1]);
        // A table by its name: `build` holds one harmless key, so it is judged key by key.
        if (header[1].includes("\\") || (table !== "build" && !harmless(table))) sets.add(table);
        continue;
      }
      const key = /^([^=]+?)\s*=\s*(.*)$/.exec(line);
      if (key === null) continue;
      const name = plain(table === "" ? key[1] : `${table}.${key[1]}`);
      // A key by its whole name. One written with a backslash may spell another name than
      // it shows; `build` written as one value in braces holds keys this check does not read.
      if (key[1].includes("\\") || !harmless(name)) sets.add(name);
    }
    for (const name of sets) {
      said.push(
        `${file.path} sets \`${name}\` for every build of Cargo on this computer, and so for the engine program's`,
      );
    }
  }
  for (const name of Object.keys(environment).sort()) {
    if (BUILD_VARIABLES.some((one) => one.test(name))) {
      said.push(
        `the environment holds ${name}, by which the engine program would be built otherwise than its manifest says`,
      );
    }
  }
  for (const file of pinsOwn) {
    said.push(
      `${file} would pin a compiler or give a script to the engine program's build: the compiler is pinned by the repository's own rust-toolchain.toml, and the program is built as its manifest says`,
    );
  }
  return said;
}

/** The program's own messages: what it answers and Lite's worker does not. */
export const OWN_MESSAGES = ["calls", "hashed", "helpData", "keep"];

/** The names of the messages Lite's worker script answers, as it writes them. */
export function hostsMessages(script) {
  return [
    ...new Set(
      [...script.matchAll(/said\.type === "([A-Za-z]+)"|^\s*case "([A-Za-z]+)":/gm)].map(
        (found) => found[1] ?? found[2],
      ),
    ),
  ].sort();
}

/** The names of the messages the program answers: the arms of its `match`, as written. */
export function programsMessages(source) {
  const names = new Set();
  for (const arm of source.matchAll(/^\s*((?:"[A-Za-z]+"\s*\|\s*)*"[A-Za-z]+")\s*=>/gm)) {
    for (const name of arm[1].matchAll(/"([A-Za-z]+)"/g)) names.add(name[1]);
  }
  return [...names].sort();
}

/** 9. The messages of the program against those of Lite's worker. */
export function messageFaults(hosts, programs) {
  const said = [];
  for (const name of hosts) {
    if (!programs.includes(name)) {
      said.push(`Lite's worker answers the message \`${name}\`, and the engine program does not`);
    }
  }
  for (const name of programs) {
    if (!hosts.includes(name) && !OWN_MESSAGES.includes(name)) {
      said.push(
        `the engine program answers the message \`${name}\`, which is neither Lite's worker's nor listed as its own`,
      );
    }
  }
  for (const name of OWN_MESSAGES) {
    if (hosts.includes(name) || !programs.includes(name)) {
      said.push(
        `\`${name}\` is listed as a message of the engine program's own, and ${hosts.includes(name) ? "Lite's worker answers it too" : "the program does not answer it"}`,
      );
    }
  }
  if (hosts.length < 10) {
    said.push(
      `only ${hosts.length} messages were read from Lite's worker script: it is no longer written as this check reads it`,
    );
  }
  return said;
}

/**
 * Every fault of the facts gathered. What is read from the files themselves is judged
 * whether or not Cargo could read them; where Cargo could not (`facts.cargo` says why), that
 * is a fault of its own, and what only Cargo tells is not judged.
 */
export function faults(facts) {
  const said = [
    ...lockFaults(facts.lock, facts.litesLock, facts.hostsTestsOnly),
    ...commitFaults({
      base: facts.base,
      manifest: facts.commit,
      cases: facts.casesCommit,
      parser: facts.parserCommit,
      lock: facts.lock,
    }),
    ...settingFaults(facts.settings, facts.environment, facts.pinsOwn),
    ...messageFaults(facts.messages.hosts, facts.messages.programs),
    ...replacedFaults(facts.replaced.program, facts.replaced.hosts),
  ];
  if (typeof facts.cargo === "string") {
    said.push(
      ...manifestFaults(facts.manifest, facts.hostsPlace, facts.hostsPlace),
      `Cargo could not read the engine program's manifest and lock file as they are: ${facts.cargo}`,
    );
    return said;
  }
  said.push(
    ...profileFaults(facts.profiles),
    ...compilerFaults(facts.compilers),
    ...manifestFaults(facts.manifest, facts.hostAt, facts.hostsPlace),
  );
  for (const target of facts.targets) {
    said.push(...featureFaults(target.name, target.features, target.litesFeatures));
    said.push(...licenceFaults(target.name, target.linked, target.built));
  }
  return said;
}

/**
 * Cargo, asked in a folder. It answers without colour whatever the environment asks for.
 * `toolchain`, where given, is the compiler rustup is to use, whatever file of the folder
 * pins one: Lite's folder pins the same compiler with another target added, which rustup
 * would fetch in the middle of this check.
 */
function cargo(folder, words, toolchain = null) {
  const ran = spawnSync("cargo", words, {
    cwd: folder,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: {
      ...process.env,
      CARGO_TERM_COLOR: "never",
      ...(toolchain === null ? {} : { RUSTUP_TOOLCHAIN: toolchain }),
    },
  });
  if (ran.status !== 0) {
    throw new Error(`cargo ${words.join(" ")} failed: ${ran.stderr || ran.error?.message}`);
  }
  return ran.stdout;
}

/** The packages Cargo resolves for a manifest on a target, and where each lies. */
function resolved(folder, target, toolchain) {
  return JSON.parse(
    cargo(
      folder,
      ["metadata", "--locked", "--format-version", "1", "--filter-platform", target],
      toolchain,
    ),
  ).packages;
}

/** The crates of a manifest's tree on a target, each once, with what `format` says of it. */
function tree(folder, target, edges, format, toolchain) {
  return crates(
    cargo(
      folder,
      [
        "tree",
        "--color",
        "never",
        "--locked",
        "--target",
        target,
        "--edges",
        edges,
        "--prefix",
        "none",
        "--format",
        `{p}|${format}`,
      ],
      toolchain,
    ),
  );
}

/**
 * The options each crate is linked with, for a manifest on a target: by name and version, in
 * order. Asked of the tree of what is linked, and not of the whole resolution, which gives a
 * crate every option any tool of the build has it with.
 */
function linkedWith(folder, target, toolchain) {
  return new Map(
    tree(folder, target, "normal,no-proc-macro", "{f}", toolchain).map((crate) => [
      key(crate),
      crate.licence === "" ? [] : crate.licence.split(",").sort(),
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

  const manifest = text("engine/Cargo.toml");
  const hostsManifest = text("lite/worker/Cargo.toml");
  // The commit the manifest takes a crate of the Zeff repository at.
  const takenAt = (crate) =>
    new RegExp(`^${crate}\\s*=\\s*\\{[^}\\n]*\\brev\\s*=\\s*"([^"]+)"`, "m").exec(manifest)?.[1];
  const pinned = channel(text("rust-toolchain.toml"));
  const real = (file) => (fs.existsSync(file) ? fs.realpathSync(file) : file);
  // The files of settings Cargo reads for a build in the program's folder: one in each
  // folder from there up, and one in Cargo's own.
  const settings = new Map();
  const cargos = process.env.CARGO_HOME ?? path.join(os.homedir(), ".cargo");
  const places = [cargos];
  for (let folder = real(program); ; folder = path.dirname(folder)) {
    places.push(path.join(folder, ".cargo"));
    if (path.dirname(folder) === folder) break;
  }
  for (const place of places) {
    for (const name of ["config", "config.toml"]) {
      const file = path.join(place, name);
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
      const at = fs.realpathSync(file);
      const inside = `${at}${path.sep}`.startsWith(`${real(root)}${path.sep}`);
      settings.set(at, { path: at, inside, text: fs.readFileSync(at, "utf8") });
    }
  }
  const facts = {
    lock: lockOf(text("engine/Cargo.lock")),
    litesLock: lockOf(text("lite/worker/Cargo.lock")),
    hostsTestsOnly: Object.keys(tableOf(hostsManifest, "dev-dependencies") ?? {}).filter(
      (name) => !Object.hasOwn(tableOf(hostsManifest, "dependencies") ?? {}, name),
    ),
    base: JSON.parse(text("base.json")).zeff?.commit,
    commit: takenAt(ENGINE),
    casesCommit: takenAt(CASES),
    parserCommit: takenAt(PARSER),
    manifest,
    hostsPlace: path.join(real(root), "lite", "worker", "Cargo.toml"),
    settings: [...settings.values()],
    environment: process.env,
    // What Cargo and rustup would find in the program's own folder without being told of it.
    pinsOwn: ["rust-toolchain", "rust-toolchain.toml", "build.rs"]
      .map((name) => path.join("engine", name))
      .filter((file) => fs.existsSync(path.join(root, file))),
    replaced: { program: tableOf(manifest, REPLACED), hosts: tableOf(hostsManifest, REPLACED) },
    messages: {
      hosts: hostsMessages(text("lite/worker/js/host.mjs")),
      programs: programsMessages(text("engine/src/serve.rs")),
    },
    targets: [],
  };
  try {
    facts.targets = TARGETS.map((name) => ({
      name,
      features: linkedWith(program, name, null),
      litesFeatures: linkedWith(hosts, name, pinned),
      linked: tree(program, name, "normal,no-proc-macro", "{l}", null),
      built: tree(program, name, "normal,build", "{l}", null),
      packages: resolved(program, name, null),
    }));
    // The Zeff repository as Cargo checked it out at the engine's commit: the folder above
    // the engine's own crate that holds the workspace.
    const engines = facts.targets[0].packages.find((one) => one.name === ENGINE);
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
    const inUse = spawnSync("rustc", ["--version"], { cwd: program, encoding: "utf8" });
    const hosted = facts.targets[0].packages.find((one) => one.name === HOST);
    facts.profiles = {
      program: tableOf(manifest, "profile.release"),
      zeffs: tableOf(fs.readFileSync(path.join(zeffs, "Cargo.toml"), "utf8"), "profile.release"),
      lites: tableOf(hostsManifest, "profile.release"),
    };
    facts.compilers = {
      pinned,
      zeffs: channel(fs.readFileSync(path.join(zeffs, "rust-toolchain.toml"), "utf8")),
      inUse: (inUse.stdout ?? "").trim() || "no compiler",
    };
    facts.hostAt = hosted === undefined ? null : real(hosted.manifest_path);
  } catch (error) {
    // Cargo's own words, in one line: its first that says what is wrong.
    const lines = String(error.message ?? error)
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
    facts.cargo = (
      lines.find((line) => /^error/.test(line)) ??
      lines[0] ??
      "no reason given"
    ).slice(0, 300);
  }
  const said = faults(facts);
  if (said.length > 0) {
    console.error(`the check of the engine program: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  }
  const [arm, intel] = facts.targets;
  const count = (target) =>
    `${target.linked.length} linked and ${target.built.length - target.linked.length} tools of the build`;
  const counted =
    count(arm) === count(intel)
      ? `${count(arm)} on each kind of Mac`
      : `${count(arm)} on a Mac with Apple's chip, ${count(intel)} on one with Intel's`;
  console.log(
    `the check of the engine program: its ${facts.lock.length - 2} crates are those of Zemp Lite's host, each at the same version from the same source, with the engine's own identity cases and the program itself; the engine is the commit base.json names, and so are its identity cases; the release profile is the engine's own (${written(facts.profiles.program)}); the compiler is the one the Zeff repository pins (${facts.compilers.pinned}); every crate linked is built with the options Lite's host links it with; ${counted}, every one under a permissive licence; the manifest holds no table but the ${TABLES.length} this check reads, it puts ${Object.keys(facts.replaced.program ?? {}).length} crates in the place of those of crates.io, as Lite's host does, and nothing outside it sets anything of the build; the program answers the ${facts.messages.hosts.length} messages of Lite's worker and ${OWN_MESSAGES.length} of its own`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
