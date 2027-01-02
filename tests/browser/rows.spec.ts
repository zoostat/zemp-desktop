// The boxes of Rows and Variables (release 0.1, step 18; `docs/design/boxes.md`), in the built
// page over the real engine program: a condition begun by a click and typed on, a box of two
// tasks, new names beside the list, and a level that follows its variable.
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
  await menus(page).locator('[data-menu="Transform"]').click();
  await menus(page).locator(`[data-item="${code}"]`).click();
  await expect(box(page)).toBeVisible();
}

test.describe("the boxes of Rows and Variables", () => {
  test("a condition is begun by a click in the list and typed on", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "wh");
    const condition = field(page, "condition");
    // The field a click goes into is outlined while the keyboard is elsewhere.
    await expect(condition).toHaveClass(/active/);
    await variable(page, "age").click();
    await expect(condition).toBeFocused();
    await expect(condition).toHaveValue("age");
    await page.keyboard.type(" >= 30 && ");
    await variable(page, "training").click();
    await page.keyboard.type(" == 1");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toHaveText(
      "let staff_1 = staff.where(age >= 30 && training == 1)",
    );
    await expect(box(page).locator(".error")).toHaveCount(0);
    await button(page, "Run").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}let staff_1 = staff.where(age >= 30 && training == 1)\n`);
  });

  test("a box of two tasks has a tab for each", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "kv");
    await expect(box(page).getByRole("tab")).toHaveText(["select", "drop"]);
    await variable(page, "site").click();
    await box(page).getByRole("tab", { name: "drop" }).click();
    await expect(statement(page)).toHaveText("let staff_few = staff.drop(site)");
    await expect(box(page).getByRole("tab", { name: "drop" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await variable(page, "distance").click();
    await button(page, "Insert").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}let staff_few = staff.drop([site, distance])\n`);
  });

  test("a new name takes its variable from the list", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "rn");
    await variable(page, "distance").click();
    await field(page, "name 1").fill("km");
    await field(page, "name 1").press("Tab");
    await expect(statement(page)).toHaveText("let staff_renamed = staff.rename(km = distance)");
    // The next one is a row of its own.
    await variable(page, "tenure").click();
    await field(page, "name 2").fill("years");
    await field(page, "name 2").press("Tab");
    await button(page, "Insert").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}let staff_renamed = staff.rename(km = distance, years = tenure)\n`);
  });

  test("a level is set for the variable clicked, which is made anew", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "ca");
    await expect(box(page).getByRole("group", { name: "Made on" })).toContainText("staff");
    await variable(page, "region").click();
    await field(page, "level").fill("South");
    await field(page, "level").press("Tab");
    await expect(statement(page)).toHaveText(
      'let staff_levels = staff.add(region = base(region, "South"))',
    );
    await button(page, "Insert").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}let staff_levels = staff.add(region = base(region, "South"))\n`);
  });
});
