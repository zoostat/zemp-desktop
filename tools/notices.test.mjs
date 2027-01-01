// The app's notices (`notices.mjs`): what is refused of the things the app carries, how they
// are held to the kept list, and how their texts are written.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  carriedFaults,
  holdersOf,
  KEPT,
  keptFaults,
  keptIn,
  largerSource,
  LIBRARYS,
  listOf,
  noticesOf,
  standardFor,
  STANDARD,
  textNames,
  tidy,
  TYPE_LICENCE,
  TYPE_LICENCES,
  VERA,
  whereOf,
} from "./notices.mjs";
import { mayCarry, permissive } from "./licences.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FACTS = { version: "0.1.0" };
const MIT = "MIT License\n\nCopyright (c) A. Writer\n\nPermission is hereby granted.\n";
const APACHE = "Apache License\nVersion 2.0, January 2004\n";

/** A crate carried, as it should be. */
const crate = (name, changes = {}) => ({
  kind: "crate",
  name,
  version: "1.0.0",
  licence: "MIT OR Apache-2.0",
  where: "both programs",
  from: "its own",
  texts: [
    { file: "LICENSE-APACHE", text: APACHE },
    { file: "LICENSE-MIT", text: MIT },
  ],
  ...changes,
});
const type = (changes = {}) => ({
  kind: "type",
  name: "Newsreader",
  version: "as Zemp Lite carries it",
  licence: TYPE_LICENCE,
  where: "the page",
  from: "Zemp Lite's",
  texts: [{ file: "Newsreader-OFL.txt", text: "SIL Open Font License\n" }],
  ...changes,
});
const CARRIED = [
  crate("serde"),
  crate("libc", { where: "the engine program, on Intel Macs only" }),
  type(),
  {
    kind: "package",
    name: "svelte",
    version: "5.0.0",
    licence: "MIT",
    where: "the page",
    from: "its own",
    texts: [{ file: "LICENSE.md", text: MIT }],
  },
];

test("the files of a folder that hold a licence or a notice are known by their names", () => {
  assert.deepEqual(
    textNames([
      "Cargo.toml",
      "LICENSE-MIT",
      "license",
      "LICENCE.md",
      "COPYING",
      "NOTICE.txt",
      "UNLICENSE",
      "LICENSE_APACHE-2.0",
      "README.md",
      "licenses.rs",
      "src",
    ]),
    [
      "COPYING",
      "LICENCE.md",
      "LICENSE-MIT",
      "LICENSE_APACHE-2.0",
      "NOTICE.txt",
      "UNLICENSE",
      "license",
    ],
  );
});

test("the standard text given for a package with none is of a licence it offers", () => {
  assert.equal(standardFor("MIT"), "MIT");
  assert.equal(standardFor("Apache-2.0"), "Apache-2.0");
  assert.equal(standardFor("BSD-3-Clause"), "BSD-3-Clause");
  assert.equal(standardFor("Zlib OR Apache-2.0 OR MIT"), "Apache-2.0");
  assert.equal(standardFor("MIT/Apache-2.0"), "Apache-2.0");
  assert.equal(standardFor("Unlicense OR MIT"), "MIT");
  assert.equal(standardFor("BSD-2-Clause"), "BSD-2-Clause");
  assert.equal(standardFor("0BSD OR CC0-1.0"), "0BSD");
  // A licence with an exception is another licence; one offered beside it is given.
  assert.equal(standardFor("Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT"), "Apache-2.0");
  // None is kept for it; or it asks for several at once, which no one text answers.
  assert.equal(standardFor("Zlib"), null);
  assert.equal(standardFor("Apache-2.0 AND MIT"), null);
  assert.equal(standardFor("(MIT OR Apache-2.0) AND Unicode-3.0"), null);
  assert.equal(standardFor("Apache-2.0 WITH LLVM-exception"), null);
  assert.equal(standardFor(""), null);
  assert.equal(standardFor(undefined), null);
  // Each standard text is of a licence that is allowed, and is kept.
  for (const licence of STANDARD) {
    assert.ok(permissive(licence), licence);
    const file = licence === "Apache-2.0" ? "LICENSE" : `tools/licence-texts/${licence}.txt`;
    const text = fs.readFileSync(path.join(ROOT, file), "utf8");
    // The shortest of them is one paragraph of leave and one of no warranty.
    assert.ok(text.length > (licence === "0BSD" ? 600 : 1000), file);
    assert.equal(text.includes("{holders}"), licence !== "Apache-2.0", file);
  }
});

test("the holders a manifest names are written without their addresses", () => {
  assert.equal(
    holdersOf(["A. Writer <a@example.org>", "The B Project"]),
    "A. Writer, The B Project",
  );
  assert.equal(holdersOf([]), null);
  assert.equal(holdersOf(undefined), null);
  assert.equal(holdersOf(["<nobody@example.org>"]), null);
});

test("where a crate is carried is said of the programs, of the Macs and of Typst", () => {
  const both = new Set(["the app", "the engine program"]);
  const macs = new Set(["Apple silicon", "Intel"]);
  const none = new Set();
  assert.equal(whereOf(both, macs, false), "both programs");
  assert.equal(whereOf(both, macs, true), "both programs; Typst, in the page");
  assert.equal(whereOf(none, none, true), "Typst, in the page");
  assert.equal(
    whereOf(new Set(["the app"]), new Set(["Intel"]), false),
    "the app, on Intel Macs only",
  );
});

test("a text is compared and written with one kind of line end and one at its foot", () => {
  assert.equal(tidy("\uFEFFa  \r\nb\t\r\n\r\n\r\n"), "a\nb\n");
  assert.equal(tidy("a\n\nb"), "a\n\nb\n");
});

test("things carried under licences that are allowed, each with its text, pass", () => {
  assert.deepEqual(carriedFaults(CARRIED), []);
  // One of the terms offered is enough.
  assert.deepEqual(carriedFaults([crate("either", { licence: "MIT OR GPL-3.0-only" })]), []);
});

test("a licence that is not permissive is refused", () => {
  assert.deepEqual(carriedFaults([crate("copyleft", { licence: "GPL-3.0-only" })]), [
    'copyleft 1.0.0 (both programs) is under "GPL-3.0-only", which is not a permissive licence',
  ]);
  for (const licence of [
    "MPL-2.0",
    "LGPL-2.1-or-later",
    "AGPL-3.0",
    "MIT AND GPL-2.0",
    "OFL-1.1",
  ]) {
    assert.equal(carriedFaults([crate("one", { licence })]).length, 1, licence);
  }
  assert.deepEqual(carriedFaults([crate("silent", { licence: "" })]), [
    "silent 1.0.0 (both programs) is under no licence it states, which is not a permissive licence",
  ]);
  // Type is carried under its own two licences and under no other, a permissive one neither.
  assert.deepEqual(carriedFaults([type({ licence: VERA })]), []);
  assert.deepEqual(carriedFaults([type({ licence: "MIT" })]), [
    'Newsreader as Zemp Lite carries it (the page) is under "MIT", which is not one of those type is carried under (OFL-1.1, Bitstream-Vera)',
  ]);
});

test("a thing with no text of its licence is refused", () => {
  assert.deepEqual(carriedFaults([crate("bare", { texts: [] })]), [
    "bare 1.0.0 (both programs): no text of its licence was found",
  ]);
  assert.deepEqual(
    carriedFaults([
      crate("bare", {
        texts: [],
        why: 'its package holds none, and no standard text is kept for "Zlib"',
      }),
    ]),
    [
      'bare 1.0.0 (both programs): no text of its licence was found: its package holds none, and no standard text is kept for "Zlib"',
    ],
  );
  assert.equal(
    carriedFaults([crate("empty", { texts: [{ file: "LICENSE", text: " \n" }] })]).length,
    1,
  );
});

test("the kept list is read back as it was written", () => {
  const rows = keptIn(listOf(CARRIED, FACTS));
  assert.deepEqual(
    rows.map(
      (row) => `${row.kind}: ${row.name} ${row.version} [${row.licence}] ${row.where}; ${row.text}`,
    ),
    [
      "type: Newsreader as Zemp Lite carries it [OFL-1.1] the page; Zemp Lite's",
      "package: svelte 5.0.0 [MIT] the page; its own",
      "crate: libc 1.0.0 [MIT OR Apache-2.0] the engine program, on Intel Macs only; its own",
      "crate: serde 1.0.0 [MIT OR Apache-2.0] both programs; its own",
    ],
  );
  // A bar in a name or a licence is not read as the end of a cell.
  const odd = [crate("a|b", { licence: "MIT | Apache-2.0" })];
  const [row] = keptIn(listOf(odd, FACTS));
  assert.equal(row.name, "a|b");
  assert.equal(row.licence, "MIT | Apache-2.0");
});

test("what is carried and is in the kept list, with nothing more, passes", () => {
  assert.deepEqual(keptFaults(CARRIED, listOf(CARRIED, FACTS), FACTS), []);
});

test("a dependency missing from the list is refused, and so is one that went or changed", () => {
  const kept = listOf(CARRIED, FACTS);
  const again = "read each licence that is new, then write the list again: `npm run notices:write`";
  assert.deepEqual(keptFaults(CARRIED, null, FACTS), [
    `${KEPT} is not there: write it with \`npm run notices:write\``,
  ]);
  // One arrives.
  assert.deepEqual(keptFaults([...CARRIED, crate("newcomer")], kept, FACTS), [
    `newcomer 1.0.0 (both programs, under "MIT OR Apache-2.0") is carried and is not in ${KEPT}`,
    again,
  ]);
  // One comes at another version: the new is not listed, and the old is no longer carried.
  const moved = CARRIED.map((thing) =>
    thing.name === "serde" ? { ...thing, version: "1.0.1" } : thing,
  );
  assert.deepEqual(keptFaults(moved, kept, FACTS), [
    `serde 1.0.1 (both programs, under "MIT OR Apache-2.0") is carried and is not in ${KEPT}`,
    `serde 1.0.0 is in ${KEPT} and is no longer carried`,
    again,
  ]);
  // One goes.
  assert.deepEqual(keptFaults(CARRIED.slice(1), kept, FACTS), [
    `serde 1.0.0 is in ${KEPT} and is no longer carried`,
    again,
  ]);
  // One changes its licence, where it is carried, or where its text comes from.
  const changed = (changes) =>
    keptFaults(
      CARRIED.map((thing) => (thing.name === "serde" ? { ...thing, ...changes } : thing)),
      kept,
      FACTS,
    );
  assert.deepEqual(changed({ licence: "MIT" }), [
    `serde 1.0.0: its licence is "MIT", and ${KEPT} has "MIT OR Apache-2.0"`,
    again,
  ]);
  assert.deepEqual(changed({ where: "the app" }), [
    `serde 1.0.0: where it is carried is "the app", and ${KEPT} has "both programs"`,
    again,
  ]);
  assert.deepEqual(changed({ from: "the standard text of MIT" }), [
    `serde 1.0.0: where its text comes from is "the standard text of MIT", and ${KEPT} has "its own"`,
    again,
  ]);
  // The list changed by hand where no row is, or written for another version of the app.
  assert.deepEqual(
    keptFaults(CARRIED, kept.replace("permissive only", "permissive mostly"), FACTS),
    [`${KEPT} is not as the tool writes it`, again],
  );
  assert.equal(keptFaults(CARRIED, kept, { version: "0.2.0" }).length, 2);
});

test("the notices name every thing carried and hold each text once", () => {
  const standard = crate("bare", {
    licence: "MIT",
    from: "the standard text of MIT",
    standard: "MIT",
    holders: "B. Writer",
    texts: [{ file: "the standard text of MIT", text: MIT.replace("A. Writer", "B. Writer") }],
  });
  const library = {
    kind: "toolchain",
    name: "The Rust standard library",
    version: "1.99.1",
    licence: "Apache-2.0 OR MIT",
    where: "both programs",
    from: "the compiler's own notices",
    texts: [{ file: LIBRARYS, text: "<html>very long</html>" }],
  };
  // The same text under another line end is the same text.
  const other = crate("other", {
    texts: [{ file: "LICENSE", text: APACHE.replace(/\n/g, "\r\n") }],
  });
  const { text, texts } = noticesOf([...CARRIED, standard, library, other], FACTS);
  // The Apache text, one writer's MIT text, the other's, and the type's: four.
  assert.equal(texts, 4);
  for (const thing of [...CARRIED, standard, library, other]) {
    assert.ok(text.includes(`\n${thing.name} ${thing.version}\n`), thing.name);
  }
  assert.equal(text.split(APACHE).length - 1, 1);
  assert.equal(text.split("Copyright (c) A. Writer").length - 1, 1);
  assert.equal(text.split("Copyright (c) B. Writer").length - 1, 1);
  // The texts are numbered as they are first met: the type's, the page's, then the crates'.
  assert.match(text, /Text 1, of: Newsreader as Zemp Lite carries it\n/);
  assert.match(text, /Text 2, of: svelte 5\.0\.0; libc 1\.0\.0; serde 1\.0\.0\n/);
  assert.match(text, /Text 4, of: libc 1\.0\.0; other 1\.0\.0; serde 1\.0\.0\n/);
  assert.match(
    text,
    /bare 1\.0\.0\n {4}licence: MIT\n {4}carried in: both programs\n {4}by: B\. Writer\n {4}its package holds no text of its licence; the standard text of MIT is given\n {4}text \d \(the standard text of MIT\)\n/,
  );
  // The standard library's notices are a file of their own, named and not copied in.
  assert.ok(text.includes(`    its notices: the file ${LIBRARYS}\n`));
  assert.ok(!text.includes("very long"));
  assert.ok(text.startsWith("Zemp Desktop 0.1.0: notices\n"));
});

test("a crate of a larger source finds its text there, and a crate of the registry is its own", () => {
  const root = "/Users/reader/dev/zemp-desktop";
  const home = "/Users/reader/.cargo";
  assert.equal(largerSource(`${root}/src-tauri/core`, root, home), root);
  assert.equal(largerSource(`${root}/lite/worker`, root, home), root);
  assert.equal(
    largerSource(`${home}/git/checkouts/zeff-d1/80a8f9f/crates/zeff-core`, root, home),
    `${home}/git/checkouts/zeff-d1/80a8f9f`,
  );
  assert.equal(
    largerSource(`${home}/registry/src/index.crates.io-1/serde-1.0.0`, root, home),
    null,
  );
  assert.equal(largerSource(`${root}-other/crate`, root, home), null);
});

test("the kept list of this repository names only licences that are allowed", () => {
  const rows = keptIn(fs.readFileSync(path.join(ROOT, KEPT), "utf8"));
  assert.ok(rows.length > 200, `${rows.length} rows`);
  for (const row of rows) {
    assert.ok(
      row.kind === "type" ? TYPE_LICENCES.includes(row.licence) : mayCarry(row.name, row.licence),
      `${row.name} ${row.version}: ${row.licence}`,
    );
  }
});
