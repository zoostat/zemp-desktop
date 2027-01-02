// The drawing beside the app (`tools/look.mjs`): every screen of the drawing has its picture, in
// light and dark, and its partner, the app's own picture of that screen or the step that builds
// it; and the check says so where one is missing.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { factsOf, faults, FOLDER, openSteps, pageOf, SCREENS, THEMES } from "./look.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** The parts of a PNG file: the kind of each and what it holds. */
function partsOf(file) {
  const parts = [];
  for (let at = 8; at < file.length;) {
    const long = file.readUInt32BE(at);
    parts.push([file.toString("latin1", at + 4, at + 8), file.subarray(at + 8, at + 8 + long)]);
    at += 12 + long;
  }
  return parts;
}

/** Facts in which nothing is wrong: one screen the app has, and one that a step is to build. */
const facts = (over = {}) => ({
  screens: [
    { id: "data", name: "Data", app: "project-data" },
    { id: "project", name: "Project", until: "42" },
  ],
  kept: ["data-light.png", "data-dark.png", "project-light.png", "project-dark.png"],
  app: ["project-data-light-webkit.png", "project-data-dark-webkit.png"],
  open: ["31", "42", "29d"],
  ...over,
});

test("every picture of the look has its partner", () => {
  assert.deepEqual(faults(factsOf(ROOT)), []);
  assert.equal(new Set(SCREENS.map((screen) => screen.id)).size, SCREENS.length);
});

test("the pictures are whole, of the size of the app's own, and none holds words of its own", () => {
  for (const { id } of SCREENS) {
    for (const theme of THEMES) {
      const file = fs.readFileSync(path.join(ROOT, FOLDER, `${id}-${theme}.png`));
      assert.equal(file.subarray(1, 4).toString("latin1"), "PNG", `${id}-${theme}`);
      const size = [file.readUInt32BE(16), file.readUInt32BE(20)];
      assert.deepEqual(
        size,
        id.startsWith("settings-") ? [720, 440] : [1200, 750],
        `${id}-${theme}`,
      );
      // A PNG may carry text beside its dots, which no reading by eye would show. The browser
      // writes the picture's size and its kind of colour, in numbers, and nothing else.
      for (const [kind, held] of partsOf(file)) {
        assert.ok(["IHDR", "sRGB", "eXIf", "IDAT", "IEND"].includes(kind), `${id}: ${kind}`);
        if (kind === "eXIf") assert.doesNotMatch(held.toString("latin1"), /[A-Za-z]{3}/);
      }
    }
  }
});

test("a picture that is missing, or of no screen, is said", () => {
  assert.deepEqual(faults(facts()), []);
  assert.deepEqual(faults(facts({ kept: facts().kept.slice(1) })), [
    "docs/design/look/data-light.png is not there",
  ]);
  assert.deepEqual(faults(facts({ kept: [...facts().kept, "old-light.png"] })), [
    "docs/design/look/old-light.png is of no screen of the drawing",
  ]);
});

test("a screen with no partner is said, and so is one whose step is done", () => {
  assert.deepEqual(faults(facts({ app: ["project-data-light-webkit.png"] })), [
    "data stands beside tests/browser/pictures/project-data-dark-webkit.png, which is not there",
  ]);
  const alone = { id: "split", name: "Split" };
  assert.deepEqual(
    faults(facts({ screens: [alone], kept: ["split-light.png", "split-dark.png"] })),
    ["split has no picture of the app beside it, and names no step that builds it"],
  );
  assert.deepEqual(faults(facts({ open: ["29d"] })), [
    "project waits for step 42, which is done: name its scene",
  ]);
});

test("the steps not ticked are read from the checklist", () => {
  const checklist =
    "- [x] **30. [function] One.** As in 41.\n- [ ] **31. [engine] Two.**\n- [ ] **29d. [engine] Three.**\n";
  assert.deepEqual(openSteps(checklist), ["31", "29d"]);
});

test("the page sets each screen of the drawing beside the app's, in light and dark", () => {
  const asked = [];
  const page = pageOf(facts().screens, (file) => {
    asked.push(file);
    return Buffer.from(file);
  });
  assert.deepEqual(asked, [
    "docs/design/look/data-light.png",
    "tests/browser/pictures/project-data-light-webkit.png",
    "docs/design/look/data-dark.png",
    "tests/browser/pictures/project-data-dark-webkit.png",
    "docs/design/look/project-light.png",
    "docs/design/look/project-dark.png",
  ]);
  for (const file of asked) assert.ok(page.includes(Buffer.from(file).toString("base64")), file);
  assert.equal(page.split("The app: step 42 builds it").length - 1, 2);
});
