// The boxes of causal graphs (release 0.1, step 24b; `docs/design/boxes.md`, "The graph"), in
// the built page over the real engine program: a graph drawn by clicks and typed lines and
// shown in Output; opened again by Change beside it; and the questions asked of it, each with
// the graph's own variables to choose from.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const GRAPH = `let g = dag {
    ability -> training -> productivity
    ability -> productivity
    [age, region] -> training
    offer -> training
    latent ability
}
`;
const FITS = `let m2 = staff.reg(productivity ~ training + age + tenure + region, se: robust)
let m3 = staff.ivreg(productivity ~ training + age + tenure + region, instruments: training ~ offer, se: robust)
`;

const place = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const menus = (page: Page): Locator => page.getByRole("menubar", { name: "Menus" });
const box = (page: Page): Locator => page.getByRole("dialog");
const statement = (page: Page): Locator => box(page).locator(".writes");
const said = (page: Page): Locator => box(page).getByRole("status");
const results = (page: Page): Locator => page.getByRole("region", { name: "Results" });
const button = (page: Page, name: string): Locator =>
  box(page).getByRole("button", { name, exact: true });
const word = (page: Page, of: string, name: string): Locator =>
  box(page)
    .getByRole("group", { name: of, exact: true })
    .getByRole("button", { name, exact: true });
const field = (page: Page, name: string): Locator =>
  box(page).getByRole("textbox", { name, exact: true });
const variables = (page: Page): Locator => box(page).getByRole("list", { name: "Variables" });
const variable = (page: Page, name: string): Locator =>
  variables(page).getByRole("button", { name: new RegExp(`^${name} `) });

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

test.describe("the boxes of causal graphs", () => {
  test("a graph is drawn by clicks and typed lines, and stands in Output", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "da");
    await expect(box(page)).toHaveAttribute("aria-label", "Draw the graph");
    await variable(page, "offer").click();
    await expect(variable(page, "offer")).toBeDisabled();
    await variable(page, "training").click();
    await expect(field(page, "line 1")).toHaveValue("offer -> training");
    // A name nobody measured joins the list, and can be clicked as any other.
    await field(page, "latent").fill("ability");
    await page.keyboard.press("Enter");
    await expect(variable(page, "ability")).toContainText("latent");
    await expect(field(page, "latent")).toHaveValue("");
    await variable(page, "ability").click();
    await variable(page, "training").click();
    await field(page, "new line").fill("[age, region] -> training -> productivity");
    await page.keyboard.press("Enter");
    await expect(field(page, "line 4")).toHaveValue("[age, region] -> training -> productivity");
    await expect(field(page, "new line")).toHaveValue("");
    // Two that cause one another: the engine says so, and the line is taken out again.
    await field(page, "new line").fill("productivity -> offer");
    await page.keyboard.press("Enter");
    await expect(said(page)).toContainText("error[Z0508]");
    await expect(button(page, "Run")).toBeDisabled();
    await button(page, "Take out line 5").click();
    await expect(said(page)).toHaveText("");
    const lines = `let g = dag {
    offer -> training
    latent ability
    ability -> training
    [age, region] -> training -> productivity
}
g.plot()
`;
    await expect(box(page).getByRole("checkbox", { name: "g.plot()" })).toBeChecked();
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${lines}`);
    await expect(results(page).locator("[data-plot] img")).toBeVisible();
  });

  test("a line that is no line of a graph is kept in its field, with the engine's words", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "da");
    await field(page, "new line").fill("age ->");
    await page.keyboard.press("Enter");
    await expect(said(page)).toContainText("error[Z");
    await expect(field(page, "new line")).toHaveValue("age ->");
    await expect(statement(page)).toHaveText("let g = dag { }");
    await field(page, "new line").fill("age -> tenure");
    await page.keyboard.press("Enter");
    await expect(field(page, "line 1")).toHaveValue("age -> tenure");
    await expect(said(page)).toHaveText("");
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    expect(await disk.text(SCRIPT)).toBe(STAFF);
  });

  test("Change beside a graph opens the lines that wrote it", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: `${STAFF}${GRAPH}g\n` });
    await open(page, disk);
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await page.locator("button[data-run]").click();
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
      timeout: 60_000,
    });
    await results(page).getByRole("button", { name: "Change" }).first().click();
    await expect(box(page)).toHaveAttribute("aria-label", "Draw the graph");
    await expect(field(page, "line 4")).toHaveValue("offer -> training");
    await field(page, "line 4").fill("offer -> [training, tenure]");
    await page.keyboard.press("Enter");
    await button(page, "Insert").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(
        `${STAFF}${GRAPH.replace("    offer -> training", "    offer -> [training, tenure]")}g\n`,
      );
  });

  test("what to adjust for is asked of the graph, with its own variables", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: `${STAFF}${GRAPH}` });
    await asked(page, disk, "aj");
    await expect(word(page, "Made on", "g")).toHaveAttribute("aria-pressed", "true");
    await expect(variables(page).getByRole("button")).toHaveText([
      /^ability\s*latent$/,
      /^training\s*0\/1$/,
      /^productivity\s*num$/,
      /^age\s*int$/,
      /^region\s*cat$/,
      /^offer\s*0\/1$/,
    ]);
    await expect(variable(page, "ability")).toBeDisabled();
    await expect(button(page, "Run")).toBeDisabled();
    await variable(page, "training").click();
    await expect(variable(page, "training")).toBeDisabled();
    await variable(page, "productivity").click();
    const line = "g.adjustment_sets(exposure: training, outcome: productivity)";
    await expect(statement(page)).toHaveText(line);
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}${GRAPH}${line}\n`);
  });

  test("a fit is checked against the graph, by its own regressors", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: `${STAFF}${GRAPH}${FITS}` });
    await asked(page, disk, "cg");
    await expect(statement(page)).toHaveText("m3.check(g)");
    await expect(said(page)).toContainText("exposure: is still to set.");
    await expect(word(page, "g", "g")).toHaveAttribute("aria-pressed", "true");
    await expect(variable(page, "offer")).toBeDisabled();
    await word(page, "Made on", "m2").click();
    await variable(page, "training").click();
    await expect(statement(page)).toHaveText("m2.check(g, exposure: training)");
    await button(page, "Insert").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(`${STAFF}${GRAPH}${FITS}m2.check(g, exposure: training)\n`);
  });
});
