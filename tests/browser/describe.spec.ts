// The boxes of Describe, and Table 1 (release 0.1, step 20; `docs/design/boxes.md`), in the
// built page over the real engine program: a tab for each statistic, which Change opens on;
// and Table 1 from the menus of Output, whose table then stands in front.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";

const place = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const menus = (page: Page): Locator => page.getByRole("menubar", { name: "Menus" });
const box = (page: Page): Locator => page.getByRole("dialog");
const statement = (page: Page): Locator => box(page).locator(".writes");
const button = (page: Page, name: string): Locator =>
  box(page).getByRole("button", { name, exact: true });
const field = (page: Page, name: string): Locator =>
  box(page).getByRole("textbox", { name, exact: true });
const variable = (page: Page, name: string): Locator =>
  box(page)
    .getByRole("list", { name: "Variables" })
    .getByRole("button", { name: new RegExp(`^${name} `) });

/** The window with its script run, and a box opened from a menu of Data. */
async function opened(page: Page, disk: Parameters<typeof open>[1], code: string): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await place(page, "data").click();
  await expect(page.getByTestId("data-row").first()).toBeVisible();
  await menus(page).locator('[data-menu="Describe"]').click();
  await menus(page).locator(`[data-item="${code}"]`).click();
  await expect(box(page)).toBeVisible();
}

const slot = (page: Page, name: string): Locator =>
  box(page).getByLabel(`Fill ${name}`, { exact: true });

test.describe("the boxes of Describe, and Table 1", () => {
  test("a statistic has a tab for each, which fit beside one another", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "st");
    const tabs = box(page).getByRole("tab");
    await expect(tabs).toHaveText([
      "mean",
      "median",
      "quantile",
      "sd",
      "variance",
      "iqr",
      "mad",
      "min",
      "max",
      "sum",
      "skewness",
      "kurtosis",
      "More options",
    ]);
    const row = await tabs.first().boundingBox();
    const edge = await box(page).boundingBox();
    for (const tab of await tabs.all()) {
      const at = await tab.boundingBox();
      expect(at?.y).toBe(row?.y);
      expect((at?.x ?? 0) + (at?.width ?? 0)).toBeLessThanOrEqual(
        (edge?.x ?? 0) + (edge?.width ?? 0),
      );
    }
    await variable(page, "productivity").click();
    await tabs.filter({ hasText: "quantile" }).click();
    await field(page, "p").fill("0.25, 0.75");
    await field(page, "p").press("Enter");
    await expect(statement(page)).toHaveText("staff.quantile(productivity, p: [0.25, 0.75])");
    // What the next statistic has no argument for goes, and the variable stays.
    await tabs.filter({ hasText: "median" }).click();
    await expect(statement(page)).toHaveText("staff.median(productivity)");
    await slot(page, "by").click();
    await variable(page, "region").click();
    await button(page, "Run").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}staff.median(productivity, by: region)\n`);
  });

  test("no tab is cut off where the text is larger", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "st");
    await page.keyboard.press("Escape");
    await menus(page).locator('[data-menu="View"]').click();
    await menus(page).getByRole("menuitemradio", { name: "Larger", exact: true }).click();
    await menus(page).locator('[data-menu="Describe"]').click();
    await menus(page).locator('[data-item="st"]').click();
    const more = box(page).getByRole("tab", { name: "More options" });
    await expect(more).toBeVisible();
    const [tab, edge] = [await more.boundingBox(), await box(page).boundingBox()];
    expect((tab?.x ?? 0) + (tab?.width ?? 0)).toBeLessThanOrEqual(
      (edge?.x ?? 0) + (edge?.width ?? 0),
    );
  });

  test("Table 1 is opened in Output, on the frame Data has in front", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await open(page, disk);
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    // Before a run there is no frame to make it on, and the item says so.
    await place(page, "output").click();
    await menus(page).locator('[data-menu="Report"]').click();
    const item = menus(page).locator('[data-item="ta"]');
    await expect(item).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    await place(page, "code").click();
    await page.locator("button[data-run]").click();
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
      timeout: 60_000,
    });
    await menus(page).locator('[data-menu="Report"]').click();
    await expect(item).toHaveAttribute("aria-disabled", "false", { timeout: 60_000 });
    await item.click();
    await expect(box(page)).toBeVisible();
    await variable(page, "age").click();
    await variable(page, "tenure").click();
    await slot(page, "by").click();
    await variable(page, "offer").click();
    const line = "staff.summary(vars: [age, tenure], by: offer)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${line}\n`);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
  });
});
