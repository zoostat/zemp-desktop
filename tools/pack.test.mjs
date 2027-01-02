// The pack tool (`pack.mjs`) and the trial of a disk image (`try-image.mjs`): what each
// refuses, told as what it is. The packing itself and the trial are run by hand and on
// GitHub (`npm run pack`, `npm run try:image`), since they need the app built for both
// kinds of Mac.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { halfOf, wordsOf } from "./check-app.mjs";
import { LIBRARYS, NOTICES } from "./notices.mjs";
import {
  appName,
  builtAt,
  enginesName,
  factsOf,
  halvesOf,
  imageName,
  INFO,
  infoFaults,
  NOTICES_IN,
  packedFiles,
  RESOURCES,
  skeletonFaults,
} from "./pack.mjs";
import {
  engineFaults,
  halvesToTry,
  imageFaults,
  pageOf,
  pagesLacking,
  passedAlone,
  WHAT,
} from "./try-image.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// The tools read Zemp Lite's sources, and a job on GitHub has them only where it asks for the
// base: the job that packs the image did not, and failed there alone (step 27).
test("every job on GitHub that runs a tool of this repository has the base", () => {
  const folder = path.join(ROOT, ".github/workflows");
  let held = 0;
  for (const file of fs.readdirSync(folder)) {
    const text = fs.readFileSync(path.join(folder, file), "utf8");
    const jobs = text
      .slice(text.indexOf("\njobs:\n"))
      .split(/\n(?= {2}[\w-]+:\n)/)
      .slice(1);
    for (const job of jobs) {
      if (!/\b(node tools\/|npm (run|test))/.test(job)) continue;
      assert.match(job, /\n {10}submodules: true\n/, `${file}: ${job.split("\n")[0].trim()}`);
      held += 1;
    }
  }
  assert.ok(held >= 4, `${held} jobs were read`);
});
const FACTS = {
  name: "Zemp Desktop",
  identifier: "dev.zeff-lang.zemp-desktop",
  version: "0.1.0",
  minimum: "12.0",
  engine: "0.11.0",
  cases: 765,
};
const INFO_READ = {
  CFBundleIdentifier: "dev.zeff-lang.zemp-desktop",
  CFBundleName: "Zemp Desktop",
  CFBundleDisplayName: "Zemp Desktop",
  CFBundleExecutable: "zemp-desktop",
  CFBundlePackageType: "APPL",
  CFBundleShortVersionString: "0.1.0",
  CFBundleVersion: "0.1.0",
  CFBundleIconFile: "icon.icns",
  LSMinimumSystemVersion: "12.0",
  NSHighResolutionCapable: true,
};
const SEAL = {
  holds: true,
  said: "valid on disk",
  identifier: "dev.zeff-lang.zemp-desktop",
  nameless: true,
  bound: true,
};
const KEPT = [
  { name: "serde", version: "1.0.230" },
  { name: "Zemp Lite", version: "0.4.1, commit 6a7aab7" },
];
const NOTICES_TEXT =
  "Zemp Desktop 0.1.0: notices\n\nserde 1.0.230\n    licence: MIT\nZemp Lite 0.4.1, commit 6a7aab7\n    licence: Apache-2.0\n";

/** An image as it should be found, with what a test changes in it. */
const found = (changes = {}) => ({
  top: [
    { name: "Applications", kind: "link", to: "/Applications" },
    { name: "Zemp Desktop.app", kind: "folder" },
  ],
  files: packedFiles(),
  info: INFO_READ,
  programs: { "zemp-desktop": ["x86_64", "arm64"], "zemp-engine": ["x86_64", "arm64"] },
  seal: SEAL,
  enginesSeal: { ...SEAL, identifier: "dev.zeff-lang.zemp-desktop.engine" },
  notices: NOTICES_TEXT,
  librarys: 1_499_465,
  ...changes,
});
const without = (file) => packedFiles().filter((one) => one !== file);

test("the app and its image are named from what the repository says the app is", () => {
  const facts = factsOf(ROOT);
  assert.equal(facts.name, "Zemp Desktop");
  assert.equal(facts.identifier, "dev.zeff-lang.zemp-desktop");
  assert.match(facts.version, /^\d+\.\d+\.\d+(-dev)?$/);
  assert.equal(facts.minimum, "12.0");
  assert.equal(appName(FACTS), "Zemp Desktop.app");
  assert.equal(imageName(FACTS), "Zemp-Desktop-0.1.0.dmg");
  assert.equal(enginesName(FACTS), "dev.zeff-lang.zemp-desktop.engine");
  assert.deepEqual(packedFiles(), [
    "Contents/Info.plist",
    "Contents/MacOS/zemp-desktop",
    "Contents/MacOS/zemp-engine",
    "Contents/Resources/examples/study-cholera.zip",
    "Contents/Resources/examples/study-engagement.zip",
    "Contents/Resources/examples/study-orings.zip",
    "Contents/Resources/examples/study-return-to-schooling.zip",
    "Contents/Resources/examples/study-star.zip",
    "Contents/Resources/examples/study-training.zip",
    "Contents/Resources/examples/study-two-drugs-for-sleep.zip",
    "Contents/Resources/examples/study-working-from-home.zip",
    "Contents/Resources/icon.icns",
    "Contents/Resources/notices/NOTICES.txt",
    "Contents/Resources/notices/rust-standard-library.html",
    "Contents/_CodeSignature/CodeResources",
  ]);
  // Every file of the app has the words a fault names it by.
  assert.deepEqual(Object.keys(WHAT).sort(), packedFiles());
  assert.equal(`${NOTICES_IN}/${NOTICES}`, "Contents/Resources/notices/NOTICES.txt");
  assert.equal(
    `${NOTICES_IN}/${LIBRARYS}`,
    "Contents/Resources/notices/rust-standard-library.html",
  );
});

test("the four programs are taken where each kind of Mac builds them", () => {
  assert.deepEqual(builtAt("arm64"), [
    "src-tauri/target/release/zemp-desktop",
    "engine/target/release/zemp-engine",
    "src-tauri/target/x86_64-apple-darwin/release/zemp-desktop",
    "engine/target/x86_64-apple-darwin/release/zemp-engine",
  ]);
  assert.deepEqual(builtAt("x86_64"), [
    "src-tauri/target/aarch64-apple-darwin/release/zemp-desktop",
    "engine/target/aarch64-apple-darwin/release/zemp-engine",
    "src-tauri/target/release/zemp-desktop",
    "engine/target/release/zemp-engine",
  ]);
});

test("the programs given are sorted into the halves of the app", () => {
  const given = [
    { file: "/a/zemp-desktop", kinds: ["arm64"] },
    { file: "/a/zemp-engine", kinds: ["arm64"] },
    { file: "/b/zemp-desktop", kinds: ["x86_64"] },
    { file: "/b/zemp-engine", kinds: ["x86_64"] },
  ];
  assert.deepEqual(halvesOf(given), {
    chosen: {
      "zemp-desktop": { arm64: "/a/zemp-desktop", x86_64: "/b/zemp-desktop" },
      "zemp-engine": { arm64: "/a/zemp-engine", x86_64: "/b/zemp-engine" },
    },
    faults: [],
  });
  const faults = (changed) => halvesOf(changed).faults;
  // One half is not given.
  assert.deepEqual(faults(given.slice(0, 3)), ["zemp-engine for x86_64 is not given"]);
  assert.deepEqual(faults([]), [
    "zemp-desktop for arm64 is not given",
    "zemp-desktop for x86_64 is not given",
    "zemp-engine for arm64 is not given",
    "zemp-engine for x86_64 is not given",
  ]);
  // One is not built: said once, as what it is.
  assert.deepEqual(faults([...given.slice(0, 3), { file: "/b/zemp-engine", kinds: null }]), [
    "/b/zemp-engine is not there: build it first",
  ]);
  // The same half twice, and so the other not at all.
  assert.deepEqual(faults([...given.slice(0, 3), { file: "/c/zemp-engine", kinds: ["arm64"] }]), [
    "/c/zemp-engine and /a/zemp-engine are both zemp-engine for arm64: one is to be given",
    "zemp-engine for x86_64 is not given",
  ]);
  // A program for both kinds already, no program at all, another program, another processor.
  assert.deepEqual(
    faults([...given.slice(0, 3), { file: "/b/zemp-engine", kinds: ["x86_64", "arm64"] }]),
    [
      "/b/zemp-engine holds programs for x86_64 and arm64 already: a program for one kind of Mac is to be given",
      "zemp-engine for x86_64 is not given",
    ],
  );
  assert.deepEqual(faults([...given.slice(0, 3), { file: "/b/zemp-engine", kinds: [] }]), [
    "/b/zemp-engine is no program of a Mac",
    "zemp-engine for x86_64 is not given",
  ]);
  assert.deepEqual(faults([...given, { file: "/b/zeff", kinds: ["x86_64"] }]), [
    "/b/zeff is neither of the app's programs (zemp-desktop, zemp-engine)",
  ]);
  assert.deepEqual(faults([...given.slice(0, 3), { file: "/b/zemp-engine", kinds: ["kind 18"] }]), [
    "/b/zemp-engine is built for a processor that is no Mac's (kind 18)",
    "zemp-engine for x86_64 is not given",
  ]);
});

test("the app's folder as the builder wrote it is packed only if every file in it is known", () => {
  const written = [INFO, "Contents/MacOS/zemp-desktop", ...RESOURCES];
  assert.deepEqual(skeletonFaults(written), []);
  // The engine program laid there by `npm run app` is laid anew.
  assert.deepEqual(skeletonFaults([...written, "Contents/MacOS/zemp-engine"]), []);
  assert.deepEqual(skeletonFaults(written.slice(1)), [
    "the app's folder as the builder wrote it has no Contents/Info.plist",
  ]);
  // An example project that is missing is told, as anything missing is.
  assert.deepEqual(skeletonFaults(written.filter((file) => !file.endsWith("cholera.zip"))), [
    "the app's folder as the builder wrote it has no Contents/Resources/examples/study-cholera.zip",
  ]);
  assert.deepEqual(skeletonFaults([...written, "Contents/Resources/other.dat"]), [
    "the app's folder as the builder wrote it holds Contents/Resources/other.dat, which the pack tool does not know: it packs nothing unseen",
  ]);
});

test("the app's description of itself is held to what the repository says the app is", () => {
  assert.deepEqual(infoFaults(INFO_READ, FACTS), []);
  // What the builder writes beside is not this check's.
  assert.deepEqual(infoFaults({ ...INFO_READ, LSRequiresCarbon: true }, FACTS), []);
  assert.deepEqual(infoFaults(null, FACTS), [
    "the app's description of itself (Contents/Info.plist) cannot be read",
  ]);
  assert.deepEqual(infoFaults({ ...INFO_READ, CFBundleShortVersionString: "0.0.9" }, FACTS), [
    'the app\'s description of itself has CFBundleShortVersionString as "0.0.9", not "0.1.0"',
  ]);
  assert.deepEqual(infoFaults({ ...INFO_READ, LSMinimumSystemVersion: undefined }, FACTS), [
    'the app\'s description of itself has LSMinimumSystemVersion as undefined, not "12.0"',
  ]);
  assert.equal(infoFaults({}, FACTS).length, 10);
});

test("an image as it is packed has no fault", () => {
  assert.deepEqual(imageFaults(found(), FACTS, KEPT), []);
});

test("each thing an image could lack is told as what it is", () => {
  const faults = (changes) => imageFaults(found(changes), FACTS, KEPT);
  // The image itself.
  assert.deepEqual(
    faults({ top: [{ name: "Applications", kind: "link", to: "/Applications" }], files: null }),
    ["the image has no Zemp Desktop.app"],
  );
  assert.deepEqual(faults({ top: [{ name: "Zemp Desktop.app", kind: "folder" }] }), [
    "the image has no way to the Applications folder, to drag the app onto",
  ]);
  assert.deepEqual(
    faults({
      top: [
        { name: "Applications", kind: "link", to: "/Users/Shared" },
        { name: "Zemp Desktop.app", kind: "folder" },
      ],
    }),
    ["the image's Applications is a way to /Users/Shared, not the way to /Applications"],
  );
  assert.deepEqual(
    faults({
      top: [
        { name: "Applications", kind: "folder" },
        { name: "Zemp Desktop.app", kind: "folder" },
        { name: ".DS_Store", kind: "file" },
      ],
    }),
    [
      "the image's Applications is a folder, not the way to /Applications",
      "the image holds .DS_Store, which is not of it",
    ],
  );
  // Each file of the app.
  for (const [file, what] of Object.entries(WHAT)) {
    const said = faults({
      files: without(file),
      ...(file === INFO ? { info: null } : {}),
      ...(file.endsWith("zemp-desktop")
        ? { programs: { "zemp-desktop": null, "zemp-engine": ["arm64", "x86_64"] } }
        : {}),
      ...(file.endsWith("zemp-engine")
        ? { programs: { "zemp-desktop": ["arm64", "x86_64"], "zemp-engine": null } }
        : {}),
      ...(file.endsWith(NOTICES) ? { notices: null } : {}),
      ...(file.endsWith(LIBRARYS) ? { librarys: null } : {}),
    });
    assert.deepEqual(said, [`the app has no ${file}: ${what}`], file);
  }
  assert.deepEqual(faults({ files: [...packedFiles(), "Contents/MacOS/zeff"] }), [
    "the app holds Contents/MacOS/zeff, which is not of it",
  ]);
  assert.deepEqual(faults({ info: { ...INFO_READ, CFBundleIdentifier: "dev.other" } }), [
    'the app\'s description of itself has CFBundleIdentifier as "dev.other", not "dev.zeff-lang.zemp-desktop"',
  ]);
  // A program for one kind of Mac alone.
  assert.deepEqual(
    faults({ programs: { "zemp-desktop": ["arm64"], "zemp-engine": ["arm64", "x86_64"] } }),
    [
      "the app's own program is built for arm64 alone: a Mac with Intel's processor could not start it",
    ],
  );
  assert.deepEqual(
    faults({ programs: { "zemp-desktop": ["arm64", "x86_64"], "zemp-engine": ["x86_64"] } }),
    [
      "the engine program is built for x86_64 alone: a Mac with Apple's processor would need the system's translator for it",
    ],
  );
  assert.deepEqual(
    faults({ programs: { "zemp-desktop": ["arm64", "x86_64"], "zemp-engine": [] } }),
    ["the engine program is no program of a Mac"],
  );
  // The seal.
  assert.deepEqual(
    faults({ seal: { ...SEAL, holds: false, said: "a sealed resource is missing or invalid" } }),
    [
      "the app's seal does not hold: the app is not as it was packed (a sealed resource is missing or invalid)",
    ],
  );
  assert.deepEqual(faults({ seal: { ...SEAL, identifier: "zemp_desktop-670b", bound: false } }), [
    "the app is sealed as zemp_desktop-670b, not as dev.zeff-lang.zemp-desktop",
    "the app's description of itself is not under its seal",
  ]);
  assert.deepEqual(faults({ seal: { ...SEAL, nameless: false } }), [
    "the app's seal has a name on it, and 0.1 is packed with no one's",
  ]);
  assert.deepEqual(faults({ enginesSeal: { ...SEAL, identifier: "zemp_engine-12ab" } }), [
    "the engine program is sealed as zemp_engine-12ab, not as dev.zeff-lang.zemp-desktop.engine",
  ]);
  // The notices.
  assert.deepEqual(faults({ notices: NOTICES_TEXT.replace("0.1.0:", "0.0.9:") }), [
    'the app\'s notices begin "Zemp Desktop 0.0.9: notices\\n", not "Zemp Desktop 0.1.0: notices\\n"',
  ]);
  assert.deepEqual(faults({ notices: NOTICES_TEXT.replace("serde 1.0.230", "serde 1.0.229") }), [
    "the app's notices do not name serde 1.0.230, which docs/DEPENDENCIES.md says the app carries",
  ]);
  const many = Array.from({ length: 8 }, (_, at) => ({ name: `crate-${at}`, version: "1.0.0" }));
  assert.equal(imageFaults(found(), FACTS, many).length, 6);
  assert.equal(
    imageFaults(found(), FACTS, many).at(-1),
    "and 3 more that docs/DEPENDENCIES.md has",
  );
  assert.deepEqual(imageFaults(found(), FACTS, []), [
    "the kept list of what the app carries (docs/DEPENDENCIES.md) has no row",
  ]);
  assert.deepEqual(faults({ librarys: 0 }), [
    "the notices of the Rust standard library are 0 bytes, which is not the file the compiler comes with",
  ]);
});

test("the halves tried are those this Mac can run, and a half left out is said", () => {
  assert.deepEqual(halvesToTry(null, "arm64", true), { halves: ["arm64", "x86_64"], untried: [] });
  assert.deepEqual(halvesToTry(null, "arm64", false), {
    halves: ["arm64"],
    untried: ["the half for Intel's processor: this Mac has not the system's translator"],
  });
  assert.deepEqual(halvesToTry(null, "x86_64", false), {
    halves: ["x86_64"],
    untried: ["the half for Apple's processor: a Mac with Intel's cannot run it"],
  });
  assert.deepEqual(halvesToTry("x86_64", "arm64", true), { halves: ["x86_64"], untried: [] });
  assert.deepEqual(halvesToTry("arm64", "arm64", false), { halves: ["arm64"], untried: [] });
  assert.equal(
    halvesToTry("arm64", "x86_64", false).fault,
    "the half for Apple's processor cannot run on a Mac with Intel's",
  );
  assert.equal(
    halvesToTry("x86_64", "arm64", false).fault,
    "the half for Intel's processor needs the system's translator, which this Mac has not",
  );
});

test("each half is checked against the page it was built with, where a folder of pages is named", () => {
  // The words of a start: what is no option, the value after an option, and a flag.
  assert.deepEqual(
    wordsOf(
      ["image.dmg", "--half", "x86_64", "--quiet", "--pages", "pages"],
      ["--half", "--pages"],
      ["--quiet"],
    ),
    { given: ["image.dmg"], values: { half: "x86_64", pages: "pages" }, flags: ["quiet"] },
  );
  assert.deepEqual(wordsOf([], ["--half"]), { given: [], values: {}, flags: [] });
  // An option with nothing after it has the empty text, which is no half and no folder.
  assert.deepEqual(wordsOf(["--page"], ["--half", "--page"]), {
    given: [],
    values: { page: "" },
    flags: [],
  });
  // A flag the tool does not know is left among what was given, and is refused as too much.
  assert.deepEqual(wordsOf(["a", "--other"], ["--half"]).given, ["a", "--other"]);

  assert.equal(pageOf("/pages", "arm64"), "/pages/arm64.html");
  // No folder named: the page is this folder's own build, and nothing can lack.
  assert.deepEqual(
    pagesLacking(null, ["arm64", "x86_64"], () => false),
    [],
  );
  assert.deepEqual(
    pagesLacking("/pages", ["arm64", "x86_64"], () => true),
    [],
  );
  assert.deepEqual(
    pagesLacking("/pages", ["arm64", "x86_64"], (file) => file.endsWith("arm64.html")),
    ["the page as built with the half for x86_64 is not there: /pages/x86_64.html"],
  );
});

test("a half of the app is started as it is, or chosen by the system's own tool", () => {
  const both = ["x86_64", "arm64"];
  // A program for one kind of Mac, as the routine builds it.
  assert.deepEqual(halfOf(["arm64"], ["arm64"], null, "arm64"), { half: "arm64", through: [] });
  assert.deepEqual(halfOf(["x86_64"], ["x86_64"], null, "x86_64"), { half: "x86_64", through: [] });
  assert.deepEqual(halfOf(["x86_64"], ["x86_64"], "x86_64", "arm64"), {
    half: "x86_64",
    through: [],
  });
  // One for both kinds, as the app is packed.
  assert.deepEqual(halfOf(both, ["arm64", "x86_64"], null, "arm64"), {
    half: "arm64",
    through: ["/usr/bin/arch", "-arm64"],
  });
  assert.deepEqual(halfOf(both, both, "x86_64", "arm64"), {
    half: "x86_64",
    through: ["/usr/bin/arch", "-x86_64"],
  });
  assert.deepEqual(halfOf(both, both, null, "x86_64"), {
    half: "x86_64",
    through: ["/usr/bin/arch", "-x86_64"],
  });
  // What cannot be tried.
  assert.equal(
    halfOf(["arm64"], ["x86_64"], null, "arm64").fault,
    "the app is built for arm64, and the engine program beside it for x86_64: both are to be built for the same processors",
  );
  assert.equal(
    halfOf(both, ["arm64"], null, "arm64").fault,
    "the app is built for x86_64 and arm64, and the engine program beside it for arm64: both are to be built for the same processors",
  );
  assert.equal(
    halfOf([], [], null, "arm64").fault,
    "the app is built for no processor of a Mac, and the engine program beside it for no processor of a Mac: both are to be built for the same processors",
  );
  assert.equal(
    halfOf(["arm64"], ["arm64"], null, "x86_64").fault,
    "the app is built for arm64, and this Mac's processor is x86_64: it cannot be tried here",
  );
  assert.equal(
    halfOf(["arm64"], ["arm64"], "x86_64", "arm64").fault,
    "the half for x86_64 is asked for, and the app is built for arm64",
  );
  assert.equal(
    halfOf(both, both, "arm64", "x86_64").fault,
    "the half for arm64 cannot run on this Mac, whose processor is x86_64",
  );
  assert.equal(
    halfOf(["kind 18"], ["kind 18"], null, "arm64").fault,
    "the app is built for kind 18, which is not a Mac's one or two",
  );
});

test("the engine program in the app is held to its name and to the sentence of its half", () => {
  const version = { code: 0, out: "zemp-engine 0.1.0, Zeff 0.11.0\n", err: "" };
  const proof = (processor) => ({
    code: 0,
    out: `conformant: 765 of 765 cases match the published results of Zeff 0.11.0 on this machine (${processor})\n`,
    err: "",
  });
  assert.deepEqual(engineFaults("arm64", version, proof("ARM64"), FACTS), []);
  assert.deepEqual(engineFaults("x86_64", version, proof("x86-64"), FACTS), []);
  // The other half ran than the one asked for.
  assert.equal(engineFaults("x86_64", version, proof("ARM64"), FACTS).length, 1);
  assert.match(
    engineFaults("x86_64", version, proof("ARM64"), FACTS)[0],
    /^asked to prove itself, the engine program in the app ended with 0 and said "conformant: 765 of 765 .*\(ARM64\)\\n", not "conformant: .*\(x86-64\)\\n"$/,
  );
  assert.equal(
    engineFaults("arm64", { ...version, out: "zemp-engine 0.0.9\n" }, proof("ARM64"), FACTS).length,
    1,
  );
  assert.equal(engineFaults("arm64", version, { ...proof("ARM64"), code: 1 }, FACTS).length, 1);
  assert.deepEqual(
    engineFaults("arm64", version, { ...proof("ARM64"), err: "a warning\n" }, FACTS),
    ["asked to prove itself, the engine program in the app said beside: a warning\n"],
  );
});

test("the engine's test of the packed program is read through the colours of its report", () => {
  const plain =
    " ✓ src/engine/program.node.test.ts (75 tests | 74 skipped) 95ms\n\n Test Files  1 passed (1)\n      Tests  1 passed | 74 skipped (75)\n";
  // As GitHub's Macs print it: every word between marks of colour.
  const coloured =
    "\u001b[2m Test Files \u001b[22m \u001b[1m\u001b[32m1 passed\u001b[39m\u001b[22m\u001b[90m (1)\u001b[39m\n\u001b[2m      Tests \u001b[22m \u001b[1m\u001b[32m1 passed\u001b[39m\u001b[22m\u001b[2m | \u001b[22m\u001b[33m74 skipped\u001b[39m\u001b[90m (75)\u001b[39m\n";
  assert.equal(passedAlone(plain), true);
  assert.equal(passedAlone(coloured), true);
  // None ran, more than the one ran, or it failed.
  assert.equal(passedAlone(" Test Files  1 skipped (1)\n      Tests  75 skipped (75)\n"), false);
  assert.equal(passedAlone(" Test Files  1 passed (1)\n      Tests  75 passed (75)\n"), false);
  assert.equal(
    passedAlone(" Test Files  1 failed (1)\n      Tests  1 failed | 74 skipped (75)\n"),
    false,
  );
  assert.equal(passedAlone(""), false);
});
