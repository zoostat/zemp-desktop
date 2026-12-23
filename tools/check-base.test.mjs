// The check of the base (`check-base.mjs`), held to what it passes and what it refuses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { asked, engineCommits, faults, lockFaults } from "./check-base.mjs";

const LITE = "6a7aab72f452abe99d917ef1121fcd81c44ca4e0";
const ZEFF = "80a8f9f7dcf79d2ac839c11dce7a7a01ba762a98";

const cargo = (commit) =>
  [
    "[dependencies]",
    `zeff-engine = { git = "https://github.com/zoostat/zeff", rev = "${commit}" }`,
    `zeff-core = { git = "https://github.com/zoostat/zeff", rev = "${commit}" }`,
    'serde_json = "=1.0.154"',
  ].join("\n");

/** A base that is as `base.json` says, with what a test changes of it. */
const facts = (changes = {}) => ({
  base: {
    lite: { commit: LITE, version: "0.4.1-dev" },
    zeff: { commit: ZEFF, version: "0.10.0" },
  },
  recorded: LITE,
  stands: LITE,
  changed: [],
  liteManifest: {
    version: "0.4.1-dev",
    devDependencies: { prettier: "3.10.1", eslint: "10.15.0", svelte: "5.57.3" },
    dependencies: { nspell: "2.1.5" },
  },
  ownManifest: { devDependencies: { prettier: "3.10.1", eslint: "10.15.0" } },
  liteNode: "24.22.0",
  ownNode: "24.22.0",
  hostCargo: cargo(ZEFF),
  ...changes,
});

test("a base at its commit, untouched, with the shared tools at Lite's versions, passes", () => {
  assert.deepEqual(faults(facts()), []);
});

test("a base at another commit is refused", () => {
  const other = "1c26c7c7d4b0e0a6f2f0b1a2c3d4e5f60718293a";
  const said = faults(facts({ stands: other }));
  assert.equal(said.length, 1);
  assert.match(said[0], /lite\/ stands at 1c26c7c7/);
});

test("a commit recorded here that base.json does not name is refused", () => {
  const other = "1c26c7c7d4b0e0a6f2f0b1a2c3d4e5f60718293a";
  const said = faults(facts({ recorded: other }));
  assert.equal(said.length, 1);
  assert.match(said[0], /this repository records lite\/ at 1c26c7c7/);
});

test("a base that is not there is refused, and nothing more is asked of it", () => {
  const said = faults(facts({ stands: null, liteManifest: {}, hostCargo: "", liteNode: "" }));
  assert.deepEqual(said, ["lite/ is not there: run `git submodule update --init`"]);
});

test("a changed file in the base is refused, each by its name", () => {
  const said = faults(facts({ changed: [" M src/app/App.svelte", "?? src/added.ts"] }));
  assert.equal(said.length, 2);
  assert.match(said[0], /src\/app\/App\.svelte/);
  assert.match(said[1], /src\/added\.ts/);
});

test("another version of Lite than base.json says is refused", () => {
  const said = faults(
    facts({ liteManifest: { version: "0.4.1", devDependencies: {}, dependencies: {} } }),
  );
  assert.equal(said.length, 1);
  assert.match(said[0], /Zemp Lite is 0\.4\.1 at this commit/);
});

test("a host on another engine than base.json names is refused", () => {
  const said = faults(facts({ hostCargo: cargo("5c273c5ef4ed660164b8d585e7c7687b7e6c47c1") }));
  assert.equal(said.length, 1);
  assert.match(said[0], /Lite's host pins the engine at 5c273c5e/);
});

test("a host that names two commits of the engine is refused", () => {
  const two = `${cargo(ZEFF)}\nzeff-web = { git = "https://github.com/zoostat/zeff", rev = "5c273c5e" }`;
  assert.equal(faults(facts({ hostCargo: two })).length, 1);
});

test("a shared tool at another version than Lite's is refused; one Lite does not have is not asked", () => {
  const said = faults(
    facts({
      ownManifest: { devDependencies: { prettier: "3.10.2", "@tauri-apps/cli": "2.13.1" } },
    }),
  );
  assert.deepEqual(said, ["prettier is 3.10.2 here and 3.10.1 in Zemp Lite"]);
});

test("another Node than Lite's is refused", () => {
  assert.deepEqual(faults(facts({ ownNode: "24.21.0" })), [
    "Node is 24.21.0 here and 24.22.0 in Zemp Lite",
  ]);
});

test("the packages of a manifest are those of its three lists", () => {
  assert.deepEqual(
    asked({
      dependencies: { a: "1" },
      devDependencies: { b: "2" },
      optionalDependencies: { c: "3" },
    }),
    { a: "1", b: "2", c: "3" },
  );
  assert.deepEqual(asked({}), {});
});

test("the engine's commits are read from the lines that name the Zeff repository alone", () => {
  assert.deepEqual(engineCommits(cargo(ZEFF)), [ZEFF]);
  assert.deepEqual(
    engineCommits('typst = { git = "https://github.com/typst/typst", rev = "abc" }'),
    [],
  );
});

/** A lock file with these packages, each given as `[where, version, digest]`. */
const lock = (...held) => ({
  packages: Object.fromEntries([
    ["", { name: "root" }],
    ...held.map(([where, version, integrity]) => [where, { version, integrity }]),
  ]),
});

test("two lock files that hold the same files pass, whatever only this repository holds", () => {
  const lite = lock(
    ["node_modules/svelte", "5.57.3", "sha512-a"],
    ["node_modules/nspell", "2.1.5", "sha512-n"],
  );
  const own = lock(
    ["node_modules/svelte", "5.57.3", "sha512-a"],
    ["node_modules/own-thing", "1.0.0", "sha512-o"],
  );
  assert.deepEqual(lockFaults(own, lite), []);
  assert.deepEqual(faults(facts({ ownLock: own, liteLock: lite })), []);
});

test("a package locked at another version than Lite's is refused, wherever it is held", () => {
  const lite = lock(
    ["node_modules/style-mod", "4.1.4", "sha512-s"],
    ["node_modules/a/node_modules/crelt", "1.0.7", "sha512-c"],
  );
  const own = lock(
    ["node_modules/style-mod", "4.2.0", "sha512-t"],
    ["node_modules/a/node_modules/crelt", "1.0.8", "sha512-d"],
  );
  assert.deepEqual(faults(facts({ ownLock: own, liteLock: lite })), [
    "node_modules/style-mod is locked at 4.2.0 here and 4.1.4 in Zemp Lite",
    "node_modules/a/node_modules/crelt is locked at 1.0.8 here and 1.0.7 in Zemp Lite",
  ]);
});

test("a package of the same version that is another file is refused", () => {
  const lite = lock(["node_modules/svelte", "5.57.3", "sha512-a"]);
  const own = lock(["node_modules/svelte", "5.57.3", "sha512-b"]);
  assert.deepEqual(lockFaults(own, lite), [
    "node_modules/svelte 5.57.3 is another file here than in Zemp Lite",
  ]);
});

test("a type checker set as Lite's passes, with or without the place of Lite's source", () => {
  const liteTypes = { strict: true, noUncheckedIndexedAccess: true, target: "ES2022" };
  const ownTypes = {
    target: "ES2022",
    strict: true,
    noUncheckedIndexedAccess: true,
    paths: { "$lite/*": ["./lite/src/*"] },
  };
  assert.deepEqual(faults(facts({ liteTypes, ownTypes })), []);
});

test("a type checker set less strictly, or otherwise, than Lite's is refused", () => {
  const liteTypes = { strict: true, noUncheckedIndexedAccess: true };
  for (const ownTypes of [
    { strict: true },
    { strict: false, noUncheckedIndexedAccess: true },
    { strict: true, noUncheckedIndexedAccess: true, allowJs: true },
  ]) {
    assert.deepEqual(faults(facts({ liteTypes, ownTypes })), [
      "the type checker is set otherwise here than in Zemp Lite (tsconfig.json)",
    ]);
  }
});
