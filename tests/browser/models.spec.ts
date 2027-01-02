// The boxes of Model (release 0.1, step 22; `docs/design/boxes.md`), in the built page over
// the real engine program: a formula built by clicks and by typed terms, fixed effects and
// instruments in their own slots, a long line shown whole, and a fit run into Output.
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
const slot = (page: Page, name: string): Locator =>
  box(page).getByLabel(`Fill ${name}`, { exact: true });
const variable = (page: Page, name: string): Locator =>
  box(page)
    .getByRole("list", { name: "Variables" })
    .getByRole("button", { name: new RegExp(`^${name} `) });

/** The window with its script run, Data in front, and a box of Model opened from its menu. */
async function asked(page: Page, disk: Parameters<typeof open>[1], code: string): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await place(page, "data").click();
  await expect(page.getByTestId("data-row").first()).toBeVisible();
  await menus(page).locator('[data-menu="Model"]').click();
  await menus(page).locator(`[data-item="${code}"]`).click();
  await expect(box(page)).toBeVisible();
}

test.describe("the boxes of Model", () => {
  test("a regression is built by clicks and by typed terms, and run", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "lg");
    // The kind of standard error is in sight, with no More options to open for it.
    await expect(box(page).getByRole("group", { name: "se", exact: true })).toBeVisible();
    await variable(page, "productivity").click();
    await variable(page, "training").click();
    // After a click the keyboard is in the slot: a term is typed where the names went.
    await expect(slot(page, "formula, terms")).toBeFocused();
    await page.keyboard.type("log(");
    // A name clicked goes in at the cursor of a term half typed.
    await variable(page, "distance").click();
    await page.keyboard.type(")");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toHaveText(
      "let m1 = staff.reg(productivity ~ training + log(distance))",
    );
    await expect(slot(page, "formula, terms")).toHaveValue("");
    await page.keyboard.type("age * tenure");
    await page.keyboard.press("Enter");
    await slot(page, "fe").click();
    await variable(page, "site").click();
    await page.keyboard.type("region:offer");
    await page.keyboard.press("Enter");
    await box(page)
      .getByRole("group", { name: "se", exact: true })
      .getByRole("button", { name: "robust", exact: true })
      .click();
    const line =
      "let m1 = staff.reg(productivity ~ training + log(distance) + age * tenure, fe: site + region:offer, se: robust)";
    await expect(statement(page)).toHaveText(line);
    // The line is longer than the box is wide, and is in sight whole.
    expect(
      await statement(page).evaluate((one) => [
        one.scrollWidth <= one.clientWidth,
        one.scrollHeight <= one.clientHeight,
        one.clientHeight > 40,
      ]),
    ).toEqual([true, true, true]);
    // A term is taken out by a click on it.
    await box(page).getByRole("button", { name: "age * tenure", exact: true }).click();
    const shorter = line.replace(" + age * tenure", "");
    await expect(statement(page)).toHaveText(shorter);
    await expect(button(page, "Run")).toBeEnabled();
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${shorter}\nm1\n`);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Results" })).toContainText(
      "fixed effects: site (12), region:offer (8)",
    );
  });

  test("a term that is no Zeff stays where it is typed, with what the engine says", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "lg");
    await variable(page, "productivity").click();
    await variable(page, "age").click();
    await page.keyboard.type("log(distance");
    await page.keyboard.press("Enter");
    await expect(slot(page, "formula, terms")).toHaveAttribute("aria-invalid", "true");
    await expect(slot(page, "formula, terms")).toHaveValue("log(distance");
    await expect(box(page).getByRole("status")).toContainText("is never closed");
    await expect(statement(page)).toHaveText("let m1 = staff.reg(productivity ~ age)");
    // The other slot of the formula shows nothing of it.
    await expect(slot(page, "formula, outcome")).toHaveValue("");
    await slot(page, "formula, terms").focus();
    await page.keyboard.press("End");
    await page.keyboard.type(")");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toHaveText(
      "let m1 = staff.reg(productivity ~ age + log(distance))",
    );
    await expect(slot(page, "formula, terms")).toHaveValue("");
    await expect.poll(() => disk.text(SCRIPT)).toBe(STAFF);
  });

  test("instruments stand under the formula, and the box waits for them", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "iv");
    const labels = await box(page).locator(".label").allTextContents();
    expect(labels.map((one) => one.trim()).slice(0, 3)).toEqual(["formula", "instruments", "fe"]);
    await variable(page, "productivity").click();
    await variable(page, "training").click();
    await variable(page, "age").click();
    // The engine's check has nothing against the line yet, and a run would be refused.
    await expect(box(page).getByRole("status")).toHaveText(
      "instruments: is still to set. The engine refuses a run without it.",
    );
    await expect(button(page, "Insert")).toBeDisabled();
    await expect(button(page, "Run")).toBeDisabled();
    await slot(page, "instruments, instrumented").click();
    await variable(page, "training").click();
    await slot(page, "instruments, instruments").click();
    await variable(page, "offer").click();
    const line =
      "let m1 = staff.ivreg(productivity ~ training + age, instruments: training ~ offer)";
    await expect(statement(page)).toHaveText(line);
    await expect(box(page).getByRole("status")).toHaveText("");
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${line}\nm1\n`);
    await expect(page.getByRole("region", { name: "Results" })).toContainText(
      "ivreg: productivity",
    );
  });

  test("a logit begins with its family written, and a probit is one press", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "lp");
    await expect(statement(page)).toHaveText("let m1 = staff.glm(family: binomial)");
    // Fixed effects, which Zeff 0.11.0 cannot fit a logit with, are not offered.
    await box(page).getByRole("tab", { name: "More options" }).click();
    await expect(box(page).locator(".label")).toHaveText(["weight_type", "level"]);
    await box(page).getByRole("tab", { name: "glm" }).click();
    await expect(
      box(page).getByRole("group", { name: "family" }).getByRole("button", { name: "binomial" }),
    ).toHaveAttribute("aria-pressed", "true");
    for (const name of ["training", "offer", "age"]) await variable(page, name).click();
    await box(page)
      .getByRole("group", { name: "link" })
      .getByRole("button", { name: "probit" })
      .click();
    const line = "let m1 = staff.glm(training ~ offer + age, family: binomial, link: probit)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${line}\nm1\n`);
    await expect(page.getByRole("region", { name: "Results" })).toContainText(
      "glm: training ~ offer + age, binomial, probit",
    );
    // The fit is shown by its name, `m1`; Change beside it opens the box of the line that
    // fitted it, with everything as it was written.
    await page
      .locator("[data-result]")
      .filter({ hasText: "glm: training ~ offer + age" })
      .locator('[data-act="change"]')
      .click();
    await expect(box(page)).toBeVisible();
    await expect(statement(page)).toHaveText(line);
    await expect(
      box(page).getByRole("group", { name: "link" }).getByRole("button", { name: "probit" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
