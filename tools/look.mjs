// The drawing beside the app (release 0.1, step 30; decisions #496 and #497): `npm run look`
// writes one page on which each screen of the drawing stands beside the app's own picture of that
// screen, in light and in dark, to be read by eye at every step that draws a screen. The page is
// written under `target/`, which is not kept.
//
// The drawing's pictures are in `docs/design/look/` (`tools/look-drawing.mjs` takes them). The
// app's are those the browser tests hold the window to (`tests/browser/pictures/`), so what the
// page shows is the app as it stands: after a change, `npm run pictures` first.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Where the drawing's pictures are, and the app's. */
export const FOLDER = "docs/design/look";
export const PICTURES = "tests/browser/pictures";
export const THEMES = ["light", "dark"];

/** The app's pictures are taken in two browsers; the Mac's own web view is this one. */
const BROWSER = "webkit";

/**
 * The screens of the drawing. `app` is the scene of `tests/browser/pictures.spec.ts` that shows
 * the same screen of the app. `until` is the step of `docs/releases/0.1.md` that builds a screen
 * the app does not have yet: until it is done, `app` is what stands there today, or nothing. A
 * step that builds such a screen names its scene here and takes `until` away
 * (`tools/look.test.mjs` holds the table to the checklist).
 */
export const SCREENS = [
  { id: "project", name: "Project", until: "42" },
  { id: "import", name: "Import data", app: "project-box-op", until: "44" },
  { id: "data", name: "Data", app: "project-data" },
  { id: "menu", name: "A menu", app: "project-menu-model" },
  { id: "box", name: "A box", app: "project-box-lg" },
  { id: "analysis", name: "Analysis: code and output", app: "project-code", until: "37" },
  { id: "code", name: "Analysis: code", app: "project-code" },
  { id: "output", name: "Analysis: output", app: "project-output" },
  { id: "paper", name: "Paper", app: "project-paper" },
  { id: "split", name: "Split", until: "40" },
  { id: "split-choose", name: "Split: choosing the two places", until: "41" },
  { id: "settings-appearance", name: "Settings: Appearance", app: "project-view", until: "45" },
  { id: "settings-toolbar", name: "Settings: Toolbar", until: "46" },
  { id: "settings-code", name: "Settings: Code", until: "46" },
  { id: "settings-paper", name: "Settings: Paper", until: "46" },
  { id: "settings-projects", name: "Settings: Projects", until: "46" },
  { id: "settings-running", name: "Settings: Running", until: "46" },
  { id: "settings-keys", name: "Settings: Keys", until: "46" },
];

/** The file of a screen of the drawing, and of a scene of the app. */
const drawn = (id, theme) => `${FOLDER}/${id}-${theme}.png`;
const taken = (scene, theme) => `${PICTURES}/${scene}-${theme}-${BROWSER}.png`;

/** The steps of a checklist that are not ticked. */
export const openSteps = (checklist) =>
  [...checklist.matchAll(/^- \[ \] \*\*(\d+[a-z]?)\./gm)].map((found) => found[1]);

/**
 * What is wrong between the table, the pictures and the checklist: a screen with no picture, a
 * picture of no screen, and a screen with no partner whose step is done.
 *
 * @param {{ screens: { id: string, name: string, app?: string, until?: string }[], kept: string[],
 *   app: string[], open: string[] }} facts the table, the files of the two folders, and the
 *   steps that are not ticked
 */
export function faults({ screens, kept, app, open }) {
  const found = [];
  const wanted = screens.flatMap((one) => THEMES.map((theme) => `${one.id}-${theme}.png`));
  for (const file of wanted) if (!kept.includes(file)) found.push(`${FOLDER}/${file} is not there`);
  for (const file of kept)
    if (!wanted.includes(file)) found.push(`${FOLDER}/${file} is of no screen of the drawing`);
  for (const { id, app: scene, until } of screens) {
    if (scene === undefined && until === undefined)
      found.push(`${id} has no picture of the app beside it, and names no step that builds it`);
    if (until !== undefined && !open.includes(until))
      found.push(`${id} waits for step ${until}, which is done: name its scene`);
    for (const theme of scene === undefined ? [] : THEMES)
      if (!app.includes(path.basename(taken(scene, theme))))
        found.push(`${id} stands beside ${taken(scene, theme)}, which is not there`);
  }
  return found;
}

/** The facts of a folder of this repository. */
export const factsOf = (root) => ({
  screens: SCREENS,
  kept: existsSync(path.join(root, FOLDER))
    ? readdirSync(path.join(root, FOLDER)).filter((file) => !file.startsWith("."))
    : [],
  app: readdirSync(path.join(root, PICTURES)),
  open: openSteps(readFileSync(path.join(root, "docs/releases/0.1.md"), "utf8")),
});

/** The page: each screen of the drawing with the app's own beside it, the pictures inside it. */
export function pageOf(screens, read) {
  const picture = (file, what) =>
    `<img alt="${what}" src="data:image/png;base64,${read(file).toString("base64")}">`;
  const rows = screens.flatMap(({ id, name, app, until }) =>
    THEMES.map((theme) => {
      const there =
        until === undefined
          ? "The app"
          : app === undefined
            ? `The app: step ${until} builds it`
            : `The app today; step ${until} builds the screen drawn`;
      return `<section id="${id}-${theme}">
<h2>${name}, ${theme}</h2>
<div>
<figure><figcaption>The drawing</figcaption>${picture(drawn(id, theme), `${name}, as drawn, ${theme}`)}</figure>
<figure><figcaption>${there}</figcaption>${app === undefined ? "" : picture(taken(app, theme), `${name}, in the app, ${theme}`)}</figure>
</div>
</section>`;
    }),
  );
  return `<!doctype html>
<html lang="en-GB">
<meta charset="utf-8">
<title>The drawing beside the app</title>
<style>
body { background: #fff; color: #111; font: 15px/1.4 system-ui, sans-serif; margin: 24px; }
h1 { font-size: 20px; }
h2 { font-size: 16px; margin: 32px 0 8px; }
div { align-items: start; display: grid; gap: 16px; grid-template-columns: 1fr 1fr; }
figure { margin: 0; }
figcaption { color: #555; margin-bottom: 4px; }
img { border: 1px solid #bbb; display: block; max-width: 100%; }
</style>
<h1>The drawing beside the app</h1>
${rows.join("\n")}
</html>
`;
}

function main() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const found = faults(factsOf(root));
  if (found.length > 0) {
    for (const one of found) console.error(`look: ${one}`);
    return 1;
  }
  const page = path.join(root, "target/look/index.html");
  mkdirSync(path.dirname(page), { recursive: true });
  writeFileSync(
    page,
    pageOf(SCREENS, (file) => readFileSync(path.join(root, file))),
  );
  console.log(`look: ${SCREENS.length} screens, light and dark, in ${page}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main();
