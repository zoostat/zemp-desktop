// The pictures of the window (release 0.1, step 7c; `docs/design/plain-style.md`, "How each
// rule is checked"). Each scene brings the app to one of its screens, as a reader would, in
// the light theme and in the dark, in WebKit and in Chromium; the screen is taken and held
// to the picture kept of it in `tests/browser/pictures/`. A picture that differs fails the
// test, and Playwright writes what it saw, what was kept and where they differ under
// `test-results/`. The pictures are for the rules a tool cannot read from the sources: one
// accent, bars and panes neutral, results set as a report, figures in black.
//
// Taken again, when the window is meant to look otherwise: `npm run pictures`, and the new
// pictures are read by eye before they are kept. All of them are taken, never only the
// scenes a test failed on: the pictures that moved are then the files that changed. (At
// step 13a only the failing scenes were taken again, and twenty-four pictures were left
// showing the engine's version of before at the foot, by fewer dots than the allowance.)
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import type { Recent } from "../../src/core/core";
import { projects, standIn, START, ZEFF, zeffToml } from "./core";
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
    manifest: zeffToml("Prices", "0.10.0"),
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

const WAGES = "let wages = dataset(wages)\n";
const FRAMES = 'let staff = dataset(staff)\nlet pay = import("data/pay.csv")\n';
/** A fit of each kind, which the boxes for after a fit are made on (step 23). */
const FITS = `let staff = dataset(staff)
let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)
let m2 = staff.reg(productivity ~ training + age + tenure + region, se: robust)
let m3 = staff.ivreg(productivity ~ training + age + tenure + region, instruments: training ~ offer, se: robust)
`;

/** The causal graph of the design, which the boxes of a graph are made on (step 24b). */
const GRAPH = `let staff = dataset(staff)
let g = dag {
    ability -> training -> productivity
    ability -> productivity
    training -> tenure -> productivity
    [age, region] -> training
    offer -> training
    latent ability
}
`;

const foot = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("menubar", { name: "Menus" });

type Project = Parameters<typeof open>[1];
type Make = (files?: Record<string, string>, folders?: string[]) => Promise<Project>;

/**
 * Every font file of the app there: each face the page declares is asked for by name, used
 * yet or not, so that none comes later and moves what has been measured by then (below).
 */
async function fontsThere(page: Page): Promise<void> {
  const faces = await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((face) => face.load().catch(() => undefined)));
    await document.fonts.ready;
    return [...document.fonts].map(
      (face) => `${face.family} ${face.weight} ${face.style}: ${face.status}`,
    );
  });
  // The app's own: the text's two, the code's three and the paper's one.
  expect(faces.length).toBeGreaterThanOrEqual(6);
  expect(faces.filter((face) => !face.endsWith(": loaded"))).toEqual([]);
}

/**
 * The editor's measure of its lines, taken again with every font there. The editor measures
 * its lines when the page's fonts first come, and after that only when its text comes to
 * another height; in a script shorter than its pane that is never. Where a face comes after
 * that first measure, the first line stays measured a quarter of a dot too high and the
 * numbers of the lines under it sit a quarter of a dot low: in WebKit two of them are then
 * drawn one dot lower, some fifty to ninety dots of a picture, on one take and not on the
 * next (measured on 1 January 2027; GitHub's Intel Mac showed the same). A reader does not
 * see it, and a window made one dot taller and back mends it, as here: after it each
 * line's number is as high as its line, and stays so (576 takes).
 */
async function measured(page: Page): Promise<void> {
  const even = (): Promise<boolean> =>
    page.evaluate(() => {
      const high = (part: Element): number => part.getBoundingClientRect().height;
      const lines = [...document.querySelectorAll(".cm-content > .cm-line")].map(high);
      // The first is the editor's own, unseen: the widest number, to size the column by.
      const numbers = [...document.querySelectorAll(".cm-lineNumbers .cm-gutterElement")]
        .slice(1)
        .map(high);
      return (
        lines.length > 0 &&
        lines.length === numbers.length &&
        lines.every((line, at) => Math.abs(line - (numbers[at] ?? 0)) < 0.01)
      );
    });
  await page.setViewportSize({ width: SIZE.width, height: SIZE.height + 1 });
  await expect.poll(even).toBe(true);
  await page.setViewportSize(SIZE);
  await expect.poll(even).toBe(true);
}

/** A project's window, opened and with its engine there, its fonts and its editor settled. */
async function opened(page: Page, disk: Project): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await fontsThere(page);
  await measured(page);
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
    await expect(projects(page).locator("tbody tr")).toHaveCount(3);
    return [page.locator("footer span").filter({ hasText: /^Zemp (Desktop|Lite) / })];
  },
  // The start window of a reader who has opened no project: the example projects in full.
  "start-examples": async (page) => {
    await standIn(page, { window: START, recents: [] });
    await page.goto("/");
    await expect(page.locator("[data-example]")).toHaveCount(8);
    await page.locator("[data-example]").last().scrollIntoViewIfNeeded();
    // The versions are another at each release. They are not drawn, and not covered either:
    // this picture is shown in Help (`src/using/pictures.ts`).
    await page
      .locator("footer span")
      .filter({ hasText: /^Zemp (Desktop|Lite) / })
      .evaluateAll((parts: HTMLElement[]) =>
        parts.forEach((part) => (part.style.visibility = "hidden")),
      );
    return [];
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
  // Model open over Data: the menu the drawing of the window shows open (`npm run look`).
  "project-menu-model": async (page, project) => {
    await dataShown(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    await bar(page).locator('[data-menu="Model"]').click();
    await expect(bar(page).locator('[role="menu"]')).toBeVisible();
    await page.mouse.move(0, 0);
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
    await untimed(page);
    return [];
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
  // A box over Data (step 14c): the list of the frame's variables, two of them in the slot
  // that is outlined, two statistics chosen, and at the foot the statement as it is written.
  "project-box": async (page, project) => {
    await dataShown(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    await bar(page).locator('[data-menu="Describe"]').click();
    await bar(page).locator('[data-item="su"]').click();
    const box = page.getByRole("dialog", { name: "Summary statistics" });
    const list = box.getByRole("list", { name: "Variables" });
    await list.getByRole("button", { name: /^age / }).click();
    await list.getByRole("button", { name: /^tenure / }).click();
    const stats = box.getByRole("group", { name: "stats" });
    await stats.getByRole("button", { name: "mean", exact: true }).click();
    await stats.getByRole("button", { name: "sd", exact: true }).click();
    await expect(box.locator(".writes")).toHaveText(
      "staff.summary(vars: [age, tenure], stats: [mean, sd])",
    );
    await expect(box.getByRole("button", { name: "Insert", exact: true })).toBeEnabled();
    await page.mouse.move(0, 0);
    return [];
  },
  // The five boxes of Files (step 17), each with a line that runs. The four of Data files are
  // opened as the Mac's own File menu opens them; Export from Output, on the chosen result.
  "project-box-op": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    const box = await asked(page, "op", "Open a CSV or TSV file");
    await typed(box, "path", "data/pay.csv");
    await typed(box, "na_values", "[-99]");
    return ready(page, box, 'let pay_csv = import("data/pay.csv", na_values: [-99])');
  },
  "project-box-ds": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    const box = await asked(page, "ds", "Open a shipped dataset");
    await box
      .getByRole("list", { name: "Datasets" })
      .getByRole("button", { name: "wages", exact: true })
      .click();
    return ready(page, box, "let wages = dataset(wages)");
  },
  "project-box-ty": async (page, project) => {
    await opened(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    const box = await asked(page, "ty", "Type in a small table");
    for (const [name, value] of [
      ["name", '["Ann", "Bob", "Cy"]'],
      ["score", "[12, 15, 9]"],
    ] as const) {
      const row = box.locator(".definitions input");
      await row.nth((await row.count()) - 2).fill(name);
      await row.nth((await row.count()) - 1).fill(value);
      await page.keyboard.press("Tab");
      await expect(box.locator(".writes")).toContainText(`${name} = ${value}`);
    }
    return ready(page, box, 'let scores = frame(name = ["Ann", "Bob", "Cy"], score = [12, 15, 9])');
  },
  "project-box-sv": async (page, project) => {
    await dataShown(page, await project({ [SCRIPT]: FRAMES, "data/pay.csv": PAY }));
    const box = await asked(page, "sv", "Save a frame");
    await typed(box, "path", "output/staff.csv");
    return ready(page, box, 'staff.save("output/staff.csv")');
  },
  "project-box-ex": async (page, project) => {
    const script = "let staff = dataset(staff)\nlet ages = staff.histogram(age)\n";
    await opened(page, await project({ [SCRIPT]: script }));
    await page.locator("button[data-run]").click();
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await page.locator('[data-result="2"]').click({ position: { x: 4, y: 4 } });
    await expect(page.locator('[data-result="2"]')).toHaveAttribute("aria-current", "true");
    await bar(page).locator('[data-menu="Results"]').click();
    await bar(page).locator('[data-item="ex"]').click();
    const box = page.getByRole("dialog", { name: "Export a table or a plot" });
    await typed(box, "path", "output/figure1.svg");
    return ready(page, box, 'ages.export("output/figure1.svg")');
  },
};

/** What is done in a box for its picture: names clicked in its list, or its fields filled. */
type Done =
  | { click: string }
  | { type: [field: string, value: string] }
  | { word: [field: string, word: string] }
  | { tick: string }
  | { task: string }
  | { slot: string }
  | { on: string };

/**
 * The pictures of boxes opened over Data, by their codes: the head of each, what is done in
 * it, and the line it then writes.
 */
const OVER_DATA: Record<string, { title: string; done: Done[]; line: string; script?: string }> = {
  // Rows and Variables (step 18).
  wh: {
    title: "Keep rows where",
    done: [{ type: ["condition", 'age >= 30 && region == "North"'] }],
    line: 'let staff_1 = staff.where(age >= 30 && region == "North")',
  },
  na: {
    title: "Drop rows with missing values",
    done: [{ click: "productivity" }, { click: "tenure" }],
    line: "let staff_full = staff.drop_missing([productivity, tenure])",
  },
  du: {
    title: "Duplicate rows: remove or list",
    done: [{ task: "distinct" }, { click: "site" }, { click: "region" }],
    line: "let staff_distinct = staff.distinct([site, region])",
  },
  so: {
    title: "Sort",
    done: [{ click: "region" }, { click: "age" }, { tick: "desc" }],
    line: "let staff_sorted = staff.sort([region, age], desc: true)",
  },
  sa: {
    title: "Draw a random sample",
    done: [{ type: ["n", "500"] }, { type: ["seed", "2026"] }],
    line: "let staff_sample = staff.sample(n: 500, seed: 2026)",
  },
  hd: {
    title: "First or last rows",
    done: [{ task: "tail" }, { type: ["n", "5"] }],
    line: "staff.tail(n: 5)",
  },
  kv: {
    title: "Keep, drop or order variables",
    done: [{ click: "employee" }, { click: "age" }, { click: "productivity" }],
    line: "let staff_few = staff.select([employee, age, productivity])",
  },
  rn: {
    title: "Rename",
    done: [{ click: "distance" }, { type: ["name 1", "km"] }],
    line: "let staff_renamed = staff.rename(km = distance)",
  },
  rc: {
    title: "Recode values",
    done: [
      { click: "region" },
      { type: ["mapping", '"North" => "North and East", "East" => "North and East"'] },
    ],
    line: 'let staff_recoded = staff.recode(region, ["North" => "North and East", "East" => "North and East"])',
  },
  lb: {
    title: "Labels and value labels",
    done: [{ click: "distance" }, { type: ["labels", "Distance to the training centre, km"] }],
    line: 'let staff_labelled = staff.label(distance, "Distance to the training centre, km")',
  },
  ca: {
    title: "Category: levels, order, base",
    done: [{ click: "region" }, { type: ["level", "South"] }],
    line: 'let staff_levels = staff.add(region = base(region, "South"))',
  },
  // Compute (step 19).
  nv: {
    title: "A new variable",
    done: [{ type: ["name 1", "log_distance"] }, { type: ["expression 1", "log(distance)"] }],
    line: "let staff_new = staff.add(log_distance = log(distance))",
  },
  cv: {
    title: "Change values where",
    done: [
      { type: ["name 1", "productivity"] },
      { type: ["expression 1", "NA"] },
      { type: ["where", "productivity > 75"] },
    ],
    line: "let staff_changed = staff.update(productivity = NA, where: productivity > 75)",
  },
  ct: {
    title: "Cut into groups",
    done: [{ click: "age" }, { type: ["breaks", "20, 30, 40, 50, 60"] }],
    line: "let staff_groups = staff.add(age_group = bin(age, breaks: [20, 30, 40, 50, 60]))",
  },
  wg: {
    title: "Within groups",
    done: [
      { type: ["name 1", "dev_site"] },
      { type: ["expression 1", "productivity - mean(productivity)"] },
      { slot: "by" },
      { click: "site" },
    ],
    line: "let staff_within = staff.add(dev_site = productivity - mean(productivity), by: site)",
  },
  ld: {
    title: "Lags and differences",
    script: WAGES,
    done: [{ task: "diff" }, { type: ["Fill x", "log(wage)"] }],
    line: "let wages_diff = wages.add(diff_wage = diff(log(wage)))",
  },
  sc: {
    title: "Across variables: a scale score",
    script: "let engagement = dataset(engagement)\n",
    done: [
      ...["eng1", "eng2", "eng3", "eng4", "eng5", "eng6"].map((click) => ({ click })),
      { word: ["stat", "mean"] },
      { type: ["min_valid", "4"] },
    ],
    line: "let engagement_score = engagement.add(score = row([eng1, eng2, eng3, eng4, eng5, eng6], stat: mean, min_valid: 4))",
  },
  dt: {
    title: "Dates",
    script: "let firms = dataset(firms)\n",
    done: [{ task: "quarter" }, { click: "founded" }],
    line: "let firms_dates = firms.add(quarter_founded = quarter(founded))",
  },
  // Combine and reshape (step 19).
  mg: {
    title: "Merge two frames",
    script: `${WAGES}let firms = dataset(firms)\n`,
    done: [
      { word: ["frame", "firms"] },
      { click: "industry" },
      { click: "firm" },
      { word: ["relation", "many_to_one"] },
    ],
    line: "let wages_merged = wages.merge(firms, on: [industry, firm], relation: many_to_one)",
  },
  ap: {
    title: "Append rows",
    script:
      'let staff = dataset(staff)\nlet north = staff.where(region == "North")\nlet south = staff.where(region == "South")\n',
    done: [{ on: "north" }, { word: ["frame", "south"] }],
    line: "let north_appended = north.append(south)",
  },
  lo: {
    title: "Longer: columns into rows",
    script: "let engagement = dataset(engagement)\n",
    done: [
      { type: ["stub", "eng"] },
      { click: "employee" },
      { type: ["names_to", "item"] },
      { type: ["values_to", "score"] },
      { type: ["names_type", "Int"] },
    ],
    line: 'let engagement_long = engagement.to_long("eng", id: employee, names_to: "item", values_to: "score", names_type: Int)',
  },
  wi: {
    title: "Wider: rows into columns",
    script: WAGES,
    done: [
      { click: "wage" },
      { slot: "id" },
      { click: "worker" },
      { slot: "names_from" },
      { click: "year" },
    ],
    line: "let wages_wide = wages.to_wide(values_from: wage, id: worker, names_from: year)",
  },
  ag: {
    title: "Aggregate by groups",
    done: [
      { type: ["name 1", "productivity"] },
      { type: ["expression 1", "mean(productivity)"] },
      { type: ["name 2", "employees"] },
      { type: ["expression 2", "n()"] },
      { slot: "by" },
      { click: "site" },
      { click: "region" },
    ],
    line: "let staff_by_group = staff.aggregate(productivity = mean(productivity), employees = n(), by: [site, region])",
  },
  pn: {
    title: "Declare a panel",
    script: WAGES,
    done: [{ click: "worker" }, { slot: "time" }, { click: "year" }],
    line: "let wages_panel = wages.panel(unit: worker, time: year)",
  },
  // Test, and the probability calculator (step 21).
  tt: {
    title: "t test: one sample, two groups, paired",
    done: [{ click: "productivity" }, { click: "training" }],
    line: "staff.t_test(productivity, group: training)",
  },
  av: {
    title: "Analysis of variance",
    done: [{ click: "productivity" }, { click: "region" }, { tick: "equal_var" }],
    line: "staff.anova(productivity, group: region, equal_var: true)",
  },
  wx: {
    title: "Wilcoxon: one sample, two groups, paired",
    done: [{ click: "productivity" }, { click: "training" }],
    line: "staff.wilcoxon_test(productivity, group: training)",
  },
  kw: {
    title: "Kruskal–Wallis",
    done: [{ click: "productivity" }, { click: "region" }],
    line: "staff.kruskal_test(productivity, group: region)",
  },
  pt: {
    title: "Proportions",
    done: [{ click: "training" }, { click: "offer" }],
    line: "staff.proportion_test(training, group: offer)",
  },
  ch: {
    title: "Chi-squared: association or fit",
    done: [{ click: "training" }, { click: "offer" }],
    line: "staff.chi2_test(training, offer)",
  },
  fi: {
    title: "Fisher exact",
    done: [{ click: "offer" }, { click: "training" }],
    line: "staff.fisher_test(offer, training)",
  },
  mn: {
    title: "McNemar, paired",
    script: "let engagement = dataset(engagement)\n",
    done: [{ click: "recommend_before" }, { click: "recommend_after" }],
    line: "engagement.mcnemar_test(recommend_before, recommend_after)",
  },
  ev: {
    title: "Equal variances",
    done: [{ click: "productivity" }, { click: "region" }],
    line: "staff.variance_test(productivity, group: region)",
  },
  sw: {
    title: "Shapiro–Wilk normality",
    done: [{ click: "productivity" }],
    line: "staff.shapiro_test(productivity)",
  },
  ks: {
    title: "Kolmogorov–Smirnov",
    done: [
      { click: "productivity" },
      { word: ["distribution, its family", "normal"] },
      { type: ["distribution", "dist.normal(mean: 53, sd: 6.5)"] },
    ],
    line: "staff.ks_test(productivity, dist.normal(mean: 53, sd: 6.5))",
  },
  pa: {
    title: "Adjust p-values",
    done: [{ type: ["p", "0.012, 0.030, 0.041, 0.20"] }],
    line: "p_adjust([0.012, 0.030, 0.041, 0.20])",
  },
  pr: {
    title: "Probability calculator",
    done: [{ type: ["x", "1.96"] }, { tick: "upper" }],
    line: "dist.normal().cdf(1.96, upper: true)",
  },
  // Model (step 22).
  lg: {
    title: "Linear regression",
    done: [
      ...["productivity", "training", "age", "tenure"].map((click) => ({ click })),
      { type: ["Fill formula, terms", "log(distance)"] },
      { word: ["se", "robust"] },
    ],
    line: "let m1 = staff.reg(productivity ~ training + age + tenure + log(distance), se: robust)",
  },
  iv: {
    title: "Instrumental variables",
    done: [
      ...["productivity", "training", "age"].map((click) => ({ click })),
      { slot: "instruments, instrumented" },
      { click: "training" },
      { slot: "instruments, instruments" },
      { click: "offer" },
      { word: ["se", "robust"] },
    ],
    line: "let m1 = staff.ivreg(productivity ~ training + age, instruments: training ~ offer, se: robust)",
  },
  lp: {
    title: "Logit or probit",
    done: [
      ...["training", "offer", "age", "distance"].map((click) => ({ click })),
      { word: ["link", "probit"] },
    ],
    line: "let m1 = staff.glm(training ~ offer + age + distance, family: binomial, link: probit)",
  },
  // After a fit (step 23): the fits of the script in the head, those of another kind greyed.
  ft: {
    title: "The fit as a table",
    script: FITS,
    done: [{ on: "m1" }, { tick: "exponentiate" }, { tick: "fit_measures" }],
    line: "m1.summary(fit_measures: true, exponentiate: true)",
  },
  te: {
    title: "Test restrictions",
    script: FITS,
    done: [{ on: "m2" }, { type: ["further values", "age == 0, tenure == 0"] }],
    line: "m2.test(age == 0, tenure == 0)",
  },
  cf: {
    title: "Compare two fits",
    script: `${FITS}let m0 = staff.glm(training ~ age + distance + region, family: binomial)\n`,
    done: [{ on: "m1" }, { word: ["other", "m0"] }],
    line: "m1.compare(m0)",
  },
  me: {
    title: "Marginal effects",
    script: FITS,
    done: [{ click: "training" }, { click: "age" }, { word: ["type", "mem"] }],
    line: "m2.margins([training, age], type: mem)",
  },
  pd: {
    title: "Predictions and residuals",
    script: FITS,
    done: [{ on: "m1" }, { word: ["newdata", "staff"] }, { word: ["type", "link"] }],
    line: "m1.predict(newdata: staff, type: link)",
  },
  dg: {
    title: "Diagnostics of a linear fit",
    script: FITS,
    done: [{ word: ["kind", "histogram"] }, { type: ["bins", "12"] }, { tick: "m2.vif()" }],
    line: "m2.residual_plot(kind: histogram, bins: 12)",
  },
  ro: {
    title: "ROC curve and confusion table",
    script: FITS,
    done: [{ word: ["type", "roc"] }, { tick: "m1.confusion()" }, { tick: "m1.calibration()" }],
    line: "m1.curve(type: roc)",
  },
  wk: {
    title: "Weak instruments, first stage",
    script: FITS,
    done: [{ tick: "m3.ar_test()" }],
    line: "m3.first_stage()",
  },
  // Plots (step 24a).
  hi: {
    title: "Histogram",
    done: [
      { click: "distance" },
      { type: ["bins, a number", "20"] },
      { word: ["scale", "percent"] },
    ],
    line: "staff.histogram(distance, bins: 20, scale: percent)",
  },
  dn: {
    title: "Density",
    done: [{ click: "productivity" }, { click: "training" }],
    line: "staff.density(productivity, color: training)",
  },
  bx: {
    title: "Box plot",
    done: [{ click: "productivity" }, { click: "region" }],
    line: "staff.boxplot(productivity, group: region)",
  },
  ba: {
    title: "Bar chart",
    done: [{ click: "region" }, { click: "training" }],
    line: "staff.bar(region, color: training)",
  },
  sp: {
    title: "Scatter plot",
    done: [
      { click: "tenure" },
      { click: "productivity" },
      { word: ["fit", "linear"] },
      { slot: "color" },
      { click: "training" },
    ],
    line: "staff.scatter(tenure, productivity, fit: linear, color: training)",
  },
  li: {
    title: "Line plot",
    script: "let firms = dataset(firms)\n",
    done: [{ click: "founded" }, { click: "size" }],
    line: "firms.line(founded, size)",
  },
  qq: {
    title: "Q–Q plot",
    done: [{ click: "productivity" }, { word: ["distribution, its family", "normal"] }],
    line: "staff.qq_plot(productivity, distribution: dist.normal())",
  },
  hm: {
    title: "Heatmap of correlations",
    done: ["age", "distance", "tenure", "productivity"].map((click) => ({ click })),
    line: "staff.heatmap([age, distance, tenure, productivity])",
  },
  ly: {
    title: "Layered plot",
    done: [
      ...["tenure", "productivity", "training"].map((click) => ({ click })),
      { word: ["layers", "lines"] },
    ],
    line: "staff.plot(x: tenure, y: productivity, color: training).points(alpha: 0.3).lines()",
  },
  cp: {
    title: "Coefficient plot",
    script: FITS,
    done: [{ on: "m1" }, { type: ["terms", "age, offer"] }, { tick: "exponentiate" }],
    line: 'm1.coef_plot(terms: ["age", "offer"], exponentiate: true)',
  },
  // Causal graphs (step 24b): the boxes made on a graph of the script.
  aj: {
    title: "What to adjust for",
    script: GRAPH,
    done: [{ click: "training" }, { click: "productivity" }],
    line: "g.adjustment_sets(exposure: training, outcome: productivity)",
  },
  im: {
    title: "What the data can test",
    script: GRAPH,
    done: [{ word: ["data", "staff"] }],
    line: "g.implied_independencies(data: staff)",
  },
  ig: {
    title: "Instruments the graph allows",
    script: GRAPH,
    done: [{ click: "training" }, { click: "productivity" }],
    line: "g.instruments(exposure: training, outcome: productivity)",
  },
  cg: {
    title: "Check a fit against the graph",
    script: `${GRAPH}${FITS.slice(FITS.indexOf("let m1"))}`,
    done: [{ on: "m2" }, { click: "training" }],
    line: "m2.check(g, exposure: training)",
  },
  ci: {
    title: "Check an instrument",
    script: `${GRAPH}${FITS.slice(FITS.indexOf("let m1"))}`,
    done: [{ click: "offer" }],
    line: "m3.exclusion_check(g, instrument: offer)",
  },
  df: {
    title: "Draw the graph as a figure",
    script: GRAPH,
    done: [{ click: "training" }, { click: "productivity" }, { word: ["direction", "right"] }],
    line: "g.plot(exposure: training, outcome: productivity, direction: right)",
  },
  // Report and Script (step 25).
  rt: {
    title: "Regression table",
    script: FITS,
    done: [
      ...["m3", "m1", "m2"].map((fit): { word: [string, string] } => ({ word: ["fits", fit] })),
      { type: ["title", "Two models"] },
      { type: ["digits", "2"] },
    ],
    line: 'report([m1, m2], digits: 2, title: "Two models")',
  },
  ot: {
    title: "Own table",
    done: [
      { type: ["title", "Three employees"] },
      { type: ["columns", "{employee: [1, 2, 3], site: [4, 9, 12]}"] },
    ],
    line: 'table(title: "Three employees", columns: {employee: [1, 2, 3], site: [4, 9, 12]})',
  },
  cn: {
    title: "Citation",
    script: FITS,
    done: [{ on: "m2" }, { word: ["format", "bibtex"] }],
    line: "m2.cite(format: bibtex)",
  },
  ck: {
    title: "Checks and messages",
    done: [
      { type: ["condition", "staff.n_rows() == 2400"] },
      { type: ["message", "the staff data should have 2,400 rows"] },
    ],
    line: 'assert(staff.n_rows() == 2400, "the staff data should have 2,400 rows")',
  },
  rp: {
    title: "Repeat over a list",
    done: [{ type: ["list", "1, 2, 3, 4"] }, { type: ["f", "fn(i) i * 2"] }],
    line: "map([1, 2, 3, 4], fn(i) i * 2)",
  },
  sd: {
    title: "Seed, timer, attempt",
    done: [{ type: ["n", "2026"] }],
    line: "seed(2026)",
  },
  ls: {
    title: "Lists",
    done: [{ type: ["list", "3, 1, 2"] }, { tick: "desc" }],
    line: "sorted([3, 1, 2], desc: true)",
  },
  // Describe (step 20), and Table 1.
  fr: {
    title: "Frequency table",
    done: [{ click: "offer" }, { click: "training" }, { word: ["percent", "row"] }],
    line: "staff.tabulate([offer, training], percent: row)",
  },
  co: {
    title: "Correlations",
    done: [
      ...["age", "distance", "tenure", "productivity"].map((click) => ({ click })),
      { tick: "p_values" },
    ],
    line: "staff.correlation([age, distance, tenure, productivity], p_values: true)",
  },
  st: {
    title: "One statistic",
    done: [
      { task: "quantile" },
      { click: "productivity" },
      { type: ["p", "0.1, 0.5, 0.9"] },
      { slot: "by" },
      { click: "region" },
    ],
    line: "staff.quantile(productivity, p: [0.1, 0.5, 0.9], by: region)",
  },
  de: {
    title: "Describe the frame",
    done: [{ click: "offer" }],
    line: "staff.describe(by: offer)",
  },
  rl: {
    title: "Reliability of a scale",
    script: "let engagement = dataset(engagement)\n",
    done: [
      ...["eng1", "eng2", "eng3", "eng4", "eng5", "eng6"].map((click) => ({ click })),
      { slot: "reverse" },
      { click: "eng4" },
    ],
    line: "engagement.reliability([eng1, eng2, eng3, eng4, eng5, eng6], reverse: eng4)",
  },
  ta: {
    title: "Table 1: describe the sample",
    done: [
      ...["age", "distance", "tenure", "productivity"].map((click) => ({ click })),
      { slot: "by" },
      { click: "offer" },
    ],
    line: "staff.summary(vars: [age, distance, tenure, productivity], by: offer)",
  },
};
for (const [code, { title, done, line, script }] of Object.entries(OVER_DATA)) {
  SCENES[`project-box-${code}`] = async (page, project) => {
    await dataShown(page, await project({ [SCRIPT]: script ?? FRAMES, "data/pay.csv": PAY }));
    const box = await asked(page, code, title);
    for (const one of done) {
      if ("click" in one) {
        await box
          .getByRole("list", { name: "Variables" })
          .getByRole("button", { name: new RegExp(`^${one.click} `) })
          .click();
      } else if ("type" in one) await typed(box, ...one.type);
      else if ("word" in one) {
        const [field, word] = one.word;
        await box
          .getByRole("group", { name: field, exact: true })
          .getByRole("button", { name: word, exact: true })
          .click();
        // A family puts the cursor between the brackets it writes, once it has written them:
        // what is filled in before that would be split by it.
        const [of, its] = field.split(", its ");
        if (of !== undefined && its === "family") {
          await expect(box.getByRole("textbox", { name: of, exact: true })).toBeFocused();
        }
      } else if ("tick" in one) await box.getByRole("checkbox", { name: one.tick }).check();
      else if ("slot" in one) {
        // A slot is a button, or a field where a term may be typed into it.
        await box.getByLabel(`Fill ${one.slot}`, { exact: true }).click();
      } else if ("on" in one) {
        await box
          .getByRole("group", { name: "Made on" })
          .getByRole("button", { name: one.on, exact: true })
          .click();
      } else await box.getByRole("tab", { name: one.task, exact: true }).click();
    }
    return ready(page, box, line);
  };
}

// The search with what it found (step 26): by a name's beginning, its words, and R's names.
SCENES["project-search"] = async (page, project) => {
  await dataShown(page, await project({ [SCRIPT]: FRAMES }));
  const field = page.getByRole("combobox", { name: "Search" });
  await field.fill("reg");
  await expect(page.getByRole("listbox", { name: "Found" })).toContainText("Stata regress");
  await field.press("ArrowDown");
  await page.mouse.move(0, 0);
  return [];
};

// What came with Zemp Lite 0.5: the usage of the call being written, at the foot of Code,
// and the front of Help, with what the open script calls and the page read last.
SCENES["project-usage"] = async (page, project) => {
  await opened(page, await project({ [SCRIPT]: FRAMES }));
  await places(page).locator('[data-place="code"]').click();
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.type("staff.reg(productivity ~ age, by");
  await expect(page.getByTestId("usage")).toContainText("se:", { timeout: 20_000 });
  await page.mouse.move(0, 0);
  return [];
};
// A project that names another engine, with the one way on; the pair once it is moved.
const OLD = '[project]\nname = "Wages panel"\nzeff = "0.10.0"\nedition = "preview"\n';
SCENES["project-other-engine"] = async (page, project) => {
  const disk = await project({ [SCRIPT]: TRAINING });
  disk.put("zeff.toml", OLD);
  await opened(page, disk);
  await expect(page.locator("[data-other-engine]")).toBeVisible();
  await page.mouse.move(0, 0);
  return [];
};
SCENES["project-moved-engine"] = async (page, project) => {
  const disk = await project({ [SCRIPT]: TRAINING });
  disk.put("zeff.toml", OLD);
  await opened(page, disk);
  await page.locator("[data-other-engine] button").click();
  await expect(page.locator("[data-moved-engine]")).toBeVisible();
  await page.mouse.move(0, 0);
  return [];
};
/**
 * How long Typst took is another number each time, and is the last part of the foot before its
 * gap: it is waited for, and then not drawn.
 */
async function untimed(page: Page): Promise<void> {
  const took = foot(page).locator('[data-paper="typst"]').last();
  await expect(took).toHaveText(/^set in \d+ ms$/);
  await took.evaluate((part: HTMLElement) => (part.style.visibility = "hidden"));
}

// The gallery of ready-made equations, under a paper.
SCENES["project-equations"] = async (page, project) => {
  await opened(
    page,
    await project({
      [SCRIPT]: TRAINING,
      "paper/wages.typ": "= Introduction\n\nWe ask what a year of school adds.\n",
      "paper/wages.yml": "title: Wages and schooling\n",
    }),
  );
  await places(page).locator('[data-place="paper"]').click();
  await page.getByRole("button", { name: "paper/wages.typ" }).click();
  await expect(page.getByTestId("paper-page").first().locator("img")).toBeVisible({
    timeout: 30_000,
  });
  await bar(page).locator('[data-menu="Paper"]').click();
  await bar(page).locator('[role="menu"] [data-item="paper-equations"]').click();
  await expect(page.locator("[data-equation] .set")).toHaveCount(16);
  await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
  await untimed(page);
  await page.mouse.move(0, 0);
  return [];
};

// Three pictures of Paper for Lite's own pages of Help that stand beside the app's (step 28):
// an equation with its bar and the symbols, a typed table with its bar, and a new paper's
// settings.
/** A paper open in the window, its page set. */
async function written(page: Page, project: Make, name: string, text: string): Promise<void> {
  await opened(
    page,
    await project({
      [SCRIPT]: TRAINING,
      [`paper/${name}.typ`]: text,
      [`paper/${name}.yml`]: "title: Wages and schooling\n",
    }),
  );
  await places(page).locator('[data-place="paper"]').click();
  await page.getByRole("button", { name: `paper/${name}.typ` }).click();
  await expect(page.getByTestId("paper-page").first().locator("img")).toBeVisible({
    timeout: 30_000,
  });
}
/** The cursor put in the line of the paper that begins with a text, so many letters in. */
async function cursorAt(page: Page, begins: string, right: number): Promise<void> {
  await page
    .locator('section[data-place="paper"] .cm-content .cm-line')
    .filter({ hasText: begins })
    .first()
    .click({ position: { x: 1, y: 4 } });
  await page.keyboard.press("Home");
  for (let count = 0; count < right; count += 1) await page.keyboard.press("ArrowRight");
}
/** The page set again and everything at rest, for a picture of Paper. */
async function rested(page: Page): Promise<[]> {
  await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
  await untimed(page);
  await page.mouse.move(0, 0);
  return [];
}
SCENES["project-paper-equation"] = async (page, project) => {
  await written(
    page,
    project,
    "wages",
    `= The model

The wage of worker $i$ depends on schooling and on experience.

$ ln(w_i) = alpha + beta s_i + gamma_1 x_i + gamma_2 x_i^2 + epsilon_i $

The share by which a year of schooling raises the wage is $e^beta - 1$.
`,
  );
  await cursorAt(page, "$ ln(w_i)", 12);
  const bar = page.getByTestId("equation-bar");
  await bar.getByRole("button", { name: "Symbols" }).click();
  await expect(page.getByTestId("symbols")).toBeVisible();
  return rested(page);
};
SCENES["project-paper-table"] = async (page, project) => {
  await written(
    page,
    project,
    "groups",
    `= The groups

The two groups are of much the same age.

#figure(
  table(
    columns: 4,
    align: (left, right, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header([Group], [People], [Mean age], [SD]),
    table.hline(stroke: 0.5pt),
    [Treated], [120], [41.2], [9.8],
    [Control], [118], [40.7], [10.1],
    table.hline(stroke: 0.8pt),
  ),
  caption: [The two groups before the course.],
) <tbl-1>
`,
  );
  await cursorAt(page, "    [Treated], [120]", 16);
  await expect(page.getByTestId("table-name")).toHaveText("Table 1, row 1, column 2");
  await expect(page.getByTestId("paper-cells")).toHaveCount(1);
  return rested(page);
};
SCENES["project-paper-settings"] = async (page, project) => {
  await opened(page, await project({ [SCRIPT]: TRAINING }));
  await places(page).locator('[data-place="paper"]').click();
  const choose = async (id: string): Promise<void> => {
    await bar(page).locator('[data-menu="Paper"]').click();
    await bar(page).locator(`[role="menu"] [data-item="${id}"]`).click();
  };
  await choose("pp");
  const paper = page.locator('section[data-place="paper"]');
  await paper.getByLabel("The new paper's name").fill("wages");
  await paper.getByRole("button", { name: "Make", exact: true }).click();
  await expect(page.getByTestId("paper-page").first().locator("img")).toBeVisible({
    timeout: 30_000,
  });
  await choose("paper-settings");
  await expect(paper.locator(".cm-content")).toContainText("running-head");
  return rested(page);
};

// A page of Using Zemp Desktop, with its picture.
SCENES["project-help-using"] = async (page, project) => {
  await opened(page, await project({ [SCRIPT]: FRAMES }));
  await bar(page).locator('[data-menu="Help"]').click();
  await bar(page).locator('[role="menu"] [data-item="help-using"]').click();
  const help = page.locator('section[data-place="help"]');
  await help.getByRole("button", { name: "Boxes and their codes", exact: true }).click();
  const shown = help.locator("article img");
  await expect
    .poll(() => shown.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBe(1200);
  await page.mouse.move(0, 0);
  return [];
};

SCENES["project-help-home"] = async (page, project) => {
  await opened(page, await project({ [SCRIPT]: FRAMES }));
  await bar(page).locator('[data-menu="Help"]').click();
  await bar(page).locator('[role="menu"] [data-item="help-home"]').click();
  const help = page.getByTestId("help");
  await help.getByRole("combobox").fill("median");
  await expect(help.getByRole("option").first()).toContainText("median");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("median");
  await help.getByRole("button", { name: "Home", exact: true }).click();
  await expect(help.getByTestId("help-in-script")).toContainText("dataset", { timeout: 20_000 });
  await page.mouse.move(0, 0);
  return [];
};

// The graph being drawn (step 24b): five lines, one of them typed, and an arrow half made.
SCENES["project-box-da"] = async (page, project) => {
  await dataShown(page, await project({ [SCRIPT]: FRAMES }));
  const box = await asked(page, "da", "Draw the graph");
  const pick = (name: string): Promise<void> =>
    box
      .getByRole("list", { name: "Variables" })
      .getByRole("button", { name: new RegExp(`^${name} `) })
      .click();
  for (const name of ["training", "productivity", "offer", "training"]) await pick(name);
  await typed(box, "latent", "ability");
  await typed(box, "new line", "ability -> training");
  await typed(box, "new line", "ability -> productivity");
  await pick("age");
  return ready(
    page,
    box,
    "let g = dag { training -> productivity offer -> training latent ability ability -> training ability -> productivity }",
  );
};

// A function of the reader's own (step 25): two arguments, its body, and a call that tries it.
SCENES["project-box-fn"] = async (page, project) => {
  await dataShown(page, await project({ [SCRIPT]: FRAMES }));
  const box = await asked(page, "fn", "Make a function");
  await typed(box, "says", "The share of the values above a cutoff.");
  await typed(box, "new argument", "x");
  await box.getByRole("button", { name: "List<Float>", exact: true }).click();
  await typed(box, "new argument", "cutoff");
  await box.getByRole("button", { name: "Float", exact: true }).click();
  await typed(box, "body", "len(filter(x, fn(v) v > cutoff)) / len(x)");
  await typed(box, "try", "f([1.0, 5.0, 9.0], 4.0)");
  await typed(box, "Keep as", "top_share");
  return ready(
    page,
    box,
    "fn top_share(x: List<Float>, cutoff: Float) -> Float { len(filter(x, fn(v) v > cutoff)) / len(x) }",
  );
};

/** The box of a code, asked for as the Mac's own File menu asks. */
async function asked(page: Page, code: string, title: string): Promise<Locator> {
  await page.evaluate(
    (detail) => void window.dispatchEvent(new CustomEvent("zemp-desktop:box", { detail })),
    code,
  );
  const box = page.getByRole("dialog", { name: title });
  await expect(box).toBeVisible();
  return box;
}

/** A value typed into a field of a box, and the field left. */
async function typed(box: Locator, field: string, value: string): Promise<void> {
  const input = box.getByRole("textbox", { name: field, exact: true });
  await input.fill(value);
  await input.press("Tab");
}

/** A box whose line the engine takes, with nothing under the pointer: the picture. */
async function ready(page: Page, box: Locator, line: string): Promise<[]> {
  await expect(box.locator(".writes")).toHaveText(line);
  await expect(box.getByRole("button", { name: "Insert", exact: true })).toBeEnabled();
  // A click on a name near the list's foot may have scrolled it by some dots, and a field
  // near the foot of a long form, the form.
  await box.evaluate((dialog) => {
    for (const part of dialog.querySelectorAll(".variables, .variables *, .fields"))
      part.scrollTop = 0;
  });
  await page.mouse.move(0, 0);
  return [];
}

const folder = fileURLToPath(new URL("./pictures/", import.meta.url));
const THEMES = ["light", "dark"] as const;
/** What is drawn over the words a picture does not hold: a plain grey. */
const UNHELD = "#808080";
/** Whether the pictures are being taken again (`npm run pictures`), and not held. */
const taking = (mode: string): boolean => mode === "all" || mode === "changed";

type Unheld = ReturnType<Page["locator"]>[];

// WebKit's two ways with a heavier weight, and what is done about it (measured on 1 January
// 2027). The statements of Output, the name of the open file and whatever else is set a little
// heavier are drawn by WebKit in one of two ways, 40 to 350 dots of a picture apart. What was
// found of the cause: before each picture the tool adds a style sheet to the page and takes it
// away, its way of bringing WebKit's animations in step, and after every picture WebKit's
// fonts not in use are found forgotten; which way a picture comes out goes with how its takes
// fall about that. The tool's own way of taking a picture, two takes one after the other,
// lands on the one way 98 times in 100 (95 in the scenes of Output), and that is the way
// GitHub's Macs draw too. A single take, made straight after every font is asked for, lands on
// the other four times in ten, and three in a row no better. So the tool's own way is kept;
// but once in a while it lands on the other, and a picture was kept so at step 13a, 278 dots
// from what GitHub's Macs drew. So a picture is kept only when two of three takes of it are
// the same dot for dot, and the page is held to a picture by asking again until it is that
// picture.

/** The takes a picture is chosen from, when pictures are taken. */
const TAKES = 3;

/** The page held to a picture kept of it: asked again until it is that picture, or failed. */
async function holds(page: Page, picture: string, unheld: Unheld = []): Promise<void> {
  await expect(async () => {
    await expect(page).toHaveScreenshot(picture, { mask: unheld, maskColor: UNHELD });
  }).toPass({ timeout: 10_000 });
}

/** A picture taken anew: what two of three takes show, dot for dot. */
async function takes(page: Page, picture: string, file: string, unheld: Unheld): Promise<void> {
  const seen: Buffer[] = [];
  for (let take = 0; take < TAKES; take += 1) {
    await expect(page).toHaveScreenshot(picture, { mask: unheld, maskColor: UNHELD });
    seen.push(readFileSync(file));
  }
  const kept = seen.find((one, at) => seen.some((other, it) => it !== at && other.equals(one)));
  if (kept === undefined)
    throw new Error(`${picture}: no two of ${TAKES} takes are the same. Take the pictures again.`);
  writeFileSync(file, kept);
}

for (const theme of THEMES) {
  test.describe(`the pictures of the window, ${theme}`, () => {
    test.use({ colorScheme: theme });
    for (const [name, scene] of Object.entries(SCENES)) {
      test(`${name} is as the picture kept of it`, async ({ page, project }, testInfo) => {
        const faults: string[] = [];
        page.on("pageerror", (error) => faults.push(error.message));
        const unheld = await scene(page, project);
        // The fonts are the app's own: no picture is taken in a font that stands in for them.
        await fontsThere(page);
        expect(
          await page.evaluate(() =>
            ["13px 'Atkinson Hyperlegible Next'", "13px 'JetBrains Mono'"].map((font) =>
              document.fonts.check(font),
            ),
          ),
        ).toEqual([true, true]);
        if (taking(testInfo.config.updateSnapshots)) {
          await takes(
            page,
            `${name}-${theme}.png`,
            `${folder}${name}-${theme}-${testInfo.project.name}.png`,
            unheld,
          );
        } else {
          // How far this computer's drawing is from the picture kept, said for whoever
          // reads the run: the count of dots that differ at all. It decides nothing here.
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
          await holds(page, `${name}-${theme}.png`, unheld);
        }
        expect(faults).toEqual([]);
      });
    }
  });
}

/** A change to the page made by a rule of style. */
const styled =
  (content: string) =>
  async (page: Page): Promise<void> => {
    await page.addStyleTag({ content });
  };

/** The bar at the head of the window, which holds the menus and the search (step 26). */
const BAR = ".bar:has(> [role='menubar'])";

// The comparison bites: the very thing the rules are against, a bar in a pastel of its own,
// is not the picture kept; nor is a result drawn as a rounded card; nor is the window with
// one word more in its menu bar, or with one hairline in another colour. Nor is the window
// whose foot names the engine's version with one figure another: some 212 dots, the least
// true change met so far, which the allowance let through until step 13a.
for (const [what, changed, scene] of [
  [
    "a word added to the menu bar",
    styled('[role="menubar"] [data-menu="Share"]::after { content: " View"; }'),
    "project-code",
  ],
  [
    "a hairline in another colour",
    styled(`${BAR} { border-bottom-color: rgb(200 60 60) !important; }`),
    "project-code",
  ],
  [
    "a bar in a pastel of its own",
    styled(`${BAR} { background: rgb(240 245 255) !important; }`),
    "project-code",
  ],
  [
    "a result drawn as a card",
    styled(
      ".results .result { border: 1px solid rgb(120 120 120) !important; border-radius: 12px !important; margin: 12px !important; }",
    ),
    "project-output",
  ],
  [
    "the engine's version with one figure another",
    async (page: Page): Promise<void> => {
      await foot(page)
        .locator("[data-engine]")
        .evaluate((part) => {
          part.textContent = (part.textContent ?? "").replace(/\d$/, (figure) =>
            String((Number(figure) + 9) % 10),
          );
        });
      await expect(foot(page).locator("[data-engine]")).not.toHaveText(ZEFF);
    },
    "project-code",
  ],
] as const) {
  test(`${what} is not the picture kept`, async ({ page, project }, testInfo) => {
    test.skip(taking(testInfo.config.updateSnapshots), "the pictures are being taken again");
    await SCENES[scene]?.(page, project);
    await fontsThere(page);
    await holds(page, `${scene}-light.png`);
    await changed(page);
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
