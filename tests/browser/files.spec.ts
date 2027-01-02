// The boxes of Files (release 0.1, step 17; decision #443, Boxes; `docs/design/boxes.md`), in
// the built page over the real engine program. Opening a file or a dataset, typing in a table
// and saving a frame are asked for from the Mac's own File menu, which the core tells the
// window by an event, sent here as the core sends it; Export is in Output's Results.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const PAY = "id,wage\n1,10\n2,20\n";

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
const notes = (page: Page): Locator => page.locator(".notes .said p");
const result = (page: Page, at: number): Locator => page.locator(`[data-result="${at}"]`);

/** A method of Data files is chosen from the Mac's own File menu. */
const chosen = (page: Page, code: string): Promise<void> =>
  page.evaluate(
    (detail) => void window.dispatchEvent(new CustomEvent("zemp-desktop:box", { detail })),
    code,
  );

async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
}

async function ran(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await opened(page, disk);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await expect(foot(page).locator("[data-state]")).toHaveText("Ready", { timeout: 60_000 });
}

test.describe("the boxes of Files", () => {
  test("a file is opened by its path, typed without quotation marks", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF, "data/pay.csv": PAY });
    await opened(page, disk);
    await chosen(page, "op");
    await expect(box(page)).toHaveAccessibleName("Open a CSV or TSV file");
    // No list, seven settings in sight, and within the size a box has.
    await expect(box(page).getByRole("list", { name: "Variables" })).toHaveCount(0);
    await expect(box(page).locator(".label")).toHaveCount(7);
    const size = await box(page).boundingBox();
    expect(size?.width).toBe(720);
    expect(size?.height).toBeLessThanOrEqual(440);
    await expect(button(page, "Insert")).toBeDisabled();
    await field(page, "path").fill("data/pay.csv");
    await field(page, "path").press("Tab");
    await expect(field(page, "path")).toHaveValue('"data/pay.csv"');
    await expect(statement(page)).toHaveText('let pay = import("data/pay.csv")');
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}let pay = import("data/pay.csv")\n`);
    await expect(result(page, 2)).toBeVisible({ timeout: 60_000 });
  });

  test("a shipped dataset is chosen from their list", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk);
    await chosen(page, "ds");
    const list = box(page).getByRole("list", { name: "Datasets" });
    const wages = list.getByRole("button", { name: "wages", exact: true });
    await expect(wages).toHaveAttribute("title", /wage/i);
    await box(page).getByRole("searchbox", { name: "Find a dataset" }).fill("WAG");
    await wages.click();
    await expect(statement(page)).toHaveText("let wages = dataset(wages)");
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}let wages = dataset(wages)\n`);
  });

  test("a frame cannot be saved before a run, and the window says why", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: STAFF }));
    await chosen(page, "sv");
    await expect(notes(page)).toHaveText("Run the script first. This is made on its data.");
    await expect(box(page)).toHaveCount(0);
  });

  test("?ex in Code writes first the plot it needs, and says so", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await opened(page, disk);
    await page.locator(".cm-line").nth(1).click();
    await page.keyboard.type("?ex");
    await expect(statement(page)).toHaveText("p1.export()");
    await expect(box(page)).toContainText("Writes first");
    await expect(box(page)).toContainText("let p1 = staff.histogram(distance)");
    await field(page, "path").fill("output/p1.svg");
    await field(page, "path").press("Tab");
    await button(page, "Insert").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}let p1 = staff.histogram(distance)\np1.export("output/p1.svg")\n`);
  });

  test("Export saves the result chosen in Output, by its name", async ({ page, project }) => {
    const script = `${STAFF}let ages = staff.histogram(age)\n`;
    const disk = await project({ [SCRIPT]: script });
    await ran(page, disk);
    await result(page, 2).click({ position: { x: 4, y: 4 } });
    await expect(result(page, 2)).toHaveAttribute("aria-current", "true");
    await menus(page).locator('[data-menu="Results"]').click();
    await menus(page).locator('[data-item="ex"]').click();
    await expect(statement(page)).toHaveText("ages.export()");
    await expect(box(page)).not.toContainText("Writes first");
    await field(page, "path").fill("output/ages.svg");
    await field(page, "path").press("Tab");
    await expect(statement(page)).toHaveText('ages.export("output/ages.svg")');
    await button(page, "Run").click();
    await expect.poll(() => disk.text("output/ages.svg"), { timeout: 60_000 }).toContain("<svg");
    expect(disk.text(SCRIPT)).toBe(`${script}ages.export("output/ages.svg")\n`);
  });
});
