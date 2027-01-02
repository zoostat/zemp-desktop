// The check of the build (`check-bundle.mjs`), held to what it passes and what it refuses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { counted, faults, LED, placed } from "./check-bundle.mjs";

/** A build as it should be: Desktop's root, Lite's editor, and one copy of each library. */
const graph = {
  "\0vite/modulepreload-polyfill.js": [],
  "index.html": ["\0vite/modulepreload-polyfill.js", "src/main.ts"],
  "src/main.ts": [
    "lite/src/theme/base.css",
    "node_modules/svelte/src/index-client.js",
    "src/app/App.svelte",
  ],
  "src/app/App.svelte": [
    "lite/src/editor/Editor.svelte",
    "node_modules/svelte/src/index-client.js",
    "src/app/App.svelte?svelte&type=style&lang.css",
  ],
  "src/app/App.svelte?svelte&type=style&lang.css": [],
  "lite/src/editor/Editor.svelte": [
    "\0virtual:zemp-coming-from",
    "lite/src/theme/tokens.ts",
    "node_modules/@codemirror/state/dist/index.js",
    "node_modules/@codemirror/view/dist/index.js",
    "node_modules/svelte/src/index-client.js",
  ],
  "lite/src/theme/base.css": [],
  "node_modules/svelte/src/index-client.js": ["node_modules/svelte/src/internal/client/runtime.js"],
  "node_modules/svelte/src/internal/client/runtime.js": [],
  "node_modules/@codemirror/state/dist/index.js": [],
  "node_modules/@codemirror/view/dist/index.js": [
    "node_modules/@codemirror/state/dist/index.js",
    "node_modules/style-mod/src/style-mod.js",
  ],
  "node_modules/style-mod/src/style-mod.js": [],
};
/** The same build with one module more, or with one module's path changed. */
const withModule = (id, imports = []) => ({ ...graph, [id]: imports });
const moved = (was, now) =>
  Object.fromEntries(
    Object.entries(graph).map(([id, imports]) => [
      id.replace(was, now),
      imports.map((asked) => asked.replace(was, now)),
    ]),
  );
const packages = {
  "node_modules/svelte": { version: "5.57.3", licence: "MIT" },
  "node_modules/@codemirror/state": { version: "6.7.6", licence: "MIT" },
  "node_modules/@codemirror/view": { version: "6.43.15", licence: "MIT" },
  "node_modules/style-mod": { version: "4.1.4", licence: "MIT" },
};
const liteLock = {
  packages: {
    "": { name: "zemp-lite" },
    "node_modules/svelte": { version: "5.57.3" },
    "node_modules/@codemirror/state": { version: "6.7.6" },
    "node_modules/@codemirror/view": { version: "6.43.15" },
    "node_modules/style-mod": { version: "4.1.4" },
  },
};

test("a build with one copy of each library, at Lite's versions, passes", () => {
  assert.deepEqual(faults(graph, packages, liteLock), []);
});

test("where a module comes from is read from its path, whatever follows a question mark", () => {
  assert.deepEqual(placed("src/app/App.svelte?svelte&type=style&lang.css"), { kind: "own" });
  assert.deepEqual(placed("lite/src/editor/Editor.svelte"), { kind: "lite" });
  // Lite's example projects and the project of its tests are not Lite's source for this
  // build, which reads none of them (until Zemp Lite 0.4.1 its Paper read a sample as text).
  // Nor is the glue of Lite's engine in a browser: this build has no place for it. And a
  // package linked from Lite's folder is a package linked from the wrong place.
  assert.deepEqual(placed("lite/examples/studies/star/scripts/1_the_experiment.zeff?raw"), {
    kind: "outside",
  });
  assert.deepEqual(placed("lite/tests/sandbox/scripts/paper.zeff?raw"), { kind: "outside" });
  // The worker, the fonts, the template and the words of Lite's Paper module are Lite's
  // source. Its built half lies apart, the module and the pictures of the notation it set;
  // its Rust sources and its tests have no place here.
  assert.deepEqual(placed("lite/paper/js/worker.js"), { kind: "lite" });
  assert.deepEqual(placed("lite/paper/templates/article.typ?raw"), { kind: "lite" });
  assert.deepEqual(placed("target/paper/pkg/web/zemp_paper.js"), { kind: "typst" });
  assert.deepEqual(placed("target/paper/pkg/math/pictures.json?url"), { kind: "typst" });
  assert.deepEqual(placed("target/paper/pkg/node/zemp_paper.js"), { kind: "outside" });
  assert.deepEqual(placed("lite/paper/pkg/web/zemp_paper.js"), { kind: "outside" });
  assert.deepEqual(placed("lite/paper/pkg/math/pictures.json?url"), { kind: "outside" });
  assert.deepEqual(placed("lite/paper/src/lib.rs"), { kind: "outside" });
  assert.deepEqual(placed("target/release/other.js"), { kind: "outside" });
  // The design's table of methods is carried, by its name, and nothing else of `docs`.
  assert.deepEqual(placed("docs/design/methods.json"), { kind: "design" });
  assert.deepEqual(placed("docs/design/methods.json?raw"), { kind: "design" });
  assert.deepEqual(placed("docs/design/other.json"), { kind: "outside" });
  // The kept pictures of the app are carried for its own pages of Help, and no other test file.
  assert.deepEqual(placed("tests/browser/pictures/project-data-light-webkit.png?url"), {
    kind: "picture",
  });
  assert.deepEqual(placed("tests/browser/pictures/project-data-dark-webkit.png?url"), {
    kind: "outside",
  });
  assert.deepEqual(placed("tests/browser/core.ts"), { kind: "outside" });
  assert.deepEqual(placed("docs/decisions.md?raw"), { kind: "outside" });
  assert.deepEqual(placed("lite/docs/design/methods.json"), { kind: "outside" });
  assert.deepEqual(placed("lite/worker/js/host.mjs"), { kind: "outside" });
  assert.deepEqual(placed("lite/tools/keeper.js"), { kind: "outside" });
  assert.deepEqual(placed("lite/node_modules/style-mod/src/style-mod.js"), {
    kind: "package",
    name: "style-mod",
    dir: "lite/node_modules/style-mod",
  });
  assert.deepEqual(placed("\0virtual:zemp-coming-from"), { kind: "made" });
  assert.deepEqual(placed("node_modules/@codemirror/view/dist/index.js"), {
    kind: "package",
    name: "@codemirror/view",
    dir: "node_modules/@codemirror/view",
  });
  assert.deepEqual(placed("node_modules/a/node_modules/crelt/index.js"), {
    kind: "package",
    name: "crelt",
    dir: "node_modules/a/node_modules/crelt",
  });
});

test("the modules are counted by where they come from", () => {
  const count = counted(graph);
  assert.equal(count.own, 3);
  assert.equal(count.lite, 2);
  assert.equal(count.made, 2);
  assert.deepEqual(count.packages, [
    "@codemirror/state",
    "@codemirror/view",
    "style-mod",
    "svelte",
  ]);
});

test("Lite's Help is given the app's own two modules, and no other module of Desktop's", () => {
  const lites = Object.keys(graph).find((id) => id.startsWith("lite/"));
  const led = { ...graph, [lites]: [...graph[lites], ...LED] };
  assert.deepEqual(faults(led, packages, liteLock), []);
  const beyond = { ...graph, [lites]: [...graph[lites], "src/using/named.ts"] };
  assert.match(faults(beyond, packages, liteLock).join(), /imports src\/using\/named\.ts/);
});

test("two copies of a library are refused", () => {
  const two = withModule("node_modules/thing/node_modules/svelte/src/index-client.js");
  const both = {
    ...packages,
    "node_modules/thing/node_modules/svelte": packages["node_modules/svelte"],
  };
  const said = faults(two, both, liteLock);
  assert.equal(said.length, 2);
  assert.match(said[0], /^svelte is linked 2 times, from /);
  assert.match(said[1], /not from this repository's node_modules$/);
});

test("a library linked from a folder of Lite's own is refused", () => {
  const theirs = moved("node_modules/style-mod", "lite/node_modules/style-mod");
  const read = { ...packages, "lite/node_modules/style-mod": packages["node_modules/style-mod"] };
  assert.deepEqual(faults(theirs, read, liteLock), [
    "style-mod is linked from lite/node_modules/style-mod, not from this repository's node_modules",
  ]);
});

test("a module from outside the sources and the packages is refused", () => {
  for (const id of [
    "/somewhere/else.js",
    "../beside/file.ts",
    "lite/worker/js/host.mjs",
    "tools/a.mjs",
  ]) {
    assert.deepEqual(faults(withModule(id), packages, liteLock), [
      `a module of the build comes from outside the sources and the packages: ${id}`,
    ]);
  }
});

test("an import of Lite's that is led to a module of Desktop's is refused", () => {
  const led = {
    ...graph,
    "lite/src/editor/Editor.svelte": [
      ...graph["lite/src/editor/Editor.svelte"],
      "src/app/other.ts",
    ],
    "src/app/other.ts": [],
  };
  assert.deepEqual(faults(led, packages, liteLock), [
    "a module of Zemp Lite's imports one that is not Lite's: lite/src/editor/Editor.svelte imports src/app/other.ts",
  ]);
});

test("a module of Desktop's may import Lite's, a package or its own", () => {
  const own = withModule("src/app/more.ts", [
    "lite/src/theme/tokens.ts",
    "src/main.ts",
    "node_modules/svelte/src/index-client.js",
  ]);
  assert.deepEqual(faults(own, packages, liteLock), []);
});

test("a library at another version than Lite's is refused; one Lite does not have is not asked", () => {
  const newer = { ...packages, "node_modules/style-mod": { version: "4.2.0", licence: "MIT" } };
  assert.deepEqual(faults(graph, newer, liteLock), [
    "style-mod is linked at 4.2.0, and Zemp Lite's lock file has 4.1.4",
  ]);
  const own = withModule("node_modules/own-thing/index.js");
  const read = { ...packages, "node_modules/own-thing": { version: "1.0.0", licence: "ISC" } };
  assert.deepEqual(faults(own, read, liteLock), []);
});

test("a library under a licence that is not permissive is refused", () => {
  for (const licence of ["GPL-3.0-only", "LGPL-2.1", "AGPL-3.0", "CC0-1.0", undefined, ""]) {
    const read = { ...packages, "node_modules/style-mod": { version: "4.1.4", licence } };
    const said = faults(graph, read, liteLock);
    assert.equal(said.length, 1, String(licence));
    assert.match(said[0], /^style-mod is under .* which is not permissive$/);
  }
});

test("a build without Svelte or CodeMirror is refused, since the check would say nothing", () => {
  const bare = Object.fromEntries(
    Object.entries(graph).filter(([id]) => !id.includes("node_modules/svelte")),
  );
  assert.deepEqual(faults(bare, packages, liteLock), [
    "svelte is not in the build, so the check says nothing of it",
  ]);
});

test("a library that cannot be read where it is linked from is refused", () => {
  const read = { ...packages };
  delete read["node_modules/style-mod"];
  assert.deepEqual(faults(graph, read, liteLock), [
    "style-mod could not be read at node_modules/style-mod",
  ]);
});
