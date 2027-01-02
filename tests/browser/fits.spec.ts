// The boxes for after a fit (release 0.1, step 23; `docs/design/boxes.md`), in the built page
// over the real engine program: the fits of the script in the head of the box, those of
// another kind greyed; the options and the variables that follow the fit chosen; the
// companions written under the line; and the design's own fit written first where the
// script has none.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const LOGIT = "let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)";
const FITS = `${STAFF}${LOGIT}
let m2 = staff.reg(productivity ~ training + age + log(tenure) + region, se: robust)
let m3 = staff.ivreg(productivity ~ training + age + tenure + region, instruments: training ~ offer, se: robust)
`;
const SMALLER = "let m0 = staff.glm(training ~ age + distance, family: binomial)\n";

const place = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const menus = (page: Page): Locator => page.getByRole("menubar", { name: "Menus" });
const box = (page: Page): Locator => page.getByRole("dialog");
const statement = (page: Page): Locator => box(page).locator(".writes");
const said = (page: Page): Locator => box(page).getByRole("status");
const button = (page: Page, name: string): Locator =>
  box(page).getByRole("button", { name, exact: true });
const group = (page: Page, name: string): Locator =>
  box(page).getByRole("group", { name, exact: true });
const word = (page: Page, of: string, name: string): Locator =>
  group(page, of).getByRole("button", { name, exact: true });
const labels = async (page: Page): Promise<string[]> =>
  (await box(page).locator(".label").allTextContents()).map((one) => one.trim());
const variable = (page: Page, name: string): Locator =>
  box(page)
    .getByRole("list", { name: "Variables" })
    .getByRole("button", { name: new RegExp(`^${name} `) });

/** The window with its script run, Data in front, and a box opened from the menu of Model. */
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

test.describe("the boxes for after a fit", () => {
  test("the diagnostics are made on the last linear fit, and write a companion with their line", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: FITS });
    await asked(page, disk, "dg");
    // Every fit of the script stands in the head; those the method is not for are greyed.
    await expect(group(page, "Made on").getByRole("button")).toHaveText(["m1", "m2", "m3"]);
    await expect(word(page, "Made on", "m2")).toHaveAttribute("aria-pressed", "true");
    await expect(word(page, "Made on", "m1")).toBeDisabled();
    await expect(word(page, "Made on", "m3")).toBeDisabled();
    await expect(word(page, "Made on", "m1")).toHaveAttribute(
      "title",
      "A fit by glm, on staff. This method is for another kind.",
    );
    await expect(statement(page)).toHaveText("m2.residual_plot()");
    // A binned plot is of a 0/1 outcome; the number of bins comes with a kind that has bins.
    expect(await labels(page)).toEqual(["kind", "also"]);
    await expect(word(page, "kind", "binned")).toBeDisabled();
    await word(page, "kind", "histogram").click();
    await expect(statement(page)).toHaveText("m2.residual_plot(kind: histogram)");
    expect(await labels(page)).toEqual(["kind", "bins", "also"]);
    await box(page).getByLabel("bins", { exact: true }).fill("12");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toHaveText("m2.residual_plot(kind: histogram, bins: 12)");
    // Without its kind the number of bins is refused by a run, and the box says so.
    await word(page, "kind", "qq").click();
    await expect(said(page)).toHaveText(
      "bins: goes with kind: histogram or kind: binned. The engine refuses a run with it.",
    );
    await expect(button(page, "Run")).toBeDisabled();
    await word(page, "kind", "histogram").click();
    await expect(said(page)).toHaveText("");
    await box(page).getByRole("checkbox", { name: "m2.vif()" }).check();
    await expect(button(page, "Run")).toBeEnabled();
    await button(page, "Run").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${FITS}m2.residual_plot(kind: histogram, bins: 12)\nm2.vif()\n`);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Results" })).toContainText("vif");
  });

  test("a table of a fit has the options of the fit it is made on", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: FITS });
    await asked(page, disk, "ft");
    await expect(statement(page)).toHaveText("m3.summary()");
    expect(await labels(page)).toEqual(["standardized", "fit_measures"]);
    await word(page, "Made on", "m1").click();
    await expect(statement(page)).toHaveText("m1.summary()");
    expect(await labels(page)).toEqual(["fit_measures", "exponentiate"]);
    await box(page).getByRole("checkbox", { name: "exponentiate" }).check();
    await expect(statement(page)).toHaveText("m1.summary(exponentiate: true)");
    // Odds ratios are of a logit fit: on another the box says so, and holds its buttons.
    await word(page, "Made on", "m2").click();
    await expect(statement(page)).toHaveText("m2.summary(exponentiate: true)");
    await expect(said(page)).toHaveText(
      "exponentiate: is for another kind of fit. The engine refuses a run with it.",
    );
    await expect(button(page, "Insert")).toBeDisabled();
    // The tick taken away, the option is gone with it: it is not of this fit.
    await box(page).getByRole("checkbox", { name: "exponentiate" }).click();
    await expect(statement(page)).toHaveText("m2.summary()");
    expect(await labels(page)).toEqual(["standardized", "fit_measures"]);
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${FITS}m2.summary()\n`);
  });

  test("marginal effects take the variables of the model, and no other", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: FITS });
    await asked(page, disk, "me");
    // A fit with instruments has no marginal effects: the last fit the method takes is `m2`.
    await expect(word(page, "Made on", "m2")).toHaveAttribute("aria-pressed", "true");
    await expect(word(page, "Made on", "m3")).toBeDisabled();
    // The list is of the frame the fit was fitted on; what the model lacks is greyed.
    await expect(variable(page, "distance")).toBeDisabled();
    await expect(variable(page, "productivity")).toBeDisabled();
    await expect(variable(page, "tenure")).toBeEnabled();
    await variable(page, "training").click();
    await variable(page, "tenure").click();
    await expect(statement(page)).toHaveText("m2.margins([training, tenure])");
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${FITS}m2.margins([training, tenure])\n`);
    await expect(page.getByRole("region", { name: "Results" })).toContainText("tenure");
  });

  test("a comparison offers the fits of the kind of the first", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: FITS + SMALLER });
    await asked(page, disk, "cf");
    await expect(statement(page)).toHaveText("m0.compare()");
    await word(page, "Made on", "m1").click();
    await expect(group(page, "other").getByRole("button")).toHaveText(["m2", "m3", "m0"]);
    await expect(word(page, "other", "m2")).toBeDisabled();
    await expect(word(page, "other", "m3")).toBeDisabled();
    await word(page, "other", "m0").click();
    await expect(statement(page)).toHaveText("m1.compare(m0)");
    // A regression and a fit with instruments are one kind to the engine.
    await word(page, "Made on", "m3").click();
    await expect(word(page, "other", "m2")).toBeEnabled();
    await expect(word(page, "other", "m1")).toBeDisabled();
    await word(page, "Made on", "m1").click();
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${FITS}${SMALLER}m1.compare(m0)\n`);
  });

  test("a test of restrictions waits for one, and predictions for their rows", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: FITS });
    await asked(page, disk, "te");
    await expect(said(page)).toHaveText(
      "Nothing is typed yet. The engine refuses a run with nothing between the brackets.",
    );
    await expect(button(page, "Run")).toBeDisabled();
    await box(page).getByLabel("further values").fill("age == 0, tenure == 0");
    await page.keyboard.press("Enter");
    await expect(statement(page)).toHaveText("m3.test(age == 0, tenure == 0)");
    await expect(said(page)).toHaveText("");
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${FITS}m3.test(age == 0, tenure == 0)\n`);
    await place(page, "data").click();
    await menus(page).locator('[data-menu="Model"]').click();
    await menus(page).locator('[data-item="pd"]').click();
    await expect(said(page)).toHaveText(
      "newdata: is still to set. The engine refuses a run without it.",
    );
    await word(page, "newdata", "staff").click();
    await expect(statement(page)).toHaveText("m3.predict(newdata: staff)");
    await expect(button(page, "Run")).toBeEnabled();
  });

  test("with no fit in the script, the box writes the design's own fit first", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "ro");
    await expect(box(page).locator(".needs")).toContainText(LOGIT);
    await expect(group(page, "Made on").getByRole("button")).toHaveText(["m1"]);
    await expect(statement(page)).toHaveText("m1.curve()");
    // The engine's own check asks for the kind of curve.
    await expect(said(page)).toContainText("`curve` needs `type:`");
    await word(page, "type", "roc").click();
    await box(page).getByRole("checkbox", { name: "m1.confusion()" }).check();
    await expect(button(page, "Run")).toBeEnabled();
    await button(page, "Run").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}${LOGIT}\nm1.curve(type: roc)\nm1.confusion()\n`);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
  });

  test("Change on a table of a fit opens its box on that fit, without companions", async ({
    page,
    project,
  }) => {
    const disk = await project({
      [SCRIPT]: `${FITS}m3.first_stage()\nm1.summary(exponentiate: true)\n`,
    });
    await open(page, disk);
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await page.locator("button[data-run]").click();
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
      timeout: 60_000,
    });
    const results = page.getByRole("region", { name: "Results" });
    await results.getByRole("button", { name: "Change" }).last().click();
    await expect(statement(page)).toHaveText("m1.summary(exponentiate: true)");
    await expect(word(page, "Made on", "m1")).toHaveAttribute("aria-pressed", "true");
    await button(page, "Cancel").click();
    await results.getByRole("button", { name: "Change" }).first().click();
    await expect(statement(page)).toHaveText("m3.first_stage()");
    // The first stage is of a fit with instruments: the two others are greyed.
    await expect(word(page, "Made on", "m1")).toBeDisabled();
    await expect(word(page, "Made on", "m2")).toBeDisabled();
    // A line already written is rewritten alone.
    await expect(box(page).getByText("also", { exact: true })).toHaveCount(0);
    expect(await labels(page)).toEqual([]);
  });
});
