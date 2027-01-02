// The check of the app's core (release 0.1, step 3; Zemp Specification, section 13; the
// standing rule on dependencies). It reads what the core is built from and fails where:
//   1. a crate linked into the app, on either kind of Mac, is under a licence that is not
//      permissive;
//   2. a crate the build runs and does not link (a tool or a macro of the build) is under a
//      licence that is neither permissive nor the Mozilla Public License 2.0. That licence is
//      accepted for a tool of the build alone, as Zemp Lite accepts it for the tool that packs
//      its styles; it is never linked;
//   3. a crate that speaks to a network is linked. The app sends nothing and loads nothing
//      from a network, and it carries no part that could;
//   4. the page may ask the core for anything but the commands of `src-tauri/commands.in`:
//      the windows are granted exactly those and nothing of Tauri's or of a plugin's; the core
//      answers exactly those; the page asks for exactly those, each by its plain name; and it
//      asks through one module, the only source of the page that reaches for Tauri;
//   5. the page's rule on what it may load names any place but the app itself, or the app is
//      set to be served its page from an address, or to update itself;
//   6. the versions disagree: the app's in `package.json` and in the Cargo workspace, or the
//      two halves of Tauri (the crate, and the library of the page);
//   7. the compiler is not the engine's: the one Zemp Lite's host pins;
//   8. the app does not name its language as British English, in which its own words are
//      written: the items the Mac itself adds to the menus then come in another spelling;
//   9. (and, from step 5b, the same of the commands on a window's engine programs, and of
//      the names under which a program's number and a piece's travel beside its bytes)
//      the bridge of the tests, or the stand-in before it, carries anything but the commands
//      on a project's files that the core answers and the commands by which a project is
//      made, or carries a file otherwise than the app does: the tests of the page in a
//      browser are worth what they say only where the two stand exactly where the app's core
//      stands (from step 4a; a project made, from step 4c). The bridge is a tool of the
//      tests, and is in no app;
//  10. what a text was typed over, which the page sends beside the text so that the core
//      never writes over another program's change, is named differently by the core and the
//      page, or is not carried by the stand-in; or the core's two words for a file changed or
//      taken away by another program are not the page's: the page then asks its reader
//      nothing, where the core has found such a change (from step 4d).
//  11. a source of the app starts another program otherwise than through the core's one
//      place for it, which starts one at a time: a program started in the same instant as
//      another can be handed the other's pipe, and the app then never sees the other end
//      (from step 7d; `src-tauri/core/src/programs.rs`).
//
// Usage: node tools/check-core.mjs [root]      (the root is this repository by default)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { permissive } from "./licences.mjs";

/** The two kinds of Mac the app is built for. */
export const TARGETS = ["aarch64-apple-darwin", "x86_64-apple-darwin"];

/** The licence accepted for a tool of the build that is not linked, and for nothing else. */
export const TOOL_ONLY = "MPL-2.0";

/**
 * Crates that speak to a network: clients of the web, the layers under them, and the plugins
 * of Tauri that carry one. None is linked into the app.
 */
export const NETWORK = [
  "attohttpc",
  "curl",
  "curl-sys",
  "h2",
  "h3",
  "hyper",
  "hyper-rustls",
  "hyper-tls",
  "hyper-util",
  "isahc",
  "native-tls",
  "openssl",
  "openssl-sys",
  "quinn",
  "reqwest",
  "rustls",
  "surf",
  "tauri-plugin-http",
  "tauri-plugin-updater",
  "tauri-plugin-upload",
  "tauri-plugin-websocket",
  "tokio-native-tls",
  "tokio-rustls",
  "tokio-tungstenite",
  "tungstenite",
  "ureq",
  "webpki-roots",
];

/** The packages of the workspace that are tools of the tests, and are linked into no app. */
export const TESTS_ONLY = ["zemp-desktop-bridge"];

/** The windows of the app, as a capability names them. */
export const WINDOWS = ["start", "project-*"];

/**
 * The crates of a listing by `cargo tree --prefix none --format "{p}|{l}"`: each once, with its
 * version and its licence. A crate met again is marked with a star, which is left out.
 */
export function crates(listing) {
  const found = new Map();
  for (const line of listing.split("\n")) {
    const read = /^(\S+) v(\S+)(?: \([^|]*\))?\|(.*?)(?: \(\*\))?$/.exec(line.trim());
    if (read === null) continue;
    found.set(`${read[1]} ${read[2]}`, { name: read[1], version: read[2], licence: read[3] });
  }
  return [...found.values()].sort((a, b) =>
    `${a.name} ${a.version}`.localeCompare(`${b.name} ${b.version}`),
  );
}

/**
 * What is wrong with the crates of one kind of Mac. `linked` is what the app links; `built` is
 * everything the build compiles, the linked among it.
 */
export function crateFaults(target, linked, built) {
  const said = [];
  const key = (crate) => `${crate.name} ${crate.version}`;
  const isLinked = new Set(linked.map(key));
  for (const crate of linked) {
    if (!permissive(crate.licence)) {
      said.push(
        `${key(crate)} is linked into the app for ${target} under ${crate.licence || "no licence named"}, which is not permissive`,
      );
    }
    if (NETWORK.includes(crate.name)) {
      said.push(`${key(crate)} is linked into the app for ${target}, and it speaks to a network`);
    }
    if (TESTS_ONLY.includes(crate.name)) {
      said.push(
        `${key(crate)} is linked into the app for ${target}, and it is a tool of the tests`,
      );
    }
  }
  for (const crate of built) {
    if (isLinked.has(key(crate)) || permissive(crate.licence)) continue;
    if (crate.licence !== TOOL_ONLY) {
      said.push(
        `${key(crate)}, a tool of the build for ${target}, is under ${crate.licence || "no licence named"}, which is neither permissive nor the ${TOOL_ONLY}`,
      );
    }
  }
  if (linked.length === 0)
    said.push(`no crate was found linked for ${target}: the check says nothing`);
  return said;
}

/** The permission that grants a command of the app's own. */
export const grantOf = (command) => `allow-${command.replaceAll("_", "-")}`;

/**
 * What is wrong with what the page may ask of the core. `listed` is the commands of
 * `commands.in`; `capabilities` is each file of `capabilities/`, read; `answered` is the
 * commands the core's handler names; `defined` is the commands the core defines; `asked` is the
 * commands the page asks for.
 */
export function commandFaults({ listed, capabilities, answered, defined, asked }) {
  const said = [];
  const sorted = (names) => [...new Set(names)].sort();
  const wanted = sorted(listed);
  if (wanted.length === 0) said.push("commands.in lists no command: the check says nothing");
  if (wanted.length !== listed.length) said.push("commands.in lists a command twice");
  const differs = (what, names) => {
    const got = sorted(names);
    const missing = wanted.filter((name) => !got.includes(name));
    const extra = got.filter((name) => !wanted.includes(name));
    if (missing.length > 0) said.push(`${what} not ${missing.join(", ")}, which commands.in lists`);
    if (extra.length > 0) {
      said.push(`${what} ${extra.join(", ")}, which commands.in does not list`);
    }
  };
  differs("the core answers", answered);
  differs("the core defines", defined);
  differs("the page asks for", asked);

  const granted = [];
  for (const { file, capability } of capabilities) {
    for (const window of capability.windows ?? []) {
      if (!WINDOWS.includes(window)) {
        said.push(`${file} grants to the window ${window}, which is not one of the app's`);
      }
    }
    if ((capability.windows ?? []).length === 0) said.push(`${file} names no window`);
    for (const beyond of ["remote", "webviews"]) {
      if (capability[beyond] !== undefined) {
        said.push(`${file} grants to ${beyond}: only the app's own windows are granted anything`);
      }
    }
    for (const permission of capability.permissions ?? []) {
      if (typeof permission !== "string" || !/^allow-[a-z-]+$/.test(permission)) {
        said.push(
          `${file} grants ${JSON.stringify(permission)}, which is not a command of the app's own`,
        );
      } else {
        granted.push(permission);
      }
    }
  }
  const grants = wanted.map(grantOf);
  for (const grant of grants) {
    if (!granted.includes(grant)) said.push(`no capability grants ${grant}`);
  }
  for (const grant of sorted(granted)) {
    if (!grants.includes(grant)) {
      said.push(`a capability grants ${grant}, which is no command of commands.in`);
    }
  }
  return said;
}

/** The commands on a project's files: those of the list that begin `files_`. */
export const fileCommands = (listed) => listed.filter((name) => name.startsWith("files_"));

/**
 * The commands of the start window by which a project is made, or a zip opened as one: the
 * choice of a place and the making; and the choice of a zip, and the folder made of what the
 * page proved of it. The bridge of the tests answers these too, by the core's own code.
 */
export const MAKING = [
  "choose_place",
  "new_project",
  "choose_zip",
  "example_zip",
  "zip_begin",
  "zip_file",
  "zip_folder",
  "zip_finish",
];

/** The names a list of a source holds, where it is written `const LIST … = ["a", "b"]`. */
export function namesIn(text, list) {
  const held = new RegExp(`\\bconst ${list}\\b[^=]*=\\s*\\[([^\\]]*)\\]`).exec(text)?.[1];
  return held === undefined ? null : [...held.matchAll(/"(\w+)"/g)].map((found) => found[1]);
}

/** The name under which the path of a file to be written travels, as a source names it. */
export const headerIn = (text) =>
  /\bconst PATH_HEADER\b[^=;\n]*=\s*"([^"]+)"/.exec(text)?.[1] ?? null;

/**
 * The name under which the stand-in of the browser tests looks for that path: `core`, the
 * core's own name for it, where the stand-in reads that among what it reads; and otherwise
 * the first name it reads, which is then told as another.
 */
export const headerReadIn = (text, core = null) => {
  const read = [...text.matchAll(/\bheaders\?\.\["([^"]+)"\]/g)].map((found) => found[1]);
  return core !== null && read.includes(core) ? core : (read[0] ?? null);
};

/** Every name under which the stand-in of the browser tests looks for something sent beside a message. */
export const headersReadIn = (text) =>
  [...text.matchAll(/\bheaders\?\.\["([^"]+)"\]/g)].map((found) => found[1]);

/** What a source sets a constant to, where it is written `const NAME … = "value"`. */
export const constIn = (text, name) =>
  new RegExp(`\\bconst ${name}\\b[^=;\\n]*=\\s*"([^"]+)"`).exec(text)?.[1] ?? null;

/**
 * The words by which the core and the page speak of what a text was typed over, each with
 * what it is: the name it travels under beside the text, the word for no file, and the kinds
 * of the core's two refusals where another program changed the file or took it away.
 */
export const KEPT_WORDS = {
  OVER_HEADER: "the name under which what a text was typed over travels",
  OVER_NOTHING: "the word for a text typed where no file was",
  CHANGED_OUTSIDE: "the kind of refusal of a file changed by another program",
  REMOVED_OUTSIDE: "the kind of refusal of a file taken away by another program",
};

/**
 * What is wrong with how what a text was typed over is spoken of. `core` and `page` are the
 * words of `KEPT_WORDS` as each sets them (`null` where one is not set); `standInReads` is
 * every name under which the stand-in of the browser tests looks for something sent beside a
 * message.
 */
export function keptFaults({ core, page, standInReads }) {
  const said = [];
  for (const [name, what] of Object.entries(KEPT_WORDS)) {
    if (core[name] === null || core[name] === undefined) {
      said.push(`the core does not set ${name}, ${what}`);
    } else if (page[name] !== core[name]) {
      said.push(`${what} is ${core[name]} in the core and ${page[name] ?? "not set"} in the page`);
    }
  }
  const header = core.OVER_HEADER;
  if (header !== null && header !== undefined && !standInReads.includes(header)) {
    said.push(
      `the stand-in of the browser tests does not carry what a text was typed over (${header}) to the bridge`,
    );
  }
  return said;
}

/**
 * What is wrong with the bridge of the tests and the stand-in before it. `listed` is the
 * commands of `commands.in`; `bridge` is the commands on files the bridge answers, and
 * `standIn` those the stand-in of the browser tests carries to it (`null` where the list
 * could not be read); `making` is the commands by which a project is made, as the bridge and
 * the stand-in each have them; `headers` is the name under which the path of a file to be
 * written travels, as the core, the page and the stand-in each have it.
 */
export function bridgeFaults({ listed, bridge, standIn, making, headers }) {
  const said = [];
  const files = fileCommands(listed).sort();
  if (files.length === 0) said.push("commands.in lists no command on files");
  const unlisted = MAKING.filter((name) => !listed.includes(name));
  if (unlisted.length > 0) {
    said.push(`commands.in does not list ${unlisted.join(", ")}, by which a project is made`);
  }
  const differs = (who, names, wanted, kind) => {
    if (names === null) {
      said.push(`the commands ${who} could not be read`);
      return;
    }
    const got = [...new Set(names)].sort();
    const missing = wanted.filter((name) => !got.includes(name));
    const extra = got.filter((name) => !wanted.includes(name));
    if (missing.length > 0) said.push(`${who} not ${missing.join(", ")}, which the core answers`);
    if (extra.length > 0) said.push(`${who} ${extra.join(", ")}, which is no ${kind}`);
  };
  const onFiles = "command on files of commands.in";
  differs("the bridge of the tests answers", bridge, files, onFiles);
  differs("the stand-in of the browser tests carries to the bridge", standIn, files, onFiles);
  const made = [...MAKING].sort();
  const byWhich = "command by which a project is made";
  differs("the bridge of the tests makes a project by", making.bridge, made, byWhich);
  differs("the stand-in of the browser tests makes a project by", making.standIn, made, byWhich);
  if (headers.core === null) {
    said.push("the core does not name the header a file's path travels under");
  } else {
    for (const [who, name] of [
      ["the page", headers.page],
      ["the stand-in of the browser tests", headers.standIn],
    ]) {
      if (name !== headers.core) {
        said.push(
          `the path of a file to be written travels under ${headers.core} in the core and ${name ?? "nothing"} in ${who}`,
        );
      }
    }
  }
  return said;
}

/** The commands on a window's engine programs: those of the list that begin `engine_`. */
export const engineCommands = (listed) => listed.filter((name) => name.startsWith("engine_"));

/**
 * What is wrong with how the tests carry a window's engine programs. `listed` is the commands
 * of `commands.in`; `bridge` is the commands on the engine programs the bridge answers, and
 * `standIn` those the stand-in of the browser tests carries to it (`null` where a list could
 * not be read); `headers` is the names under which a program's number and a piece's travel
 * beside the bytes for a program, as the core and the page each set them (`engine`,
 * `piece`), and every name the stand-in reads (`standInReads`).
 */
export function engineFaults({ listed, bridge, standIn, headers }) {
  const said = [];
  const wanted = engineCommands(listed).sort();
  if (wanted.length === 0) said.push("commands.in lists no command on the engine programs");
  for (const [who, names] of [
    ["the bridge of the tests answers", bridge],
    ["the stand-in of the browser tests carries to the bridge", standIn],
  ]) {
    if (names === null) {
      said.push(`the commands on the engine programs ${who} could not be read`);
      continue;
    }
    const got = [...new Set(names)].sort();
    const missing = wanted.filter((name) => !got.includes(name));
    const extra = got.filter((name) => !wanted.includes(name));
    if (missing.length > 0) said.push(`${who} not ${missing.join(", ")}, which the core answers`);
    if (extra.length > 0) {
      said.push(
        `${who} ${extra.join(", ")}, which is no command on the engine programs of commands.in`,
      );
    }
  }
  for (const [what, name] of [
    ["the number of an engine program", "engine"],
    ["the number of a piece for an engine program", "piece"],
  ]) {
    const core = headers.core[name];
    if (core === null || core === undefined) {
      said.push(`the core does not name the header ${what} travels under`);
      continue;
    }
    if (headers.page[name] !== core) {
      said.push(
        `${what} travels under ${core} in the core and ${headers.page[name] ?? "nothing"} in the page`,
      );
    }
    if (!headers.standInReads.includes(core)) {
      said.push(`the stand-in of the browser tests does not read ${what} (${core})`);
    }
  }
  return said;
}

/** What each part of the page's rule may name, beside the app itself and nothing. */
const MAY_NAME = {
  "default-src": [],
  // Typst, which sets a paper, is WebAssembly among the app's own files (step 11c): this lets
  // the page run such a module, and no text as a script.
  "script-src": ["'wasm-unsafe-eval'"],
  "style-src": ["'unsafe-inline'"],
  "img-src": ["data:", "blob:"],
  "font-src": [],
  // The page speaks to the core, and to nothing else: these two are the core's own door.
  "connect-src": ["ipc:", "http://ipc.localhost"],
};

/**
 * What is wrong with the app's configuration (`tauri.conf.json`), as far as what the page may
 * reach and what the app may send.
 */
export function reachFaults(config) {
  const said = [];
  const security = config?.app?.security ?? {};
  const rule = security.csp;
  if (typeof rule !== "string" || rule.trim() === "") {
    said.push("the page has no rule on what it may load");
  } else {
    const parts = new Map();
    for (const part of rule.split(";")) {
      const [name, ...sources] = part.trim().split(/\s+/);
      if (name) parts.set(name, sources);
    }
    if (JSON.stringify(parts.get("default-src")) !== JSON.stringify(["'self'"])) {
      said.push("the page's rule does not begin from the app itself alone (default-src 'self')");
    }
    if (parts.get("script-src")?.[0] !== "'self'") {
      said.push("the page's rule lets it run a script that is not the app's own (script-src)");
    }
    for (const [name, sources] of parts) {
      const allowed = MAY_NAME[name];
      if (allowed === undefined) {
        said.push(`the page's rule has a part this check does not know: ${name}`);
        continue;
      }
      for (const source of sources) {
        if (source !== "'self'" && source !== "'none'" && !allowed.includes(source)) {
          said.push(`the page's rule lets ${name} reach ${source}`);
        }
      }
    }
  }
  const untouched = security.dangerousDisableAssetCspModification;
  if (untouched !== undefined && JSON.stringify(untouched) !== JSON.stringify(["style-src"])) {
    said.push("the page's rule is kept from Tauri's hand for more than its styles");
  }
  if (security.assetProtocol?.enable === true) {
    said.push("the page may read files of the computer by address (assetProtocol)");
  }
  if (security.capabilities !== undefined) {
    said.push("the capabilities are named in the configuration, not read from capabilities/");
  }
  if (config?.app?.withGlobalTauri === true) {
    said.push("the page is handed all of Tauri by name (withGlobalTauri)");
  }
  if (config?.build?.devUrl !== undefined) {
    said.push("the app is set to be served its page from an address (devUrl)");
  }
  if (config?.plugins?.updater !== undefined || config?.bundle?.createUpdaterArtifacts) {
    said.push("the app is set to update itself");
  }
  return said;
}

/** The first two numbers of a version: `2.13` of `=2.13.1`. */
export const minor = (version) => /(\d+\.\d+)\.\d+/.exec(String(version))?.[1] ?? null;

/**
 * What is wrong with the versions and the compiler. `facts`: `page` (the version in
 * `package.json`), `core` (the Cargo workspace's), `tauri` (the crate's), `tauriPage` (the
 * library of the page's), `compiler` (this repository's), `engineCompiler` (Lite's host's).
 */
export function versionFaults(facts) {
  const said = [];
  if (!facts.page || facts.page !== facts.core) {
    said.push(`the app is ${facts.page} in package.json and ${facts.core} in the Cargo workspace`);
  }
  if (minor(facts.tauri) === null || minor(facts.tauri) !== minor(facts.tauriPage)) {
    said.push(
      `Tauri is ${facts.tauri} in the core and ${facts.tauriPage} in the page: the two halves must be of one minor version`,
    );
  }
  if (!facts.compiler || facts.compiler !== facts.engineCompiler) {
    said.push(
      `the compiler is ${facts.compiler} here and ${facts.engineCompiler} for the engine in Zemp Lite`,
    );
  }
  return said;
}

/** The language the app's own words are written in, as a Mac names it. */
export const LANGUAGE = "en-GB";

/**
 * What is wrong with the language the app names as its own (`src-tauri/Info.plist`, which the
 * build joins to what it writes of the app). The Mac sets its own items of the menus in the
 * language an app names, so an app that names none shows them in American spelling.
 */
export function languageFaults(plist) {
  if (typeof plist !== "string") return ["src-tauri/Info.plist is not there"];
  const bare = plist.replace(/<!--[\s\S]*?-->/g, "");
  const said = [];
  const region = /<key>CFBundleDevelopmentRegion<\/key>\s*<string>([^<]*)<\/string>/.exec(bare);
  if (region?.[1] !== LANGUAGE) {
    said.push(
      `the app's own language is named ${region?.[1] ?? "nowhere"}, not ${LANGUAGE} (CFBundleDevelopmentRegion)`,
    );
  }
  const list = /<key>CFBundleLocalizations<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(bare);
  const languages = [...(list?.[1] ?? "").matchAll(/<string>([^<]*)<\/string>/g)].map(
    (found) => found[1],
  );
  if (languages.length !== 1 || languages[0] !== LANGUAGE) {
    said.push(
      `the languages the app is said to be written in are ${JSON.stringify(languages)}, not ${JSON.stringify([LANGUAGE])} (CFBundleLocalizations)`,
    );
  }
  return said;
}

/** The commands of `commands.in`: its quoted names, its comments left out. */
export const listedIn = (text) =>
  [...text.replace(/^\s*\/\/.*$/gm, "").matchAll(/"([a-z_]+)"/g)].map((found) => found[1]);

/** The commands the handler of the core names. */
export function answeredIn(text) {
  const handler = /generate_handler!\[([^\]]*)\]/.exec(text)?.[1] ?? "";
  return [...handler.matchAll(/commands::(\w+)/g)].map((found) => found[1]);
}

/** The commands the core defines. */
export const definedIn = (text) =>
  [...text.matchAll(/#\[tauri::command\]\s*pub (?:async )?fn (\w+)/g)].map((found) => found[1]);

/** A source of the page without its comments, which may speak of anything. */
export const uncommented = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/**
 * The commands the page asks for, read from the one module that asks (`src/core/core.ts`):
 * the name each use of `invoke` is given. `unreadable` counts the uses whose name could not
 * be read as a plain name, each of which is a fault: what the page asks must be plain to see.
 */
export function askedIn(text) {
  const bare = uncommented(text);
  const names = [...bare.matchAll(/\binvoke\b[^("'`]*\(\s*"(\w+)"/g)].map((found) => found[1]);
  const uses = [...bare.matchAll(/\binvoke\b/g)].length;
  const taken = [...bare.matchAll(/^import\b[^;]*\binvoke\b[^;]*;/gm)].length;
  return { names, unreadable: uses - taken - names.length };
}

/**
 * What is wrong with how the page reaches the core. `sources` is every source of the page
 * (`src/`), each with its `file` and `text`. One module takes Tauri's one way to ask the core,
 * and no other source reaches for Tauri at all.
 */
export function pageFaults(sources) {
  const said = [];
  const door = "src/core/core.ts";
  if (!sources.some(({ file }) => file === door)) said.push(`${door} is not there`);
  for (const { file, text } of sources) {
    const bare = uncommented(text);
    if (file !== door) {
      if (/@tauri-apps\/|__TAURI/.test(bare)) {
        said.push(`${file} reaches for Tauri itself: the page asks the core through ${door} alone`);
      }
      continue;
    }
    const taken = [...bare.matchAll(/^import\b([^;]*)\bfrom\s*"(@tauri-apps\/[^"]+)";/gm)];
    for (const [, what, from] of taken) {
      if (from !== "@tauri-apps/api/core" || what.replace(/\s+/g, "") !== "{invoke}") {
        said.push(
          `${door} takes ${what.trim()} from ${from}: the page takes \`invoke\`, its one way to ask the core, and nothing else of Tauri`,
        );
      }
    }
    if (taken.length === 0) said.push(`${door} does not take \`invoke\` from Tauri`);
    if (/__TAURI/.test(bare)) said.push(`${door} reaches under Tauri's own way to ask the core`);
    const { unreadable } = askedIn(text);
    if (unreadable !== 0) {
      said.push(`${door} asks the core ${unreadable} time(s) in a way this check cannot read`);
    }
  }
  return said;
}

/** The one source of the app that starts other programs. */
export const STARTER = "src-tauri/core/src/programs.rs";

/**
 * What is wrong with how the app starts other programs. `sources` is every Rust source of
 * the app, its core and the bridge of the tests, each with its `file` and `text`. A program
 * is started through the functions of `STARTER` alone, in the tests as elsewhere: nowhere
 * else is `spawn`, `output` or `status` asked of a command.
 */
export function startedFaults(sources) {
  const said = [];
  const starter = sources.find(({ file }) => file === STARTER);
  if (starter === undefined) return [`${STARTER} is not there`];
  // Lines that are comments say what they like.
  const code = (text) =>
    text
      .split("\n")
      .map((line) => (/^\s*\/\//.test(line) ? "" : line))
      .join("\n");
  if (!/static ONE_AT_A_TIME: Mutex<\(\)>/.test(code(starter.text))) {
    said.push(`${STARTER} does not start programs one at a time`);
  }
  for (const { file, text } of sources) {
    if (file === STARTER) continue;
    const lines = code(text).split("\n");
    lines.forEach((line, at) => {
      const how = /\.\s*(spawn|output|status)\(\s*\)/.exec(line)?.[1];
      // The word may stand on a line of its own, under the command it is asked of.
      if (how !== undefined) {
        said.push(
          `${file}, line ${at + 1}, starts a program by \`${how}()\`: every program is started through ${STARTER}, one at a time`,
        );
      }
    });
  }
  return said;
}

/** A value of a small TOML file, by the line that sets it. */
const tomlValue = (text, name) => new RegExp(`^${name}\\s*=\\s*"([^"]*)"`, "m").exec(text)?.[1];

/** Every source of the page under a folder, each with its path from the root and its text. */
function sourcesIn(root, folder, kind = /\.(ts|js|svelte)$/) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const at = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(at);
      else if (kind.test(entry.name)) {
        found.push({ file: at, text: fs.readFileSync(path.join(root, at), "utf8") });
      }
    }
  };
  walk(folder);
  return found.sort((a, b) => a.file.localeCompare(b.file));
}

/**
 * The crates of the workspace for one kind of Mac. `whole` takes every package of the
 * workspace; without it the tools of the tests are left out, which are in no app.
 */
function tree(root, target, edges, whole) {
  const ran = spawnSync(
    "cargo",
    [
      "tree",
      "--color",
      "never",
      "--manifest-path",
      path.join(root, "src-tauri/Cargo.toml"),
      "--workspace",
      ...(whole ? [] : TESTS_ONLY.flatMap((name) => ["--exclude", name])),
      "--locked",
      "--target",
      target,
      "--edges",
      edges,
      "--prefix",
      "none",
      "--format",
      "{p}|{l}",
    ],
    { cwd: path.join(root, "src-tauri"), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (ran.status !== 0) {
    throw new Error(`cargo tree for ${target} failed: ${ran.stderr || ran.error?.message}`);
  }
  return crates(ran.stdout);
}

function main() {
  const root = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const text = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const json = (file) => JSON.parse(text(file));
  const said = [];

  const counts = [];
  for (const target of TARGETS) {
    // What is linked: the crates the app depends on to run, the macros and the tools of the
    // build left out, and the tools of the tests. What is built: all of them, with the
    // tests' own.
    const linked = tree(root, target, "normal,no-proc-macro", false);
    const built = tree(root, target, "normal,build,dev", true);
    said.push(...crateFaults(target, linked, built));
    counts.push({
      linked: linked.length,
      tools: built.length - linked.length,
      toolOnly: built.filter((crate) => crate.licence === TOOL_ONLY).length,
    });
  }

  const dir = path.join(root, "src-tauri/capabilities");
  const capabilities = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({
      file: `capabilities/${file}`,
      capability: JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")),
    }));
  const listed = listedIn(text("src-tauri/commands.in"));
  said.push(
    ...commandFaults({
      listed,
      capabilities,
      answered: answeredIn(text("src-tauri/src/lib.rs")),
      defined: definedIn(text("src-tauri/src/commands.rs")),
      asked: askedIn(text("src/core/core.ts")).names,
    }),
  );
  said.push(...pageFaults(sourcesIn(root, "src")));
  said.push(
    ...startedFaults(
      ["src-tauri/src", "src-tauri/core/src", "src-tauri/bridge/src"].flatMap((folder) =>
        sourcesIn(root, folder, /\.rs$/),
      ),
    ),
  );
  const standIn = text("tests/browser/core.ts");
  said.push(
    ...bridgeFaults({
      listed,
      bridge: namesIn(text("src-tauri/bridge/src/main.rs"), "COMMANDS"),
      standIn: namesIn(standIn, "FILES"),
      making: {
        bridge: namesIn(text("src-tauri/bridge/src/main.rs"), "STARTING"),
        standIn: namesIn(standIn, "STARTING"),
      },
      headers: {
        core: headerIn(text("src-tauri/core/src/files.rs")),
        page: headerIn(text("src/core/core.ts")),
        standIn: headerReadIn(standIn, headerIn(text("src-tauri/core/src/files.rs"))),
      },
    }),
  );
  const headersOf = (file) => ({
    engine: constIn(text(file), "ENGINE_HEADER"),
    piece: constIn(text(file), "PIECE_HEADER"),
  });
  said.push(
    ...engineFaults({
      listed,
      bridge: namesIn(text("src-tauri/bridge/src/main.rs"), "ENGINE"),
      standIn: namesIn(standIn, "ENGINE"),
      headers: {
        core: headersOf("src-tauri/core/src/engine.rs"),
        page: headersOf("src/core/core.ts"),
        standInReads: headersReadIn(standIn),
      },
    }),
  );
  const wordsOf = (files) =>
    Object.fromEntries(
      Object.keys(KEPT_WORDS).map((name) => [
        name,
        files.map((file) => constIn(text(file), name)).find((value) => value !== null) ?? null,
      ]),
    );
  said.push(
    ...keptFaults({
      core: wordsOf(["src-tauri/core/src/files.rs", "src-tauri/core/src/words.rs"]),
      page: wordsOf(["src/core/kept.ts"]),
      standInReads: headersReadIn(standIn),
    }),
  );
  said.push(...reachFaults(json("src-tauri/tauri.conf.json")));

  const plist = path.join(root, "src-tauri/Info.plist");
  said.push(...languageFaults(fs.existsSync(plist) ? fs.readFileSync(plist, "utf8") : null));

  const cargo = text("src-tauri/Cargo.toml");
  const manifest = json("package.json");
  said.push(
    ...versionFaults({
      page: manifest.version,
      core: tomlValue(cargo, "version"),
      tauri: /^tauri\s*=\s*\{\s*version\s*=\s*"=?([^"]+)"/m.exec(cargo)?.[1],
      tauriPage: manifest.dependencies?.["@tauri-apps/api"],
      compiler: tomlValue(text("rust-toolchain.toml"), "channel"),
      engineCompiler: tomlValue(text("lite/worker/rust-toolchain.toml"), "channel"),
    }),
  );

  if (said.length > 0) {
    console.error(`the check of the core: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    process.exit(1);
  }
  const [arm, intel] = counts;
  const linked =
    arm.linked === intel.linked
      ? `${arm.linked} crates linked on each kind of Mac`
      : `${arm.linked} crates linked on a Mac with Apple's chip and ${intel.linked} on one with Intel's`;
  console.log(
    `the check of the core: ${linked}, each under a permissive licence, and none that speaks to a network; ${arm.tools} more are tools of the build, ${arm.toolOnly} of them under the ${TOOL_ONLY} and not linked; the page may ask the core for ${listed.length} commands (${listed.join(", ")}) and nothing else; the bridge of the tests answers the ${fileCommands(listed).length} of them that act on a project's files and the ${MAKING.length} by which a project is made or a zip opened as one, as the app does, and keeps a window's engine programs by the ${engineCommands(listed).length} commands on them, and is in no app; what a text was typed over is named alike by the core, the page and the tests; the page loads nothing but the app itself; every other program is started in one place, one at a time; the versions agree, the compiler is the engine's, and the app's language is named as British English`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
