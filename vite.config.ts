import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

// One code, two builds (open decision #443, rules 2 and 3). Zemp Lite's build is made in Lite's
// own repository. This is Desktop's: it takes Lite's code as it stands in `lite/`, at the commit
// `base.json` names, and adds Desktop's own modules in `src/`. Nothing of Lite's is copied,
// changed or built a second time.

const here = (file: string): string => fileURLToPath(new URL(file, import.meta.url));
const versionOf = (file: string): string =>
  (JSON.parse(readFileSync(here(file), "utf8")) as { version: string }).version;

/** Where the build says which modules it holds, for `check:bundle`; never part of the app. */
const MODULES = here("./node_modules/.cache/zemp-desktop/modules.json");

/**
 * Lite's page "Coming from R or Stata" is made by Lite's build from the engine it carries. Here
 * the module holds nothing, as in Lite's own development server before its engine is built,
 * and the page says so. Desktop's Help is step 11 of release 0.1.
 */
const comingPage: Plugin = {
  name: "zemp-coming-from",
  resolveId: (asked) =>
    asked === "virtual:zemp-coming-from" ? "\0virtual:zemp-coming-from" : null,
  load: (asked) => (asked === "\0virtual:zemp-coming-from" ? "export default null;" : null),
};

/**
 * Once the build is written, the modules it holds, each by its path from the repository's
 * root, with the modules each one imports. `check:bundle` reads it: one copy of each shared
 * library, each at Lite's version; nothing from outside the repository's own sources and
 * packages; and every import of a module of Lite's leading to Lite's source or to a package.
 */
function modulesOfTheBuild(): Plugin {
  const root = here("./");
  const short = (id: string): string => (id.startsWith(root) ? id.slice(root.length) : id);
  const held = new Map<string, string[]>();
  return {
    name: "zemp-desktop-modules",
    apply: "build",
    buildStart() {
      held.clear();
    },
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
    closeBundle() {
      const sorted = Object.fromEntries([...held].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
      mkdirSync(path.dirname(MODULES), { recursive: true });
      writeFileSync(MODULES, `${JSON.stringify(sorted, null, 2)}\n`);
    },
  };
}

export default defineConfig({
  plugins: [svelte(), comingPage, modulesOfTheBuild()],
  resolve: {
    // Lite's modules, by one name. A module of Lite's that imports a package finds it in this
    // repository's `node_modules`, where each is at the version Lite pins (`check:base`).
    alias: { $lite: here("./lite/src") },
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
    // modules say "Zemp Lite" beside it. The three that follow describe the engine and the
    // Paper module as a browser fetches them, which Desktop does not do: the engine is a
    // program of its own (step 5a), and Paper is step 11.
    __ZEMP_VERSION__: JSON.stringify(versionOf("./lite/package.json")),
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
