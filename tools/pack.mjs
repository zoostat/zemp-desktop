// The app packed for both kinds of Mac, and its disk image (release 0.1, step 6b).
//
// The routine builds the app's two programs, `zemp-desktop` and `zemp-engine`, for the Mac
// it runs on, and the app's builder writes the app's folder for that Mac beside them. This
// tool takes that folder and the two programs as they are built for each kind of Mac, and
// makes what a reader downloads:
//
//   1. each program made one program for both kinds of Mac, by the Mac's own tool (`lipo`);
//   2. the engine program laid beside the app's own, in `Contents/MacOS`, where the app
//      looks for it;
//   3. the app's notices laid in `Contents/Resources/notices`: every thing the app carries
//      and the text of every licence, as `tools/notices.mjs` writes them;
//      (the zips of the example projects, which the builder laid in
//      `Contents/Resources/examples`, are taken over with the app's picture);
//   4. the app sealed by the Mac's own tool (`codesign`), with no one's name on the seal.
//      A Mac with Apple's processor starts no program without such a mark, and the seal
//      lets the app be found whole, or changed, wherever it has been copied. It is not the
//      signature by which a Mac trusts where an app came from: the app has none at 0.1;
//   5. a disk image that holds the app and the way to the Applications folder, written by
//      the Mac's own tool (`hdiutil`), which shows no window.
//
// Nothing is packed unseen: a file in the app's folder that this tool does not know, a
// program that is not for the kind of Mac it is given for, and a seal that does not hold
// are each told as what they are, and no image is made.
//
// Usage: node tools/pack.mjs [--skeleton <the app's folder as the builder wrote it>]
//                            [--notices <a folder with the notices already written>]
//                            [--out <folder>] [a program ...]
//        (`npm run pack`. With no program named, the four are taken where this repository
//        builds them: `npm run build:app` and `npm run build:engine` for this Mac and, on a
//        Mac with Apple's processor, `npm run build:app:intel` and
//        `npm run build:engine:intel` for Intel's. `npm run try:image` then tries the image.)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { studies } from "../lite/tools/studies-lib.mjs";
import { zipName } from "./examples.mjs";
import { builtFor } from "./identity.mjs";
import { LIBRARYS, NOTICES } from "./notices.mjs";

/** The app's two programs, by the names they have in the app. */
export const PROGRAMS = ["zemp-desktop", "zemp-engine"];
/** The two kinds of Mac, as the head of a program names each, with Rust's name for it. */
export const MACS = { arm64: "aarch64-apple-darwin", x86_64: "x86_64-apple-darwin" };
/** Where what is packed is written, from the repository's root. */
export const PACKED = "src-tauri/target/packed";
/** Where the app's builder writes the app's folder for this Mac. */
export const SKELETON = "src-tauri/target/release/bundle/macos";
/** Where the programs lie in the app, and where its notices lie. */
export const PROGRAMS_IN = "Contents/MacOS";
export const NOTICES_IN = "Contents/Resources/notices";
/** What the app's builder lays among the app's own files: its picture and its example projects. */
export const RESOURCES = [
  "Contents/Resources/icon.icns",
  ...studies(fileURLToPath(new URL("../lite", import.meta.url))).map(
    (name) => `Contents/Resources/examples/${zipName(name)}`,
  ),
];
/** The app's own description of itself. */
export const INFO = "Contents/Info.plist";
/** The name the engine program is sealed under. */
export const enginesName = (facts) => `${facts.identifier}.engine`;

/** What the app is, as the repository says it. */
export function factsOf(root) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const conf = read("src-tauri/tauri.conf.json");
  return {
    name: conf.productName,
    identifier: conf.identifier,
    version: read("package.json").version,
    minimum: conf.bundle.macOS.minimumSystemVersion,
  };
}

/** The app's folder, and the image's file. */
export const appName = (facts) => `${facts.name}.app`;
export const imageName = (facts) => `${facts.name.replaceAll(" ", "-")}-${facts.version}.dmg`;

/** Every file the packed app holds, from the app's folder, in order. */
export const packedFiles = () =>
  [
    INFO,
    ...PROGRAMS.map((name) => `${PROGRAMS_IN}/${name}`),
    ...RESOURCES,
    `${NOTICES_IN}/${NOTICES}`,
    `${NOTICES_IN}/${LIBRARYS}`,
    "Contents/_CodeSignature/CodeResources",
  ].sort();

/**
 * Where the four programs are built in this repository, on a Mac of kind `host`: for that
 * Mac in each workspace's own folder, for the other kind in the folder Rust names for it.
 */
export function builtAt(host) {
  const at = (kind) => (kind === host ? "release" : `${MACS[kind]}/release`);
  return Object.keys(MACS).flatMap((kind) => [
    `src-tauri/target/${at(kind)}/zemp-desktop`,
    `engine/target/${at(kind)}/zemp-engine`,
  ]);
}

/**
 * The programs given, sorted into the halves of the app. `given` has, of each file, its
 * path as `file` and the kinds of processor it is built for as `kinds` (`builtFor`), or
 * null where the file is not there. Gives `chosen`, the file for each program and kind,
 * and what is wrong.
 */
export function halvesOf(given) {
  const faults = [];
  const chosen = Object.fromEntries(PROGRAMS.map((name) => [name, {}]));
  for (const { file, kinds } of given) {
    const name = path.basename(file);
    if (!PROGRAMS.includes(name)) {
      faults.push(`${file} is neither of the app's programs (${PROGRAMS.join(", ")})`);
    } else if (kinds === null) {
      faults.push(`${file} is not there: build it first`);
    } else if (kinds.length === 0) {
      faults.push(`${file} is no program of a Mac`);
    } else if (kinds.length > 1) {
      faults.push(
        `${file} holds programs for ${kinds.join(" and ")} already: a program for one kind of Mac is to be given`,
      );
    } else if (!(kinds[0] in MACS)) {
      faults.push(`${file} is built for a processor that is no Mac's (${kinds[0]})`);
    } else if (chosen[name][kinds[0]] !== undefined) {
      faults.push(
        `${file} and ${chosen[name][kinds[0]]} are both ${name} for ${kinds[0]}: one is to be given`,
      );
    } else {
      chosen[name][kinds[0]] = file;
    }
  }
  for (const name of PROGRAMS) {
    for (const kind of Object.keys(MACS)) {
      // A file that was named and is not there has been told already.
      const told = given.some(({ file, kinds }) => kinds === null && path.basename(file) === name);
      if (chosen[name][kind] === undefined && !told) {
        faults.push(`${name} for ${kind} is not given`);
      }
    }
  }
  return { chosen, faults };
}

/**
 * What is wrong with the app's folder as the builder wrote it: `files` are the files in it,
 * from the app's folder. It holds the app's description, its own program, its picture and its
 * example projects.
 * The engine program may lie in it already, as `npm run app` lays it there, and is laid
 * anew. Anything else is not known to this tool, and is not packed unseen.
 */
export function skeletonFaults(files) {
  const needed = [INFO, `${PROGRAMS_IN}/zemp-desktop`, ...RESOURCES];
  const known = [...needed, `${PROGRAMS_IN}/zemp-engine`];
  return [
    ...needed
      .filter((file) => !files.includes(file))
      .map((file) => `the app's folder as the builder wrote it has no ${file}`),
    ...files
      .filter((file) => !known.includes(file))
      .map(
        (file) =>
          `the app's folder as the builder wrote it holds ${file}, which the pack tool does not know: it packs nothing unseen`,
      ),
  ];
}

/**
 * What is wrong with the app's description of itself. `info` is `Info.plist` as it is read,
 * or null where it could not be read.
 */
export function infoFaults(info, facts) {
  if (info === null) return [`the app's description of itself (${INFO}) cannot be read`];
  const wanted = {
    CFBundleIdentifier: facts.identifier,
    CFBundleName: facts.name,
    CFBundleDisplayName: facts.name,
    CFBundleExecutable: "zemp-desktop",
    CFBundlePackageType: "APPL",
    CFBundleShortVersionString: facts.version,
    CFBundleVersion: facts.version,
    CFBundleIconFile: "icon.icns",
    LSMinimumSystemVersion: facts.minimum,
    NSHighResolutionCapable: true,
  };
  return Object.entries(wanted)
    .filter(([key, value]) => info[key] !== value)
    .map(
      ([key, value]) =>
        `the app's description of itself has ${key} as ${JSON.stringify(info[key])}, not ${JSON.stringify(value)}`,
    );
}

/** A tool of the Mac run, and what it said. */
export function ran(tool, words, more = {}) {
  const done = spawnSync(tool, words, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...more });
  return {
    ok: done.status === 0,
    code: done.status,
    out: done.stdout ?? "",
    said: `${done.stdout ?? ""}${done.stderr ?? ""}`.trim() || (done.error?.message ?? ""),
  };
}

/** A property list as it is read, or null. */
export function infoOf(file) {
  const read = ran("/usr/bin/plutil", ["-convert", "json", "-o", "-", file]);
  try {
    return read.ok ? JSON.parse(read.out) : null;
  } catch {
    return null;
  }
}

/** Every file under a folder, from that folder, in order; a link is named and not followed. */
export function filesUnder(folder, from = "") {
  return fs
    .readdirSync(path.join(folder, from), { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? filesUnder(folder, path.join(from, entry.name))
        : [path.join(from, entry.name)],
    )
    .sort();
}

/** The seal of an app, read by the Mac's own tool: whether it holds, and what was said. */
export function sealOf(app) {
  const held = ran("/usr/bin/codesign", ["--verify", "--deep", "--strict", "--verbose=2", app]);
  const shown = ran("/usr/bin/codesign", ["--display", "--verbose=2", app]);
  return {
    holds: held.ok,
    // What the tool says of each part it found sound is left out.
    said: held.said
      .split("\n")
      .filter((line) => !line.startsWith("--"))
      .join("; "),
    identifier: /^Identifier=(.*)$/m.exec(shown.said)?.[1] ?? null,
    // No one's name is on it: the Mac calls such a seal ad hoc.
    nameless: /^Signature=adhoc$/m.test(shown.said),
    // The app's description of itself is under the seal.
    bound: !/^Info\.plist=not bound$/m.test(shown.said) && /^Info\.plist/m.test(shown.said),
  };
}

function failing(faults) {
  console.error(`the app is not packed: ${faults.length} fault(s)`);
  for (const fault of faults) console.error(`  ${fault}`);
  process.exit(1);
}

/** A step of the Mac's own tools that must not fail. */
function must(what, tool, words) {
  const done = ran(tool, words);
  if (!done.ok) failing([`${what}: ${tool} ended with ${done.code} and said: ${done.said}`]);
  return done;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const words = process.argv.slice(2);
  const options = { "--skeleton": null, "--notices": null, "--out": null };
  const named = [];
  for (let at = 0; at < words.length; at += 1) {
    if (words[at] in options && words[at + 1] !== undefined) {
      options[words[at]] = path.resolve(words[(at += 1)]);
    } else if (words[at].startsWith("--")) {
      console.error(
        "usage: node tools/pack.mjs [--skeleton <app>] [--notices <folder>] [--out <folder>] [a program ...]",
      );
      process.exit(2);
    } else {
      named.push(path.resolve(words[at]));
    }
  }
  const facts = factsOf(root);
  const host = process.arch === "arm64" ? "arm64" : "x86_64";
  const skeleton = options["--skeleton"] ?? path.join(root, SKELETON, appName(facts));
  const out = options["--out"] ?? path.join(root, PACKED);

  // What is given, read before anything is written.
  const files = named.length > 0 ? named : builtAt(host).map((file) => path.join(root, file));
  const { chosen, faults } = halvesOf(
    files.map((file) => ({
      file,
      kinds: fs.existsSync(file) ? builtFor(fs.readFileSync(file)) : null,
    })),
  );
  if (!fs.existsSync(path.join(skeleton, INFO))) {
    faults.push(
      `the app's folder as the builder wrote it is not there: ${skeleton} (npm run build:app)`,
    );
  } else {
    faults.push(...skeletonFaults(filesUnder(skeleton)));
    faults.push(...infoFaults(infoOf(path.join(skeleton, INFO)), facts));
  }
  if (faults.length > 0) failing(faults);

  // The folder that becomes the image: the app, and the way to the Applications folder.
  const within = path.join(out, "in-the-image");
  const app = path.join(within, appName(facts));
  const image = path.join(out, imageName(facts));
  fs.rmSync(within, { recursive: true, force: true });
  fs.rmSync(image, { force: true });
  fs.mkdirSync(path.join(app, PROGRAMS_IN), { recursive: true });
  fs.mkdirSync(path.join(app, "Contents/Resources"), { recursive: true });
  fs.copyFileSync(path.join(skeleton, INFO), path.join(app, INFO));
  for (const file of RESOURCES) {
    fs.mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
    fs.copyFileSync(path.join(skeleton, file), path.join(app, file));
  }

  // 1 and 2. Each program, one for both kinds of Mac.
  for (const name of PROGRAMS) {
    const made = path.join(app, PROGRAMS_IN, name);
    must(`${name} could not be made one program for both kinds of Mac`, "/usr/bin/lipo", [
      "-create",
      ...Object.keys(MACS).map((kind) => chosen[name][kind]),
      "-output",
      made,
    ]);
    fs.chmodSync(made, 0o755);
    const kinds = builtFor(fs.readFileSync(made));
    // The Mac's tool writes the two in an order of its own.
    if ([...kinds].sort().join(" ") !== Object.keys(MACS).sort().join(" ")) {
      failing([`${name} as it was made holds programs for ${kinds.join(" and ") || "none"}`]);
    }
  }

  // 3. The notices: written now from what is built, or given already written.
  const notices = path.join(app, NOTICES_IN);
  if (options["--notices"] === null) {
    must("the notices could not be written", process.execPath, [
      path.join(root, "tools/notices.mjs"),
      "--notices",
      notices,
    ]);
  } else {
    fs.mkdirSync(notices, { recursive: true });
    for (const file of [NOTICES, LIBRARYS]) {
      const from = path.join(options["--notices"], file);
      if (!fs.existsSync(from)) failing([`the notices given have no ${file}: ${from}`]);
      fs.copyFileSync(from, path.join(notices, file));
    }
  }

  // 4. The seal: the engine program first, under a name of its own, then the app around it.
  must("what the Finder notes on files could not be taken off", "/usr/bin/xattr", ["-cr", app]);
  must("the engine program could not be sealed", "/usr/bin/codesign", [
    "--force",
    "--sign",
    "-",
    "--identifier",
    enginesName(facts),
    path.join(app, PROGRAMS_IN, "zemp-engine"),
  ]);
  must("the app could not be sealed", "/usr/bin/codesign", ["--force", "--sign", "-", app]);
  const seal = sealOf(app);
  const unsealed = [];
  if (!seal.holds) unsealed.push(`the app's seal does not hold: ${seal.said}`);
  if (seal.identifier !== facts.identifier) {
    unsealed.push(`the app is sealed as ${seal.identifier}, not as ${facts.identifier}`);
  }
  if (!seal.bound) unsealed.push("the app's description of itself is not under its seal");
  const packed = filesUnder(app);
  if (packed.join("\n") !== packedFiles().join("\n")) {
    unsealed.push(`the app holds ${packed.join(", ")}, not ${packedFiles().join(", ")}`);
  }
  if (unsealed.length > 0) failing(unsealed);

  // 5. The image. The Mac's tool is at times refused a disk that is busy; it is asked again.
  fs.symlinkSync("/Applications", path.join(within, "Applications"));
  const making = [
    "create",
    "-volname",
    facts.name,
    "-srcfolder",
    within,
    "-fs",
    "HFS+",
    "-format",
    "ULMO",
    "-ov",
    image,
  ];
  let made = ran("/usr/bin/hdiutil", making);
  for (let again = 0; !made.ok && again < 3; again += 1) {
    spawnSync("/bin/sleep", ["5"]);
    made = ran("/usr/bin/hdiutil", making);
  }
  if (!made.ok) {
    failing([`the disk image could not be written: hdiutil ended with ${made.code}: ${made.said}`]);
  }

  const megabytes = (bytes) => (bytes / 1_000_000).toFixed(1);
  // A place in this repository is named from its root, and another by its whole path.
  const place = (file) =>
    path.relative(root, file).startsWith("..") ? file : path.relative(root, file);
  const sizeOf = (file) => fs.statSync(path.join(app, file)).size;
  const whole = packed.reduce((sum, file) => sum + sizeOf(file), 0);
  console.log(
    `the app is packed: ${place(app)}, ${megabytes(whole)} MB, with the app's program (${megabytes(sizeOf(`${PROGRAMS_IN}/zemp-desktop`))} MB) and the engine program (${megabytes(sizeOf(`${PROGRAMS_IN}/zemp-engine`))} MB) each for both kinds of Mac, and the notices (${megabytes(sizeOf(`${NOTICES_IN}/${NOTICES}`) + sizeOf(`${NOTICES_IN}/${LIBRARYS}`))} MB); sealed as ${seal.identifier}, with no one's name on the seal; the disk image is ${place(image)}, ${megabytes(fs.statSync(image).size)} MB`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
