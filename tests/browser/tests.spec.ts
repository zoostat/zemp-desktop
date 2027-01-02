// The boxes of Test, and the probability calculator (release 0.1, step 21;
// `docs/design/boxes.md`), in the built page over the real engine program: the order the
// variables go in, a distribution chosen by its family, and a box made on no frame.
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
const family = (page: Page, name: string): Locator =>
  box(page)
    .getByRole("group", { name: "distribution, its family" })
    .getByRole("button", { name, exact: true });

async function asked(page: Page, menu: string, code: string): Promise<void> {
  await menus(page).locator(`[data-menu="${menu}"]`).click();
  await menus(page).locator(`[data-item="${code}"]`).click();
  await expect(box(page)).toBeVisible();
}

/** The window with its script run, and Data in front. */
async function ran(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await place(page, "data").click();
  await expect(page.getByTestId("data-row").first()).toBeVisible();
}

test.describe("the boxes of Test, and the calculator", () => {
  test("two clicks give a test its variable and its group", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await ran(page, disk);
    await asked(page, "Test", "tt");
    await variable(page, "productivity").click();
    await variable(page, "training").click();
    const line = "staff.t_test(productivity, group: training)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${line}\n`);
  });

  test("a distribution is chosen by its family, and its parameters typed", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await ran(page, disk);
    await asked(page, "Describe", "pr");
    await expect(family(page, "normal")).toHaveAttribute("aria-pressed", "true");
    await expect(box(page).getByRole("list", { name: "Variables" })).toHaveCount(0);
    await family(page, "t").click();
    // The cursor stands between the brackets.
    await expect(field(page, "distribution")).toBeFocused();
    await page.keyboard.type("df: 24");
    await page.keyboard.press("Enter");
    await expect(field(page, "distribution")).toHaveValue("dist.t(df: 24)");
    await expect(family(page, "t")).toHaveAttribute("aria-pressed", "true");
    await field(page, "x").fill("2.06");
    await field(page, "x").press("Enter");
    await expect(statement(page)).toHaveText("dist.t(df: 24).cdf(2.06)");
    // The distribution stays from one tab to the next.
    await box(page).getByRole("tab", { name: "quantile" }).click();
    await field(page, "p").fill("0.975");
    await field(page, "p").press("Enter");
    const line = "dist.t(df: 24).quantile(0.975)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${line}\n`);
  });

  test("the engine's message is no stop of the Tab key", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await ran(page, disk);
    await asked(page, "Transform", "ca");
    // Two things are missing, and what the engine says of them is longer than its place.
    const said = box(page).getByRole("status");
    await expect(said).toContainText("needs `level`");
    expect(await said.evaluate((one) => one.scrollHeight > one.clientHeight)).toBe(true);
    // The message goes as soon as the field is filled: the cursor must not have been in it.
    await field(page, "level").focus();
    await page.keyboard.press("Tab");
    await expect(field(page, "Keep as")).toBeFocused();
  });

  test("the calculator and the adjustment need no frame", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: "print(1)\n" });
    await open(page, disk);
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await place(page, "data").click();
    await menus(page).locator('[data-menu="Test"]').click();
    await expect(menus(page).locator('[data-item="tt"]')).toHaveAttribute("aria-disabled", "true");
    await menus(page).locator('[data-item="pa"]').click();
    await field(page, "p").fill("0.01, 0.04");
    await field(page, "p").press("Enter");
    await expect(statement(page)).toHaveText("p_adjust([0.01, 0.04])");
    await button(page, "Cancel").click();
    await asked(page, "Describe", "pr");
  });
});
