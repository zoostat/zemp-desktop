// A box asked for from Code (release 0.1, step 16b; decision #443, Opening a box;
// `docs/design/boxes.md`, "The four ways a box opens", 2 and 3), in the built page over the
// real engine program: `?` and a code typed on an empty line, with the list of codes under
// it, and `?` typed inside a call. Insert writes in place of what was typed, as one edit
// that Undo takes back; Esc takes what was typed out again.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const BEFORE = `// Taking up training
let staff = dataset(staff)

let s1 = staff.summary(age)  // the ages
print(s1)
`;

const place = (page: Page, name: string): Locator =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const box = (page: Page): Locator => page.getByRole("dialog", { name: "Summary statistics" });
const list = (page: Page): Locator => box(page).getByRole("list", { name: "Variables" });
const variable = (page: Page, name: string): Locator =>
  list(page).getByRole("button", { name: new RegExp(`^${name} `) });
const slot = (page: Page, id: string): Locator => box(page).locator(`[data-slot="${id}"]`);
const statement = (page: Page): Locator => box(page).locator(".writes");
const button = (page: Page, name: string): Locator =>
  box(page).getByRole("button", { name, exact: true });
const lines = (page: Page): Locator => page.locator(".cm-line");
const codes = (page: Page): Locator => page.locator(".codes-menu");
const notes = (page: Page): Locator => page.locator(".notes .said p");

/** The window with its script run, and Code in front. */
async function ranToCode(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", { timeout: 60_000 });
  await place(page, "code").click();
  await expect(lines(page)).toHaveText(BEFORE.split("\n"));
}

/** Put the cursor in a line of Code (from 1), after so many of its characters. */
async function cursorAt(page: Page, line: number, column: number): Promise<void> {
  await lines(page)
    .nth(line - 1)
    .click();
  await page.keyboard.press("Home");
  for (let at = 0; at < column; at += 1) await page.keyboard.press("ArrowRight");
}

const inBrackets = "let s1 = staff.summary(age".length;

/**
 * How long a box is given to open once it is asked for. A box opens on what the engine says of
 * its function and of the line, and these are the first tests of a run: on a Mac that is
 * starting cold the engine's first answers are slow. On GitHub's Intel Mac, on 2 January 2027
 * (step 29c), the first test of the run waited the five seconds an expectation has by itself
 * and the box had not opened; in the run before it the same test took nine seconds in all.
 */
const OPENING = 30_000;

test.describe("a box asked for by its code on an empty line of Code", () => {
  test("shows the codes that match, opens the box, and writes in place of what was typed", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToCode(page, disk);
    await cursorAt(page, 3, 0);
    await page.keyboard.type("?");
    // Every code, each with its method; and every one has its box.
    await expect(codes(page)).toBeVisible();
    await expect(codes(page).getByRole("option")).toHaveCount(86);
    await page.keyboard.type("s");
    await expect(codes(page).getByRole("option")).toHaveText([
      /^sv/,
      /^so/,
      /^sa/,
      /^sc/,
      /^suSummary$/,
      /^st/,
      /^sw/,
      /^sp/,
      /^sd/,
    ]);
    await expect(codes(page).locator('[data-code="su"]')).not.toHaveAttribute("aria-disabled");
    await expect(codes(page).locator("[aria-disabled]")).toHaveCount(0);
    await page.keyboard.type("u");
    // The code is whole: the list goes, and the box opens on the frame in front.
    await expect(box(page)).toBeVisible({ timeout: OPENING });
    await expect(codes(page)).toHaveCount(0);
    await expect(statement(page)).toHaveText("staff.summary()");
    await expect(lines(page).nth(2)).toHaveText("?su");
    await variable(page, "tenure").click();
    await expect(statement(page)).toHaveText("staff.summary(vars: tenure)");
    await expect(button(page, "Insert")).toBeEnabled();
    await button(page, "Insert").click();
    await expect(box(page)).toHaveCount(0);
    // The line stands where `?su` stood, an empty line was there under it already, and the
    // cursor is on it.
    const now = BEFORE.replace("\n\n", "\nstaff.summary(vars: tenure)\n\n");
    await expect(lines(page)).toHaveText(now.split("\n"));
    await expect.poll(() => disk.text(SCRIPT)).toBe(now);
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".cm-activeLine")).toHaveText("");
    await page.keyboard.type("print(2)");
    const more = BEFORE.replace("\n\n", "\nstaff.summary(vars: tenure)\nprint(2)\n");
    await expect(lines(page)).toHaveText(more.split("\n"));
    // Undo takes the typing back, and then the box's line, each by itself.
    await page.keyboard.press("ControlOrMeta+z");
    await expect(lines(page)).toHaveText(now.split("\n"));
    await page.keyboard.press("ControlOrMeta+z");
    await expect(lines(page)).toHaveText(BEFORE.replace("\n\n", "\n?su\n").split("\n"));
    // What Undo brought back was not typed: it asks for nothing.
    await expect(box(page)).toHaveCount(0);
    await expect(codes(page)).toHaveCount(0);
  });

  test("is taken out again by Esc, and a code can be chosen from the list", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToCode(page, disk);
    await cursorAt(page, 3, 0);
    await page.keyboard.type("?SU");
    await expect(box(page)).toBeVisible({ timeout: OPENING });
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    // The script is as it was, and the cursor where the mark was typed.
    await expect(lines(page)).toHaveText(BEFORE.split("\n"));
    await expect.poll(() => disk.text(SCRIPT)).toBe(BEFORE);
    await expect(page.locator(".cm-activeLine")).toHaveText("");

    // From the list, by a click: the code is written, and its box opens.
    await page.keyboard.type("?");
    await codes(page).locator('[data-code="su"]').click();
    await expect(box(page)).toBeVisible({ timeout: OPENING });
    await expect(lines(page).nth(2)).toHaveText("?su");
    // Run writes the line and runs the script.
    await button(page, "Run").click();
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
      timeout: 60_000,
    });
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(BEFORE.replace("\n\n", "\nstaff.summary()\n\n"));
  });

  test("says that a code is none", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToCode(page, disk);
    await cursorAt(page, 3, 0);
    await page.keyboard.type("?z");
    await expect(codes(page).getByRole("status")).toHaveText("No code begins with z.");
    await page.keyboard.type("q");
    await expect(codes(page).getByRole("status")).toHaveText("No method has the code zq.");
    await expect(box(page)).toHaveCount(0);
    // Esc closes the list, and what was typed stays.
    await page.keyboard.press("Escape");
    await expect(codes(page)).toHaveCount(0);
    await expect(lines(page).nth(2)).toHaveText("?zq");
    // A letter taken back and the mark typed again asks again.
    for (let at = 0; at < 3; at += 1) await page.keyboard.press("Backspace");
    await page.keyboard.type("?ls");
    await expect(page.getByRole("dialog", { name: "Lists" })).toBeVisible();
    await expect(notes(page)).toHaveCount(0);
  });
});

test.describe("a box asked for by a question mark typed inside a call", () => {
  test("opens on that call, filled from it, and rewrites only the call", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToCode(page, disk);
    await cursorAt(page, 4, inBrackets);
    await page.keyboard.type(", ?");
    await expect(box(page)).toBeVisible({ timeout: OPENING });
    // The statement is the one in Code, without the mark and the comma typed to reach it.
    await expect(statement(page)).toHaveText("let s1 = staff.summary(age)");
    await expect(slot(page, "vars").locator(".held")).toHaveText(["age"]);
    await expect(lines(page).nth(3)).toHaveText("let s1 = staff.summary(age, ?)  // the ages");
    const stats = box(page).getByRole("group", { name: "stats" });
    await stats.getByRole("button", { name: "mean", exact: true }).click();
    await expect(statement(page)).toHaveText("let s1 = staff.summary(age, stats: [mean])");
    await button(page, "Insert").click();
    await expect(box(page)).toHaveCount(0);
    const now = BEFORE.replace("summary(age)", "summary(age, stats: [mean])");
    await expect(lines(page)).toHaveText(now.split("\n"));
    await expect.poll(() => disk.text(SCRIPT)).toBe(now);
    // The cursor is at the end of the statement, before the comment.
    await page.keyboard.type(" ");
    await expect(lines(page).nth(3)).toHaveText(
      "let s1 = staff.summary(age, stats: [mean])   // the ages",
    );
    await page.keyboard.press("Backspace");
    // Undo gives back the line as it was typed, with its mark.
    await page.keyboard.press("ControlOrMeta+z");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(lines(page).nth(3)).toHaveText("let s1 = staff.summary(age, ?)  // the ages");
    await expect(box(page)).toHaveCount(0);
  });

  test("puts the option the mark stands for in front, and Esc takes the mark out again", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToCode(page, disk);
    await cursorAt(page, 4, inBrackets);
    await page.keyboard.type(", weights: ?");
    await expect(box(page)).toBeVisible({ timeout: OPENING });
    await expect(statement(page)).toHaveText("let s1 = staff.summary(age)");
    // The slot of that option is the outlined one: a click on a variable goes there.
    await expect(slot(page, "weights")).toHaveClass(/active/);
    await variable(page, "tenure").click();
    await expect(statement(page)).toHaveText("let s1 = staff.summary(age, weights: tenure)");
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    // The mark alone goes: the rest is as it was typed.
    await expect(lines(page).nth(3)).toHaveText(
      "let s1 = staff.summary(age, weights: )  // the ages",
    );
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(BEFORE.replace("summary(age)", "summary(age, weights: )"));
  });

  test("is a character typed in a comment, and is said where no box is made", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: BEFORE });
    await ranToCode(page, disk);
    // In a comment.
    await cursorAt(page, 1, "// Taking up training".length);
    await page.keyboard.type("?");
    await expect(lines(page).nth(0)).toHaveText("// Taking up training?");
    // In a call of a function that has no box.
    await cursorAt(page, 3, 0);
    await page.keyboard.type("abs(?");
    await expect(notes(page)).toHaveText(["No box is made for `abs`."]);
    await expect(lines(page).nth(2)).toHaveText("abs(?)");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(codes(page)).toHaveCount(0);
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(BEFORE.replace("training\n", "training?\n").replace("\n\n", "\nabs(?)\n"));
  });
});
