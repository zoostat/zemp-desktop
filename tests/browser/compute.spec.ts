// The boxes of Compute, and of Combine and reshape (release 0.1, step 19;
// `docs/design/boxes.md`), in the built page over the real engine program: an expression
// typed where a variable may be clicked, the name of the variable made, a click that goes
// into a new definition and not into the groups, and the order of the slots of a reshape.
import type { Locator, Page } from "@playwright/test";
import { rescript, ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const WAGES = "let wages = dataset(wages)\n";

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

const slot = (page: Page, name: string): Locator =>
  box(page).getByLabel(`Fill ${name}`, { exact: true });

test.describe("the boxes of Compute, and of Combine and reshape", () => {
  test("a lag is of the variable clicked, or of what is typed in its place", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: WAGES });
    await opened(page, disk, "ld");
    await expect(box(page).getByRole("tab")).toHaveText(["lag", "lead", "diff"]);
    await variable(page, "hours").click();
    await expect(field(page, "New variable")).toHaveValue("lag_hours");
    await expect(statement(page)).toHaveText("let wages_lag = wages.add(lag_hours = lag(hours))");
    await box(page).getByRole("tab", { name: "diff" }).click();
    await expect(statement(page)).toHaveText(
      "let wages_diff = wages.add(diff_hours = diff(hours))",
    );
    // An expression in its place, typed straight into the slot; its name is the reader's.
    await slot(page, "x").fill("log(wage)");
    await slot(page, "x").press("Enter");
    await expect(statement(page)).toContainText("diff(log(wage))");
    await expect(slot(page, "x")).toHaveValue("log(wage)");
    await expect(box(page).getByRole("list", { name: "Variables" })).toBeVisible();
    await field(page, "New variable").fill("wage_growth");
    await field(page, "New variable").press("Enter");
    await expect(statement(page)).toHaveText(
      "let wages_diff = wages.add(wage_growth = diff(log(wage)))",
    );
    // A name clicked while an expression is typed goes in at the cursor.
    await slot(page, "x").fill("exp(");
    await variable(page, "exper").click();
    await page.keyboard.type(")");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toContainText("wage_growth = diff(exp(exper))");
    // Clicked later it takes the expression's place, and the name typed stays.
    await field(page, "New variable").click();
    await variable(page, "wage").click();
    await expect(statement(page)).toHaveText(
      "let wages_diff = wages.add(wage_growth = diff(wage))",
    );
    await button(page, "Run").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${WAGES}let wages_diff = wages.add(wage_growth = diff(wage))\n`);
  });

  test("a field keeps what it holds while the engine answers an earlier change of it", async ({
    page,
    project,
  }) => {
    // Met on GitHub's slower Mac at step 21: the answer to `exp(` came after the name was
    // clicked into it, and the field showed `exp(` again.
    const disk = await project({ [SCRIPT]: WAGES });
    await opened(page, disk, "ld");
    await variable(page, "hours").click();
    await expect(statement(page)).toHaveText("let wages_lag = wages.add(lag_hours = lag(hours))");
    // Every message to the engine is late, and each thing written into the field is noted.
    await rescript(page, { slow: { engine_send: 300 } });
    await slot(page, "x").evaluate((field: HTMLInputElement) => {
      const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
      const written: string[] = [];
      Object.defineProperty(field, "value", {
        configurable: true,
        get: () => own?.get?.call(field) as string,
        set: (text: string) => {
          written.push(text);
          own?.set?.call(field, text);
        },
      });
      (window as unknown as { written: string[] }).written = written;
    });
    await slot(page, "x").fill("exp(");
    await variable(page, "exper").click();
    await expect(slot(page, "x")).toHaveValue("exp(exper");
    // Both changes are answered: the engine can read neither, and says so of the later one.
    await expect(box(page).getByRole("status")).toContainText("is not set to exp(exper");
    const written = await page.evaluate(() => (window as unknown as { written: string[] }).written);
    expect(written.slice(written.indexOf("exp(exper"))).not.toContain("exp(");
    await expect(slot(page, "x")).toHaveValue("exp(exper");
    await rescript(page, { slow: {} });
    await slot(page, "x").focus();
    await page.keyboard.press("End");
    await page.keyboard.type(")");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toHaveText(
      "let wages_lag = wages.add(lag_hours = lag(exp(exper)))",
    );
  });

  test("a click goes into the new variable, and into the groups once they are pressed", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "wg");
    await field(page, "name 1").fill("dev_site");
    await variable(page, "productivity").click();
    await page.keyboard.type(" - mean(");
    await variable(page, "productivity").click();
    await page.keyboard.type(")");
    await page.keyboard.press("Enter");
    await slot(page, "by").click();
    await variable(page, "site").click();
    const line =
      "let staff_within = staff.add(dev_site = productivity - mean(productivity), by: site)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${line}\n`);
  });

  test("a merge takes its frame from those of the script, and its keys from the list", async ({
    page,
    project,
  }) => {
    const script = `${WAGES}let firms = dataset(firms)\n`;
    const disk = await project({ [SCRIPT]: script });
    await opened(page, disk, "mg");
    await box(page)
      .getByRole("group", { name: "frame", exact: true })
      .getByRole("button", { name: "firms", exact: true })
      .click();
    await variable(page, "firm").click();
    await box(page).getByRole("button", { name: "many_to_one", exact: true }).click();
    const line = "let wages_merged = wages.merge(firms, on: firm, relation: many_to_one)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${script}${line}\n`);
  });

  test("every item of the long menu stands inside the window", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "nv");
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    await page.setViewportSize({ width: 1000, height: 640 });
    await menus(page).locator('[data-menu="Transform"]').click();
    const items = menus(page).getByRole("menu").getByRole("menuitem");
    const inside = async (count: number): Promise<void> => {
      await expect(items).toHaveCount(count);
      for (const item of await items.all()) await expect(item).toBeInViewport({ ratio: 1 });
    };
    await inside(24);
    // The arrow keys go down the first column and on into the second.
    await items.nth(10).focus();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(11)).toBeFocused();
    // In a window too low for it the menu scrolls to its last item.
    await page.setViewportSize({ width: 1000, height: 400 });
    await items.last().focus();
    await expect(items.last()).toBeInViewport({ ratio: 1 });
  });

  test("breaks and labels are typed without brackets", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk, "ct");
    await variable(page, "age").click();
    await field(page, "breaks").fill("20, 40, 60");
    await field(page, "breaks").press("Tab");
    await expect(field(page, "labels")).toBeFocused();
    await page.keyboard.type("younger, older");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toHaveText(
      'let staff_groups = staff.add(age_group = bin(age, breaks: [20, 40, 60], labels: ["younger", "older"]))',
    );
    await expect(box(page).locator(".error")).toHaveCount(0);
  });
});
