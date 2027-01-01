// The app's notices (release 0.1, step 6a; Typst, step 11c; Zemp Specification, section 16: "All dependencies
// use permissive licences, whose notices ship with the apps"; the standing rule on
// dependencies). The app carries others' work: the crates linked into its two programs, the
// packages of its page, the crates of Typst, which sets a paper in the page, the families of
// type of the page and of a paper, and the standard library of its compiler;
// and it is built on Zemp Lite and carries the Zeff engine. This tool reads every one of
// them from what is truly built, with the licence it states and the text of that licence,
// and:
//
//   1. refuses a licence that is not permissive (`licences.mjs`; for type, the SIL Open Font
//      License and the terms of Bitstream Vera, under which Zemp Lite carries its families);
//   2. refuses a thing carried whose licence text it cannot find. The text is taken from the
//      thing's own source; for a crate that is part of a larger source (the Zeff engine's
//      crates, Zemp Lite's host, this repository's own) from the nearest folder above it in
//      that source; and for a crate whose package holds no text at all, from the standard
//      text of the licence it states, kept in `tools/licence-texts/`, with the holders its
//      manifest names;
//   3. holds what is carried to the kept list, `docs/DEPENDENCIES.md`: a thing that arrives,
//      goes, or changes its version, its licence or where it is carried is refused until the
//      list is written again, so that none arrives unread;
//   4. writes the notices the app carries: one text with every thing carried and every
//      licence text, each text once, and beside it the notices of the compiler's standard
//      library as the Rust project publishes them.
//
// What is linked is asked of `cargo tree` for each program on each kind of Mac, as the checks
// of the core and of the engine program ask it: the whole resolution would give a crate
// every option any tool of the build has it with, and crates that only tools of the build
// use. The page's packages are read from the modules its build holds (`npm run build`
// first), and its type from the files the build wrote.
//
// Usage: node tools/notices.mjs                     hold what is carried to the kept list
//        node tools/notices.mjs --write             write the kept list from what is carried
//        node tools/notices.mjs --notices <folder>  hold it, and write the notices there
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { placed } from "./check-bundle.mjs";
import { crates } from "./check-core.mjs";
import { mayCarry } from "./licences.mjs";

/** The kept list, from the repository's folder. */
export const KEPT = "docs/DEPENDENCIES.md";

/** The two kinds of Mac, each with the word the list has for it. */
export const MACS = [
  { target: "aarch64-apple-darwin", word: "Apple silicon" },
  { target: "x86_64-apple-darwin", word: "Intel" },
];

/** The app's two programs: where each is built, and the words the list has for it. */
export const PROGRAMS = [
  { folder: "src-tauri", only: ["-p", "zemp-desktop"], word: "the app" },
  { folder: "engine", only: [], word: "the engine program" },
];

/**
 * Typst, as Zemp Lite's Paper module links it: a part of the page, built for WebAssembly
 * alone, whatever the Mac.
 */
export const TYPST = {
  folder: "lite/paper",
  target: "wasm32-unknown-unknown",
  word: "Typst, in the page",
};

/** The licences under which type is carried, as Zemp Lite carries its families (its `SOURCE.md`s). */
export const TYPE_LICENCE = "OFL-1.1";
export const VERA = "Bitstream-Vera";
export const TYPE_LICENCES = [TYPE_LICENCE, VERA];

/** The names a file with the text of a licence, or with a notice to be passed on, goes by. */
const TEXT_NAME = /^(licen[cs]e|copying|notice|unlicense|copyright|patents)([-._ ].*)?$/i;

/** Of the names in a folder, those of licence texts and notices; sorted. */
export function textNames(names) {
  return names.filter((name) => TEXT_NAME.test(name)).sort();
}

/** The licences whose standard text is kept, in the order one is chosen where several are offered. */
export const STANDARD = ["Apache-2.0", "MIT", "BSD-3-Clause", "BSD-2-Clause", "0BSD"];

/**
 * For a thing whose source holds no text: the licence whose standard text is given. Where the
 * licence offers several (`OR`, or the stroke some crates write), the first of `STANDARD`
 * that is offered; `null` where none of them is, or where the licence asks for several at
 * once, which no one standard text answers.
 */
export function standardFor(licence) {
  if (typeof licence !== "string" || /\bAND\b|[()]/.test(licence)) return null;
  const offered = licence
    .split(/\s+OR\s+|\s*\/\s*/)
    .map((one) => one.trim())
    .filter((one) => one !== "");
  return STANDARD.find((standard) => offered.includes(standard)) ?? null;
}

/** The holders a manifest names, without their addresses; `null` where it names none. */
export function holdersOf(authors) {
  const names = (authors ?? [])
    .map((author) => author.replace(/\s*<[^>]*>/g, "").trim())
    .filter((name) => name !== "");
  return names.length === 0 ? null : names.join(", ");
}

/** A text as it is compared and written: one kind of line end, no space at a line's end, one line end at its foot. */
export function tidy(text) {
  return `${text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n+$/, "")}\n`;
}

/** The kinds of thing carried, in the order the list has them, each with its heading. */
export const KINDS = [
  { kind: "own", heading: "What the app is built on" },
  { kind: "toolchain", heading: "The compiler's standard library" },
  { kind: "type", heading: "Type" },
  { kind: "package", heading: "Packages of the page" },
  { kind: "crate", heading: "Crates of the app, of the engine program and of Typst" },
];

const byName = (a, b) =>
  a.name === b.name
    ? a.version < b.version
      ? -1
      : a.version > b.version
        ? 1
        : 0
    : a.name < b.name
      ? -1
      : 1;

/** The things carried, in the order the list and the notices have them. */
export function ordered(carried) {
  return KINDS.flatMap(({ kind }) => carried.filter((thing) => thing.kind === kind).sort(byName));
}

/**
 * What is wrong with what is carried, apart from the kept list: a licence that is not
 * permissive, and a thing with no licence text.
 */
export function carriedFaults(carried) {
  const faults = [];
  for (const thing of ordered(carried)) {
    const called = `${thing.name} ${thing.version}`;
    const allowed =
      thing.kind === "type"
        ? TYPE_LICENCES.includes(thing.licence)
        : mayCarry(thing.name, thing.licence);
    if (!allowed) {
      faults.push(
        `${called} (${thing.where}) is under ${thing.licence === "" || thing.licence == null ? "no licence it states" : `"${thing.licence}"`}, which is not ${thing.kind === "type" ? `one of those type is carried under (${TYPE_LICENCES.join(", ")})` : "a permissive licence"}`,
      );
    }
    if (thing.texts.length === 0 || thing.texts.some((text) => text.text.trim() === "")) {
      faults.push(
        `${called} (${thing.where}): no text of its licence was found${thing.why === undefined ? "" : `: ${thing.why}`}`,
      );
    }
  }
  return faults;
}

/** A row of the kept list for a thing carried. */
const rowOf = (thing) => ({
  kind: thing.kind,
  name: thing.name,
  version: thing.version,
  licence: thing.licence,
  where: thing.where,
  text: thing.from,
});

const cell = (text) => String(text).replace(/\|/g, "\\|");

/** The kept list as it is written, from the things carried. */
export function listOf(carried, facts) {
  const lines = [
    "# What Zemp Desktop carries of others' work",
    "",
    "<!-- Written by `npm run notices:write` (tools/notices.mjs). Not edited by hand. -->",
    "",
    `Everything the app carries, at version ${facts.version}, with the licence each thing states. The app's`,
    "two programs are built for both kinds of Mac; a crate carried on one kind alone says so. Typst,",
    "which sets a paper, is a part of the page, the same on both. The",
    "routine holds the app to this list (`npm run check:notices`): a thing that arrives, goes or",
    "changes its licence is refused until the list is written again by the tool, after its licence",
    "has been read. The text of every licence travels inside the app, in its notices.",
    "",
    "Licences are permissive only: MIT, Apache-2.0, BSD, ISC, Zlib and Unicode, on at least one of",
    `the terms a thing offers; type is under the SIL Open Font License (${TYPE_LICENCE}) or the terms of`,
    `Bitstream Vera (${VERA}), as Zemp Lite carries it. What the two word lists of Spelling state`,
    "was read for each (`tools/licences.mjs`). What only builds or tests the app, and is not in it, is not listed here.",
  ];
  const sorted = ordered(carried);
  for (const { kind, heading } of KINDS) {
    const things = sorted.filter((thing) => thing.kind === kind);
    if (things.length === 0) continue;
    lines.push("", `## ${heading}`, "", `${things.length} in all.`, "");
    lines.push(
      "| Name | Version | Licence | Carried in | Its text |",
      "| --- | --- | --- | --- | --- |",
    );
    for (const thing of things) {
      const row = rowOf(thing);
      lines.push(
        `| \`${cell(row.name)}\` | ${cell(row.version)} | ${cell(row.licence)} | ${cell(row.where)} | ${cell(row.text)} |`,
      );
    }
  }
  return `${lines.join("\n")}\n`;
}

/** The rows of a kept list, each with the kind its heading gives it. */
export function keptIn(text) {
  const rows = [];
  let kind = null;
  for (const line of text.split("\n")) {
    const heading = /^## (.+)$/.exec(line);
    if (heading !== null) {
      kind = KINDS.find((one) => one.heading === heading[1])?.kind ?? null;
      continue;
    }
    const cells = /^\| `(.+?)` \| (.*) \|$/.exec(line);
    if (cells === null || kind === null) continue;
    const rest = cells[2].split(/(?<!\\) \| /).map((one) => one.replace(/\\\|/g, "|"));
    if (rest.length !== 4) continue;
    const [version, licence, where, from] = rest;
    rows.push({ kind, name: cells[1].replace(/\\\|/g, "|"), version, licence, where, text: from });
  }
  return rows;
}

/**
 * What is wrong between what is carried and the kept list (`kept` is the list's text, or
 * `null` where there is none): a thing carried that the list does not have, one the list has
 * that is no longer carried, and one that changed.
 */
export function keptFaults(carried, kept, facts) {
  if (kept === null) return [`${KEPT} is not there: write it with \`npm run notices:write\``];
  const faults = [];
  const key = (row) => `${row.kind} ${row.name} ${row.version}`;
  const listed = new Map(keptIn(kept).map((row) => [key(row), row]));
  const now = new Map(ordered(carried).map((thing) => [key(rowOf(thing)), rowOf(thing)]));
  for (const [id, row] of now) {
    const was = listed.get(id);
    if (was === undefined) {
      faults.push(
        `${row.name} ${row.version} (${row.where}, under "${row.licence}") is carried and is not in ${KEPT}`,
      );
      continue;
    }
    for (const [what, word] of [
      ["licence", "its licence"],
      ["where", "where it is carried"],
      ["text", "where its text comes from"],
    ]) {
      if (was[what] !== row[what]) {
        faults.push(
          `${row.name} ${row.version}: ${word} is "${row[what]}", and ${KEPT} has "${was[what]}"`,
        );
      }
    }
  }
  for (const [id, row] of listed) {
    if (!now.has(id))
      faults.push(`${row.name} ${row.version} is in ${KEPT} and is no longer carried`);
  }
  if (faults.length === 0 && kept !== listOf(carried, facts)) {
    faults.push(`${KEPT} is not as the tool writes it`);
  }
  return faults.length === 0
    ? []
    : [
        ...faults,
        "read each licence that is new, then write the list again: `npm run notices:write`",
      ];
}

/** The name of the file beside the notices that holds the standard library's own. */
export const LIBRARYS = "rust-standard-library.html";

/** The name of the notices' own file. */
export const NOTICES = "NOTICES.txt";

/**
 * The notices as the app carries them: every thing carried, with its licence and the numbers
 * of its texts, and then every text once.
 */
export function noticesOf(carried, facts) {
  const sorted = ordered(carried);
  const texts = [];
  const numbers = new Map();
  const numberOf = (text) => {
    const whole = tidy(text);
    const id = crypto.createHash("sha256").update(whole).digest("hex");
    if (!numbers.has(id)) {
      texts.push({ text: whole, of: [] });
      numbers.set(id, texts.length);
    }
    return numbers.get(id);
  };
  const rule = "=".repeat(78);
  const lines = [
    `Zemp Desktop ${facts.version}: notices`,
    "",
    "Zemp Desktop is free software under the Apache License, Version 2.0. It is built on",
    "Zemp Lite and carries the Zeff engine, both under the same licence, and it carries",
    "the work of others named below, each under the licence it states. Part 1 lists every",
    "thing the app carries and says which of the texts in part 2 are its own; part 2 has",
    "each text once.",
    "",
    `The notices of the Rust standard library, which the app's two programs are built`,
    `with, are in the file ${LIBRARYS} beside this one, as the Rust project`,
    "publishes them with its compiler.",
    "",
    rule,
    "Part 1. What the app carries",
    rule,
  ];
  for (const { kind, heading } of KINDS) {
    const things = sorted.filter((thing) => thing.kind === kind);
    if (things.length === 0) continue;
    lines.push("", `${heading}`, "-".repeat(heading.length), "");
    for (const thing of things) {
      lines.push(`${thing.name} ${thing.version}`);
      lines.push(`    licence: ${thing.licence}`);
      lines.push(`    carried in: ${thing.where}`);
      if (thing.holders != null) lines.push(`    by: ${thing.holders}`);
      if (thing.source != null) lines.push(`    source: ${thing.source}`);
      if (thing.kind === "toolchain") {
        lines.push(`    its notices: the file ${LIBRARYS}`);
        continue;
      }
      if (thing.standard != null) {
        lines.push(
          `    its package holds no text of its licence; the standard text of ${thing.standard} is given`,
        );
      }
      for (const { file, text } of thing.texts) {
        const number = numberOf(text);
        texts[number - 1].of.push(`${thing.name} ${thing.version}`);
        lines.push(`    text ${number} (${file})`);
      }
    }
  }
  lines.push("", rule, "Part 2. The texts", rule);
  texts.forEach(({ text, of }, at) => {
    const whose = [...new Set(of)];
    lines.push(
      "",
      rule,
      `Text ${at + 1}, of: ${whose.join("; ")}`,
      rule,
      "",
      text.replace(/\n$/, ""),
    );
  });
  return { text: `${lines.join("\n")}\n`, texts: texts.length };
}

/**
 * Where a crate is carried: in which programs, on which kind of Mac where not on both, and
 * whether in Typst. Where a set is all of them there is a word for that.
 */
export function whereOf(programs, macs, typst) {
  if (programs.size === 0) return TYPST.word;
  const which = programs.size === PROGRAMS.length ? "both programs" : [...programs].join(" and ");
  const where =
    macs.size === MACS.length ? which : `${which}, on ${[...macs].join(" and ")} Macs only`;
  return typst ? `${where}; ${TYPST.word}` : where;
}

function cargo(folder, words) {
  const ran = spawnSync("cargo", words, {
    cwd: folder,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (ran.status !== 0) {
    throw new Error(`cargo ${words[0]} in ${folder} failed: ${ran.stderr || ran.error?.message}`);
  }
  return ran.stdout;
}

/** The texts a folder holds, each with its name there. */
function textsIn(folder) {
  if (!fs.existsSync(folder)) return [];
  return textNames(
    fs.readdirSync(folder).filter((name) => fs.statSync(path.join(folder, name)).isFile()),
  ).map((name) => ({ file: name, text: fs.readFileSync(path.join(folder, name), "utf8") }));
}

/**
 * The larger source a crate's folder is part of, where it is part of one: a folder of this
 * repository, or of a source Cargo took from Git. `null` for a crate of the registry, which
 * is its own source.
 */
export function largerSource(folder, root, cargoHome) {
  const inside = (base) => folder === base || folder.startsWith(`${base}${path.sep}`);
  if (inside(root)) return root;
  const checkouts = path.join(cargoHome, "git", "checkouts");
  if (inside(checkouts)) {
    const [name, commit] = path.relative(checkouts, folder).split(path.sep);
    if (name !== undefined && commit !== undefined) return path.join(checkouts, name, commit);
  }
  return null;
}

/** The texts of a crate: its own, or those of the nearest folder above it in its larger source. */
function textsOfCrate(folder, root, cargoHome) {
  const own = textsIn(folder);
  if (own.length > 0) return { texts: own, from: "its own" };
  const larger = largerSource(folder, root, cargoHome);
  if (larger === null) return { texts: [], from: null };
  for (let at = path.dirname(folder); at.startsWith(larger); at = path.dirname(at)) {
    const found = textsIn(at);
    if (found.length > 0) return { texts: found, from: "its source's" };
    if (at === larger) break;
  }
  return { texts: [], from: null };
}

/** The standard text of a licence, with the holders written in. */
function standardText(root, licence, holders) {
  const file =
    licence === "Apache-2.0"
      ? path.join(root, "LICENSE")
      : path.join(root, "tools", "licence-texts", `${licence}.txt`);
  return fs.readFileSync(file, "utf8").replace("{holders}", holders);
}

/** Every crate linked into either program on either kind of Mac, or into Typst in the page. */
function cratesCarried(root) {
  const cargoHome = process.env.CARGO_HOME ?? path.join(os.homedir(), ".cargo");
  const found = new Map();
  for (const program of [...PROGRAMS, { ...TYPST, only: [] }]) {
    const folder = path.join(root, program.folder);
    const typst = program.folder === TYPST.folder;
    for (const mac of typst ? [TYPST] : MACS) {
      // Asked for each kind of Mac, so that Cargo reads, and fetches, that Mac's crates alone.
      const told = new Map(
        JSON.parse(
          cargo(folder, [
            "metadata",
            "--format-version",
            "1",
            "--locked",
            "--filter-platform",
            mac.target,
          ]),
        ).packages.map((crate) => [`${crate.name} ${crate.version}`, crate]),
      );
      const linked = crates(
        cargo(folder, [
          "tree",
          "--color",
          "never",
          "--locked",
          ...program.only,
          "--target",
          mac.target,
          "--edges",
          "normal,no-proc-macro",
          "--prefix",
          "none",
          "--format",
          "{p}|{l}",
        ]),
      );
      for (const crate of linked) {
        const id = `${crate.name} ${crate.version}`;
        const about = told.get(id);
        if (about === undefined)
          throw new Error(`cargo names ${id} in its tree and not in its metadata`);
        const entry = found.get(id) ?? {
          ...crate,
          about,
          programs: new Set(),
          macs: new Set(),
          typst: false,
        };
        if (typst) entry.typst = true;
        else {
          entry.programs.add(program.word);
          entry.macs.add(mac.word);
        }
        found.set(id, entry);
      }
    }
  }
  return [...found.values()].map(({ name, version, licence, about, programs, macs, typst }) => {
    const folder = path.dirname(about.manifest_path);
    let { texts, from } = textsOfCrate(folder, root, cargoHome);
    const holders = holdersOf(about.authors);
    let standard = null;
    let why;
    if (texts.length === 0) {
      standard = standardFor(licence);
      if (standard === null) {
        why = `its package holds none, and no standard text is kept for "${licence}"`;
      } else {
        const by =
          holders ?? `the authors of ${name}${about.repository ? ` (${about.repository})` : ""}`;
        texts = [
          { file: `the standard text of ${standard}`, text: standardText(root, standard, by) },
        ];
        from = `the standard text of ${standard}`;
      }
    }
    return {
      kind: "crate",
      name,
      version,
      licence,
      where: whereOf(programs, macs, typst),
      from: from ?? "none",
      texts,
      standard,
      why,
      holders,
      source: about.repository ?? null,
    };
  });
}

/** Every package the page's build holds a module of. */
function packagesCarried(root) {
  const list = path.join(root, "node_modules", ".cache", "zemp-desktop", "modules.json");
  if (!fs.existsSync(list)) {
    throw new Error("the page is not built: run `npm run build` first");
  }
  const folders = new Map();
  for (const id of Object.keys(JSON.parse(fs.readFileSync(list, "utf8")))) {
    const at = placed(id);
    if (at.kind === "package") folders.set(at.name, at.dir);
  }
  return [...folders].map(([name, dir]) => {
    const folder = path.join(root, dir);
    const about = JSON.parse(fs.readFileSync(path.join(folder, "package.json"), "utf8"));
    const author = typeof about.author === "string" ? about.author : about.author?.name;
    return {
      kind: "package",
      name,
      version: about.version,
      licence: typeof about.license === "string" ? about.license : "",
      where: "the page",
      from: "its own",
      texts: textsIn(folder),
      holders: holdersOf(author === undefined ? [] : [author]),
      source:
        typeof about.repository === "string" ? about.repository : (about.repository?.url ?? null),
    };
  });
}

/** The families of type the page's build wrote files of, each with the licence Zemp Lite keeps beside it. */
function typeCarried(root) {
  const assets = path.join(root, "dist", "assets");
  if (!fs.existsSync(assets)) throw new Error("the page is not built: run `npm run build` first");
  const families = new Set(
    fs
      .readdirSync(assets)
      .filter((name) => /\.(woff2?|ttf|otf)$/.test(name))
      .map((name) => name.split("-")[0]),
  );
  // Zemp Lite keeps the type of the page and the type of a paper apart, each beside its terms.
  const folders = ["lite/src/theme/fonts", "lite/paper/fonts"];
  const terms = (family) => [
    { file: `${family}-OFL.txt`, licence: TYPE_LICENCE },
    { file: `${family}-LICENSE.txt`, licence: VERA },
  ];
  return [...families].map((family) => {
    const kept = folders
      .flatMap((folder) => terms(family).map((one) => ({ ...one, folder })))
      .find(({ folder, file }) => fs.existsSync(path.join(root, folder, file)));
    return {
      kind: "type",
      name: family,
      version: "as Zemp Lite carries it",
      licence: kept?.licence ?? "",
      where: kept?.folder === "lite/paper/fonts" ? "the papers it sets" : "the page",
      from: "Zemp Lite's",
      texts:
        kept === undefined
          ? []
          : [
              {
                file: kept.file,
                text: fs.readFileSync(path.join(root, kept.folder, kept.file), "utf8"),
              },
            ],
      why: kept === undefined ? "Zemp Lite keeps no terms of it beside its type" : undefined,
      source: `${kept?.folder ?? folders[0]}/SOURCE.md`,
    };
  });
}

/** Zemp Desktop itself, Zemp Lite and the Zeff engine, and the compiler's standard library. */
function ownCarried(root) {
  const base = JSON.parse(fs.readFileSync(path.join(root, "base.json"), "utf8"));
  const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
  const cargoHome = process.env.CARGO_HOME ?? path.join(os.homedir(), ".cargo");
  const engine = JSON.parse(
    cargo(path.join(root, "engine"), [
      "metadata",
      "--format-version",
      "1",
      "--locked",
      "--filter-platform",
      MACS[0].target,
    ]),
  ).packages.find((crate) => crate.name === "zeff-engine");
  const zeffs =
    engine === undefined ? null : largerSource(path.dirname(engine.manifest_path), root, cargoHome);
  const own = (name, about, folder, where) => ({
    kind: "own",
    name,
    version: about.version,
    licence: "Apache-2.0",
    where,
    from: "its own",
    texts: folder === null ? [] : textsIn(folder),
    why: folder === null ? "its source was not found" : undefined,
    source: about.repository ?? null,
  });
  const sysroot = spawnSync("rustc", ["--print", "sysroot"], {
    cwd: path.join(root, "src-tauri"),
    encoding: "utf8",
  });
  const compiler = spawnSync("rustc", ["--version"], {
    cwd: path.join(root, "src-tauri"),
    encoding: "utf8",
  });
  const librarys = path.join(
    (sysroot.stdout ?? "").trim(),
    "share",
    "doc",
    "rust",
    "COPYRIGHT-library.html",
  );
  const there = sysroot.status === 0 && fs.existsSync(librarys);
  return {
    version,
    librarys: there ? librarys : null,
    things: [
      own(
        "Zemp Desktop",
        { version, repository: "https://github.com/zoostat/zemp-desktop" },
        root,
        "all of it",
      ),
      own(
        "Zemp Lite",
        {
          version: `${base.lite.version}, commit ${base.lite.commit.slice(0, 7)}`,
          repository: base.lite.repository,
        },
        path.join(root, "lite"),
        "the page and the engine program",
      ),
      own(
        "Zeff",
        {
          version: `${base.zeff.version}, commit ${base.zeff.commit.slice(0, 7)}`,
          repository: base.zeff.repository,
        },
        zeffs,
        "the engine program",
      ),
      {
        kind: "toolchain",
        name: "The Rust standard library",
        version: /^rustc (\S+)/.exec(compiler.stdout ?? "")?.[1] ?? "unknown",
        licence: "Apache-2.0 OR MIT",
        where: "both programs",
        from: "the compiler's own notices",
        texts: there ? [{ file: LIBRARYS, text: fs.readFileSync(librarys, "utf8") }] : [],
        why: there ? undefined : `the compiler has no ${librarys}`,
        holders: "The Rust Project Developers and the contributors its notices name",
        source: "https://github.com/rust-lang/rust",
      },
    ],
  };
}

function main() {
  const words = process.argv.slice(2);
  const write = words.includes("--write");
  const into = words.includes("--notices") ? words[words.indexOf("--notices") + 1] : null;
  const root = path.resolve(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
  const { version, librarys, things } = ownCarried(root);
  const carried = [
    ...things,
    ...typeCarried(root),
    ...packagesCarried(root),
    ...cratesCarried(root),
  ];
  const facts = { version };
  const kept = path.join(root, KEPT);
  const faults = carriedFaults(carried);
  if (write && faults.length === 0) fs.writeFileSync(kept, listOf(carried, facts));
  if (!write) {
    faults.push(
      ...keptFaults(carried, fs.existsSync(kept) ? fs.readFileSync(kept, "utf8") : null, facts),
    );
  }
  if (faults.length > 0) {
    console.error(`the app's notices: ${faults.length} fault(s)`);
    for (const fault of faults) console.error(`  ${fault}`);
    process.exit(1);
  }
  const notices = noticesOf(carried, facts);
  if (into != null) {
    fs.mkdirSync(into, { recursive: true });
    fs.writeFileSync(path.join(into, NOTICES), notices.text);
    fs.copyFileSync(librarys, path.join(into, LIBRARYS));
  }
  const count = (kind) => carried.filter((thing) => thing.kind === kind).length;
  const standard = carried.filter((thing) => thing.standard != null).length;
  console.log(
    `the app's notices: ${carried.length} things carried, each under a licence that is allowed and each with the text of its licence: ${count("crate")} crates of the app's two programs on the two kinds of Mac and of Typst (${standard} of them with the standard text of their licence, their packages holding none), ${count("package")} packages of the page, ${count("type")} families of type, the compiler's standard library, and Zemp Desktop, Zemp Lite and the Zeff engine themselves; ${write ? `${KEPT} is written` : `${KEPT} has every one, and nothing more`}; the notices are ${notices.texts} texts, ${Math.round(Buffer.byteLength(notices.text) / 1024)} KB${into == null ? "" : `, written to ${into}`}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
