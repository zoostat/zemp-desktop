// The check of the released versions (`check-released.mjs`), held to what it passes and what
// it refuses. GitHub is not asked here: what it lists is given as it prints it.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  ask,
  claims,
  commitOf,
  faults,
  gather,
  RELEASED,
  standsAt,
  tagOf,
} from "./check-released.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LITE = "01195c640df8844e95ddc484540f637b45d11a61";
const ZEFF = "d0f1e9af3d96ef0fcd3009ebd9fe6c5652df7903";
const WORDS = "be9feef7d4d3a71a882ab787c8569b1e519b8efb";
const OTHER = "41b0da16f452abe99d917ef1121fcd81c44ca4e0";

/** A plain tag, as GitHub lists it. */
const plain = (commit, tag) => `${commit}\trefs/tags/${tag}\n`;
/** A tag with words of its own: the tag's own name first, then the commit it leads to. */
const worded = (own, commit, tag) => `${own}\trefs/tags/${tag}\n${commit}\trefs/tags/${tag}^{}\n`;

/** Both at their tags, with what a test changes. */
const facts = (changes = {}) => ({
  base: {
    lite: {
      repository: "https://github.com/zoostat/zemp-lite",
      commit: LITE,
      version: "0.5.0",
      stands: "the tag v0.5.0",
    },
    zeff: {
      repository: "https://github.com/zoostat/zeff",
      commit: ZEFF,
      version: "0.11.0",
      stands: "the tag v0.11.0",
    },
  },
  own: "0.1.0-dev",
  release: false,
  listed: { lite: plain(LITE, "v0.5.0"), zeff: worded(WORDS, ZEFF, "v0.11.0") },
  ...changes,
});
/** The base with one entry changed. */
const withEntry = (key, changes) => {
  const base = facts().base;
  return { ...base, [key]: { ...base[key], ...changes } };
};

test("a tag is `v` and the version, and an entry at it says so", () => {
  assert.equal(tagOf("0.11.0"), "v0.11.0");
  assert.equal(standsAt("0.5.0"), "the tag v0.5.0");
  assert.ok(claims({ version: "0.5.0", stands: "the tag v0.5.0" }));
  assert.ok(!claims({ version: "0.5.0", stands: "the tag v0.4.1" }));
  assert.ok(!claims({ version: "0.5.0", stands: "release 0.5 at its step 7" }));
  assert.ok(!claims(undefined));
  for (const version of ["0.5.0", "0.11.0", "1.0.0", "10.20.30"]) {
    assert.ok(RELEASED.test(version), version);
  }
  for (const version of ["0.5.0-dev", "0.5", "v0.5.0", "0.5.0 ", "0.5.0+1", ""]) {
    assert.ok(!RELEASED.test(version), version);
  }
});

test("the commit a tag names is read, through a tag with words of its own", () => {
  assert.equal(commitOf(plain(LITE, "v0.5.0"), "v0.5.0"), LITE);
  assert.equal(commitOf(worded(WORDS, ZEFF, "v0.11.0"), "v0.11.0"), ZEFF);
  // Whichever line comes first.
  const turned = worded(WORDS, ZEFF, "v0.11.0").trim().split("\n").reverse().join("\n");
  assert.equal(commitOf(turned, "v0.11.0"), ZEFF);
  // Another tag that begins alike is not the tag, and nothing listed is no tag.
  assert.equal(commitOf(plain(OTHER, "v0.5.01"), "v0.5.0"), null);
  assert.equal(commitOf(plain(OTHER, "v0.5.0-rc1"), "v0.5.0"), null);
  assert.equal(commitOf("", "v0.5.0"), null);
  assert.equal(commitOf("warning: something else\n", "v0.5.0"), null);
});

test("both at the commits their tags name pass, while built and as for a release", () => {
  assert.deepEqual(faults(facts()), []);
  assert.deepEqual(faults(facts({ release: true })), []);
  assert.deepEqual(faults(facts({ own: "0.1.0" })), []);
});

test("a tag that names another commit is refused, with both commits", () => {
  const said = faults(facts({ listed: { ...facts().listed, lite: plain(OTHER, "v0.5.0") } }));
  assert.deepEqual(said, [
    `the tag v0.5.0 of Zemp Lite names the commit ${OTHER}, and base.json names ${LITE}`,
  ]);
  // The name of a tag with words of its own is not the commit it leads to.
  const own = faults(facts({ base: withEntry("zeff", { commit: WORDS }) }));
  assert.deepEqual(own, [
    `the tag v0.11.0 of Zeff names the commit ${ZEFF}, and base.json names ${WORDS}`,
  ]);
});

test("a tag GitHub does not have is refused", () => {
  const said = faults(facts({ listed: { ...facts().listed, zeff: "" } }));
  assert.deepEqual(said, [
    "https://github.com/zoostat/zeff has no tag v0.11.0, which base.json says Zeff stands at",
  ]);
});

test("where GitHub could not be asked, that is a fault, with the reason", () => {
  const said = faults(
    facts({ listed: { lite: { failed: "could not resolve host" }, zeff: facts().listed.zeff } }),
  );
  assert.deepEqual(said, [
    "GitHub could not be asked about the tag v0.5.0 of Zemp Lite: could not resolve host",
  ]);
  assert.match(faults(facts({ listed: {} }))[0], /it was not asked$/);
});

test("an entry on the way to a release is let be while the app is built, and refused for a release", () => {
  const base = withEntry("lite", { commit: OTHER, stands: "release 0.5 at its step 7" });
  const listed = { zeff: facts().listed.zeff };
  assert.deepEqual(faults(facts({ base, listed })), []);
  const refused = [
    'Zemp Lite stands at "release 0.5 at its step 7", and the app is released only on a released version of it: base.json would say "the tag v0.5.0"',
  ];
  assert.deepEqual(faults(facts({ base, listed, release: true })), refused);
  assert.deepEqual(faults(facts({ base, listed, own: "0.1.0" })), refused);
});

test("a version that is no release's cannot stand at a tag", () => {
  const base = withEntry("lite", { version: "0.5.0-dev", stands: "the tag v0.5.0-dev" });
  assert.deepEqual(faults(facts({ base })), [
    "Zemp Lite 0.5.0-dev is not written as a released version is",
  ]);
});

test("an entry that is missing is said", () => {
  const { zeff } = facts().base;
  assert.deepEqual(faults(facts({ base: { zeff } })), ["base.json has no entry for Zemp Lite"]);
});

test("only a repository on GitHub is asked, and nothing that could be read as an option", () => {
  for (const repository of [
    "--upload-pack=touch /tmp/x",
    "https://example.org/zoostat/zeff",
    "https://github.com/zoostat/zeff/../other",
    "https://github.com/zoostat",
    "file:///etc",
    "",
  ]) {
    assert.match(ask(repository, "v0.11.0").failed, /is no repository on GitHub$/, repository);
  }
});

test("what is gathered is this repository's own, and only what claims a tag is asked about", () => {
  const asked = [];
  const asking = (repository, tag) => {
    asked.push(`${repository} ${tag}`);
    return "";
  };
  const read = gather(ROOT, true, asking);
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, "base.json"), "utf8"));
  assert.deepEqual(read.base, base);
  assert.equal(read.own, JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"))).version);
  assert.equal(read.release, true);
  const claimed = ["lite", "zeff"].filter((key) => claims(base[key]));
  assert.deepEqual(
    asked,
    claimed.map((key) => `${base[key].repository} v${base[key].version}`),
  );
  assert.deepEqual(Object.keys(read.listed), claimed);
});

// Since step 29a the app stands on released versions, and stays there to its own release.
test("base.json says both stand at the tags of their versions", () => {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, "base.json"), "utf8"));
  assert.ok(claims(base.lite), base.lite.stands);
  assert.ok(claims(base.zeff), base.zeff.stands);
});

test("GitHub's check asks it on every push, and the routine holds this test", () => {
  const ci = fs.readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8");
  assert.match(ci, /\n {8}run: npm run check:released\n/);
  const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"))).scripts;
  assert.equal(scripts["check:released"], "node tools/check-released.mjs");
  assert.match(scripts["check:base"], / tools\/check-released\.test\.mjs$/);
  assert.ok(!scripts.routine.includes("check:released"));
});
