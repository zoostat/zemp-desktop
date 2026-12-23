// Two of Zemp Lite's rules are written out in Desktop (`reading.ts`), because the modules of
// Lite's that hold them are too large to take for one line each: the whole of Lite's
// workspace, and its papers with their templates. These tests hold each to Lite's own source,
// letter for letter, so that a base that changes a rule fails here until Desktop follows it.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = (file: string): string =>
  fs.readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), "utf8");

/** The pattern a rule tests a path against: the one `.test(path)` of its definition. */
function patternOf(text: string, begins: string): string | null {
  const from = text.indexOf(begins);
  if (from < 0) return null;
  return (
    /(\/(?:[^/\\\n]|\\.)+\/[a-z]*)\.test\(path\)/.exec(text.slice(from, from + 400))?.[1] ?? null
  );
}

describe("the rules of Zemp Lite's that Desktop writes out", () => {
  const own = source("src/project/reading.ts");

  it("which files the editor edits is Lite's own rule", () => {
    const lite = patternOf(
      source("lite/src/app/workspace-state.svelte.ts"),
      "export function editable(path: string): boolean",
    );
    expect(lite).not.toBeNull();
    expect(patternOf(own, "export function editable(path: string): boolean")).toBe(lite);
  });

  it("which files are YAML is Lite's own rule", () => {
    const lite = patternOf(source("lite/src/paper/template.ts"), "export const isYaml = ");
    expect(lite).not.toBeNull();
    expect(patternOf(own, "export const isYaml = ")).toBe(lite);
  });

  it("how a file's colours are chosen is as Lite's pane chooses them", () => {
    // Lite: YAML in its own colours, what is only read in none, and anything else in Zeff's.
    expect(source("lite/src/app/MarginPane.svelte")).toContain(
      'language={isYaml(path) ? "yaml" : reading ? "plain" : "zeff"}',
    );
    expect(own).toContain('return isYaml(path) ? "yaml" : editable(path) ? "zeff" : "plain";');
  });
});
