// The boxes of Report and Script (release 0.1, step 25; `docs/design/boxes.md`), in the built
// page over the real engine program: a regression table of the fits pressed; the works a fit
// rests on; a function of the reader's own, written in its form and tried; a message and a
// list; and a new paper asked for in Code.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const FITS = `${STAFF}let m1 = staff.reg(productivity ~ training)
let m2 = staff.reg(productivity ~ training + age, se: robust)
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

async function asked(
  page: Page,
  disk: Parameters<typeof open>[1],
  where: string,
  menu: string,
  code: string,
): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await place(page, where).click();
  await menus(page).locator(`[data-menu="${menu}"]`).click();
  await menus(page).locator(`[data-item="${code}"]`).click();
}

test.describe("the boxes of Report and Script", () => {
  test("a regression table is the fits that are pressed", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: FITS });
    await asked(page, disk, "output", "Report", "rt");
    await expect(word(page, "fits", "m2")).toHaveAttribute("aria-pressed", "true");
    await word(page, "fits", "m2").click();
    await word(page, "fits", "m1").click();
    await word(page, "fits", "m2").click();
    await field(page, "title").fill("Two models");
    await page.keyboard.press("Tab");
    const line = 'report([m1, m2], title: "Two models")';
    await expect(statement(page)).toHaveText(line);
    await button(page, "Run").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${FITS}${line}\n`);
    await expect(results(page)).toContainText("Two models");
  });

  test("the works a fit rests on are cited from the box of Cite", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: FITS });
    await asked(page, disk, "paper", "Paper", "cn");
    await expect(statement(page)).toHaveText("m2.cite()");
    await word(page, "Made on", "m1").click();
    await word(page, "format", "bibtex").click();
    await expect(statement(page)).toHaveText("m1.cite(format: bibtex)");
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${FITS}m1.cite(format: bibtex)\n`);
  });

  test("a function is written in its form, and tried", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "code", "Script", "fn");
    await expect(box(page)).toHaveAttribute("aria-label", "Make a function");
    await expect(button(page, "Run")).toBeDisabled();
    const type = async (name: string, text: string): Promise<void> => {
      await field(page, name).fill(text);
      await page.keyboard.press("Tab");
    };
    await type("says", "The share of the values above a cutoff.");
    await type("new argument", "x");
    await expect(field(page, "new argument")).toHaveValue("");
    await word(page, "type", "List<Float>").click();
    await expect(field(page, "type 1")).toHaveValue("List<Float>");
    await type("new argument", "cutoff");
    await word(page, "type", "Float").click();
    await type("body", "len(filter(x, fn(v) v > cutoff)) / len(x)");
    // A word that is no name of Zeff stays in its field, with what the engine says.
    await type("name 2", "cut off");
    await expect(said(page)).toContainText("error[Z");
    await expect(field(page, "name 2")).toHaveValue("cut off");
    await type("name 2", "cutoff");
    await expect(said(page)).toHaveText("");
    await type("try", "f([1.0, 5.0, 9.0], 4.0)");
    await type("Keep as", "top_share");
    await expect(field(page, "try")).toHaveValue("top_share([1.0, 5.0, 9.0], 4.0)");
    await button(page, "Run").click();
    await expect
      .poll(() => disk.text(SCRIPT))
      .toBe(
        `${STAFF}/// The share of the values above a cutoff.
fn top_share(x: List<Float>, cutoff: Float) -> Float {
    len(filter(x, fn(v) v > cutoff)) / len(x)
}
top_share([1.0, 5.0, 9.0], 4.0)
`,
      );
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
      timeout: 60_000,
    });
    await expect(results(page)).toContainText("0.666");
  });

  test("a check, a message and a list are typed in their fields", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: STAFF });
    await asked(page, disk, "code", "Script", "ck");
    await field(page, "condition").fill("staff.n_rows() == 2400");
    await page.keyboard.press("Tab");
    await expect(button(page, "Run")).toBeDisabled();
    await field(page, "message").fill("2,400 rows");
    await page.keyboard.press("Tab");
    await expect(statement(page)).toHaveText('assert(staff.n_rows() == 2400, "2,400 rows")');
    await box(page).getByRole("tab", { name: "note", exact: true }).click();
    await field(page, "message").fill("Seen.");
    await page.keyboard.press("Tab");
    await button(page, "Insert").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}note(message: "Seen.")\n`);
  });

  test("a new paper is asked for in Code by its two letters", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: `${STAFF}\n` });
    await open(page, disk);
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await place(page, "code").click();
    await page.locator(".cm-line").nth(1).click();
    await page.keyboard.type("?pp");
    await page.keyboard.press("Enter");
    await expect(place(page, "paper")).toHaveAttribute("aria-current", "page");
    await expect(box(page)).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: /name/i })).toBeFocused();
    await place(page, "code").click();
    await expect.poll(() => disk.text(SCRIPT)).toBe(`${STAFF}\n`);
    await expect(page.locator('.cm-content[data-language="zeff"]')).not.toContainText("?pp");
  });
});
