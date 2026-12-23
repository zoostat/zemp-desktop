// The app's icon, made from Zemp Lite's own mark (the release's question 5: the mark of Lite's
// icon, until the owner gives another).
//
//   node tools/app-icon.mjs
//
// It draws the mark, as `lite/public/favicon.svg` has it in its light colours, on the plate a
// Mac's icons stand on, and writes `src-tauri/icons/icon.png` (the picture Tauri asks for) and
// `src-tauri/icons/icon.icns` (the Mac's own form, in its ten sizes). The two files are kept in
// the repository, so the build does not make them; this tool is run again only when the mark
// changes. It needs a Mac, for `sips` and `iconutil`, and the test browsers (`npm run browsers`).

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const icons = join(root, "src-tauri", "icons");

/** The whole picture, in the grid Apple gives a Mac's icon: 1024 across, the plate 824. */
export const CANVAS = 1024;
export const PLATE = 824;
/** The plate's corner, as a share of its side: the rounding of a Mac's icons. */
export const CORNER = 0.2237;
/** The mark's width on the plate. */
export const MARK = 560;

/** The page that is photographed: the plate, a hairline round it, and the mark in its middle. */
export function page(mark) {
  const edge = (CANVAS - PLATE) / 2;
  const inset = (CANVAS - MARK) / 2;
  const picture = `data:image/svg+xml;base64,${Buffer.from(mark).toString("base64")}`;
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; width: ${CANVAS}px; height: ${CANVAS}px; background: transparent; }
      .plate {
        position: absolute; left: ${edge}px; top: ${edge}px;
        width: ${PLATE}px; height: ${PLATE}px; box-sizing: border-box;
        border-radius: ${Math.round(PLATE * CORNER)}px;
        background: #ffffff; border: 4px solid #c9cedb;
      }
      img { position: absolute; left: ${inset}px; top: ${inset}px; width: ${MARK}px; height: ${MARK}px; }
    </style>
  </head>
  <body>
    <div class="plate"></div>
    <img src="${picture}" alt="" />
  </body>
</html>`;
}

/** The sizes a Mac's icon file holds: each in points, once and at twice the points. */
export const SIZES = [16, 32, 128, 256, 512].flatMap((points) => [
  { name: `icon_${points}x${points}.png`, pixels: points },
  { name: `icon_${points}x${points}@2x.png`, pixels: points * 2 },
]);

async function main() {
  const { chromium } = await import("@playwright/test");
  const mark = readFileSync(join(root, "lite", "public", "favicon.svg"), "utf8");
  const work = mkdtempSync(join(tmpdir(), "zemp-desktop-icon-"));
  try {
    const browser = await chromium.launch();
    const sheet = await browser.newPage({
      viewport: { width: CANVAS, height: CANVAS },
      deviceScaleFactor: 1,
      colorScheme: "light",
    });
    await sheet.setContent(page(mark));
    await sheet.waitForFunction(() => {
      const picture = document.querySelector("img");
      return picture !== null && picture.complete && picture.naturalWidth > 0;
    });
    const whole = join(work, "icon-1024.png");
    await sheet.screenshot({ path: whole, omitBackground: true });
    await browser.close();

    mkdirSync(icons, { recursive: true });
    const set = join(work, "icon.iconset");
    mkdirSync(set);
    for (const { name, pixels } of SIZES) {
      execFileSync(
        "sips",
        ["-z", String(pixels), String(pixels), whole, "--out", join(set, name)],
        {
          stdio: "ignore",
        },
      );
    }
    execFileSync("iconutil", ["-c", "icns", set, "-o", join(icons, "icon.icns")]);
    writeFileSync(join(icons, "icon.png"), readFileSync(join(set, "icon_512x512.png")));
    console.log("the app's icon: src-tauri/icons/icon.icns in ten sizes, and icon.png at 512");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
