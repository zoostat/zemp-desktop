// What `zeff new` makes, as it is kept (`zeff-new.mjs`): the listing is held to the engine the
// app carries, and what a command line makes is held to the listing. The command line itself
// is not run here; `node tools/zeff-new.mjs <the zeff program> --check` runs it.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { KEPT, NAME, differences, holds, listingFaults } from "./zeff-new.mjs";

const zeff = { version: "0.10.0", commit: "80a8f9f7dcf79d2ac839c11dce7a7a01ba762a98" };
const kept = () => ({
  made_by: `zeff new ${NAME}`,
  engine: "0.10.0",
  commit: zeff.commit,
  name: NAME,
  folders: ["data", "scripts"],
  files: {
    ".gitignore": "data/\n",
    "scripts/main.zeff": "// scripts/main.zeff\n",
    "zeff.toml": `[project]\nname = "${NAME}"\nzeff = "0.10.0"\nedition = "preview"\n`,
  },
});
const but = (change) => {
  const copy = kept();
  change(copy);
  return copy;
};

test("a listing made by the engine carried, and whole, has no fault", () => {
  assert.equal(NAME, "wages-panel");
  assert.equal(KEPT, "tests/kept/zeff-new.json");
  assert.deepEqual(listingFaults(kept(), zeff), []);
});

test("the listing kept in the repository is of the engine the app carries", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const listing = read(KEPT);
  assert.deepEqual(listingFaults(listing, read("base.json").zeff), []);
  // A project: the file that makes a folder one, and the script a run starts from.
  assert.ok(Object.keys(listing.files).includes("zeff.toml"));
  assert.ok(Object.keys(listing.files).includes("scripts/main.zeff"));
});

test("a listing of another engine, or of another commit, is told so", () => {
  assert.deepEqual(listingFaults(kept(), { ...zeff, version: "0.11.0" }), [
    "tests/kept/zeff-new.json was made by Zeff 0.10.0, and the engine carried is 0.11.0: make it anew with that engine's command line",
    "the zeff.toml of tests/kept/zeff-new.json does not name the engine 0.11.0",
  ]);
  assert.deepEqual(listingFaults(kept(), { ...zeff, commit: "0000000" }), [
    `tests/kept/zeff-new.json names the engine's commit ${zeff.commit}, and base.json names 0000000`,
  ]);
});

test("a listing that is not whole is told so", () => {
  assert.deepEqual(listingFaults(null, zeff), [
    "tests/kept/zeff-new.json is not there, or is not a listing",
  ]);
  assert.deepEqual(
    listingFaults(
      but((listing) => {
        delete listing.files["zeff.toml"];
      }),
      zeff,
    ),
    ["tests/kept/zeff-new.json holds no zeff.toml: it is no project"],
  );
  assert.deepEqual(
    listingFaults(
      but((listing) => {
        listing.name = "demo";
      }),
      zeff,
    ),
    ["tests/kept/zeff-new.json is of the project demo, not wages-panel"],
  );
  assert.deepEqual(
    listingFaults(
      but((listing) => {
        listing.files["zeff.toml"] = '[project]\nname = "demo"\nzeff = "0.10.0"\n';
      }),
      zeff,
    ),
    ["the zeff.toml of tests/kept/zeff-new.json does not name the project wages-panel"],
  );
  assert.deepEqual(
    listingFaults(
      but((listing) => {
        listing.folders = ["data"];
      }),
      zeff,
    ),
    ["tests/kept/zeff-new.json holds scripts/main.zeff and does not list the folder scripts"],
  );
  assert.deepEqual(
    listingFaults(
      but((listing) => {
        listing.files[".gitignore"] = null;
      }),
      zeff,
    ),
    ["tests/kept/zeff-new.json holds .gitignore and not its text"],
  );
});

test("what a command line makes is held to what is kept, file for file", () => {
  const made = () => {
    const { engine, folders, files } = kept();
    return { engine, folders, files };
  };
  const other = (change) => {
    const copy = made();
    change(copy);
    return copy;
  };
  assert.deepEqual(differences(kept(), made()), []);
  assert.deepEqual(
    differences(
      kept(),
      other((now) => {
        now.engine = "0.11.0";
        now.folders.push("output");
        now.files["scripts/main.zeff"] = "// another script\n";
        now.files["analysis.zeff"] = "";
        delete now.files[".gitignore"];
      }),
    ),
    [
      "the command line is Zeff 0.11.0, and the listing is of Zeff 0.10.0",
      'the folders made are ["data","scripts","output"], not ["data","scripts"]',
      ".gitignore is kept and was not made",
      "analysis.zeff was made and is not kept",
      'scripts/main.zeff was made as "// another script\\n", not "// scripts/main.zeff\\n"',
    ],
  );
});

test("a folder is read as its folders and its files, each by its path", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-desktop-kept-"));
  try {
    fs.mkdirSync(path.join(dir, "scripts"));
    fs.mkdirSync(path.join(dir, "data/raw"), { recursive: true });
    fs.writeFileSync(path.join(dir, "zeff.toml"), "a\n");
    fs.writeFileSync(path.join(dir, "scripts/main.zeff"), "// é\n");
    assert.deepEqual(holds(dir), {
      folders: ["data", "data/raw", "scripts"],
      files: { "scripts/main.zeff": "// é\n", "zeff.toml": "a\n" },
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
