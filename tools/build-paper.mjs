// Builds the Paper module for the app's page (release 0.1, step 11c): Typst, as Zemp Lite's
// own crate `lite/paper` links it, compiled to WebAssembly by the crate's own compiler, flags
// and lock file, and bound for JavaScript by the tool the crate pins. Lite's own build writes
// beside its sources; nothing here may be written in `lite/`, so this build is made under
// `target/paper`, where `vite.config.ts` finds it. The output is not committed.
//
// From Zemp Lite 0.4.1 the module just built sets the pictures of a paper's notation, which
// Lite's Paper shows in its menus (step 13c): Lite's own tool makes them
// (`lite/tools/math-pictures.mjs`), given this build in the place of Lite's. It asks for the
// module bound for Node and for the fonts a paper is set in, beside each other under one
// folder; that folder is `target`, so that all of it lies in `target/paper`, the fonts as a
// link to Lite's.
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

async function main() {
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
  // The same module bound for Node, which Lite's tool sets the pictures with. It is a
  // CommonJS module, in a project whose own modules are ES modules.
  const node = path.join(built, "pkg", "node");
  fs.rmSync(node, { recursive: true, force: true });
  run(tool.command, ["--target", "nodejs", "--out-dir", node, wasm], root);
  fs.writeFileSync(path.join(node, "package.json"), '{ "type": "commonjs" }\n');
  // The link is taken away as a link and never followed: what it leads to is Lite's.
  const fonts = path.join(built, "fonts");
  const there = fs.lstatSync(fonts, { throwIfNoEntry: false });
  if (there?.isSymbolicLink()) fs.unlinkSync(fonts);
  else if (there !== undefined)
    throw new Error("target/paper/fonts is not the link this build makes");
  fs.symlinkSync(path.join(crate, "fonts"), fonts, "dir");
  // Lite's tool reads Lite's own list of the pieces: it is asked for only when it is used.
  const { made, PicturesError, picturesFile, written } =
    await import("../lite/tools/math-pictures.mjs");
  try {
    const pictures = written(path.join(root, "target"));
    console.log(
      `The pictures of the notation are made in target/paper/pkg/math: ${pictures.count} of them, ${pictures.bytes} bytes.`,
    );
    // The ready-made equations of this app's own gallery (step 11b), set the same way.
    const { wanted } = await import("../src/paper/equations.ts");
    const own = made(path.join(root, "target"), wanted());
    const file = path.join(path.dirname(picturesFile(path.join(root, "target"))), "equations.json");
    fs.writeFileSync(file, `${JSON.stringify(own)}\n`);
    console.log(
      `The ready-made equations are set in target/paper/pkg/math: ${Object.keys(own.pictures).length} of them, ${fs.statSync(file).size} bytes.`,
    );
  } catch (why) {
    if (!(why instanceof PicturesError)) throw why;
    throw new Error(`the pictures of the notation could not be made: ${why.message}`, {
      cause: why,
    });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (why) {
    console.error(why.message);
    process.exit(1);
  }
}
