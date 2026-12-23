// The check of names is Zemp Lite's own tool (`lite/tools/check-names.mjs`), run on this
// repository's sources: no control, menu item or command of Zemp Desktop ends in an ellipsis
// (the owner's rule; open decision #263). Held here to what it refuses and passes when it is
// given another root than Lite's.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { found } from "../lite/tools/check-names.mjs";

/** A root of its own with the files given, by their paths from it. */
function rootWith(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-desktop-names-"));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

test("a menu item that ends in an ellipsis is refused, with its file and line", () => {
  const root = rootWith({
    "src/shell/menus.ts": 'export const items = [\n  { name: "Open folder…" },\n];\n',
  });
  assert.deepEqual(found(root), [
    { file: path.join("src", "shell", "menus.ts"), line: 2, text: '{ name: "Open folder…" },' },
  ]);
});

test("the same names without one pass, and so does work going on", () => {
  const root = rootWith({
    "src/shell/menus.ts":
      'export const items = [{ name: "Open folder" }, { name: "New project" }];\n',
    "src/shell/Status.svelte": '<span class="told">running…</span>\n',
  });
  assert.deepEqual(found(root), []);
});

test("a root with no sources yet passes", () => {
  assert.deepEqual(found(rootWith({ "README.md": "# Nothing drawn yet\n" })), []);
});
