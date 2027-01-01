// A box from end to end (release 0.1, step 14c; decision #443, Boxes; `docs/design/boxes.md`,
// the owner's rules 1 to 5), in the built page over the real engine program: the box of
// Summary statistics opened from its menu, filled from its list of variables, checked by the
// engine as it changes, and written into Code by Insert and by Run; Esc writes nothing.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
/** Two frames: the staff of the first example project, and a few of its variables. */
const BEFORE = `// Taking up training
let staff = dataset(staff)
let few = staff.select([employee, age, tenure])
`;

const place = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const menus = (page: Page): Locator => page.getByRole("menubar", { name: "Menus" });
const item = (page: Page, id: string): Locator =>
  menus(page).locator(`[role="menu"] [data-item="${id}"]`);
const tab = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Datasets" }).locator(`[data-dataset="${name}"]`);
const box = (page: Page): Locator => page.getByRole("dialog", { name: "Summary statistics" });
const list = (page: Page): Locator => box(page).getByRole("list", { name: "Variables" });
const variable = (page: Page, name: string): Locator =>
  list(page).getByRole("button", { name: new RegExp(`^${name} `) });
const slot = (page: Page, id: string): Locator => box(page).locator(`[data-slot="${id}"]`);
const statement = (page: Page): Locator => box(page).locator(".writes");
const said = (page: Page): Locator => box(page).getByRole("status");
const button = (page: Page, name: string): Locator =>
  box(page).getByRole("button", { name, exact: true });
const result = (page: Page, at: number): Locator => page.locator(`[data-result="${at}"]`);

/** The window with its script run, and Data in front on the frame `staff`. */
async function ranToData(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await place(page, "data").click();
  await tab(page, "staff").click();
  await expect(tab(page, "staff")).toHaveAttribute("aria-current", "true");
}

/** Open the box of Summary statistics from its menu. */
async function opened(page: Page): Promise<void> {
  await menus(page).locator('[data-menu="Describe"]').click();
  await item(page, "su").click();
  await expect(box(page)).toBeVisible();
  await expect(button(page, "Insert")).toBeEnabled();
}

test.describe("the box of Summary statistics", () => {
  test("cannot be opened before the script has run, and says why", async ({ page, project }) => {
    await open(page, await project({ [SCRIPT]: BEFORE }));
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await place(page, "data").click();
    await menus(page).locator('[data-menu="Describe"]').click();
    await expect(item(page, "su")).toHaveText(/Summary\s*su/);
    await expect(item(page, "su")).toHaveAttribute("aria-disabled", "true");
    await expect(item(page, "su")).toHaveAttribute(
      "title",
      "Run the script first. This is made on its data.",
    );
  });

  test("is filled from its list, checked by the engine, and within its size", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToData(page, disk);
    await opened(page);
    // Rule 1: at most 720 by 440, and 440 tall with a list of variables.
    expect(await box(page).boundingBox()).toMatchObject({ width: 720, height: 440 });
    // The head: the method, its code, and what it is made on, the frame in front chosen.
    await expect(box(page).locator("header")).toContainText("Summary statistics");
    await expect(box(page).locator("header")).toContainText("?su");
    const on = box(page).getByRole("group", { name: "Made on" });
    await expect(on.getByRole("button")).toHaveText(["staff", "few"]);
    await expect(on.getByRole("button", { name: "staff" })).toHaveAttribute("aria-pressed", "true");
    // Rule 2: one tab named after the function, and More options.
    await expect(box(page).getByRole("tab")).toHaveText(["summary", "More options"]);
    // Rule 3: the variables of the frame, each with a short word for its type; where the
    // pointer rests, its label, its levels and its missing values.
    await expect(list(page).getByRole("button")).toHaveText([
      /^employee\s*int$/,
      /^site\s*int$/,
      /^region\s*cat$/,
      /^age\s*int$/,
      /^offer\s*0\/1$/,
      /^distance\s*num$/,
      /^training\s*0\/1$/,
      /^tenure\s*num$/,
      /^productivity\s*num$/,
    ]);
    await expect(variable(page, "region")).toHaveAttribute(
      "title",
      /^Region of the site\n.+, .+, .+, .+\nnone missing$/,
    );
    await expect(variable(page, "training")).toHaveAttribute(
      "title",
      "Took the training course\n0 = no, 1 = yes\nnone missing",
    );
    await box(page).getByRole("searchbox", { name: "Find a variable" }).fill("DIST");
    await expect(list(page).getByRole("button")).toHaveText([/^distance\s*num$/]);
    await box(page).getByRole("searchbox", { name: "Find a variable" }).fill("");
    await expect(list(page).getByRole("button")).toHaveCount(9);

    // The statement stands at the foot as it is built. A click puts a name into the slot
    // that is outlined; a slot of several keeps the outline.
    await expect(statement(page)).toHaveText("staff.summary()");
    await expect(slot(page, "vars")).toHaveClass(/active/);
    await variable(page, "age").click();
    await expect(statement(page)).toHaveText("staff.summary(vars: age)");
    await variable(page, "tenure").click();
    await variable(page, "region").click();
    await expect(statement(page)).toHaveText("staff.summary(vars: [age, tenure, region])");
    await expect(slot(page, "vars").locator(".held")).toHaveText(["age", "tenure", "region"]);
    await expect(slot(page, "vars")).toHaveClass(/active/);
    await expect(variable(page, "age")).toHaveClass(/used/);
    await expect(variable(page, "distance")).not.toHaveClass(/used/);
    // What a slot holds is taken out by a click on it.
    await slot(page, "vars").getByRole("button", { name: "tenure" }).click();
    await expect(statement(page)).toHaveText("staff.summary(vars: [age, region])");
    // A slot of one passes the outline on to the next empty one.
    await box(page).getByRole("button", { name: "Fill weights" }).click();
    await expect(slot(page, "weights")).toHaveClass(/active/);
    await variable(page, "tenure").click();
    await expect(statement(page)).toHaveText("staff.summary(vars: [age, region], weights: tenure)");
    await expect(slot(page, "by")).toHaveClass(/active/);
    await slot(page, "weights").getByRole("button", { name: "tenure" }).click();
    // Several ticks, written in the engine's order of the words.
    const stats = box(page).getByRole("group", { name: "stats" });
    await stats.getByRole("button", { name: "sd", exact: true }).click();
    await stats.getByRole("button", { name: "mean", exact: true }).click();
    await expect(statement(page)).toHaveText(
      "staff.summary(vars: [age, region], stats: [mean, sd])",
    );
    await expect(stats.getByRole("button", { name: "mean", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // More options: a choice with its default marked, which is not written.
    await box(page).getByRole("tab", { name: "More options" }).click();
    const weights = box(page).getByRole("group", { name: "weight_type" });
    await expect(weights.getByRole("button")).toHaveText(["frequency", "analytic", "sampling"]);
    await expect(weights.getByRole("button", { name: "sampling" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(weights.getByRole("button", { name: "sampling" })).toHaveAttribute(
      "title",
      "the default",
    );
    await weights.getByRole("button", { name: "analytic" }).click();
    await expect(statement(page)).toHaveText(
      "staff.summary(vars: [age, region], stats: [mean, sd], weight_type: analytic)",
    );
    await weights.getByRole("button", { name: "sampling" }).click();
    await expect(statement(page)).toHaveText(
      "staff.summary(vars: [age, region], stats: [mean, sd])",
    );
    await box(page).getByRole("tab", { name: "summary" }).click();

    // Rule 4: the engine checks the line as it changes. Made on the frame that lacks a
    // variable the line names, the engine says so in its own words, and the line cannot be
    // written.
    await expect(said(page)).toHaveText("");
    await on.getByRole("button", { name: "few" }).click();
    await expect(statement(page)).toHaveText("few.summary(vars: [age, region], stats: [mean, sd])");
    await expect(said(page)).toContainText("error[Z0101]: no variable `region` in `few`");
    await expect(button(page, "Insert")).toBeDisabled();
    await expect(button(page, "Run")).toBeDisabled();
    await expect(button(page, "Insert")).toHaveAttribute(
      "title",
      "The engine refuses the line as it stands.",
    );
    // The list is now of that frame.
    await expect(list(page).getByRole("button")).toHaveText([
      /^employee\s*int$/,
      /^age\s*int$/,
      /^tenure\s*num$/,
    ]);
    await slot(page, "vars").getByRole("button", { name: "region" }).click();
    // One variable alone is written bare.
    await expect(statement(page)).toHaveText("few.summary(vars: age, stats: [mean, sd])");
    await expect(said(page)).toHaveText("");
    await expect(button(page, "Insert")).toBeEnabled();
    // The box is still within its size.
    expect(await box(page).boundingBox()).toMatchObject({ width: 720, height: 440 });

    // Rule 5: Esc puts nothing into the script.
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(BEFORE);
    await expect(place(page, "code")).toHaveText("Code");
  });

  test("writes its line into Code by Insert, and leaves the cursor on an empty line below", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToData(page, disk);
    await opened(page);
    await variable(page, "age").click();
    await variable(page, "distance").click();
    await expect(statement(page)).toHaveText("staff.summary(vars: [age, distance])");
    await expect(button(page, "Insert")).toBeEnabled();
    await button(page, "Insert").click();
    await expect(box(page)).toHaveCount(0);
    // Data stays in front, and Code's name counts the line.
    await expect(place(page, "data")).toHaveAttribute("aria-current", "page");
    await expect(place(page, "code")).toHaveText("Code (1)");
    const now = `${BEFORE}staff.summary(vars: [age, distance])\n`;
    await expect.poll(() => disk.text(SCRIPT)).toBe(now);
    await place(page, "code").click();
    await expect(page.locator(".cm-line")).toHaveText(now.split("\n"));
    // The cursor is on the empty line under the statement.
    await expect(page.locator(".cm-activeLine")).toHaveText("");
    await page.keyboard.type("print(1)");
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${now}print(1)`);
  });

  test("opens with the variable chosen in Data in its slot", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToData(page, disk);
    // A column is chosen in Data, by its head: its summary stands beside the tabs.
    await page
      .getByRole("region", { name: "Data", exact: true })
      .getByRole("grid")
      .getByRole("columnheader", { name: "tenure", exact: true })
      .getByRole("button")
      .first()
      .click();
    await expect(page.getByRole("region", { name: "Summary" }).locator("dl")).toBeVisible();
    await opened(page);
    await expect(statement(page)).toHaveText("staff.summary(vars: tenure)");
    await expect(slot(page, "vars").locator(".held")).toHaveText(["tenure"]);
    await expect(variable(page, "tenure")).toHaveClass(/used/);
    // The slot takes several, and is still the outlined one.
    await expect(slot(page, "vars")).toHaveClass(/active/);
    await variable(page, "age").click();
    await expect(statement(page)).toHaveText("staff.summary(vars: [tenure, age])");
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(BEFORE);
  });

  test("writes its line and runs it by Run, with the result in Output", async ({
    page,
    project,
  }) => {
    // A script that ends with no line break: the line is written on a line of its own.
    const before = BEFORE.trimEnd();
    const disk = await project({ [SCRIPT]: before });
    await ranToData(page, disk);
    await opened(page);
    await variable(page, "age").click();
    await expect(button(page, "Run")).toHaveAttribute(
      "title",
      "Writes the line in Code and runs it",
    );
    await button(page, "Run").click();
    await expect(box(page)).toHaveCount(0);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
      timeout: 60_000,
    });
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${before}\nstaff.summary(vars: age)\n`);
    // The result is the statement's own, printed by the engine.
    await expect(result(page, 4)).toContainText("staff.summary(vars: age)");
    await expect(result(page, 4).locator("[data-printed]")).toContainText("age");
    // The script ran as it stands in Code: Data does not say it was edited since.
    await place(page, "code").click();
    await expect(page.locator(".cm-line")).toHaveText(
      `${before}\nstaff.summary(vars: age)\n`.split("\n"),
    );
  });
});
