// The Data place (release 0.1, step 8; `docs/design/window.md`, "The four places"): Zemp
// Lite's Grid and Variables sheet over the frames of the last run, a tab for each frame at the
// foot, and beside the tabs the chosen column's summary in the engine's own figures. The page
// is the built one, and behind it is the real engine program on a real project
// (`running.spec.ts`): the figures shown are held to what the engine itself prints.
import type { Page } from "@playwright/test";
import { asked, engineAsked, ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const PAY = "id,wage\n1,10\n2,20\n3,30\n";
/** Two frames: one of 2,400 rows and nine variables, more than any window shows; and a small one. */
const TWO = 'let staff = dataset(staff)\nlet pay = import("data/pay.csv")\n';
/**
 * A script that takes some seconds, each time it is run. Its frame needs all of it: the engine
 * keeps rows by running again the statements that the frame needs, and only those.
 */
const LASTING =
  // It draws under a seed the engine chose, so the engine keeps no result of it: each run of
  // the script, and each figure read after it, takes its time anew.
  "let counts = if dist.normal().draw(1)[1] < 100 { [for i in 1..4000 {\n" +
  "    dataset(wages).where(year == 2015).n_rows()\n}] } else { [0] }\n" +
  'let pay = import("data/pay.csv").add(all = counts[1])\n';
const NOT_HELD =
  "The engine that held the frames of this run was ended. Run the script again to see them.";

const place = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const data = (page: Page) => page.getByRole("region", { name: "Data", exact: true });
const foot = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const tabs = (page: Page) => page.getByRole("navigation", { name: "Datasets" });
const tab = (page: Page, name: string) => tabs(page).locator(`[data-dataset="${name}"]`);
const grid = (page: Page) => data(page).getByRole("grid");
const rows = (page: Page) => data(page).getByTestId("data-row");
const head = (page: Page, name: string) =>
  grid(page).getByRole("columnheader", { name, exact: true });
const summary = (page: Page) => page.getByRole("region", { name: "Summary" });

/** The figures at the foot, each as its head and its cell. */
const figures = (page: Page): Promise<string[][]> =>
  summary(page)
    .locator("dl > div")
    .evaluateAll((all) =>
      all.map((one) => [
        one.querySelector("dt")?.textContent ?? "",
        one.querySelector("dd")?.textContent ?? "",
      ]),
    );

/** The window, opened with its engine there, its script run, and Data brought to the front. */
async function shown(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await ranToData(page);
}

async function ranToData(page: Page): Promise<void> {
  await place(page, "code").click();
  await page.locator("button[data-run]").click();
  // A run that ends brings Output to the front: what it says of an ending is then this run's.
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
    timeout: 60_000,
  });
  await expect(page.locator("[data-ended]")).toHaveAttribute("data-ended", "0");
  await place(page, "data").click();
}

test.describe("Data", () => {
  test("holds nothing before a run, says what brings something there, and asks the engine nothing", async ({
    page,
    project,
  }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    await open(page, await project({ [SCRIPT]: TWO, "data/pay.csv": PAY }));
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await place(page, "data").click();
    await expect(data(page)).toContainText("Run the script: the frames it makes are shown here.");
    await expect(tabs(page)).toHaveCount(0);
    await expect(summary(page)).toHaveCount(0);
    expect(faults).toEqual([]);
  });

  test("shows a frame of the run, scrolled down and across with its first column in place", async ({
    page,
    project,
  }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    await page.setViewportSize({ width: 800, height: 600 });
    await shown(page, await project({ [SCRIPT]: TWO, "data/pay.csv": PAY }));
    await expect(rows(page).first()).toContainText("South");
    await expect(data(page).getByTestId("frame-header")).toHaveAttribute(
      "title",
      "staff: 2,400 rows × 9 variables",
    );

    const first = head(page, "employee");
    const last = head(page, "productivity");
    const at = async (one: typeof first) => (await one.boundingBox())?.x ?? NaN;
    const [before, lastBefore] = [await at(first), await at(last)];
    await grid(page).evaluate((one) => (one.scrollLeft = 200));
    await expect.poll(() => at(last)).toBeLessThan(lastBefore - 50);
    expect(await at(first)).toBe(before);
    // A cell of the first column stands under its head, in place too.
    const cell = rows(page).first().locator("[data-frozen], .frozen-2").first();
    await expect(cell).toHaveText("1");
    expect((await cell.boundingBox())?.x).toBe(before);

    // Far down, the rows there are the engine's of there; the heads stay.
    await grid(page).evaluate((one) => (one.scrollTop = one.scrollHeight));
    await expect(rows(page).last().getByRole("rowheader")).toHaveText("2400");
    await expect(rows(page).last().locator(".frozen-2")).toHaveText("2400");
    await expect(first).toBeInViewport();

    // Another place and back: the grid stands where it was left.
    const down = await grid(page).evaluate((one) => one.scrollTop);
    await place(page, "code").click();
    await place(page, "data").click();
    expect(await grid(page).evaluate((one) => one.scrollTop)).toBe(down);
    await expect(rows(page).last().locator(".frozen-2")).toHaveText("2400");
    expect(faults).toEqual([]);
  });

  test("has a tab at its foot for each frame of the run, the one shown with the place's line", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: TWO, "data/pay.csv": PAY });
    await shown(page, disk);
    await expect(tabs(page).getByRole("button")).toHaveText(["staff", "pay"]);
    await expect(tab(page, "staff")).toHaveAttribute("aria-current", "true");
    await expect(tab(page, "pay")).toHaveAttribute("title", "3 rows × 2 variables");
    // The tabs stand under the grid.
    const under = (await tabs(page).boundingBox())?.y ?? 0;
    const over = await grid(page).boundingBox();
    expect(under).toBeGreaterThanOrEqual((over?.y ?? Infinity) + (over?.height ?? 0));
    await tab(page, "pay").click();
    await expect(tab(page, "pay")).toHaveAttribute("aria-current", "true");
    await expect(tab(page, "staff")).not.toHaveAttribute("aria-current", /./);
    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).nth(1).getByRole("gridcell")).toHaveText(["2", "20"]);

    // The next run's frames are its own: one more, and the data as the disk has them now.
    disk.put("data/pay.csv", `${PAY}4,40\n`);
    disk.put(SCRIPT, `${TWO}let few = pay.head(2)\n`);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.locator(".cm-content")).toContainText("few");
    await ranToData(page);
    await expect(tabs(page).getByRole("button")).toHaveText(["staff", "pay", "few"]);
    await expect(tab(page, "pay")).toHaveAttribute("aria-current", "true");
    await expect(rows(page)).toHaveCount(4);
  });

  test("keeps the tab shown in sight, and the summary whole, where the frames are many", async ({
    page,
    project,
  }) => {
    const names = [...Array(30).keys()].map((one) => `frame_number_${one + 1}`);
    await page.setViewportSize({ width: 800, height: 600 });
    await shown(
      page,
      await project({ [SCRIPT]: names.map((one) => `let ${one} = dataset(staff)\n`).join("") }),
    );
    await expect(tabs(page).getByRole("button")).toHaveCount(30);
    await head(page, "age").getByRole("button").first().click();
    await expect(summary(page).locator("dl")).toBeVisible();
    const whole = await summary(page).evaluate((one) => one.scrollWidth <= one.clientWidth);
    expect(whole).toBe(true);
    await expect(tab(page, "frame_number_30")).not.toBeInViewport();
    // Chosen in Lite's own list of the frames, at the head of the place.
    await data(page).getByRole("button", { name: "Open frame" }).click();
    await page.getByRole("menuitem", { name: /frame_number_30/ }).click();
    await expect(tab(page, "frame_number_30")).toHaveAttribute("aria-current", "true");
    await expect(tab(page, "frame_number_30")).toBeInViewport({ ratio: 0.9 });
  });

  test("gives the chosen column's summary as the engine prints it, and of the rows kept", async ({
    page,
    project,
  }) => {
    // The engine prints the same statements itself, in the run's own output.
    const PRINTS = ["staff.summary([age])", "staff.where(age > 50).summary([age])"];
    const DESCRIBED = "staff.select([region]).describe()";
    await shown(
      page,
      await project({
        [SCRIPT]: `let staff = dataset(staff)\n${[...PRINTS, DESCRIBED].join("\n")}\n`,
      }),
    );
    // Each statement's print is a result of its own in Output: end to end they are the run's.
    const prints = await page.locator("[data-printed]").allTextContents();
    expect(prints).toHaveLength(3);
    const printed = prints.join("");
    const row = (start: string, nth = 0): string[] => {
      const lines = printed.split("\n").map((line) => line.trim());
      const found = lines.filter((line) => line.startsWith(`${start} `));
      return found[nth]?.split(/\s{2,}/) ?? [];
    };
    const pairs = (heads: string[], cells: string[]): string[][] =>
      heads.slice(1).map((one, column) => [one, cells[column + 1] ?? ""]);

    // No column is chosen, and nothing is said in its place.
    await expect(rows(page).first()).toBeVisible();
    await expect(summary(page)).toHaveCount(0);
    await head(page, "age").getByRole("button").first().click();
    await expect(summary(page).locator("dl")).toBeVisible();
    expect(await figures(page)).toEqual(pairs(row("variable"), row("age")));
    expect((await figures(page)).map(([name]) => name)).toEqual([
      "N",
      "missing",
      "mean",
      "sd",
      "min",
      "max",
    ]);
    await expect(summary(page)).toHaveAttribute("title", PRINTS[0] ?? "");
    await expect(summary(page).locator(".variable")).toHaveText("age");

    // The rows kept to a condition: the summary is of them, and the engine's own again.
    await data(page).getByRole("textbox", { name: "Keep rows where" }).fill("age > 50");
    await page.keyboard.press("Enter");
    await expect(summary(page)).toHaveAttribute("title", PRINTS[1] ?? "");
    await expect(summary(page).locator("dl")).toBeVisible();
    expect(await figures(page)).toEqual(pairs(row("variable", 1), row("age", 1)));
    await data(page).getByRole("button", { name: "Clear", exact: true }).click();

    // A category has no mean: its row is the engine's description of it.
    await head(page, "region").getByRole("button").first().click();
    await expect(summary(page)).toHaveAttribute("title", DESCRIBED);
    await expect(summary(page).locator("dl")).toBeVisible();
    expect(await figures(page)).toEqual(pairs(row("variable", 2), row("region")));
    // Pressed again, the column is chosen no longer.
    await head(page, "region").getByRole("button").first().click();
    await expect(summary(page)).toHaveCount(0);
    // None of this was a run of the reader's: the results are the run's.
    expect(await page.locator("[data-printed]").allTextContents()).toEqual(prints);
  });

  test("gives no figure of files that have changed since the run, and says why", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: TWO, "data/pay.csv": PAY });
    await shown(page, disk);
    await tab(page, "pay").click();
    await expect(rows(page)).toHaveCount(3);
    disk.put("data/pay.csv", `${PAY}4,40\n`);
    await head(page, "wage").getByRole("button").first().click();
    await expect(summary(page).locator("[data-summary-said]")).toHaveText(
      "the project's files have changed since this run: run the script again",
    );
    await expect(rows(page)).toHaveCount(3);
    await ranToData(page);
    await expect(summary(page).locator("dl")).toBeVisible();
    expect((await figures(page))[0]).toEqual(["N", "4"]);
  });

  test("shows the Variables sheet, and writes an edit made there into the script, under the frame", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: `${TWO}print(1)\n`, "data/pay.csv": PAY });
    await shown(page, disk);
    await tab(page, "pay").click();
    await data(page).getByRole("button", { name: "Variables", exact: true }).click();
    await expect(data(page).getByTestId("dictionary-row")).toHaveCount(2);
    await expect(data(page).getByTestId("dictionary-summary").nth(1)).toHaveText(/^mean 20/);
    const row = data(page).getByTestId("dictionary-row").nth(1);
    await row.getByRole("button", { name: /wage/ }).first().click();
    const card = data(page).getByTestId("variable-card");
    await card.getByRole("button", { name: "Edit the label of wage", exact: true }).click();
    await card.getByRole("textbox").first().fill("Hourly wage");
    await expect(card.getByTestId("edit-statement")).toContainText("Hourly wage");
    const written = ((await card.getByTestId("edit-statement").textContent()) ?? "").trim();
    await card.getByRole("button", { name: "Add to script" }).click();
    // The statement is under the one that made the frame, in Code, which stays behind and
    // counts it; and it is saved as anything typed is.
    await expect(place(page, "code")).toHaveText("Code (1)");
    await expect(place(page, "data")).toHaveAttribute("aria-current", "page");
    const now = `${TWO}${written}\nprint(1)\n`;
    await expect(page.locator(".cm-line")).toHaveText(now.split("\n"));
    await expect.poll(() => disk.text(SCRIPT)).toBe(now);
  });

  test("shows the line that made a frame, in Code", async ({ page, project }) => {
    await shown(page, await project({ [SCRIPT]: TWO, "data/pay.csv": PAY }));
    await tab(page, "pay").click();
    await head(page, "wage").getByRole("button").first().click();
    await data(page).getByTestId("variable-script").getByRole("button").first().click();
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".cm-activeLine")).toHaveText('let pay = import("data/pay.csv")');
  });

  test("copies cells and a view's statement through the app's core", async ({ page, project }) => {
    await shown(page, await project({ [SCRIPT]: TWO, "data/pay.csv": PAY }));
    await tab(page, "pay").click();
    await expect(rows(page)).toHaveCount(3);
    const cell = (row: number, column: number) =>
      rows(page).nth(row).getByRole("gridcell").nth(column);
    await cell(0, 0).click();
    await cell(1, 1).click({ modifiers: ["Shift"] });
    await data(page).getByRole("button", { name: "Copy 2 × 2 cells" }).click();
    await expect(data(page).getByTestId("data-copied")).toHaveText(
      "copied 2 rows × 2 columns of cells",
    );
    const copied = (await asked(page)).filter((one) => one.command === "copy_text");
    expect(copied.map((one) => one.args["text"])).toEqual(["1\t10\n2\t20\n"]);
  });
});

test.describe("what lasts in Data", () => {
  // The second of these runs a script of a second or two more than once, on what may be a busy
  // computer.
  test.setTimeout(120_000);

  test("rows being kept are offered Stop at the foot: it ends the engine, and the script brings the frames back", async ({
    page,
    project,
  }) => {
    await shown(page, await project({ [SCRIPT]: TWO, "data/pay.csv": PAY }));
    await tab(page, "pay").click();
    await expect(rows(page)).toHaveCount(3);
    await expect(foot(page).locator("[data-ends]")).toHaveCount(0);
    // A condition that takes minutes to work out: it goes on until it is stopped.
    await data(page)
      .getByRole("textbox", { name: "Keep rows where" })
      .fill(
        "wage > [for i in 1..200000 { dataset(wages).where(year == 2015).n_rows() * 0 + 10 }][1]",
      );
    await page.keyboard.press("Enter");
    await expect(foot(page).locator("[data-doing]")).toHaveText("pay: Keeping rows");
    const stop = foot(page).locator('[data-ends="stop"]');
    await expect(stop).toHaveText("Stop");
    await stop.click();
    await expect(data(page).locator("[data-gone]")).toHaveText(NOT_HELD);
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await expect(tabs(page)).toHaveCount(0);
    // Nothing is made again by itself.
    const starts = async (): Promise<number> =>
      (await engineAsked(page)).filter(
        (one) => one.command === "engine_start" && one.which === "runs",
      ).length;
    expect(await starts()).toBe(1);
    await ranToData(page);
    await expect(data(page).locator("[data-gone]")).toHaveCount(0);
    await expect(rows(page)).toHaveCount(3);
    expect(await starts()).toBe(2);
  });

  test("figures being read are offered Cancel, which leaves the frames; and a run of the reader's goes first", async ({
    page,
    project,
  }) => {
    await shown(page, await project({ [SCRIPT]: LASTING, "data/pay.csv": PAY }));
    await head(page, "wage").getByRole("button").first().click();
    await expect(foot(page).locator("[data-doing]")).toHaveText("pay: Reading figures");
    const cancel = foot(page).locator('[data-ends="cancel"]');
    await expect(cancel).toHaveText("Cancel");
    await cancel.click();
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await expect(summary(page).locator("[data-summary-said]")).toContainText("Z0705");
    await expect(rows(page)).toHaveCount(3);
    // Pressed again and again, the column asks again; the reader's run does not wait for it.
    await head(page, "wage").getByRole("button").first().click();
    await head(page, "wage").getByRole("button").first().click();
    await expect(foot(page).locator("[data-doing]")).toHaveText("pay: Reading figures");
    await place(page, "code").click();
    await page.locator("button[data-run]").click();
    await expect(foot(page).locator("[data-going]")).toHaveText(/Statement 1 of 2, line 1/);
  });
});
