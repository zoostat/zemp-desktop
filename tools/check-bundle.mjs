// The check of the build (release 0.1, step 2; open decision #443, rules 2 and 3): Desktop's
// build takes Zemp Lite's modules as they stand and adds its own, and the two share one copy of
// every library. The build writes the modules it holds, each with the modules it imports
// (`vite.config.ts`); this check reads them and fails where:
//   1. a module comes from outside this repository's sources and packages. The sources are
//      Desktop's `src/`, and of Zemp Lite its `src/` and the worker, fonts, templates and
//      words of its Paper module (`paper/`), whose built half lies in `target/paper/pkg`:
//      the module in `web`, and the pictures of the notation it set in `math`. Nothing
//      else of Lite's belongs in this build: not the glue of its engine in a browser
//      (`worker/`), nor its example projects, its tests or its tools;
//   2. a package is linked from two places, which is two copies of it, or from a place that is
//      not this repository's own `node_modules`;
//   3. a package that Zemp Lite's lock file holds is linked at another version than Lite's;
//   4. a package is under a licence that is not permissive;
//   5. Svelte or CodeMirror is not there at all, so that the check would say nothing;
//   6. a module of Lite's imports one that is neither Lite's nor a package. Lite never depends
//      on Desktop (rule 2), and this build may not make it: no import of Lite's is led to a
//      module of Desktop's, but the two its Help asks for the pages on the app and their
//      pictures (`LED`), since what those say is the app's. Lite's own edition check holds Lite's whole source, in Lite's
//      repository, at the commit `check:base` holds the base to.
//
// Usage: node tools/check-bundle.mjs [root]      (the root is this repository by default;
//                                                 `npm run build` first)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mayCarry } from "./licences.mjs";

/** The libraries the two sources share, without which the check would have nothing to say. */
export const SHARED = ["svelte", "@codemirror/state", "@codemirror/view"];

/**
 * The one file of the design the app carries: the table of the 86 methods, from which the
 * menus, the boxes and the search are made (`docs/design/boxes.md`, "What `methods.json`
 * holds"). It is named here, and no other file of `docs` may be in the build.
 */
export const DESIGN = "docs/design/methods.json";

/** The two modules of Desktop's that Lite's Help is given in the place of its own (step 28). */
export const LED = ["src/using/pages.ts", "src/using/pictures.ts"];

/** The kept pictures of the app, which the pages of Using Zemp Desktop show (step 28). */
const PICTURES = /^tests\/browser\/pictures\/[a-z-]+-light-webkit\.png$/;

/**
 * Where a module of the build comes from: Desktop's own source (`own`), Lite's (`lite`), a
 * package (`package`, with its `name` and the folder it is linked from, `dir`), the built half
 * of Lite's Paper module (`typst`), the design's table of methods (`design`), a kept picture of
 * the app (`picture`), the build itself (`made`), or somewhere else (`outside`). Lite's source, for this build, is its `src`
 * and its Paper module, which lies beside its `src`.
 */
export function placed(id) {
  // A module the build makes begins with a null character; the page is the build's own input.
  if (id.startsWith("\0") || id === "index.html") return { kind: "made" };
  const file = id.split("?")[0];
  const at = file.lastIndexOf("node_modules/");
  if (at >= 0) {
    const rest = file.slice(at + "node_modules/".length).split("/");
    const name = rest[0].startsWith("@") ? `${rest[0]}/${rest[1]}` : rest[0];
    return { kind: "package", name, dir: `${file.slice(0, at)}node_modules/${name}` };
  }
  if (path.isAbsolute(file) || file.startsWith("..")) return { kind: "outside" };
  if (file.startsWith("src/")) return { kind: "own" };
  if (file === DESIGN) return { kind: "design" };
  if (PICTURES.test(file)) return { kind: "picture" };
  if (/^lite\/(src|paper\/(js|fonts|templates|words))\//.test(file)) return { kind: "lite" };
  if (/^target\/paper\/pkg\/(web|math)\//.test(file)) return { kind: "typst" };
  return { kind: "outside" };
}

/**
 * What is wrong with the build, each fault a sentence. `graph` is what the build wrote: each
 * module with the modules it imports; `packages` gives, for each folder a package is linked
 * from, its `version` and `licence`; `liteLock` is Zemp Lite's lock file.
 */
export function faults(graph, packages, liteLock) {
  const said = [];
  const from = new Map();
  for (const [id, imports] of Object.entries(graph)) {
    const where = placed(id);
    if (where.kind === "outside") {
      said.push(`a module of the build comes from outside the sources and the packages: ${id}`);
    }
    if (where.kind === "lite") {
      for (const asked of imports) {
        if (LED.includes(asked)) continue;
        if (!["lite", "package", "made", "typst"].includes(placed(asked).kind)) {
          said.push(
            `a module of Zemp Lite's imports one that is not Lite's: ${id} imports ${asked}`,
          );
        }
      }
    }
    if (where.kind !== "package") continue;
    if (!from.has(where.name)) from.set(where.name, new Set());
    from.get(where.name).add(where.dir);
  }
  for (const [name, dirs] of [...from].sort(([a], [b]) => a.localeCompare(b))) {
    if (dirs.size > 1) {
      said.push(`${name} is linked ${dirs.size} times, from ${[...dirs].sort().join(" and ")}`);
    }
    for (const dir of dirs) {
      if (dir !== `node_modules/${name}`) {
        said.push(`${name} is linked from ${dir}, not from this repository's node_modules`);
      }
      const here = packages[dir];
      if (here === undefined) {
        said.push(`${name} could not be read at ${dir}`);
        continue;
      }
      const lites = liteLock.packages?.[`node_modules/${name}`];
      if (lites !== undefined && lites.version !== here.version) {
        said.push(
          `${name} is linked at ${here.version}, and Zemp Lite's lock file has ${lites.version}`,
        );
      }
      if (!mayCarry(name, here.licence)) {
        said.push(
          `${name} is under ${here.licence ?? "no licence named"}, which is not permissive`,
        );
      }
    }
  }
  for (const name of SHARED) {
    if (!from.has(name)) said.push(`${name} is not in the build, so the check says nothing of it`);
  }
  return said;
}

/** How many modules of each kind, and the packages by name. */
export function counted(graph) {
  const count = {
    own: 0,
    lite: 0,
    package: 0,
    made: 0,
    typst: 0,
    design: 0,
    picture: 0,
    outside: 0,
  };
  const names = new Set();
  for (const id of Object.keys(graph)) {
    const where = placed(id);
    count[where.kind] += 1;
    if (where.kind === "package") names.add(where.name);
  }
  return { ...count, packages: [...names].sort() };
}

/** What is there, read from a root: what the build wrote, each linked package, Lite's lock file. */
export function gather(root) {
  const list = path.join(root, "node_modules", ".cache", "zemp-desktop", "modules.json");
  if (!fs.existsSync(list)) {
    throw new Error("the build has not said which modules it holds: run `npm run build` first");
  }
  const graph = JSON.parse(fs.readFileSync(list, "utf8"));
  const packages = {};
  for (const id of Object.keys(graph)) {
    const where = placed(id);
    if (where.kind !== "package" || where.dir in packages) continue;
    const manifest = path.join(root, where.dir, "package.json");
    if (!fs.existsSync(manifest)) continue;
    const read = JSON.parse(fs.readFileSync(manifest, "utf8"));
    packages[where.dir] = { version: read.version, licence: read.license };
  }
  const liteLock = JSON.parse(
    fs.readFileSync(path.join(root, "lite", "package-lock.json"), "utf8"),
  );
  return { graph, packages, liteLock };
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const { graph, packages, liteLock } = gather(root);
  const said = faults(graph, packages, liteLock);
  if (said.length === 0) {
    const count = counted(graph);
    console.log(
      `the check of the build: ${Object.keys(graph).length} modules, ${count.own} of Zemp Desktop's and ${count.lite} of Zemp Lite's, whose imports stay in Lite's source and the packages; ${count.packages.length} packages, one copy of each, at Lite's versions, under permissive licences`,
    );
  } else {
    console.error(`the check of the build: ${said.length} fault(s)`);
    for (const one of said) console.error(`  ${one}`);
    process.exit(1);
  }
}
