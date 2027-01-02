// The boxes of the plots (release 0.1, step 24a; `docs/design/boxes.md`), in the built page
// over the real engine program: a plot made by clicks and drawn in Output; the layers of a
// layered plot put in, set and taken out, with what a run refuses of them said before it;
// and the coefficient plot on the fits of the script.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const FITS = `${STAFF}let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)
let m2 = staff.reg(productivity ~ training + age + tenure + region, se: robust)
`;

const place = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const menus = (page: Page): Locator => page.getByRole("menubar", { name: "Menus" });
const box = (page: Page): Locator => page.getByRole("dialog");
const statement = (page: Page): Locator => box(page).locator(".writes");
const said = (page: Page): Locator => box(page).getByRole("status");
const button = (page: Page, name: string): Locator =>
  box(page).getByRole("button", { name, exact: true });
const word = (page: Page, of: string, name: string): Locator =>
  box(page)
    .getByRole("group", { name: of, exact: true })
    .getByRole("button", { name, exact: true });
const variable = (page: Page, name: string): Locator =>
  box(page)
    .getByRole("list", { name: "Variables" })
    .getByRole("button", { name: new RegExp(`^${name} `) });

/** The window with its script run, Data in front, and a box opened from the menu of Graphics. */
async function asked(page: Page, disk: Parameters<typeof open>[1], code: string): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await place(page, "data").click();
  await expect(page.getByTestId("data-row").first()).toBeVisible();
  await menus(page).locator('[data-menu="Graphics"]').click();
  await menus(page).locator(`[data-item="${code}"]`).click();
  await expect(box(page)).toBeVisible();
}

test.describe("the boxes of the plots", () => {
  test("a histogram is two clicks, and is drawn in Output", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "hi");
    await expect(button(page, "Run")).toBeDisabled();
    await variable(page, "distance").click();
    await expect(statement(page)).toHaveText("staff.histogram(distance)");
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}staff.histogram(distance)\n`);
    await expect(
      page.getByRole("region", { name: "Results" }).locator("[data-plot] img"),
    ).toBeVisible();
  });

  test("a layered plot has its layers put in, set and taken out", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "ly");
    await expect(statement(page)).toHaveText("staff.plot().points(alpha: 0.3)");
    await expect(word(page, "layers", "points")).toHaveAttribute("aria-pressed", "true");
    await expect(said(page)).toHaveText(
      "x: is still to set. The engine refuses a run without it.y: is still to set. The engine refuses a run without it.",
    );
    await variable(page, "tenure").click();
    await variable(page, "productivity").click();
    await expect(said(page)).toHaveText("");
    // A histogram counts along `y` itself: the box says so before a run does.
    await word(page, "layers", "histogram").click();
    await expect(said(page)).toHaveText(
      "histogram has a y of its own. The engine refuses a run while y: is set.",
    );
    await expect(button(page, "Insert")).toBeDisabled();
    await word(page, "layers", "histogram").click();
    await word(page, "layers", "lines").click();
    await box(page).getByLabel("points, its settings").fill("alpha: 0.2");
    await page.keyboard.press("Enter");
    await box(page).getByLabel("lines, its settings").fill("width: 2");
    await page.keyboard.press("Enter");
    const line = "staff.plot(x: tenure, y: productivity).points(alpha: 0.2).lines(width: 2)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${line}\n`);
  });

  test("a coefficient plot is made on a fit, or on a list of fits", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: FITS });
    await asked(page, disk, "cp");
    await expect(word(page, "Made on", "m2")).toHaveAttribute("aria-pressed", "true");
    // Odds ratios are of a logit fit alone.
    await expect(box(page).getByRole("checkbox", { name: "exponentiate" })).toHaveCount(0);
    await word(page, "Made on", "m1").click();
    await box(page).getByRole("checkbox", { name: "exponentiate" }).check();
    await expect(statement(page)).toHaveText("m1.coef_plot(exponentiate: true)");
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${FITS}m1.coef_plot(exponentiate: true)\n`);
  });
});
