// A disk image of the app, tried as a reader would use it (release 0.1, step 6b; testing
// handbook, installation).
//
// The image is opened where the Finder does not show it, the app is copied out of it as a
// reader drags it to the Applications folder, and the image is closed again. Then:
//
//   1. what was found is read without starting anything: the image holds the app and the
//      way to the Applications folder, and nothing else; the app holds its description of
//      itself, its two programs, its picture, its notices and its seal, and nothing else;
//      each program is one for both kinds of Mac; the seal holds, has no one's name on it,
//      and covers the app's description; the notices name every thing the kept list of what
//      the app carries has (`docs/DEPENDENCIES.md`). Each thing an image could lack is told
//      as what it is;
//   2. the engine program inside the app is asked which program it is, and to prove itself:
//      it runs every case of the engine and says so in the sentence that names the processor
//      it was built for, so the half that ran is known;
//   3. the engine program inside the app is started as the system starts an app, by the
//      engine's own test of that (`src/engine/program.node.test.ts`): it starts itself in its
//      own environment, learns the computer's memory and runs a script;
//   4. the app copied out is started on projects by its own check of itself
//      (`tools/check-app.mjs`), all nine starts, which shows its windows for some minutes.
//
// Steps 2 to 4 are done for each half of the app this Mac can run: on a Mac with Apple's
// processor, its own half and then the half for Intel's through the system's translator; on
// a Mac with Intel's processor, that half alone, and the tool says the other was not tried.
//
// Usage: node tools/try-image.mjs [the image] [--half arm64|x86_64] [--quiet]
//        (`npm run try:image`, after `npm run pack`. `--quiet` leaves out step 4, and so
//        shows no window: it is for the one who writes this tool, and is no trial.)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { published, zeffSource } from "../tests/zeff.ts";
import { halfOf, hostKind, wordsOf } from "./check-app.mjs";
import { builtFor, conformant, PROCESSORS } from "./identity.mjs";
import { KEPT, keptIn, LIBRARYS, NOTICES } from "./notices.mjs";
import {
  appName,
  enginesName,
  factsOf,
  filesUnder,
  imageName,
  INFO,
  infoFaults,
  infoOf,
  MACS,
  NOTICES_IN,
  PACKED,
  packedFiles,
  PROGRAMS,
  PROGRAMS_IN,
  ran,
  RESOURCES,
  sealOf,
} from "./pack.mjs";

/** What each file of the app is, in the words a fault names it by. */
export const WHAT = {
  [INFO]: "its description of itself",
  [`${PROGRAMS_IN}/zemp-desktop`]: "the app's own program",
  [`${PROGRAMS_IN}/zemp-engine`]: "the engine program",
  ...Object.fromEntries(
    RESOURCES.map((file) => [
      file,
      file.endsWith(".zip") ? `the example project ${path.basename(file)}` : "its picture",
    ]),
  ),
  [`${NOTICES_IN}/${NOTICES}`]: "its notices",
  [`${NOTICES_IN}/${LIBRARYS}`]: "the notices of the Rust standard library",
  "Contents/_CodeSignature/CodeResources": "its seal",
};

/** Who can start a program built for the kinds given, in a reader's words. */
const only = (kinds) =>
  kinds.includes("arm64")
    ? "a Mac with Intel's processor could not start it"
    : "a Mac with Apple's processor would need the system's translator for it";

/**
 * What is wrong with an image, from what was found in it and nothing started. `found` has:
 * `top`, the things at the image's root, each with its `name`, its `kind` (folder, link or
 * file) and, of a link, where it leads (`to`); `files`, the files of the app copied out, or
 * null where there was no app; `info`, the app's description of itself as read, or null;
 * `programs`, the kinds of processor each of the two is built for, or null where one is
 * not there; `seal` and `enginesSeal`, as `sealOf` reads them; `notices`, the text of the
 * notices, or null; `librarys`, the size of the standard library's notices, or null. `kept`
 * are the rows of the kept list of what the app carries.
 */
export function imageFaults(found, facts, kept) {
  const said = [];
  const app = appName(facts);

  // The image: the app, the way to the Applications folder, and nothing else.
  const at = (name) => found.top.find((thing) => thing.name === name);
  if (at(app)?.kind !== "folder") said.push(`the image has no ${app}`);
  const way = at("Applications");
  if (way === undefined) {
    said.push("the image has no way to the Applications folder, to drag the app onto");
  } else if (way.kind !== "link" || way.to !== "/Applications") {
    said.push(
      `the image's Applications is ${way.kind === "link" ? `a way to ${way.to}` : `a ${way.kind}`}, not the way to /Applications`,
    );
  }
  for (const thing of found.top) {
    if (thing.name !== app && thing.name !== "Applications") {
      said.push(`the image holds ${thing.name}, which is not of it`);
    }
  }
  if (found.files === null) return said;

  // The app: every file it is packed with, and nothing else.
  for (const file of packedFiles()) {
    if (!found.files.includes(file)) said.push(`the app has no ${file}: ${WHAT[file]}`);
  }
  for (const file of found.files) {
    if (!packedFiles().includes(file)) said.push(`the app holds ${file}, which is not of it`);
  }
  if (found.files.includes(INFO)) said.push(...infoFaults(found.info, facts));

  // Each program, one for both kinds of Mac.
  for (const name of PROGRAMS) {
    const kinds = found.programs[name];
    if (kinds === null) continue;
    const what = WHAT[`${PROGRAMS_IN}/${name}`];
    if (kinds.length === 0) {
      said.push(`${what} is no program of a Mac`);
    } else if ([...kinds].sort().join(" ") !== Object.keys(MACS).sort().join(" ")) {
      said.push(
        `${what} is built for ${kinds.join(" and ")}${kinds.length === 1 ? ` alone: ${only(kinds)}` : ", not for the two kinds of Mac"}`,
      );
    }
  }

  // The seal: it holds, it is the app's, it covers the app's description, and it has no
  // one's name on it, as 0.1 is packed.
  const { seal, enginesSeal } = found;
  if (!seal.holds) {
    said.push(`the app's seal does not hold: the app is not as it was packed (${seal.said})`);
  }
  if (seal.identifier !== facts.identifier) {
    said.push(`the app is sealed as ${seal.identifier ?? "nothing"}, not as ${facts.identifier}`);
  }
  if (seal.holds && !seal.bound) {
    said.push("the app's description of itself is not under its seal");
  }
  if (seal.holds && !seal.nameless) {
    said.push("the app's seal has a name on it, and 0.1 is packed with no one's");
  }
  if (found.programs["zemp-engine"] !== null && enginesSeal.identifier !== enginesName(facts)) {
    said.push(
      `the engine program is sealed as ${enginesSeal.identifier ?? "nothing"}, not as ${enginesName(facts)}`,
    );
  }

  // The notices: the app's own, of this version, naming every thing the kept list has.
  if (found.notices !== null) {
    const head = `${facts.name} ${facts.version}: notices\n`;
    if (!found.notices.startsWith(head)) {
      said.push(
        `the app's notices begin ${JSON.stringify(found.notices.slice(0, head.length))}, not ${JSON.stringify(head)}`,
      );
    }
    const unnamed = kept.filter((row) => !found.notices.includes(`\n${row.name} ${row.version}\n`));
    if (kept.length === 0) said.push(`the kept list of what the app carries (${KEPT}) has no row`);
    for (const row of unnamed.slice(0, 5)) {
      said.push(
        `the app's notices do not name ${row.name} ${row.version}, which ${KEPT} says the app carries`,
      );
    }
    if (unnamed.length > 5) said.push(`and ${unnamed.length - 5} more that ${KEPT} has`);
  }
  if (found.librarys !== null && found.librarys < 100_000) {
    said.push(
      `the notices of the Rust standard library are ${found.librarys} bytes, which is not the file the compiler comes with`,
    );
  }
  return said;
}

/**
 * The halves of the app to try on this Mac, and what is said of a half left untried.
 * `asked` is the half asked for, or null; `translator` is whether this Mac, with Apple's
 * processor, can run a program built for Intel's.
 */
export function halvesToTry(asked, host, translator) {
  if (asked !== null) {
    if (asked === "arm64" && host !== "arm64") {
      return { fault: "the half for Apple's processor cannot run on a Mac with Intel's" };
    }
    if (asked === "x86_64" && host === "arm64" && !translator) {
      return {
        fault:
          "the half for Intel's processor needs the system's translator, which this Mac has not",
      };
    }
    return { halves: [asked], untried: [] };
  }
  if (host === "arm64") {
    return translator
      ? { halves: ["arm64", "x86_64"], untried: [] }
      : {
          halves: ["arm64"],
          untried: ["the half for Intel's processor: this Mac has not the system's translator"],
        };
  }
  return {
    halves: ["x86_64"],
    untried: ["the half for Apple's processor: a Mac with Intel's cannot run it"],
  };
}

/** The page's first file as it was built with a half, in the folder `--pages` names. */
export const pageOf = (pages, half) => path.join(pages, `${half}.html`);

/** Of the halves to be tried, those whose page the folder lacks, each said; none without a folder. */
export function pagesLacking(pages, halves, exists) {
  if (pages === null) return [];
  return halves
    .filter((half) => !exists(pageOf(pages, half)))
    .map(
      (half) => `the page as built with the half for ${half} is not there: ${pageOf(pages, half)}`,
    );
}

/**
 * What is wrong with what the engine program inside the app answered, for one half.
 * `version` and `proof` are how `--version` and `--selftest` ended (`code`, `out`, `err`).
 */
export function engineFaults(half, version, proof, facts) {
  const said = [];
  const named = `zemp-engine ${facts.version}, Zeff ${facts.engine}\n`;
  if (version.code !== 0 || version.out !== named) {
    said.push(
      `asked which program it is, the engine program in the app ended with ${version.code} and said ${JSON.stringify(version.out)}, not ${JSON.stringify(named)}`,
    );
  }
  const sentence = conformant(facts.cases, facts.engine, PROCESSORS[half]);
  if (proof.code !== 0 || proof.out !== sentence) {
    said.push(
      `asked to prove itself, the engine program in the app ended with ${proof.code} and said ${JSON.stringify(proof.out)}, not ${JSON.stringify(sentence)}`,
    );
  }
  if (proof.err !== "") {
    said.push(`asked to prove itself, the engine program in the app said beside: ${proof.err}`);
  }
  return said;
}

/**
 * Whether the engine's test of the program packed into the app ran, alone, and passed: read
 * from what the test tool printed, which on some computers is written in colours.
 */
export function passedAlone(printed) {
  // The marks that colour a line are no part of what it says.
  // eslint-disable-next-line no-control-regex
  const plain = printed.replace(/\u001b\[[0-9;]*m/g, "");
  return /^\s*Tests\s+1 passed\b/m.test(plain) && !/\bfailed\b/.test(plain);
}

function failing(faults) {
  console.error(`the trial of the disk image: ${faults.length} fault(s)`);
  for (const fault of faults) console.error(`  ${fault}`);
  process.exit(1);
}

/** The image closed, asked again where the disk is busy, and at last without asking. */
function closed(volume) {
  for (let again = 0; again < 4; again += 1) {
    const done = ran("/usr/bin/hdiutil", ["detach", volume, ...(again === 3 ? ["-force"] : [])]);
    if (done.ok) return true;
    spawnSync("/bin/sleep", ["3"]);
  }
  return false;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const { given, values, flags } = wordsOf(
    process.argv.slice(2),
    ["--half", "--pages"],
    ["--quiet"],
  );
  const quiet = flags.includes("quiet");
  const asked = values.half ?? null;
  // `--pages` names a folder that holds, for each half, the page's first file as it was built
  // with that half (`arm64.html`, `x86_64.html`): each half of an image packed from two Macs'
  // builds carries the page its own Mac built. Without it, the page is this folder's build.
  const pages = values.pages === undefined ? null : path.resolve(values.pages);
  if (given.length > 1 || (asked !== null && !(asked in PROCESSORS)) || values.pages === "") {
    console.error(
      "usage: node tools/try-image.mjs [the image] [--half arm64|x86_64] [--pages a folder] [--quiet]",
    );
    process.exit(2);
  }
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const facts = {
    ...factsOf(root),
    engine: read("base.json").zeff.version,
    cases: published(zeffSource(root)).size,
  };
  const image = path.resolve(given[0] ?? path.join(root, PACKED, imageName(facts)));
  if (!fs.existsSync(image)) failing([`the image is not there: ${image} (npm run pack)`]);
  const host = hostKind();
  const translator =
    host === "arm64" && ran("/usr/bin/arch", ["-x86_64", "/usr/bin/true"]).ok === true;
  const { halves, untried, fault } = halvesToTry(asked, host, translator);
  if (fault !== undefined) failing([fault]);
  const lacking = pagesLacking(pages, halves, (file) => fs.existsSync(file));
  if (lacking.length > 0) failing(lacking);

  // The image opened where the Finder does not show it, the app copied out, the image closed.
  const work = path.join(root, "node_modules/.cache/zemp-desktop/try-image");
  const volume = path.join(work, "volume");
  if (fs.existsSync(volume) && fs.readdirSync(volume).length > 0) closed(volume);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(volume, { recursive: true });
  const opened = ran("/usr/bin/hdiutil", [
    "attach",
    image,
    "-nobrowse",
    "-readonly",
    "-noautoopen",
    "-mountpoint",
    volume,
  ]);
  if (!opened.ok) failing([`the image could not be opened: ${opened.said}`]);
  const app = path.join(work, "Applications", appName(facts));
  let top;
  let copied = null;
  try {
    top = fs.readdirSync(volume, { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      kind: entry.isSymbolicLink() ? "link" : entry.isDirectory() ? "folder" : "file",
      ...(entry.isSymbolicLink() ? { to: fs.readlinkSync(path.join(volume, entry.name)) } : {}),
    }));
    if (fs.existsSync(path.join(volume, appName(facts)))) {
      fs.mkdirSync(path.dirname(app), { recursive: true });
      copied = ran("/usr/bin/ditto", [path.join(volume, appName(facts)), app]);
    }
  } finally {
    if (!closed(volume))
      console.error(`  (the image could not be closed: it is open at ${volume})`);
  }
  if (copied !== null && !copied.ok) {
    failing([`the app could not be copied out of the image: ${copied.said}`]);
  }

  // 1. What was found, with nothing started.
  const within = (file) => path.join(app, file);
  const there = copied !== null;
  const program = (name) =>
    there && fs.existsSync(within(`${PROGRAMS_IN}/${name}`))
      ? builtFor(fs.readFileSync(within(`${PROGRAMS_IN}/${name}`)))
      : null;
  const noticesAt = within(`${NOTICES_IN}/${NOTICES}`);
  const librarysAt = within(`${NOTICES_IN}/${LIBRARYS}`);
  const found = {
    top,
    files: there ? filesUnder(app) : null,
    info: there && fs.existsSync(within(INFO)) ? infoOf(within(INFO)) : null,
    programs: Object.fromEntries(PROGRAMS.map((name) => [name, program(name)])),
    seal: there ? sealOf(app) : null,
    enginesSeal: there ? sealOf(within(`${PROGRAMS_IN}/zemp-engine`)) : null,
    notices: there && fs.existsSync(noticesAt) ? fs.readFileSync(noticesAt, "utf8") : null,
    librarys: there && fs.existsSync(librarysAt) ? fs.statSync(librarysAt).size : null,
  };
  const kept = keptIn(fs.readFileSync(path.join(root, KEPT), "utf8"));
  const unsound = imageFaults(found, facts, kept);
  if (unsound.length > 0) failing(unsound);

  const engine = within(`${PROGRAMS_IN}/zemp-engine`);
  const tried = [];
  for (const half of halves) {
    const { through, fault: unfit } = halfOf(
      found.programs["zemp-desktop"],
      found.programs["zemp-engine"],
      half,
      host,
    );
    if (unfit !== undefined) failing([unfit]);

    // 2. The engine program inside the app, asked which it is and to prove itself.
    const [command, ...first] = [...through, engine];
    const answer = (word) => {
      const done = spawnSync(command, [...first, word], {
        encoding: "utf8",
        timeout: 1_200_000,
        maxBuffer: 16 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      });
      return { code: done.status, out: done.stdout ?? "", err: done.stderr ?? "" };
    };
    const began = Date.now();
    const unproved = engineFaults(half, answer("--version"), answer("--selftest"), facts);
    if (unproved.length > 0) failing(unproved.map((said) => `the half for ${half}: ${said}`));
    const seconds = Math.round((Date.now() - began) / 1000);

    // 3. The engine program inside the app, started as the system starts an app.
    const started = spawnSync(
      path.join(root, "node_modules/.bin/vitest"),
      ["run", "src/engine/program.node.test.ts", "-t", "packed into the app"],
      {
        cwd: root,
        encoding: "utf8",
        timeout: 600_000,
        env: {
          ...process.env,
          // The report is asked for without colours, and read without them where it has them.
          NO_COLOR: "1",
          ZEMP_DESKTOP_TEST_PACKED: engine,
          ...(through.length === 0 ? {} : { ZEMP_DESKTOP_TEST_HALF: half }),
        },
      },
    );
    if (started.status !== 0 || !passedAlone(started.stdout ?? "")) {
      failing([
        `the half for ${half}: the engine program in the app, started as the system starts an app, did not do as it should: ${`${started.stdout ?? ""}${started.stderr ?? ""}`.trim()}`,
      ]);
    }

    // 4. The app itself, on projects, by its own check of itself.
    if (!quiet) {
      const checked = spawnSync(
        process.execPath,
        [
          path.join(root, "tools/check-app.mjs"),
          within(`${PROGRAMS_IN}/zemp-desktop`),
          "--half",
          half,
          ...(pages === null ? [] : ["--page", pageOf(pages, half)]),
        ],
        { cwd: root, encoding: "utf8", timeout: 3_600_000, maxBuffer: 64 * 1024 * 1024 },
      );
      if (checked.status !== 0) {
        failing([
          `the half for ${half}: the app copied out of the image did not pass its own check: ${`${checked.stdout ?? ""}${checked.stderr ?? ""}`.trim()}`,
        ]);
      }
    }
    tried.push(
      `the half for ${half === "arm64" ? "Apple's processor" : "Intel's processor"}${through.length > 0 && host === "arm64" && half === "x86_64" ? ", through the system's translator" : ""} (the engine's ${facts.cases} cases in ${seconds} seconds)`,
    );
  }
  fs.rmSync(work, { recursive: true, force: true });

  const megabytes = (fs.statSync(image).size / 1_000_000).toFixed(1);
  console.log(
    `the trial of the disk image: ${path.basename(image)}, ${megabytes} MB, holds ${appName(facts)} and the way to the Applications folder, and nothing else; the app, copied out as a reader drags it, holds its two programs, each for both kinds of Mac, its example projects, its notices, which name the ${kept.length} things it carries, and a seal that holds, with no one's name on it; the engine program inside it said which it is, proved itself on every case of the engine, and, started as the system starts an app, started itself in its own environment, learnt the computer's memory and ran a script${quiet ? "" : "; and the app itself passed its own check, all nine starts"}: ${tried.join("; ")}${untried.length > 0 ? `. Not tried: ${untried.join("; ")}` : ""}${quiet ? ". The app itself was not started (--quiet): this is no trial" : ""}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
