// The check of the app's core (`check-core.mjs`): what is linked and under what licence, what
// the page may ask of the core, what it may load, and whether the versions agree. Each thing
// the core could get wrong is told as what it is.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  answeredIn,
  askedIn,
  bridgeFaults,
  engineCommands,
  engineFaults,
  commandFaults,
  constIn,
  crateFaults,
  crates,
  definedIn,
  fileCommands,
  grantOf,
  headerIn,
  headerReadIn,
  headersReadIn,
  KEPT_WORDS,
  keptFaults,
  languageFaults,
  listedIn,
  MAKING,
  minor,
  namesIn,
  pageFaults,
  startedFaults,
  STARTER,
  reachFaults,
  versionFaults,
} from "./check-core.mjs";

const ARM = "aarch64-apple-darwin";

test("the crates of a listing are read each once, with version and licence", () => {
  const listing = [
    "zemp-desktop v0.1.0-dev (/Users/reader/dev/zemp-desktop/src-tauri)|Apache-2.0",
    "serde v1.0.230|MIT OR Apache-2.0",
    "serde_derive v1.0.230 (proc-macro)|MIT OR Apache-2.0",
    "serde v1.0.230|MIT OR Apache-2.0 (*)",
    "option-ext v0.2.0 (/Users/reader/dev/zemp-desktop/src-tauri/stand-ins/option-ext)|Apache-2.0",
    "unicode-ident v1.0.24|(MIT OR Apache-2.0) AND Unicode-3.0",
    "nameless v0.1.0|",
    "",
    "[build-dependencies]",
  ].join("\n");
  assert.deepEqual(crates(listing), [
    { name: "nameless", version: "0.1.0", licence: "" },
    { name: "option-ext", version: "0.2.0", licence: "Apache-2.0" },
    { name: "serde", version: "1.0.230", licence: "MIT OR Apache-2.0" },
    { name: "serde_derive", version: "1.0.230", licence: "MIT OR Apache-2.0" },
    { name: "unicode-ident", version: "1.0.24", licence: "(MIT OR Apache-2.0) AND Unicode-3.0" },
    { name: "zemp-desktop", version: "0.1.0-dev", licence: "Apache-2.0" },
  ]);
});

const crate = (name, licence, version = "1.0.0") => ({ name, version, licence });
const linked = [crate("tauri", "Apache-2.0 OR MIT"), crate("serde", "MIT OR Apache-2.0")];
const tools = [crate("cssparser", "MPL-2.0"), crate("syn", "MIT OR Apache-2.0")];

test("crates linked under permissive licences, with tools of the build beside them, pass", () => {
  assert.deepEqual(crateFaults(ARM, linked, [...linked, ...tools]), []);
});

test("a crate linked under a licence that is not permissive is refused", () => {
  // The Mozilla Public License is accepted for a tool of the build, and never linked.
  for (const licence of ["MPL-2.0", "GPL-3.0-only", "LGPL-2.1", "CC0-1.0", ""]) {
    const with_it = [...linked, crate("option-ext", licence, "0.2.0")];
    assert.deepEqual(crateFaults(ARM, with_it, [...with_it, ...tools]), [
      `option-ext 0.2.0 is linked into the app for ${ARM} under ${licence || "no licence named"}, which is not permissive`,
    ]);
  }
});

test("a tool of the build under a licence that is neither permissive nor the MPL is refused", () => {
  const built = [...linked, ...tools, crate("copyleft-macro", "GPL-3.0-only", "0.3.1")];
  assert.deepEqual(crateFaults(ARM, linked, built), [
    `copyleft-macro 0.3.1, a tool of the build for ${ARM}, is under GPL-3.0-only, which is neither permissive nor the MPL-2.0`,
  ]);
  // An offer of the MPL beside something else is not the MPL alone.
  const offered = [...linked, crate("odd", "MPL-2.0 AND GPL-3.0-only")];
  assert.equal(crateFaults(ARM, linked, offered).length, 1);
});

test("a crate that speaks to a network is refused, whatever its licence", () => {
  for (const name of ["reqwest", "hyper", "rustls", "tauri-plugin-updater", "tungstenite"]) {
    const with_it = [...linked, crate(name, "MIT OR Apache-2.0", "0.9.0")];
    assert.deepEqual(crateFaults(ARM, with_it, with_it), [
      `${name} 0.9.0 is linked into the app for ${ARM}, and it speaks to a network`,
    ]);
  }
  // As a tool of the build alone it is not in the app.
  assert.deepEqual(crateFaults(ARM, linked, [...linked, crate("reqwest", "MIT")]), []);
});

test("a tool of the tests linked into the app is refused", () => {
  const bridge = crate("zemp-desktop-bridge", "Apache-2.0", "0.1.0-dev");
  // Built beside the app, as a tool of the tests, it is as it should be.
  assert.deepEqual(crateFaults(ARM, linked, [...linked, ...tools, bridge]), []);
  assert.deepEqual(crateFaults(ARM, [...linked, bridge], [...linked, ...tools, bridge]), [
    `zemp-desktop-bridge 0.1.0-dev is linked into the app for ${ARM}, and it is a tool of the tests`,
  ]);
});

test("a listing in which nothing is linked says nothing, and is refused", () => {
  assert.deepEqual(crateFaults(ARM, [], []), [
    `no crate was found linked for ${ARM}: the check says nothing`,
  ]);
});

const COMMANDS = ["this_window", "recent_projects", "open_folder"];
const capability = (over = {}) => ({
  file: "capabilities/windows.json",
  capability: {
    identifier: "windows",
    windows: ["start", "project-*"],
    permissions: COMMANDS.map(grantOf),
    ...over,
  },
});
const commands = (over = {}) => ({
  listed: COMMANDS,
  capabilities: [capability()],
  answered: COMMANDS,
  defined: COMMANDS,
  asked: COMMANDS,
  ...over,
});

test("a core that answers what is listed, to windows granted exactly that, passes", () => {
  assert.deepEqual(commandFaults(commands()), []);
  assert.equal(grantOf("recent_projects"), "allow-recent-projects");
  // In whatever order each is written.
  assert.deepEqual(commandFaults(commands({ asked: [...COMMANDS].reverse() })), []);
});

test("a command that is not listed, or a listed one that is missing, is told where", () => {
  assert.deepEqual(commandFaults(commands({ asked: [...COMMANDS, "read_file"] })), [
    "the page asks for read_file, which commands.in does not list",
  ]);
  assert.deepEqual(commandFaults(commands({ answered: COMMANDS.slice(1) })), [
    "the core answers not this_window, which commands.in lists",
  ]);
  assert.deepEqual(commandFaults(commands({ defined: [...COMMANDS, "delete_folder"] })), [
    "the core defines delete_folder, which commands.in does not list",
  ]);
  assert.deepEqual(commandFaults(commands({ listed: [...COMMANDS, "this_window"] })), [
    "commands.in lists a command twice",
  ]);
  assert.deepEqual(
    commandFaults({ listed: [], capabilities: [], answered: [], defined: [], asked: [] }),
    ["commands.in lists no command: the check says nothing"],
  );
});

test("a window granted more than the app's own commands is refused", () => {
  const granting = (permissions) =>
    commandFaults(commands({ capabilities: [capability({ permissions })] }));
  assert.deepEqual(granting([...COMMANDS.map(grantOf), "core:default"]), [
    'capabilities/windows.json grants "core:default", which is not a command of the app\'s own',
  ]);
  assert.deepEqual(granting([...COMMANDS.map(grantOf), "core:event:allow-listen"]), [
    'capabilities/windows.json grants "core:event:allow-listen", which is not a command of the app\'s own',
  ]);
  assert.deepEqual(granting([...COMMANDS.map(grantOf), "fs:allow-read-text-file"]), [
    'capabilities/windows.json grants "fs:allow-read-text-file", which is not a command of the app\'s own',
  ]);
  assert.deepEqual(
    granting([...COMMANDS.map(grantOf), { identifier: "fs:scope", allow: ["**"] }]),
    [
      'capabilities/windows.json grants {"identifier":"fs:scope","allow":["**"]}, which is not a command of the app\'s own',
    ],
  );
  assert.deepEqual(granting([...COMMANDS.map(grantOf), "allow-delete-folder"]), [
    "a capability grants allow-delete-folder, which is no command of commands.in",
  ]);
  assert.deepEqual(granting(COMMANDS.slice(1).map(grantOf)), [
    "no capability grants allow-this-window",
  ]);
});

test("a grant to anything but the app's own windows is refused", () => {
  const to = (over) => commandFaults(commands({ capabilities: [capability(over)] }));
  assert.deepEqual(to({ windows: ["start", "project-*", "*"] }), [
    "capabilities/windows.json grants to the window *, which is not one of the app's",
  ]);
  assert.deepEqual(to({ windows: [] }), ["capabilities/windows.json names no window"]);
  assert.deepEqual(to({ remote: { urls: ["https://example.org"] } }), [
    "capabilities/windows.json grants to remote: only the app's own windows are granted anything",
  ]);
  assert.deepEqual(to({ webviews: ["other"] }), [
    "capabilities/windows.json grants to webviews: only the app's own windows are granted anything",
  ]);
  // A second file is held to the same.
  const second = {
    file: "capabilities/more.json",
    capability: { windows: ["start"], permissions: ["core:default"] },
  };
  assert.deepEqual(commandFaults(commands({ capabilities: [capability(), second] })), [
    'capabilities/more.json grants "core:default", which is not a command of the app\'s own',
  ]);
});

const RULE =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src ipc: http://ipc.localhost";
const config = (security = {}, rest = {}) => ({
  build: { frontendDist: "../dist", beforeBuildCommand: "npm run build" },
  app: {
    windows: [],
    security: { csp: RULE, dangerousDisableAssetCspModification: ["style-src"], ...security },
  },
  ...rest,
});

test("a page that loads nothing but the app itself passes", () => {
  assert.deepEqual(reachFaults(config()), []);
  assert.deepEqual(reachFaults(config({ dangerousDisableAssetCspModification: undefined })), []);
});

test("a rule that lets the page reach a place outside the app is refused", () => {
  const ruled = (csp) => reachFaults(config({ csp }));
  assert.deepEqual(ruled(RULE.replace("ipc: http://ipc.localhost", "ipc: https://example.org")), [
    "the page's rule lets connect-src reach https://example.org",
  ]);
  assert.deepEqual(
    ruled(RULE.replace("font-src 'self'", "font-src 'self' https://fonts.gstatic.com")),
    ["the page's rule lets font-src reach https://fonts.gstatic.com"],
  );
  assert.deepEqual(ruled(RULE.replace("img-src 'self' data: blob:", "img-src *")), [
    "the page's rule lets img-src reach *",
  ]);
  assert.deepEqual(ruled(RULE.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'")), [
    "the page's rule lets it run a script that is not the app's own (script-src)",
    "the page's rule lets script-src reach 'unsafe-eval'",
  ]);
  assert.deepEqual(ruled(RULE.replace("default-src 'self'", "default-src 'self' https:")), [
    "the page's rule does not begin from the app itself alone (default-src 'self')",
    "the page's rule lets default-src reach https:",
  ]);
  assert.deepEqual(ruled(`${RULE}; frame-src https://example.org`), [
    "the page's rule has a part this check does not know: frame-src",
  ]);
  assert.deepEqual(ruled(RULE.replace("script-src 'self'; ", "")), [
    "the page's rule lets it run a script that is not the app's own (script-src)",
  ]);
  assert.deepEqual(ruled(undefined), ["the page has no rule on what it may load"]);
  assert.deepEqual(ruled(""), ["the page has no rule on what it may load"]);
  assert.deepEqual(reachFaults({}), ["the page has no rule on what it may load"]);
});

test("a configuration that opens the app to more than its page is refused", () => {
  assert.deepEqual(reachFaults(config({ dangerousDisableAssetCspModification: true })), [
    "the page's rule is kept from Tauri's hand for more than its styles",
  ]);
  assert.deepEqual(
    reachFaults(config({ dangerousDisableAssetCspModification: ["style-src", "script-src"] })),
    ["the page's rule is kept from Tauri's hand for more than its styles"],
  );
  assert.deepEqual(reachFaults(config({ assetProtocol: { enable: true, scope: ["**"] } })), [
    "the page may read files of the computer by address (assetProtocol)",
  ]);
  assert.deepEqual(reachFaults(config({ capabilities: ["windows"] })), [
    "the capabilities are named in the configuration, not read from capabilities/",
  ]);
  const globally = config();
  globally.app.withGlobalTauri = true;
  assert.deepEqual(reachFaults(globally), [
    "the page is handed all of Tauri by name (withGlobalTauri)",
  ]);
  const served = config();
  served.build.devUrl = "http://localhost:5173";
  assert.deepEqual(reachFaults(served), [
    "the app is set to be served its page from an address (devUrl)",
  ]);
  assert.deepEqual(reachFaults(config({}, { plugins: { updater: { endpoints: [] } } })), [
    "the app is set to update itself",
  ]);
  assert.deepEqual(reachFaults(config({}, { bundle: { createUpdaterArtifacts: true } })), [
    "the app is set to update itself",
  ]);
});

const versions = (over = {}) => ({
  page: "0.1.0-dev",
  core: "0.1.0-dev",
  tauri: "2.13.1",
  tauriPage: "2.13.0",
  compiler: "1.99.1",
  engineCompiler: "1.99.1",
  ...over,
});

test("versions that agree, and the engine's compiler, pass", () => {
  assert.deepEqual(versionFaults(versions()), []);
  assert.equal(minor("=2.13.1"), "2.13");
  assert.equal(minor("2.13.0"), "2.13");
  assert.equal(minor("latest"), null);
});

test("versions that disagree are told as what they are", () => {
  assert.deepEqual(versionFaults(versions({ core: "0.1.0" })), [
    "the app is 0.1.0-dev in package.json and 0.1.0 in the Cargo workspace",
  ]);
  assert.deepEqual(versionFaults(versions({ tauriPage: "2.12.4" })), [
    "Tauri is 2.13.1 in the core and 2.12.4 in the page: the two halves must be of one minor version",
  ]);
  assert.deepEqual(versionFaults(versions({ tauri: undefined })), [
    "Tauri is undefined in the core and 2.13.0 in the page: the two halves must be of one minor version",
  ]);
  assert.deepEqual(versionFaults(versions({ compiler: "1.100.0" })), [
    "the compiler is 1.100.0 here and 1.99.1 for the engine in Zemp Lite",
  ]);
  assert.deepEqual(versionFaults(versions({ page: undefined, core: undefined })), [
    "the app is undefined in package.json and undefined in the Cargo workspace",
  ]);
});

test("the commands are read from each place they are written", () => {
  assert.deepEqual(
    listedIn(
      '// The commands, such as "not_this_one" in a comment.\n&[\n    "this_window",\n    "open_folder",\n]\n',
    ),
    ["this_window", "open_folder"],
  );
  assert.deepEqual(
    answeredIn(
      "builder.invoke_handler(tauri::generate_handler![\n  commands::this_window,\n  commands::open_folder,\n])",
    ),
    ["this_window", "open_folder"],
  );
  assert.deepEqual(answeredIn("no handler here"), []);
  assert.deepEqual(
    definedIn(
      "#[tauri::command]\npub async fn this_window() {}\n\nfn helper() {}\n\n#[tauri::command]\npub fn open_folder() {}\n",
    ),
    ["this_window", "open_folder"],
  );
  assert.deepEqual(
    askedIn(
      'import { invoke } from "@tauri-apps/api/core";\n// The page may invoke("not_this_one") in a comment.\nthisWindow: () => invoke<ThisWindow>("this_window"),\nopen: (folder) => invoke<Opening>("open_project", { folder }),\nplain: () => invoke("check_drawn"),\n nested: () => invoke<Map<string, number[]>>(\n  "recent_projects",\n),',
    ),
    { names: ["this_window", "open_project", "check_drawn", "recent_projects"], unreadable: 0 },
  );
  // A name that is worked out, or handed on, cannot be read: each such use is counted.
  assert.deepEqual(
    askedIn('const ask = invoke;\nconst a = (name) => invoke(name);\ninvoke("this_window");'),
    {
      names: ["this_window"],
      unreadable: 2,
    },
  );
});

const LISTED = [
  "this_window",
  "choose_place",
  "new_project",
  "choose_zip",
  "zip_begin",
  "zip_file",
  "zip_folder",
  "zip_finish",
  "files_list",
  "files_read",
  "files_write",
];
const FILES = ["files_list", "files_read", "files_write"];
const bridged = (over = {}) => ({
  listed: LISTED,
  bridge: FILES,
  standIn: FILES,
  making: { bridge: MAKING, standIn: MAKING },
  headers: { core: "zemp-path", page: "zemp-path", standIn: "zemp-path" },
  ...over,
});

test("a bridge and a stand-in that carry the commands on files, as the app does, pass", () => {
  assert.deepEqual(fileCommands(LISTED), FILES);
  assert.deepEqual(bridgeFaults(bridged()), []);
  assert.deepEqual(bridgeFaults(bridged({ bridge: [...FILES].reverse() })), []);
});

test("a bridge or a stand-in that carries more or fewer commands is told so", () => {
  assert.deepEqual(bridgeFaults(bridged({ bridge: FILES.slice(1) })), [
    "the bridge of the tests answers not files_list, which the core answers",
  ]);
  assert.deepEqual(bridgeFaults(bridged({ bridge: [...FILES, "open_folder"] })), [
    "the bridge of the tests answers open_folder, which is no command on files of commands.in",
  ]);
  assert.deepEqual(bridgeFaults(bridged({ standIn: [...FILES, "files_move"] })), [
    "the stand-in of the browser tests carries to the bridge files_move, which is no command on files of commands.in",
  ]);
  assert.deepEqual(bridgeFaults(bridged({ standIn: FILES.slice(0, 2) })), [
    "the stand-in of the browser tests carries to the bridge not files_write, which the core answers",
  ]);
  assert.deepEqual(bridgeFaults(bridged({ bridge: null })), [
    "the commands the bridge of the tests answers could not be read",
  ]);
  assert.deepEqual(
    bridgeFaults(bridged({ listed: ["this_window", ...MAKING], bridge: [], standIn: [] })),
    ["commands.in lists no command on files"],
  );
});

test("a bridge or a stand-in that makes a project by other commands than the app is told so", () => {
  assert.deepEqual(MAKING, [
    "choose_place",
    "new_project",
    "choose_zip",
    "zip_begin",
    "zip_file",
    "zip_folder",
    "zip_finish",
  ]);
  const making = (over) => ({ making: { bridge: MAKING, standIn: MAKING, ...over } });
  assert.deepEqual(bridgeFaults(bridged(making({ bridge: [...MAKING].reverse() }))), []);
  assert.deepEqual(bridgeFaults(bridged(making({ bridge: MAKING.slice(1) }))), [
    "the bridge of the tests makes a project by not choose_place, which the core answers",
  ]);
  assert.deepEqual(bridgeFaults(bridged(making({ bridge: [...MAKING, "open_folder"] }))), [
    "the bridge of the tests makes a project by open_folder, which is no command by which a project is made",
  ]);
  assert.deepEqual(
    bridgeFaults(bridged(making({ standIn: MAKING.filter((name) => name !== "new_project") }))),
    [
      "the stand-in of the browser tests makes a project by not new_project, which the core answers",
    ],
  );
  assert.deepEqual(bridgeFaults(bridged(making({ standIn: null }))), [
    "the commands the stand-in of the browser tests makes a project by could not be read",
  ]);
  // The commands themselves are the app's: the list of the core's commands names them.
  assert.deepEqual(
    bridgeFaults(bridged({ listed: LISTED.filter((name) => name !== "new_project") })),
    ["commands.in does not list new_project, by which a project is made"],
  );
});

test("a file's path that travels under another name in the page or the stand-in is told so", () => {
  const headers = (over) => ({
    core: "zemp-path",
    page: "zemp-path",
    standIn: "zemp-path",
    ...over,
  });
  assert.deepEqual(bridgeFaults(bridged({ headers: headers({ page: "x-path" }) })), [
    "the path of a file to be written travels under zemp-path in the core and x-path in the page",
  ]);
  assert.deepEqual(bridgeFaults(bridged({ headers: headers({ standIn: null }) })), [
    "the path of a file to be written travels under zemp-path in the core and nothing in the stand-in of the browser tests",
  ]);
  assert.deepEqual(bridgeFaults(bridged({ headers: headers({ core: null }) })), [
    "the core does not name the header a file's path travels under",
  ]);
});

const ENGINE = ["engine_start", "engine_send", "engine_take", "engine_end"];
const engined = (over = {}) => ({
  listed: [...LISTED, ...ENGINE],
  bridge: ENGINE,
  standIn: ENGINE,
  headers: {
    core: { engine: "zemp-engine", piece: "zemp-piece" },
    page: { engine: "zemp-engine", piece: "zemp-piece" },
    standInReads: ["zemp-engine", "zemp-piece", "zemp-path"],
  },
  ...over,
});

test("a bridge and a stand-in that carry the commands on the engine programs, as the app does, pass", () => {
  assert.deepEqual(engineCommands([...LISTED, ...ENGINE]), ENGINE);
  assert.deepEqual(engineFaults(engined()), []);
  assert.deepEqual(engineFaults(engined({ bridge: [...ENGINE].reverse() })), []);
});

test("a bridge or a stand-in that carries other commands on the engine programs is told so", () => {
  assert.deepEqual(engineFaults(engined({ bridge: ENGINE.slice(1) })), [
    "the bridge of the tests answers not engine_start, which the core answers",
  ]);
  assert.deepEqual(engineFaults(engined({ standIn: [...ENGINE, "engine_kill"] })), [
    "the stand-in of the browser tests carries to the bridge engine_kill, which is no command on the engine programs of commands.in",
  ]);
  assert.deepEqual(engineFaults(engined({ standIn: null })), [
    "the commands on the engine programs the stand-in of the browser tests carries to the bridge could not be read",
  ]);
  assert.deepEqual(engineFaults(engined({ listed: LISTED, bridge: [], standIn: [] })), [
    "commands.in lists no command on the engine programs",
  ]);
});

test("a number that travels under another name beside the bytes for an engine program is told so", () => {
  const headers = (over) => ({ headers: { ...engined().headers, ...over } });
  assert.deepEqual(
    engineFaults(engined(headers({ page: { engine: "x-engine", piece: "zemp-piece" } }))),
    [
      "the number of an engine program travels under zemp-engine in the core and x-engine in the page",
    ],
  );
  assert.deepEqual(
    engineFaults(engined(headers({ page: { engine: "zemp-engine", piece: null } }))),
    [
      "the number of a piece for an engine program travels under zemp-piece in the core and nothing in the page",
    ],
  );
  assert.deepEqual(engineFaults(engined(headers({ standInReads: ["zemp-engine", "zemp-path"] }))), [
    "the stand-in of the browser tests does not read the number of a piece for an engine program (zemp-piece)",
  ]);
  assert.deepEqual(
    engineFaults(engined(headers({ core: { engine: null, piece: "zemp-piece" } }))),
    ["the core does not name the header the number of an engine program travels under"],
  );
});

test("the bridge's commands and the header are read from where they are written", () => {
  assert.deepEqual(
    namesIn(
      '/// The commands.\nconst COMMANDS: [&str; 2] = [\n    "files_list",\n    "files_read",\n];\nconst OTHER: [&str; 1] = ["not_this"];\n',
      "COMMANDS",
    ),
    ["files_list", "files_read"],
  );
  assert.deepEqual(
    namesIn('    const FILES = [\n      "files_list",\n      "files_kind",\n    ];\n', "FILES"),
    ["files_list", "files_kind"],
  );
  assert.equal(namesIn("no list here", "FILES"), null);
  assert.equal(headerIn('pub const PATH_HEADER: &str = "zemp-path";'), "zemp-path");
  assert.equal(headerIn('export const PATH_HEADER = "zemp-path";'), "zemp-path");
  assert.equal(headerIn("no header here"), null);
  // A use of the name is not its definition.
  assert.equal(headerIn('.get(files::PATH_HEADER)\nlet other = "x";'), null);
  assert.equal(headerReadIn('const sent = options?.headers?.["zemp-path"];'), "zemp-path");
  assert.equal(headerReadIn("no header read"), null);
  // Among several names read, the core's own is the one held; without it, the first is told.
  const several = 'a = options?.headers?.["zemp-engine"]; b = options?.headers?.["zemp-path"];';
  assert.equal(headerReadIn(several, "zemp-path"), "zemp-path");
  assert.equal(headerReadIn(several, "x-path"), "zemp-engine");
  assert.equal(headerReadIn(several), "zemp-engine");
});

const WORDS = {
  OVER_HEADER: "zemp-over",
  OVER_NOTHING: "nothing",
  CHANGED_OUTSIDE: "changed-outside",
  REMOVED_OUTSIDE: "removed-outside",
};
const keptAs = (over = {}) => ({
  core: { ...WORDS },
  page: { ...WORDS },
  standInReads: ["zemp-path", "zemp-over"],
  ...over,
});

test("what a text was typed over, named alike by the core, the page and the stand-in, passes", () => {
  assert.deepEqual(Object.keys(KEPT_WORDS), Object.keys(WORDS));
  assert.deepEqual(keptFaults(keptAs()), []);
});

test("a word for what a text was typed over that the page has otherwise is told so", () => {
  assert.deepEqual(keptFaults(keptAs({ page: { ...WORDS, OVER_HEADER: "x-over" } })), [
    "the name under which what a text was typed over travels is zemp-over in the core and x-over in the page",
  ]);
  assert.deepEqual(keptFaults(keptAs({ page: { ...WORDS, OVER_NOTHING: "none" } })), [
    "the word for a text typed where no file was is nothing in the core and none in the page",
  ]);
  // The page would take the core's finding for any other refusal, and ask its reader nothing.
  assert.deepEqual(keptFaults(keptAs({ page: { ...WORDS, CHANGED_OUTSIDE: "changed" } })), [
    "the kind of refusal of a file changed by another program is changed-outside in the core and changed in the page",
  ]);
  assert.deepEqual(keptFaults(keptAs({ page: { ...WORDS, REMOVED_OUTSIDE: null } })), [
    "the kind of refusal of a file taken away by another program is removed-outside in the core and not set in the page",
  ]);
  assert.deepEqual(keptFaults(keptAs({ core: { ...WORDS, CHANGED_OUTSIDE: null } })), [
    "the core does not set CHANGED_OUTSIDE, the kind of refusal of a file changed by another program",
  ]);
});

test("a stand-in that does not carry what a text was typed over is told so", () => {
  assert.deepEqual(keptFaults(keptAs({ standInReads: ["zemp-path"] })), [
    "the stand-in of the browser tests does not carry what a text was typed over (zemp-over) to the bridge",
  ]);
  // Where the core names no header there is nothing to hold the stand-in to, and that is said.
  assert.deepEqual(
    keptFaults(keptAs({ core: { ...WORDS, OVER_HEADER: null }, standInReads: [] })),
    ["the core does not set OVER_HEADER, the name under which what a text was typed over travels"],
  );
});

test("a constant and the headers a stand-in reads are read from where they are written", () => {
  assert.equal(constIn('pub const OVER_HEADER: &str = "zemp-over";', "OVER_HEADER"), "zemp-over");
  assert.equal(constIn('export const OVER_HEADER = "zemp-over";', "OVER_HEADER"), "zemp-over");
  assert.equal(
    constIn('pub const CHANGED_OUTSIDE: &str = "changed-outside";', "CHANGED_OUTSIDE"),
    "changed-outside",
  );
  // One name is not taken for another that begins with it, and a use is no definition.
  assert.equal(constIn('const OVER_HEADER_OLD = "x";', "OVER_HEADER"), null);
  assert.equal(constIn('.get(files::OVER_HEADER)\nlet other = "x";', "OVER_HEADER"), null);
  assert.equal(constIn("nothing here", "OVER_NOTHING"), null);
  assert.deepEqual(
    headersReadIn(
      'const sent = options?.headers?.["zemp-path"];\nover = options?.headers?.["zemp-over"];',
    ),
    ["zemp-path", "zemp-over"],
  );
  assert.deepEqual(headersReadIn("no header read"), []);
});

const starter = {
  file: STARTER,
  text: "static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());\npub fn start(command: &mut Command) -> io::Result<Child> {\n    let _one = ONE_AT_A_TIME.lock();\n    command.spawn()\n}\n",
};

test("programs started through the one place for it, one at a time, pass", () => {
  assert.deepEqual(
    startedFaults([
      starter,
      {
        file: "src-tauri/core/src/engine.rs",
        // A thread is no program; a comment may speak of `.spawn()`; a status is read.
        text: "let child = programs::start(&mut command)?;\n// not by `.spawn()`\nthread::Builder::new().spawn(move || mind())?;\nif said.status.success() {}\nlet o = lock(&program.output);\n",
      },
    ]),
    [],
  );
});

test("a program started anywhere else, or not one at a time, is refused", () => {
  assert.deepEqual(
    startedFaults([
      starter,
      {
        file: "src-tauri/src/checking.rs",
        text: 'let killed = std::process::Command::new("/bin/kill")\n    .args(["-KILL"])\n    .status()\n    .unwrap();\n',
      },
      {
        file: "src-tauri/core/src/engine.rs",
        text: "let mut child = command.spawn()?;\nlet said = Command::new(program).output( )?;\n",
      },
    ]),
    [
      `src-tauri/src/checking.rs, line 3, starts a program by \`status()\`: every program is started through ${STARTER}, one at a time`,
      `src-tauri/core/src/engine.rs, line 1, starts a program by \`spawn()\`: every program is started through ${STARTER}, one at a time`,
      `src-tauri/core/src/engine.rs, line 2, starts a program by \`output()\`: every program is started through ${STARTER}, one at a time`,
    ],
  );
  assert.deepEqual(startedFaults([{ file: STARTER, text: "pub fn start() {}\n" }]), [
    `${STARTER} does not start programs one at a time`,
  ]);
  // The lock named in a comment alone is no lock.
  assert.deepEqual(
    startedFaults([{ file: STARTER, text: "// static ONE_AT_A_TIME: Mutex<()>\n" }]),
    [`${STARTER} does not start programs one at a time`],
  );
  assert.deepEqual(startedFaults([]), [`${STARTER} is not there`]);
});

const door = (text) => ({ file: "src/core/core.ts", text });
const DOOR = door(
  'import { invoke } from "@tauri-apps/api/core";\nexport const core = { thisWindow: () => invoke<ThisWindow>("this_window") };\n',
);

test("a page that asks the core through its one module passes", () => {
  assert.deepEqual(
    pageFaults([
      DOOR,
      {
        file: "src/app/App.svelte",
        text: '<script lang="ts">import { core } from "../core/core";</script>',
      },
      // A comment may speak of Tauri; a source may not reach for it.
      {
        file: "src/app/drawn.ts",
        text: "// What `__TAURI_INTERNALS__` is, the page need not know.\nexport const a = 1;\n",
      },
    ]),
    [],
  );
});

test("a source that reaches for Tauri past that module is refused", () => {
  assert.deepEqual(
    pageFaults([
      DOOR,
      {
        file: "src/start/Start.svelte",
        text: '<script>import { listen } from "@tauri-apps/api/event";</script>',
      },
    ]),
    [
      "src/start/Start.svelte reaches for Tauri itself: the page asks the core through src/core/core.ts alone",
    ],
  );
  assert.deepEqual(
    pageFaults([
      DOOR,
      { file: "src/app/other.ts", text: 'window.__TAURI_INTERNALS__.invoke("read_file");' },
    ]),
    [
      "src/app/other.ts reaches for Tauri itself: the page asks the core through src/core/core.ts alone",
    ],
  );
  assert.deepEqual(pageFaults([{ file: "src/app/other.ts", text: "export {};" }]), [
    "src/core/core.ts is not there",
  ]);
});

test("the one module takes Tauri's way to ask the core, and nothing else of Tauri", () => {
  assert.deepEqual(
    pageFaults([
      door(
        'import { invoke, convertFileSrc } from "@tauri-apps/api/core";\ninvoke("this_window");',
      ),
    ]),
    [
      "src/core/core.ts takes { invoke, convertFileSrc } from @tauri-apps/api/core: the page takes `invoke`, its one way to ask the core, and nothing else of Tauri",
    ],
  );
  assert.deepEqual(
    pageFaults([
      door(
        'import { invoke } from "@tauri-apps/api/core";\nimport { getCurrentWindow } from "@tauri-apps/api/window";\ninvoke("this_window");',
      ),
    ]),
    [
      "src/core/core.ts takes { getCurrentWindow } from @tauri-apps/api/window: the page takes `invoke`, its one way to ask the core, and nothing else of Tauri",
    ],
  );
  assert.deepEqual(pageFaults([door("export const core = {};")]), [
    "src/core/core.ts does not take `invoke` from Tauri",
  ]);
  assert.deepEqual(
    pageFaults([
      door('import { invoke } from "@tauri-apps/api/core";\nconst ask = (name) => invoke(name);'),
    ]),
    ["src/core/core.ts asks the core 1 time(s) in a way this check cannot read"],
  );
  assert.deepEqual(
    pageFaults([
      door(
        'import { invoke } from "@tauri-apps/api/core";\ninvoke("this_window");\nwindow.__TAURI_INTERNALS__.metadata;',
      ),
    ]),
    ["src/core/core.ts reaches under Tauri's own way to ask the core"],
  );
});

const plist = (region, languages) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<!-- A comment may name <key>CFBundleDevelopmentRegion</key> <string>en-US</string>. -->
<plist version="1.0">
<dict>
${region === null ? "" : `  <key>CFBundleDevelopmentRegion</key>\n  <string>${region}</string>`}
${
  languages === null
    ? ""
    : `  <key>CFBundleLocalizations</key>\n  <array>\n${languages.map((language) => `    <string>${language}</string>`).join("\n")}\n  </array>`
}
</dict>
</plist>
`;

test("an app that names its language as British English passes", () => {
  assert.deepEqual(languageFaults(plist("en-GB", ["en-GB"])), []);
});

test("an app that names another language, or none, is told so", () => {
  assert.deepEqual(languageFaults(null), ["src-tauri/Info.plist is not there"]);
  assert.deepEqual(languageFaults(plist("English", ["en-GB"])), [
    "the app's own language is named English, not en-GB (CFBundleDevelopmentRegion)",
  ]);
  assert.deepEqual(languageFaults(plist(null, ["en-GB"])), [
    "the app's own language is named nowhere, not en-GB (CFBundleDevelopmentRegion)",
  ]);
  assert.deepEqual(languageFaults(plist("en-GB", ["en-GB", "en"])), [
    'the languages the app is said to be written in are ["en-GB","en"], not ["en-GB"] (CFBundleLocalizations)',
  ]);
  assert.deepEqual(languageFaults(plist("en-GB", null)), [
    'the languages the app is said to be written in are [], not ["en-GB"] (CFBundleLocalizations)',
  ]);
  assert.equal(languageFaults("").length, 2);
});
