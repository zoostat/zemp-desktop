// The Code place (release 0.1, step 10): what the engine's language server says as one types,
// the three commands over the script and in the Script menu, and the lines that actions
// elsewhere write into the script, counted beside the place's name until they are seen.
import type { Page } from "@playwright/test";
import { engineAsked, ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const PAY = "id,wage\n1,10\n2,20\n3,30\n";
const LOAD = 'let pay = import("data/pay.csv")\n';
/** Three prints, the last two under a blank line; the last reads what the first line makes. */
const PARTS = `${LOAD}print("above")\n\nprint("here")\nprint(pay.n_rows())\n`;

const place = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const file = (page: Page) => page.getByRole("region", { name: "The file" });
const results = (page: Page) => page.getByRole("region", { name: "Results" });
const verdict = (page: Page) => page.locator("[data-verdict] pre");
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const item = (page: Page, id: string) => menus(page).locator(`[role="menu"] [data-item="${id}"]`);

async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(
    page.getByRole("contentinfo", { name: "Status" }).locator("[data-engine]"),
  ).toHaveText(ZEFF);
}
/** The cursor at the end of a line of the script, by the keys. */
async function cursorOn(page: Page, line: number): Promise<void> {
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+ArrowUp");
  for (let at = 1; at < line; at += 1) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("End");
}
/**
 * How long the language server is given for its first answers: it is a program that has just
 * been started, and on GitHub's slower Mac, with every test beside it, it has taken more than
 * the five seconds an expectation waits by itself (1 January 2027).
 */
const ANSWERED = { timeout: 30_000 };
const started = async (page: Page) =>
  (await engineAsked(page)).filter((one) => one.command === "engine_start").map((one) => one.which);

test.describe("the language server in the editor", () => {
  // Each of these may wait on the first answer for as long as `ANSWERED` allows.
  test.slow();

  test("offers what may stand at the cursor, and takes the one chosen", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: `${LOAD}\n`, "data/pay.csv": PAY });
    await opened(page, disk);
    await cursorOn(page, 2);
    await page.keyboard.type("let few = pay.where(wa");
    const list = page.locator(".cm-tooltip-autocomplete");
    // A variable of the project's own file, which the engine read.
    await expect(list.getByRole("option").first()).toContainText("wage", ANSWERED);
    await page.waitForTimeout(150);
    await page.keyboard.press("Enter");
    await expect(page.locator(".cm-line").nth(1)).toHaveText(/^let few = pay\.where\(wage\)?$/);
    // Nothing was run for it.
    await expect(place(page, "output")).toHaveText("Output");
  });

  test("shows the usage of the call being written", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: `${LOAD}\n`, "data/pay.csv": PAY }));
    await cursorOn(page, 2);
    await page.keyboard.type("pay.mean(");
    // At the foot of the script, over its last lines: the argument being written is marked.
    const usage = file(page).getByRole("note", { name: "The usage of the call" });
    await expect(usage).toContainText("data.mean(var, by: Vars", ANSWERED);
    await expect(usage.getByTestId("usage-now")).toHaveText(/^var\b/);
    await expect(usage.getByTestId("usage-summary")).toHaveText("Mean of a variable");
    await expect(page.locator(".cm-editor")).not.toContainText("data.mean(var, by: Vars");
    const over = await usage.boundingBox();
    const script = await page.locator(".cm-editor").boundingBox();
    if (over === null || script === null) throw new Error("the usage or the script is not drawn");
    expect(Math.abs(over.y + over.height - (script.y + script.height))).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
    await expect(usage).toHaveCount(0);
    // Once hidden it stays so for this call, and is there again for the next.
    await page.keyboard.type("wage)\npay.mean(");
    await expect(usage).toBeVisible(ANSWERED);
  });

  test("says what the word under the pointer is", async ({ page, project }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    await opened(
      page,
      await project({ [SCRIPT]: `${LOAD}print(mean(pay.wage))\n`, "data/pay.csv": PAY }),
    );
    await page.locator(".cm-line").nth(1).getByText("mean", { exact: false }).first().hover();
    const card = page.locator(".cm-tooltip-hover");
    await expect(card).toBeVisible(ANSWERED);
    await expect(card).toContainText(/Print values|Mean of a variable/);
    expect(faults).toEqual([]);
  });

  test("asks nothing of a file that is no script", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: LOAD, "data/pay.csv": PAY, "notes.md": "" }));
    await page
      .getByRole("navigation", { name: "Files" })
      .getByRole("button", { name: "notes.md" })
      .click();
    await page.locator(".cm-content").click();
    await page.keyboard.type("pay.");
    await expect(file(page).locator("button[data-check]")).toHaveCount(0);
    await page.waitForTimeout(600);
    await expect(page.locator(".cm-tooltip-autocomplete")).toHaveCount(0);
  });
});

test.describe("the three commands of Code", () => {
  test("Run all runs the whole script", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: PARTS, "data/pay.csv": PAY }));
    await file(page).getByRole("button", { name: "Run all" }).click();
    await expect(results(page).locator("[data-ended]")).toHaveText("ran");
    await expect(results(page).locator("[data-printed]")).toHaveText(["above", "here", "3"]);
    await expect(results(page).locator("[data-from]")).toHaveCount(0);
  });

  test("Run from cursor runs the statement there and those after it, with what they need", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: PARTS, "data/pay.csv": PAY }));
    // On the blank line: the next statement under it is where the run begins.
    await cursorOn(page, 3);
    await file(page).getByRole("button", { name: "Run from cursor" }).click();
    await expect(results(page).locator("[data-ended]")).toHaveText("ran");
    await expect(results(page).locator("[data-printed]")).toHaveText(["here", "3"]);
    await expect(results(page).getByRole("heading").first()).toHaveText(
      "Results of scripts/main.zeff from line 4",
    );
    // The result names its line in the script, and Data holds what the run made.
    await expect(results(page).locator('[data-result="5"]')).toBeVisible();
    await place(page, "data").click();
    await expect(page.getByRole("region", { name: "Data" })).toContainText("pay");
    await expect(page.getByRole("region", { name: "Data" })).not.toContainText("edited");
  });

  test("Run from cursor, from the menu, runs nothing where the check refuses the script", async ({
    page,
    project,
  }) => {
    const disk = await project({
      [SCRIPT]: 'print(nothing)\nprint("under")\n',
      "data/pay.csv": PAY,
    });
    await opened(page, disk);
    await cursorOn(page, 2);
    await menus(page).locator('[data-menu="Script"]').click();
    await item(page, "run-from-cursor").click();
    await expect(results(page).locator("[data-ended]")).toHaveText("stopped by an error");
    await expect(results(page)).toContainText("nothing");
    await expect(results(page).locator("[data-printed]")).toHaveCount(0);
  });

  test("Run from cursor says where no statement stands under the cursor", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: 'print("above")\n\n' }));
    await cursorOn(page, 3);
    await file(page).getByRole("button", { name: "Run from cursor" }).click();
    await expect(page.getByText("No statement stands at the cursor or under it.")).toBeVisible();
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(file(page).getByRole("button", { name: "Run all" })).toBeEnabled();
  });

  test("Check says what `zeff check` says, runs nothing, and goes with the next letter", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: 'print("one")\n' }));
    await file(page).getByRole("button", { name: "Check" }).click();
    await expect(verdict(page)).toHaveText("checked scripts/main.zeff: no problems");
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(place(page, "output")).toHaveText("Output");
    // The words are of the text that was checked: another text has none.
    await cursorOn(page, 2);
    await page.keyboard.type("print(nothing)");
    await expect(verdict(page)).toHaveCount(0);
    await menus(page).locator('[data-menu="Script"]').click();
    await item(page, "check").click();
    await expect(verdict(page)).toContainText("scripts/main.zeff: 1 error, 0 warnings");
    await expect(page.locator(".cm-lintRange-error")).toHaveCount(1);
    await page.locator("[data-verdict]").getByRole("button", { name: "Close" }).click();
    await expect(verdict(page)).toHaveCount(0);
    expect(await started(page)).toEqual(["runs", "checks"]);
  });
});

test.describe("a statement written by an action elsewhere", () => {
  test("is counted beside Code, and seen when Code comes to the front", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: `${LOAD}print(1)\n`, "data/pay.csv": PAY });
    await opened(page, disk);
    await file(page).getByRole("button", { name: "Run all" }).click();
    await expect(results(page).locator("[data-ended]")).toHaveText("ran");
    await expect(place(page, "code")).toHaveText("Code");
    await place(page, "data").click();
    const data = page.getByRole("region", { name: "Data" });
    await data.getByRole("button", { name: "Variables", exact: true }).click();
    const label = async (variable: string, words: string, already: string) => {
      const row = data.getByTestId("dictionary-row").filter({ hasText: variable });
      await row
        .getByRole("button", { name: new RegExp(variable) })
        .first()
        .click();
      const card = data.getByTestId("variable-card");
      await card
        .getByRole("button", { name: `Edit the label of ${variable}`, exact: true })
        .click();
      await card.getByRole("textbox").first().fill(words);
      await card.getByRole("button", { name: "Add to script" }).click();
      // Data stays in front, and the name counts the lines.
      await expect(place(page, "code")).toHaveText(already);
      await expect(place(page, "data")).toHaveAttribute("aria-current", "page");
    };
    await label("wage", "Hourly wage", "Code (1)");
    await expect.poll(() => disk.text(SCRIPT)).toContain("Hourly wage");
    await label("id", "Number", "Code (2)");
    await expect.poll(() => disk.text(SCRIPT)).toContain("Number");
    // Seen: the last of them is where the cursor stands, and the count goes.
    await place(page, "code").click();
    await expect(place(page, "code")).toHaveText("Code");
    await expect(page.locator(".cm-activeLine")).toContainText("Number");
  });
});
