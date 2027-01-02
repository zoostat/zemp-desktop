// The build of the Paper module (`build-paper.mjs`), in what it reads before it builds.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { made, picturesFile } from "../lite/tools/math-pictures.mjs";
import { wanted } from "../src/paper/equations.ts";
import { pinnedIn } from "./build-paper.mjs";

const crate = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "lite", "paper");

test("the version of the binding tool is the one the crate pins exactly", () => {
  assert.equal(pinnedIn('[dependencies]\nwasm-bindgen = "=0.2.129"\n'), "0.2.129");
  assert.equal(pinnedIn('wasm-bindgen = "0.2.129"\n'), null);
  assert.equal(pinnedIn(""), null);
  assert.match(
    pinnedIn(fs.readFileSync(path.join(crate, "Cargo.toml"), "utf8")) ?? "",
    /^\d+\.\d+\.\d+$/,
  );
});

test("GitHub's Macs install the tool at that version", () => {
  const pinned = pinnedIn(fs.readFileSync(path.join(crate, "Cargo.toml"), "utf8"));
  for (const which of ["ci.yml", "count.yml"]) {
    const steps = fs.readFileSync(
      path.join(crate, "..", "..", ".github", "workflows", which),
      "utf8",
    );
    assert.ok(steps.includes(`wasm-bindgen-cli --version '=${pinned}' --locked`), which);
    assert.ok(steps.includes(`key: wasm-bindgen-${pinned}-`), which);
  }
});

test("nothing is built in Zemp Lite's folder", () => {
  assert.equal(fs.existsSync(path.join(crate, "pkg")), false);
  assert.equal(fs.existsSync(path.join(crate, "target")), false);
});

test("Typst sets each ready-made equation without a word, and the pictures kept are those", () => {
  const target = path.join(crate, "..", "..", "target");
  const own = made(target, wanted());
  assert.equal(Object.keys(own.pictures).length, 16);
  const file = path.join(path.dirname(picturesFile(target)), "equations.json");
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), own);
  // What Typst cannot set stops the build.
  assert.throws(() => made(target, [{ apart: true, text: "frac(1" }]), /did not set the pictures/);
  assert.throws(() => made(target, [{ apart: true, text: "nosuchword" }]), /nosuchword/);
});
