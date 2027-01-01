// The pictures of the window (release 0.1, step 7c; `docs/design/plain-style.md`, "How each
// rule is checked"). Each scene brings the app to one of its screens, as a reader would, in
// the light theme and in the dark, in WebKit and in Chromium; the screen is taken and held
// to the picture kept of it in `tests/browser/pictures/`. A picture that differs fails the
// test, and Playwright writes what it saw, what was kept and where they differ under
// `test-results/`. The pictures are for the rules a tool cannot read from the sources: one
// accent, bars and panes neutral, results set as a report, figures in black.
//
// Taken again, when the window is meant to look otherwise: `npm run pictures`, and the new
// pictures are read by eye before they are kept.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import type { Recent } from "../../src/core/core";
import { standIn, START, ZEFF, zeffToml } from "./core";
import { expect, open, test, TRAINING } from "./project";

/** The size every picture is taken at: the narrowest window the app is laid out for. */
const SIZE = { width: 1200, height: 750 };
test.use({ viewport: SIZE, timezoneId: "UTC" });

const NOW = Date.UTC(2026, 11, 23, 17, 5);
const RECENTS: Recent[] = [
  {
    folder: "/Users/reader/Documents/Zeff/wages-panel",
    shown: "~/Documents/Zeff/wages-panel",
    manifest: zeffToml("Wages panel"),
    missing: null,
    opened: Date.UTC(2026, 11, 23, 10, 42),
  },
  {
    folder: "/Users/reader/Documents/Zeff/prices",
    shown: "~/Documents/Zeff/prices",
    manifest: zeffToml("Prices", "0.11.0"),
    missing: null,
    opened: Date.UTC(2026, 11, 22, 9, 0),
  },
  {
    folder: "/Volumes/Stick/old-study",
    shown: "/Volumes/Stick/old-study",
    manifest: null,
    missing: "The folder was not found",
    opened: Date.UTC(2026, 10, 3, 9, 0),
  },
];

const SCRIPT = "scripts/main.zeff";
const PAY = "id,wage\n1,10\n2,20\n3,30\n4,45\n";
const SUMMARY = 'let pay = import("data/pay.csv")\npay.summary([wage])\nprint(pay.n_rows())\n';

/** A statement that fails while the script runs, after one that printed. */
const FAILS =
  'let pay = import("data/pay.csv")\npay.summary([wage])\nlet gone = import("data/none.csv")\n';

/** A table a paper uses; and the paper. */
const TABLED =
  'let w = dataset(wages).where(year == 2019)\nreport([w.reg(wage ~ educ)]).export("output/fit.typ")\n';
const WRITING = `= Introduction

Does a year of school raise what a person earns? @tbl-fit sets the
wage on the years of schooling.

#figure(
  include "/output/fit.typ",
  caption: [The wage on schooling],
  kind: table,
) <tbl-fit>

= Data

The sample is the wages of 2019.
`;

/** A summary and a plot of the same four rows. */
const PLOTTED =
  'let pay = import("data/pay.csv")\npay.summary([wage])\npay.plot(x: id, y: wage).points()\n';

const FRAMES = 'let staff = dataset(staff)\nlet pay = import("data/pay.csv")\n';

const foot = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("menubar", { name: "Menus" });

type Project = Parameters<typeof open>[1];
type Make = (files?: Record<string, string>, folders?: string[]) => Promise<Project>;

/** A project's window, opened and with its engine there. */
async function opened(page: Page, disk: Project): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
}

/** A project's window with its script run, and Data in front with its rows there. */
async function dataShown(page: Page, disk: Project): Promise<void> {
  await opened(page, disk);
  await page.locator("button[data-run]").click();
  await expect(places(page).locator('[data-place="output"]')).toHaveAttribute(
    "aria-current",
    "page",
  );
  await places(page).locator('[data-place="data"]').click();
  await expect(page.getByTestId("data-row").first()).toBeVisible();
}

/**
 * The scenes: the name of each picture, and how the app is brought to it. A scene gives what
 * of the screen is not held: the words that change with the version of the app.
 */
const SCENES: Record<
  string,
  (page: Page, project: Make) => Promise<ReturnType<Page["locator"]>[]>
> = {
  // The start window: what can be begun, and the projects opened last, one of them gone.
  start: async (page) => {
    await page.clock.setFixedTime(NOW);
    await standIn(page, { window: START, recents: RECENTS });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your projects");
    await expect(page.locator("tbody tr")).toHaveCount(3);
    return [page.locator("footer span").filter({ hasText: /^Zemp (Desktop|Lite) / })];
  },
  // A project's window as it opens: Code in front, the files beside the script.
  "project-code": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: TRAINING, "data/pay.csv": PAY }, ["output"]));
    await expect(page.locator(".cm-line").first()).toBeVisible();
    return [];
  },
  // A menu open: the one shadow the style has, and the place's line along the bar's top.
  "project-menu": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: TRAINING, "data/pay.csv": PAY }, ["output"]));
    await bar(page).locator('[data-menu="Script"]').click();
    await expect(bar(page).locator('[role="menu"]')).toBeVisible();
    await bar(page).locator('[data-item="run-all"]').hover();
    return [];
  },
  // View open: a menu of choices, each group under its heading, the chosen ones ticked.
  "project-view": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: TRAINING, "data/pay.csv": PAY }, ["output"]));
    await bar(page).locator('[data-menu="View"]').click();
    await expect(bar(page).locator('[role="menu"]')).toBeVisible();
    await bar(page).locator('[data-item="text-large"]').hover();
    return [];
  },
  // Output after a run: the results one under another, each under its statement, as the
  // engine printed them, with the summary chosen: a bar at its left, and no box about it.
  "project-output": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: SUMMARY, "data/pay.csv": PAY }));
    await page.locator("button[data-run]").click();
    await expect(places(page).locator('[aria-current="page"]')).toHaveAttribute(
      "data-place",
      "output",
    );
    await expect(foot(page).locator("[data-results]")).toHaveText("3 results");
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await page.locator('[data-result="2"] [data-printed]').click();
    await expect(page.locator('[data-result="2"]')).toHaveAttribute("aria-current", "true");
    await expect(page.locator("[data-digest]")).toHaveCount(2);
    // The pointer is taken off the page, so that nothing is drawn as pointed at.
    await page.mouse.move(0, 0);
    return [];
  },
  // Output after a run that a statement stopped: the engine's own message under it.
  "project-output-failed": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: FAILS, "data/pay.csv": PAY }));
    await page.locator("button[data-run]").click();
    await expect(places(page).locator('[aria-current="page"]')).toHaveAttribute(
      "data-place",
      "output",
    );
    await expect(page.locator("[data-how]")).toHaveText("stopped by an error");
    await expect(page.locator("[data-failed-here]")).toHaveText("failed");
    await expect(page.locator("[data-digest]")).toHaveCount(1);
    await page.mouse.move(0, 0);
    return [];
  },
  // Code: what Check said of a script, in the engine's words, over it, and the place underlined.
  "project-check": async (page, project) => {
    await opened(
      page,
      await project({ [SCRIPT]: `${PLOTTED}print(nothing)\n`, "data/pay.csv": PAY }),
    );
    await page.locator("button[data-check]").click();
    await expect(page.locator("[data-verdict] pre")).toContainText("1 error");
    await expect(page.locator(".cm-lintRange-error")).toHaveCount(1);
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await page.mouse.move(0, 0);
    return [];
  },
  // Help, a tab after the places: a function's page, set by Lite from the engine's own.
  "project-help": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: TRAINING }));
    await page.locator('[data-menu="Help"]').click();
    await page.locator('[role="menu"] [data-item="help-home"]').click();
    await page.getByTestId("help").getByRole("combobox").fill("median");
    await expect(page.getByTestId("help").getByRole("option").first()).toContainText("median");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("help-title")).toHaveText("median");
    await expect(page.getByTestId("example-output").first()).toBeVisible({ timeout: 20_000 });
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await page.mouse.move(0, 0);
    return [];
  },
  // The command line at the foot of Output, with its History, and why the last line failed.
  "project-command": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: SUMMARY, "data/pay.csv": PAY }));
    await page.locator("button[data-run]").click();
    await expect(page.locator("[data-how]")).toHaveText("ran");
    const line = page.getByRole("textbox", { name: "Command", exact: true });
    await line.fill("print(6 * 7)");
    await line.press("Enter");
    await expect(line).toHaveValue("");
    await line.fill("print(x)");
    await line.press("Enter");
    await expect(page.locator("[data-line-failed]")).toBeVisible();
    await page.getByRole("button", { name: "History", exact: true }).click();
    await page.mouse.move(0, 0);
    return [];
  },
  // Paper: the source of a paper, and beside it the page as Typst sets it, with the table a
  // script of the project exported.
  "project-paper": async (page, project) => {
    await opened(
      page,
      await project({
        [SCRIPT]: TABLED,
        "paper/wages.typ": WRITING,
        "paper/wages.yml": "title: Wages and schooling\n",
      }),
    );
    await page.locator("button[data-run]").click();
    await expect(places(page).locator('[aria-current="page"]')).toHaveAttribute(
      "data-place",
      "output",
    );
    await places(page).locator('[data-place="paper"]').click();
    await page.getByRole("button", { name: "paper/wages.typ" }).click();
    await expect(foot(page).locator('[data-paper="from"]')).toContainText(SCRIPT);
    const sheet = page.getByTestId("paper-page").first().locator("img");
    await expect(sheet).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(() => sheet.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await page.mouse.move(0, 0);
    // How long the setting took is another each time.
    return [foot(page).locator('[data-paper="typst"]')];
  },
  // Output with a plot: under its statement and what it printed, as the engine drew it for
  // the ground the window has.
  "project-output-plot": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: PLOTTED, "data/pay.csv": PAY }));
    await page.locator("button[data-run]").click();
    await expect(places(page).locator('[aria-current="page"]')).toHaveAttribute(
      "data-place",
      "output",
    );
    const drawn = page.locator('[data-result="3"] [data-plot] img');
    await expect
      .poll(() => drawn.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await drawn.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    return [];
  },
  // Data after a run: the Grid with a column chosen, its card at the side, and at the foot a
  // tab for each frame and the column's summary in the engine's own figures.
  "project-data": async (page, project) => {
    await dataShown(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    const head = page.getByRole("columnheader", { name: "age", exact: true });
    await head.getByRole("button").first().click();
    await expect(page.locator("[data-summary] dl")).toBeVisible();
    await expect(page.getByTestId("variable-card")).toContainText("sd");
    await page.mouse.move(0, 0);
    return [];
  },
  // The Variables sheet of the same frame.
  "project-variables": async (page, project) => {
    await dataShown(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    await page.getByRole("button", { name: "Variables", exact: true }).click();
    await expect(page.getByTestId("dictionary-summary").first()).toHaveText(/^mean/);
    await page.mouse.move(0, 0);
    return [];
  },
};

const folder = fileURLToPath(new URL("./pictures/", import.meta.url));
const THEMES = ["light", "dark"] as const;
/** What is drawn over the words a picture does not hold: a plain grey. */
const UNHELD = "#808080";
/** Whether the pictures are being taken again (`npm run pictures`), and not held. */
const taking = (mode: string): boolean => mode === "all" || mode === "changed";

for (const theme of THEMES) {
  test.describe(`the pictures of the window, ${theme}`, () => {
    test.use({ colorScheme: theme });
    for (const [name, scene] of Object.entries(SCENES)) {
      test(`${name} is as the picture kept of it`, async ({ page, project }, testInfo) => {
        const faults: string[] = [];
        page.on("pageerror", (error) => faults.push(error.message));
        const unheld = await scene(page, project);
        // The fonts are the app's own: no picture is taken in a font that stands in for them.
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        expect(
          await page.evaluate(() =>
            ["13px 'Atkinson Hyperlegible Next'", "13px 'JetBrains Mono'"].map((font) =>
              document.fonts.check(font),
            ),
          ),
        ).toEqual([true, true]);
        // How far this computer's drawing is from the picture kept, said for whoever reads
        // the run: the count of dots that differ at all. It decides nothing here.
        if (!taking(testInfo.config.updateSnapshots)) {
          const differing = await expect(page)
            .toHaveScreenshot(`${name}-${theme}.png`, {
              mask: unheld,
              maskColor: UNHELD,
              maxDiffPixels: 0,
              maxDiffPixelRatio: 0,
              timeout: 1500,
            })
            .then(
              () => "no dot differs",
              (why: unknown) =>
                `${/(\d+) pixels/.exec(String(why))?.[1] ?? "an unknown count of"} dots differ`,
            );
          console.log(
            `the picture ${name}-${theme}, ${testInfo.project.name}: ${differing} from the one kept`,
          );
        }
        await expect(page).toHaveScreenshot(`${name}-${theme}.png`, {
          mask: unheld,
          maskColor: UNHELD,
        });
        expect(faults).toEqual([]);
      });
    }
  });
}

// The comparison bites: the very thing the rules are against, a bar in a pastel of its own,
// is not the picture kept; nor is a result drawn as a rounded card; nor is the window with
// one word more in its menu bar, or with one hairline in another colour.
for (const [what, style, scene] of [
  [
    "a word added to the menu bar",
    '[role="menubar"] [data-menu="Share"]::after { content: " View"; }',
    "project-code",
  ],
  [
    "a hairline in another colour",
    '[role="menubar"] { border-bottom-color: rgb(200 60 60) !important; }',
    "project-code",
  ],
  [
    "a bar in a pastel of its own",
    '[role="menubar"] { background: rgb(240 245 255) !important; }',
    "project-code",
  ],
  [
    "a result drawn as a card",
    ".results .result { border: 1px solid rgb(120 120 120) !important; border-radius: 12px !important; margin: 12px !important; }",
    "project-output",
  ],
] as const) {
  test(`${what} is not the picture kept`, async ({ page, project }, testInfo) => {
    test.skip(taking(testInfo.config.updateSnapshots), "the pictures are being taken again");
    await SCENES[scene]?.(page, project);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(page).toHaveScreenshot(`${scene}-light.png`);
    await page.addStyleTag({ content: style });
    await expect(
      expect(page).toHaveScreenshot(`${scene}-light.png`, { timeout: 2000 }),
    ).rejects.toThrow(/\d+ pixels \(ratio 0\.\d+ of all image pixels\) are different/);
  });
}

// eslint-disable-next-line no-empty-pattern
test("the pictures kept are those of the scenes, and no other", ({}, testInfo) => {
  test.skip(taking(testInfo.config.updateSnapshots), "the pictures are being taken again");
  const kept = readdirSync(folder)
    .filter((file) => file.endsWith(`-${testInfo.project.name}.png`))
    .sort();
  const wanted = Object.keys(SCENES)
    .flatMap((name) => THEMES.map((theme) => `${name}-${theme}-${testInfo.project.name}.png`))
    .sort();
  expect(kept).toEqual(wanted);
});
