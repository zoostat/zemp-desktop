// What Zemp Lite's places ask of the window they stand in, held to what this app gives them
// (release 0.1, step 13c). Three of Lite's components are mounted here over a holder of this
// app's own (`paper/PaperTab.svelte`, `data/DataPlace.svelte`, `help/HelpTab.svelte`), which
// has the part of Lite's window the component asks for and is handed over under the name of
// Lite's whole window. The type checker is thus told nothing of a name the holder lacks, and
// a name Lite asks from a later release would be found by a reader, as a fault in the window.
// It is found here: the names are read from Lite's sources as they stand, from the component
// mounted down through every component it hands its window on to, and each must be a member
// the holder declares.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");
const LITE = path.join(ROOT, "lite/src");

/** The names a source asks of `workspace`: `workspace.name` and `workspace?.name`. */
function asks(text: string): string[] {
  return [...text.matchAll(/\bworkspace\??\.([A-Za-z_$][\w$]*)/g)].map((found) => found[1] ?? "");
}

/**
 * The names asked from a component down: its own, those of each component it hands
 * `workspace` on to, and those of each module of Lite it imports that takes one.
 */
function asked(entry: string): Map<string, string> {
  const names = new Map<string, string>();
  const seen = new Set<string>();
  const walk = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = fs.readFileSync(file, "utf8");
    const where = path.relative(LITE, file);
    for (const name of asks(text)) if (!names.has(name)) names.set(name, where);
    if (!file.endsWith(".svelte")) return;
    for (const found of text.matchAll(/import\s+(\w+)\s+from\s+["'](\.[^"']+\.svelte)["']/g)) {
      const handed = new RegExp(`<${found[1]}\\b[^>]*?(\\{workspace\\}|workspace=)`, "s");
      if (handed.test(text)) walk(path.resolve(path.dirname(file), found[2] ?? ""));
    }
    for (const found of text.matchAll(/import\s+\{[^}]*\}\s+from\s+["'](\.[^"']+)["']/g)) {
      const module = path.resolve(path.dirname(file), `${found[1]}.ts`);
      if (fs.existsSync(module) && /\bworkspace: Workspace\b/.test(fs.readFileSync(module, "utf8")))
        walk(module);
    }
  };
  walk(path.join(LITE, entry));
  return names;
}

/** The members a class of this app declares, by the lines of its body. */
function given(source: string, name: string): Set<string> {
  const text = fs.readFileSync(path.join(ROOT, source), "utf8");
  const from = text.indexOf(`export class ${name} `);
  expect(from, `${source} has the class ${name}`).toBeGreaterThan(-1);
  const body = text.slice(from, text.indexOf("\n}\n", from));
  return new Set(
    [
      ...body.matchAll(/^ {2}(?:readonly |async |get |set )?([A-Za-z_$][\w$]*)\s*(?=[=(:<;]|$)/gm),
    ].map((found) => found[1] ?? ""),
  );
}

interface Holder {
  place: string;
  entry: string;
  source: string;
  name: string;
  /** Names asked only of what the place, as Lite mounts it, has not; and how that is seen. */
  unreached?: { names: string[]; while: RegExp };
}
const HOLDERS: Holder[] = [
  {
    place: "Paper",
    entry: "app/PaperPlace.svelte",
    source: "src/paper/paper.svelte.ts",
    name: "PaperState",
  },
  {
    place: "Help",
    entry: "app/HelpPlace.svelte",
    source: "src/help/help.svelte.ts",
    name: "HelpState",
    // Lite's frame of a place asks these of a pane at its side, and Help has none.
    unreached: {
      names: ["views", "setLeftWidth", "setRightWidth"],
      while: /<Place \{workspace\} name="Help" bar=\{controls\}>/,
    },
  },
  {
    place: "Data",
    entry: "data/DataViewer.svelte",
    source: "src/data/frames.svelte.ts",
    name: "Frames",
    // Lite's frame of a place asks these two of the edge of a pane at its side, and Data is
    // framed with no pane at either side.
    unreached: {
      names: ["setLeftWidth", "setRightWidth"],
      while: /<Place \{workspace\} name="Data" bar=\{row\}>/,
    },
  },
];

describe("what Lite's places ask of their window", () => {
  for (const holder of HOLDERS) {
    it(`is all given by this app's holder for ${holder.place}`, () => {
      const names = asked(holder.entry);
      // Lite's component is read, and asks for something.
      expect(names.size).toBeGreaterThan(5);
      const has = given(holder.source, holder.name);
      if (holder.unreached !== undefined) {
        expect(fs.readFileSync(path.join(LITE, holder.entry), "utf8")).toMatch(
          holder.unreached.while,
        );
        for (const name of holder.unreached.names) {
          expect(names.has(name), `${name} is still asked`).toBe(true);
          has.add(name);
        }
      }
      const lacking = [...names]
        .filter(([name]) => !has.has(name))
        .map(([name, where]) => `${name} (asked in ${where})`);
      expect(lacking).toEqual([]);
    });
  }

  it("reads a name however it is asked, and a member however it is declared", () => {
    expect(asks("workspace.run(); workspace?.views.paper; my.workspace.x; workspaces.y")).toEqual([
      "run",
      "views",
      "x",
    ]);
    const has = given("src/paper/paper.svelte.ts", "PaperState");
    for (const name of ["views", "paperFoot", "paperShown", "run", "showPaperSource", "setPane"])
      expect(has.has(name), name).toBe(true);
    expect(has.has("constructor")).toBe(true);
    expect(has.has("lastRun")).toBe(false);
  });
});
