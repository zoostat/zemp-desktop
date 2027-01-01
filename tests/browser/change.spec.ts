// Change on a result (release 0.1, step 16c; decision #443, Opening a box;
// `docs/design/boxes.md`, "The four ways a box opens", 4), in the built page over the real
// engine program: the result's box opens on the line that made it, filled from that line;
// Run writes the line and runs it; Insert unchanged leaves the script as it was.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
/** A statement typed by hand, with its own spacing and a comment after it. */
const TYPED = "staff.summary( [age ,tenure], stats:[mean] )";
const BEFORE = `// Taking up training
let staff = dataset(staff)
${TYPED}  // as typed
print(1)
`;

const place = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const box = (page: Page): Locator => page.getByRole("dialog", { name: "Summary statistics" });
const slot = (page: Page, id: string): Locator => box(page).locator(`[data-slot="${id}"]`);
const statement = (page: Page): Locator => box(page).locator(".writes");
const button = (page: Page, name: string): Locator =>
  box(page).getByRole("button", { name, exact: true });
const result = (page: Page, at: number): Locator => page.locator(`[data-result="${at}"]`);
const change = (page: Page, at: number): Locator => result(page, at).locator('[data-act="change"]');
const lines = (page: Page): Locator => page.locator(".cm-line");
const notes = (page: Page): Locator => page.locator(".notes .said p");

/** The window with its script run, and Output in front. */
async function ran(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await expect(result(page, 3).locator("[data-printed]")).toContainText("tenure");
}

test.describe("Change on a result", () => {
  test("opens the result's box on its line, and Run writes the line and runs it", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ran(page, disk);
    await expect(change(page, 3)).toHaveText("Change");
    await expect(change(page, 3)).toHaveAttribute(
      "title",
      "Opens the box of this statement, on its line.",
    );
    await change(page, 3).click();
    await expect(box(page)).toBeVisible();
    // The box holds what the line holds, and the statement is the line as it was typed.
    await expect(statement(page)).toHaveText(TYPED);
    await expect(slot(page, "vars").locator(".held")).toHaveText(["age", "tenure"]);
    const stats = box(page).getByRole("group", { name: "stats" });
    await expect(stats.getByRole("button", { name: "mean", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // Output stays behind it.
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    await stats.getByRole("button", { name: "sd", exact: true }).click();
    await expect(statement(page)).toHaveText("staff.summary( [age ,tenure], stats:[mean, sd] )");
    await button(page, "Run").click();
    await expect(box(page)).toHaveCount(0);
    // Only the list of statistics changed: the spaces and the comment are as they were typed.
    const now = BEFORE.replace("stats:[mean]", "stats:[mean, sd]");
    await expect.poll(() => disk.text(SCRIPT)).toBe(now);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
      timeout: 60_000,
    });
    await expect(result(page, 3).locator("[data-statement]")).toContainText("stats:[mean, sd]");
    await expect(result(page, 3).locator("[data-printed]")).toContainText("sd");
  });

  test("inserted unchanged leaves the script as it was, and Esc writes nothing", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ran(page, disk);
    await change(page, 3).click();
    await expect(box(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    expect(disk.text(SCRIPT)).toBe(BEFORE);

    await change(page, 3).click();
    await expect(button(page, "Insert")).toBeEnabled();
    await button(page, "Insert").click();
    await expect(box(page)).toHaveCount(0);
    // Code comes to the front, with the cursor on the statement; the script is as it was.
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(lines(page)).toHaveText(BEFORE.split("\n"));
    await expect(page.locator(".cm-activeLine")).toHaveText(`${TYPED}  // as typed`);
    await expect.poll(() => disk.text(SCRIPT)).toBe(BEFORE);
    // The cursor is at the end of the statement, before its comment.
    await page.keyboard.type("!");
    await expect(page.locator(".cm-activeLine")).toHaveText(`${TYPED}!  // as typed`);
  });

  test("says why no box opens: a statement with no box, and a script edited since its run", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ran(page, disk);
    await change(page, 4).click();
    await expect(notes(page)).toHaveText(["No box is made for `print`."]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // A line typed above the statement: what ran on line 3 is no longer on line 3.
    await place(page, "code").click();
    await lines(page).nth(0).click();
    await page.keyboard.press("Home");
    await page.keyboard.type("print(0)");
    await page.keyboard.press("Enter");
    await expect.poll(() => disk.text(SCRIPT)).toBe(`print(0)\n${BEFORE}`);
    await place(page, "output").click();
    await change(page, 3).click();
    await expect(notes(page)).toHaveText([
      "No box is made for `print`.",
      "The script has changed since this ran. Run it again first.",
    ]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(`print(0)\n${BEFORE}`);
  });
});
