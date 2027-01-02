// The pictures of the drawing (release 0.1, step 30; decisions #496 and #497): each screen the
// window is to have, as it was drawn, taken into `docs/design/look/` in light and dark. The
// drawing is one large page that is kept outside the repositories; its pictures are kept here,
// so that `npm run look` (`tools/look.mjs`) can set each beside the app's own.
//
//   PLAYWRIGHT_BROWSERS_PATH=0 node tools/look-drawing.mjs <the drawing's page> <a list of words>
//
// It is run by hand, when the drawing changes, and not by the routine. The page is opened in the
// tests' WebKit with no window and no network: where it asks for its fonts it is given the
// app's. The list holds words that may not stand in this repository, one on a line: where one
// stands in what a screen says, or in what its parts say when the pointer rests on them, no
// picture is written.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { webkit } from "@playwright/test";
import { FOLDER, SCREENS, THEMES } from "./look.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FONTS = path.join(ROOT, "lite/src/theme");

/** The size of the app's own pictures (`tests/browser/pictures.spec.ts`). */
const SIZE = { width: 1200, height: 750 };

/** The app's fonts, in a style sheet that holds them whole. */
function fonts() {
  return readFileSync(path.join(FONTS, "fonts.css"), "utf8").replace(
    /url\("\.\/(fonts\/[^"]+)"\)/g,
    (_, file) =>
      `url(data:font/woff2;base64,${readFileSync(path.join(FONTS, file)).toString("base64")})`,
  );
}

/** What is not the window's own: the strip over the drawing, the desk, the round corners. */
const STYLE = `
  .mbar2, .macbar { display: none !important; }
  .appw { width: ${SIZE.width}px !important; height: ${SIZE.height}px !important; }
  .appw, .set02 { border-radius: 0 !important; box-shadow: none !important; }
  * { animation: none !important; caret-color: transparent !important; transition: none !important; }
`;

const place = (page, which) => page.locator(`[data-pl02="${which}"]`).click();
const view = (page, which) => page.locator(`[data-an02="${which}"]`).click();
const tool = (page, name) =>
  page.locator("#appw .tbar7 .rb").getByText(name, { exact: true }).click();

/** A box of Data's toolbar, filled in as the drawing fills it, and run. */
async function ran(page, name) {
  await place(page, "data");
  await tool(page, name);
  await page.locator("#appw .sbox").getByRole("button", { name: "Run", exact: true }).click();
}

/** The two results the drawn session has: a summary and a regression. */
async function session(page) {
  await ran(page, "Summary");
  await ran(page, "Regression");
}

/** The screen from its head: the drawing goes to the last result, and moves the files with it. */
const fromTheTop = (page) =>
  page.locator("#appw").evaluate((part) => {
    for (const one of part.querySelectorAll("*")) one.scrollTop = 0;
  });

/** How each screen is come to, from the project just opened. */
const SCENES = {
  project: (page) => place(page, "project"),
  import: async (page) => {
    await place(page, "project");
    await page.locator("[data-imp02]").click();
    await page.locator("[data-mo02]").click();
  },
  data: (page) => place(page, "data"),
  menu: async (page) => {
    await place(page, "data");
    await page.locator('[data-mt7="model"]').click();
  },
  box: async (page) => {
    await place(page, "data");
    await tool(page, "Regression");
  },
  analysis: async (page) => {
    await session(page);
    await place(page, "analysis");
    await fromTheTop(page);
  },
  code: async (page) => {
    await session(page);
    await place(page, "analysis");
    await view(page, "script");
  },
  output: async (page) => {
    await session(page);
    await place(page, "analysis");
    await view(page, "output");
    await fromTheTop(page);
  },
  paper: async (page) => {
    await session(page);
    await place(page, "paper");
    await page.getByRole("button", { name: "New paper", exact: true }).click();
    await page.locator("#appw .sbox").getByRole("button", { name: "OK", exact: true }).click();
  },
  split: async (page) => {
    await session(page);
    await place(page, "data");
    await page.locator("[data-spl02]").click();
    await page.locator('[data-pc02="0"]').click();
  },
  "split-choose": async (page) => {
    await session(page);
    await place(page, "data");
    await page.locator("[data-spl02]").click();
    await page.locator('[data-pc02="0"]').click();
    await page.locator("[data-spl02]").click();
  },
};
for (const group of ["Appearance", "Toolbar", "Code", "Paper", "Projects", "Running", "Keys"]) {
  SCENES[`settings-${group.toLowerCase()}`] = async (page) => {
    await place(page, "data");
    await page.evaluate((which) => window.settings02(which), group);
  };
}

/** What a part of the page says, and what it says when the pointer rests on it. */
const said = (part) =>
  [
    part.innerText,
    ...[...part.querySelectorAll("[title], [aria-label], [placeholder]")].flatMap((one) =>
      ["title", "aria-label", "placeholder"].map((name) => one.getAttribute(name) ?? ""),
    ),
    ...[...part.querySelectorAll("input, textarea")].map((one) => one.value),
  ].join("\n");

async function main([drawing, list, ...only]) {
  if (drawing === undefined || list === undefined) {
    console.error("usage: node tools/look-drawing.mjs <the drawing's page> <a list of words>");
    return 1;
  }
  const words = readFileSync(list, "utf8")
    .split("\n")
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word !== "" && !word.startsWith("#"));
  if (words.length === 0) throw new Error(`${list} holds no words`);
  const folder = path.join(ROOT, FOLDER);
  mkdirSync(folder, { recursive: true });
  const css = fonts();
  const browser = await webkit.launch();
  const taken = [];
  try {
    const one = async (id, theme) => {
      const page = await browser.newPage({ viewport: { width: 1700, height: 1150 } });
      const faults = [];
      page.on("pageerror", (error) => faults.push(error.message));
      await page.route("**/*", (route) => {
        const url = route.request().url();
        if (/^(file|data|blob):/.test(url)) return route.continue();
        if (url.includes("css2?family=")) {
          return route.fulfill({ contentType: "text/css", body: css });
        }
        return route.abort();
      });
      await page.goto(pathToFileURL(path.resolve(drawing)).href);
      await page.addStyleTag({ content: STYLE });
      await page.evaluate(() => window.dispatchEvent(new Event("resize")));
      if (theme === "dark") await page.evaluate(() => window.toggleTheme());
      await page.locator(".start01 td").getByText("Taking up training", { exact: true }).click();
      await SCENES[id](page);
      await page.evaluate(async () => {
        await Promise.all([...document.fonts].map((face) => face.load()));
        await document.fonts.ready;
      });
      await page.mouse.move(1690, 1140);
      const part = page.locator(id.startsWith("settings-") ? ".set02" : "#appw");
      const box = await part.boundingBox();
      const wanted = id.startsWith("settings-") ? { width: 720, height: 440 } : SIZE;
      if (Math.round(box.width) !== wanted.width || Math.round(box.height) !== wanted.height)
        faults.push(`it is ${box.width} by ${box.height}`);
      const text = (await page.locator("body").evaluate(said)).toLowerCase();
      for (const word of words) if (text.includes(word)) faults.push("a word of the list is in it");
      if (faults.length > 0) throw new Error(`${id}, ${theme}: ${faults.join("; ")}`);
      // Cut to whole dots: a dialog in the middle of the page may lie on half a one.
      const clip = { x: Math.round(box.x), y: Math.round(box.y), ...wanted };
      taken.push([`${id}-${theme}.png`, await page.screenshot({ clip, scale: "css" })]);
      await page.close();
    };
    const wanted = SCREENS.map((screen) => screen.id).filter(
      (id) => only.length === 0 || only.includes(id),
    );
    // Four pages at a time: each holds the whole drawing.
    const waiting = wanted.flatMap((id) => THEMES.map((theme) => [id, theme]));
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let next = waiting.shift(); next !== undefined; next = waiting.shift())
          await one(...next);
      }),
    );
  } finally {
    await browser.close();
  }
  // Written together, once every screen has been read.
  for (const [name, picture] of taken) writeFileSync(path.join(folder, name), picture);
  console.log(`${taken.length} pictures of the drawing are in ${FOLDER}.`);
  return 0;
}

process.exitCode = await main(process.argv.slice(2));
