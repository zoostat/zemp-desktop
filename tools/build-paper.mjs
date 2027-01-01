// Builds the Paper module for the app's page (release 0.1, step 11c): Typst, as Zemp Lite's
// own crate `lite/paper` links it, compiled to WebAssembly by the crate's own compiler, flags
// and lock file, and bound for JavaScript by the tool the crate pins. Lite's own build writes
// beside its sources; nothing here may be written in `lite/`, so this build is made under
// `target/paper`, where `vite.config.ts` finds it. The output is not committed.
//
// Usage: node tools/build-paper.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bindgenOf } from "../lite/tools/bindgen-lib.mjs";

/** The version of the binding tool a crate's manifest pins, or `null` where it pins none. */
export const pinnedIn = (manifest) =>
  /^wasm-bindgen = "=(\d+\.\d+\.\d+)"$/m.exec(manifest)?.[1] ?? null;

function run(command, args, cwd) {
  const done = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (done.error) throw new Error(`${command} could not be started: ${done.error.message}`);
  if (done.status !== 0) process.exit(done.status ?? 1);
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const crate = path.join(root, "lite", "paper");
  const built = path.join(root, "target", "paper");
  const pinned = pinnedIn(fs.readFileSync(path.join(crate, "Cargo.toml"), "utf8"));
  if (pinned === null) throw new Error("lite/paper/Cargo.toml pins no wasm-bindgen");
  const tool = bindgenOf(pinned);
  if (tool.command === null) throw new Error(tool.problem);
  // Run in the crate's folder, where cargo finds the crate's compiler and its flags; the
  // lock file is held to, so that nothing is written there.
  const where = ["--target-dir", path.join(built, "build")];
  run(
    "cargo",
    ["build", "--release", "--locked", "--target", "wasm32-unknown-unknown", ...where],
    crate,
  );
  const wasm = path.join(built, "build", "wasm32-unknown-unknown", "release", "zemp_paper.wasm");
  const out = path.join(built, "pkg", "web");
  run(tool.command, ["--target", "web", "--out-dir", out, wasm], root);
  const { size } = fs.statSync(path.join(out, "zemp_paper_bg.wasm"));
  console.log(`The Paper module is built in target/paper/pkg/web: ${size} bytes.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (why) {
    console.error(why.message);
    process.exit(1);
  }
}
