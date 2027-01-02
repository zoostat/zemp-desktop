// The gallery of ready-made equations (release 0.1, step 11b): a strip under the paper, each
// equation as the app's own Typst sets it, tried on the page while it is pointed at, and
// written into the paper by a click. Nothing here stands in for Typst or for the disk.
import type { Page } from "@playwright/test";
import { EQUATIONS } from "../../src/paper/equations";
import { expect, open, test } from "./project";

const PAPER = "paper/wages.typ";
const WRITING = "= Introduction\n\nWe ask what a year of school adds.\n\nThen we answer.\n";
const SET = { timeout: 30_000 };

const paper = (page: Page) => page.locator('section[data-place="paper"]');
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const item = (page: Page, id: string) => menus(page).locator(`[role="menu"] [data-item="${id}"]`);
const gallery = (page: Page) => paper(page).getByRole("region", { name: "Equations" });
const one = (page: Page, name: string) => gallery(page).locator(`[data-equation="${name}"]`);
const source = (page: Page) => paper(page).locator(".cm-content");

async function choose(page: Page, id: string): Promise<void> {
  await menus(page).locator('[data-menu="Paper"]').click();
  await item(page, id).click();
}

async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  const files = page.getByRole("navigation", { name: "Files" });
  await files.locator('[data-path="paper"]').click();
  await files.locator(`[data-path="${PAPER}"]`).click();
  await expect(paper(page).getByTestId("paper-page").first().locator("img")).toBeVisible(SET);
  await choose(page, "paper-equations");
  await expect(gallery(page)).toBeVisible();
}

test.describe("the ready-made equations", () => {
  test("stand under the paper, each set by Typst, and are tried on the page and written", async ({
    page,
    project,
  }) => {
    const disk = await project({
      "scripts/main.zeff": "print(1)\n",
      [PAPER]: WRITING,
      "paper/wages.yml": "title: Wages\n",
    });
    await opened(page, disk);
    const all = gallery(page).locator("[data-equation]");
    await expect(all).toHaveCount(16);
    await expect(all.locator(".name")).toHaveText(EQUATIONS.map(({ name }) => name));
    // Each as Typst set it, whole within its place.
    await expect(all.locator(".set")).toHaveCount(16);
    for (const fits of await all.evaluateAll((cells) =>
      cells.map((cell) => {
        const [place, set] = [cell, cell.querySelector(".set")].map((part) =>
          part?.getBoundingClientRect(),
        );
        return (
          place !== undefined &&
          set !== undefined &&
          set.width > 20 &&
          set.right <= place.right &&
          set.bottom <= place.bottom
        );
      }),
    )) {
      expect(fits).toBe(true);
    }

    // Pointed at, the page shows the paper with it, and the text is as it was.
    await source(page).locator(".cm-line").nth(2).click();
    await one(page, "Least squares").hover();
    await expect(paper(page).getByTestId("paper-tried-area").first()).toBeVisible(SET);
    expect(disk.text(PAPER)).toBe(WRITING);
    await menus(page).hover();
    await expect(paper(page).getByTestId("paper-tried-area")).toHaveCount(0);

    // Clicked, it is written after the cursor's paragraph, and the strip stays.
    await one(page, "Least squares").click();
    const writes = EQUATIONS.find(({ name }) => name === "Least squares")?.writes ?? "";
    const now = WRITING.replace("adds.\n\n", `adds.\n\n$ ${writes} $\n\n`);
    await expect.poll(() => disk.text(PAPER)).toBe(now);
    await expect(gallery(page)).toBeVisible();
    await expect(source(page)).toBeFocused();
    // The page is set with it, and Typst has nothing to say of it.
    await expect(page.locator('[data-paper="typst"]').last()).toHaveText(/^set in \d+ ms$/);
    await expect(paper(page).getByTestId("paper-tried-area")).toHaveCount(0);
    await expect(paper(page).getByTestId("paper-standing")).toHaveCount(0);

    // One ⌘Z takes it back.
    await page.keyboard.press("Meta+z");
    await expect.poll(() => disk.text(PAPER)).toBe(WRITING);
  });

  test("do not go inside an equation, nor into the paper's settings", async ({ page, project }) => {
    const text = "= Model\n\nThe slope is $beta$ here.\n";
    const disk = await project({
      "scripts/main.zeff": "print(1)\n",
      [PAPER]: text,
      "paper/wages.yml": "title: Wages\n",
    });
    await opened(page, disk);
    await source(page).locator(".cm-line").nth(2).click();
    await page.keyboard.press("Meta+ArrowLeft");
    for (let at = 0; at < text.indexOf("beta") - text.indexOf("The") + 2; at += 1) {
      await page.keyboard.press("ArrowRight");
    }
    await one(page, "Logit").click();
    await expect(page.locator("[data-paper-said]")).toHaveText(
      "The cursor is in an equation. Put it in the text, and press again.",
    );
    expect(disk.text(PAPER)).toBe(text);

    await choose(page, "paper-settings");
    await expect(gallery(page)).toHaveCount(0);
    await menus(page).locator('[data-menu="Paper"]').click();
    await expect(item(page, "paper-equations")).toHaveAttribute("aria-disabled", "true");
    await item(page, "paper-writing").click();
    await expect(gallery(page)).toBeVisible();
  });

  test("are gone through with the arrow keys, and closed by Esc or its cross", async ({
    page,
    project,
  }) => {
    const disk = await project({ "scripts/main.zeff": "print(1)\n", [PAPER]: WRITING });
    await opened(page, disk);
    await one(page, "Linear model").focus();
    await page.keyboard.press("ArrowRight");
    await expect(one(page, "In matrices")).toBeFocused();
    await page.keyboard.press("End");
    await expect(one(page, "Two-way fixed effects")).toBeFocused();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowDown");
    await expect(one(page, "Linear model")).not.toBeFocused();
    await page.keyboard.press("Escape");
    await expect(gallery(page)).toHaveCount(0);
    await choose(page, "paper-equations");
    await gallery(page).getByRole("button", { name: "Close the equations" }).click();
    await expect(gallery(page)).toHaveCount(0);
    expect(disk.text(PAPER)).toBe(WRITING);
  });
});
