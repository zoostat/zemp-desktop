// The command line at the foot of Data, Output and Code (release 0.1, step 12), in the built
// page, over the real engine program: a line that runs goes into the script, and one that
// fails stays in History only.
import type { Locator, Page } from "@playwright/test";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const LOAD = 'let pay = import("data/pay.csv")\n';
const PAY = "id,wage\n1,10\n2,20\n3,30\n";

const place = (page: Page, name: string): Locator =>
  page.locator(`nav[aria-label="Places"] [data-place="${name}"]`);
const line = (page: Page): Locator => page.getByRole("textbox", { name: "Command", exact: true });
const failed = (page: Page): Locator => page.locator("[data-line-failed]");
const history = (page: Page): Locator => page.getByRole("list", { name: "History" });
const ready = (page: Page): Promise<void> =>
  expect(page.locator("footer [data-state]")).toHaveText("Ready");
const result = (page: Page, at: number): Locator => page.locator(`[data-result="${at}"]`);

async function enter(page: Page, words: string): Promise<void> {
  await line(page).fill(words);
  await line(page).press("Enter");
}

test.describe("the command line", () => {
  test("runs a line from each of the three places and puts it in the script", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: `${LOAD}print(1)\n`, "data/pay.csv": PAY });
    await open(page, disk);
    await ready(page);
    // From Code, which stays in front with the line in the editor and the keyboard in the line.
    await expect(line(page)).toHaveAttribute("placeholder", "Command");
    await enter(page, "print(pay.n_rows())");
    await expect(line(page)).toHaveValue("");
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${LOAD}print(1)\nprint(pay.n_rows())\n`);
    await expect(page.locator(".cm-content")).toContainText("print(pay.n_rows())");
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(place(page, "code")).toHaveText("Code");
    await expect(place(page, "output")).toHaveText("Output (3)");
    await expect(line(page)).toBeFocused();

    // From Output, where its result is shown, chosen; Code's name counts the line.
    await place(page, "output").click();
    await enter(page, "print(6 * 7)");
    await expect(result(page, 4).locator("[data-printed]")).toHaveText("42\n");
    await expect(result(page, 4)).toHaveAttribute("aria-current", "true");
    await expect(place(page, "code")).toHaveText("Code (1)");
    await expect.poll(() => disk.text(SCRIPT)).toContain("print(pay.n_rows())\nprint(6 * 7)\n");

    // From Data, which shows the frame the line made.
    await place(page, "data").click();
    await enter(page, "let high = pay.where(wage > 10)");
    await expect(place(page, "code")).toHaveText("Code (2)");
    await expect(place(page, "data")).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Data" })).toContainText("high");
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(
        `${LOAD}print(1)\nprint(pay.n_rows())\nprint(6 * 7)\nlet high = pay.where(wage > 10)\n`,
      );
    // Paper has no command line.
    await place(page, "paper").click();
    await expect(line(page)).toBeHidden();
  });

  test("keeps a line that fails out of the script, and in History", async ({ page, project }) => {
    const before = `${LOAD}print(pay.n_rows())\n`;
    const disk = await project({ [SCRIPT]: before, "data/pay.csv": PAY });
    await open(page, disk);
    await ready(page);
    await enter(page, "print(2)");
    await expect(place(page, "output")).toHaveText("Output (3)");
    const now = `${before}print(2)\n`;
    await expect.poll(() => disk.text(SCRIPT)).toBe(now);

    // Refused by the engine's check: nothing ran. The line stands, to be put right.
    await place(page, "output").click();
    await enter(page, "print(nothing)");
    await expect(failed(page)).toContainText("error[");
    await expect(failed(page)).toContainText(`${SCRIPT}:4:`);
    await expect(line(page)).toHaveValue("print(nothing)");
    await expect(page.locator("[data-result]")).toHaveCount(3);

    // Run, and stopped by an error: Output and the script are as they were.
    await enter(page, 'let other = import("data/none.csv")');
    await expect(failed(page)).toContainText("none.csv");
    await ready(page);
    await expect(page.locator("[data-result]")).toHaveCount(3);
    await expect(page.locator("[data-how]")).toHaveText("ran");
    expect(disk.text(SCRIPT)).toBe(now);

    await enter(page, 'assert(pay.n_rows() == 9, "nine rows")');
    await expect(failed(page)).toContainText("nine rows");
    await expect(page.locator("[data-result]")).toHaveCount(3);

    // And one that is cancelled in its loop: the engine says where.
    await enter(page, "for i in 1..200000 { let n = pay.where(wage > i).n_rows() }");
    await expect(page.locator("footer [data-going]")).toContainText(", pass ");
    await page.locator("footer [data-cancel]").click();
    await expect(failed(page)).toContainText("error[Z0705]: the run was cancelled");
    await expect(page.locator("[data-result]")).toHaveCount(3);
    expect(disk.text(SCRIPT)).toBe(now);
    await place(page, "data").click();
    await expect(page.getByRole("region", { name: "Data" })).toContainText("pay");

    // History: the newest first, those that failed marked; one is put in the line again.
    await page.getByRole("button", { name: "History", exact: true }).click();
    await expect(history(page).locator("[data-typed]")).toHaveText([
      "for i in 1..200000 { let n = pay.where(wage > i).n_rows() }",
      'assert(pay.n_rows() == 9, "nine rows")',
      'let other = import("data/none.csv")',
      "print(nothing)",
      "print(2)",
    ]);
    await expect(history(page).locator("[data-failed-line]")).toHaveCount(4);
    await history(page).getByRole("button", { name: "print(2)" }).click();
    await expect(line(page)).toHaveValue("print(2)");
    await expect(history(page)).toBeHidden();
    // ↑ goes back over the lines that begin with what is typed, and over all where nothing is.
    await line(page).fill("let");
    await line(page).press("ArrowUp");
    await expect(line(page)).toHaveValue('let other = import("data/none.csv")');
    await line(page).fill("");
    await line(page).press("ArrowUp");
    await expect(line(page)).toHaveValue(/^for i in /);
    await line(page).press("Control+r");
    await expect(history(page)).toBeVisible();
    await line(page).press("Escape");
    await expect(history(page)).toBeHidden();
  });

  test("has nothing to run after where Code shows no script", async ({ page, project }) => {
    await open(page, await project({ [SCRIPT]: "print(1)\n", "notes.md": "# Notes\n" }));
    await ready(page);
    await page.keyboard.press("Control+Backquote");
    await expect(line(page)).toBeFocused();
    await page.locator('nav [data-path="notes.md"]').click();
    await expect(line(page)).toBeDisabled();
    await expect(line(page)).toHaveAttribute("title", /^Open a script in Code first\./);
  });
});
