import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { dictionaryAliases } from "./lite/tools/dictionaries.mjs";
import { listOf } from "./lite/tools/studies-lib.mjs";

// One code, two builds (open decision #443, rules 2 and 3). Zemp Lite's build is made in Lite's
// own repository. This is Desktop's: it takes Lite's code as it stands in `lite/`, at the commit
// `base.json` names, and adds Desktop's own modules in `src/`. Nothing of Lite's is copied,
// changed or built a second time.

const here = (file: string): string => fileURLToPath(new URL(file, import.meta.url));
const versionOf = (file: string): string =>
  (JSON.parse(readFileSync(here(file), "utf8")) as { version: string }).version;
/** The engine the base is built on, as `base.json` names it. */
const engineOf = (file: string): string =>
  (JSON.parse(readFileSync(here(file), "utf8")) as { zeff: { version: string } }).zeff.version;

/** Where the build says which modules it holds, for `check:bundle`; never part of the app. */
const MODULES = here("./node_modules/.cache/zemp-desktop/modules.json");

/**
 * Lite's page "Coming from R or Stata" is made by Lite's build from the engine it carries. Here
 * the module holds nothing, as in Lite's own development server before its engine is built,
 * and Help makes the page from the engine in the window (`src/help/coming.ts`).
 */
const comingPage: Plugin = {
  name: "zemp-coming-from",
  resolveId: (asked) =>
    asked === "virtual:zemp-coming-from" ? "\0virtual:zemp-coming-from" : null,
  load: (asked) => (asked === "\0virtual:zemp-coming-from" ? "export default null;" : null),
};

/**
 * The list of the example projects (release 0.1, step 27), which Lite's `studies/list.ts` asks
 * its build for: made by Lite's own tool from the studies Lite keeps. Their zips are the
 * app's own files and not the page's (`tools/examples.mjs`).
 */
const exampleProjects: Plugin = {
  name: "zemp-studies",
  resolveId: (asked) => (asked === "virtual:zemp-studies" ? "\0virtual:zemp-studies" : null),
  load: async (asked) => {
    if (asked !== "\0virtual:zemp-studies") return null;
    return `export default ${JSON.stringify((await listOf(here("./lite"))).list)};`;
  },
};

/**
 * Typst, as Zemp Lite's Paper module links it (release 0.1, step 11c). Lite's sources ask for
 * the built module beside them, in `lite/paper/pkg/web/`, for the pictures of the notation
 * that module set at the build, in `lite/paper/pkg/math/` (from Zemp Lite 0.4.1; step 13c).
 * Nothing is written in `lite/`: the module and the pictures are built in `target/paper`
 * (`npm run build:paper`). Each is found there, and nothing else is led anywhere. (The two
 * word lists Lite's sources name by their packages, from Zemp Lite 0.5: see `resolve` below.)
 */
function paperModule(): Plugin {
  const lite = here("./lite/");
  const built = here("./target/paper/pkg/");
  const led: [RegExp, string][] = [[/^(?:\.\.\/)+(?:paper\/)?pkg\/((?:web|math)\/.+)$/, built]];
  return {
    name: "zemp-desktop-paper",
    enforce: "pre",
    resolveId(asked, importer) {
      if (importer === undefined || !importer.startsWith(lite)) return null;
      for (const [as, to] of led) {
        const rest = as.exec(asked)?.[1];
        if (rest === undefined) continue;
        const file = `${to}${rest}`;
        if (!existsSync(file.replace(/\?.*$/, ""))) {
          throw new Error("the Paper module is not built: run `npm run build:paper` first");
        }
        return file;
      }
      return null;
    },
  };
}

/**
 * The pages of Using Zemp Desktop in Lite's Help (release 0.1, step 28). Lite's Help asks two
 * modules of its own for the pages on the app and for their pictures, `using/pages` and
 * `using/pictures`, and knows no other app's. Asked by Lite's sources, the two are this app's
 * (`src/using`), which have the same names and types. These are the only two modules of
 * Lite's that are led to modules of Desktop's, and `check:bundle` holds the build to that.
 */
function usingPages(): Plugin {
  const lite = here("./lite/src/");
  return {
    name: "zemp-desktop-using",
    enforce: "pre",
    resolveId(asked, importer) {
      if (importer === undefined || !importer.startsWith(lite)) return null;
      const from = path.dirname(importer.replace(/\?.*$/, ""));
      const which = ["pages", "pictures"].find(
        (one) => path.resolve(from, asked) === `${lite}using/${one}`,
      );
      return which === undefined ? null : here(`./src/using/${which}.ts`);
    },
  };
}

/** The modules of the build, each with those it imports: of the page, and of its workers. */
const held = new Map<string, string[]>();
const short = (id: string): string => {
  const root = here("./");
  return id.startsWith(root) ? id.slice(root.length) : id;
};

/** Note the modules of a bundle: of the page's, or of a worker's, which is built apart. */
function noted(name: string): Plugin {
  return {
    name,
    apply: "build",
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== "chunk") continue;
        for (const id of Object.keys(file.modules)) {
          const told = this.getModuleInfo(id);
          const imports = [...(told?.importedIds ?? []), ...(told?.dynamicallyImportedIds ?? [])];
          held.set(short(id), imports.map(short).sort());
        }
      }
    },
  };
}

/**
 * Once the build is written, the modules it holds, each by its path from the repository's
 * root, with the modules each one imports. `check:bundle` reads it: one copy of each shared
 * library, each at Lite's version; nothing from outside the repository's own sources and
 * packages; and every import of a module of Lite's leading to Lite's source or to a package.
 */
function modulesOfTheBuild(): Plugin {
  return {
    ...noted("zemp-desktop-modules"),
    buildStart() {
      held.clear();
    },
    closeBundle() {
      const sorted = Object.fromEntries([...held].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
      mkdirSync(path.dirname(MODULES), { recursive: true });
      writeFileSync(MODULES, `${JSON.stringify(sorted, null, 2)}\n`);
    },
  };
}

export default defineConfig({
  plugins: [
    svelte(),
    comingPage,
    exampleProjects,
    paperModule(),
    usingPages(),
    modulesOfTheBuild(),
  ],
  // Typst runs in a module worker of its own, as in Lite: it waits for its WebAssembly before
  // it listens.
  worker: {
    format: "es",
    plugins: () => [paperModule(), noted("zemp-desktop-worker-modules")],
  },
  resolve: {
    // Lite's modules, by one name. A module of Lite's that imports a package finds it in this
    // repository's `node_modules`, where each is at the version Lite pins (`check:base`).
    // The two word lists of Paper's spelling and their licences, six files that Lite's
    // sources name by their packages, are led to those packages by Lite's own tool (from Zemp
    // Lite 0.5; until then this build led six paths of Lite's by hand).
    alias: [
      { find: "$lite", replacement: here("./lite/src") },
      ...dictionaryAliases(import.meta.url),
    ],
    // One Svelte and one CodeMirror, whichever of the two sources asks.
    dedupe: [
      "svelte",
      "@codemirror/autocomplete",
      "@codemirror/commands",
      "@codemirror/language",
      "@codemirror/lint",
      "@codemirror/search",
      "@codemirror/state",
      "@codemirror/view",
      "@lezer/common",
      "@lezer/highlight",
    ],
  },
  build: {
    // As Lite builds.
    target: "es2022",
    // The app's files are read from the computer's disk, not fetched over a network, so one
    // large file costs nothing; the size is watched by the installer's own check (step 6).
    chunkSizeWarningLimit: 4096,
  },
  define: {
    __DESKTOP_VERSION__: JSON.stringify(versionOf("./package.json")),
    // What Lite's build defines, given here. Lite's version is the base's own, since Lite's
    // modules say "Zemp Lite" beside it. The engine's version Lite's build asks of the engine
    // it has just built (from Zemp Lite 0.5); here it is the one `base.json` names, which the
    // checks of the base and of the engine program hold the program to, and a test holds to
    // what the program itself says. The four that follow describe the engine and the Paper
    // module as a browser fetches them over a network, which Desktop does not do: the engine
    // is a program of its own (step 5a), and Typst is among the app's own files.
    __ZEMP_VERSION__: JSON.stringify(versionOf("./lite/package.json")),
    __ENGINE_VERSION__: JSON.stringify(engineOf("./base.json")),
    __ENGINE_SHA256__: "null",
    __ENGINE_BYTES__: "null",
    __ZEMP_FACTS__: "null",
    __PAPER_FACTS__: "null",
  },
  test: {
    // Desktop's own tests. Lite's are run in Lite's repository, on its own build.
    include: ["src/**/*.test.ts"],
  },
});
