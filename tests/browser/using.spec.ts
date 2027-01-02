// The pages of Using Zemp Desktop in Help (release 0.1, step 28): reached from the menu, from
// the front of Help and by its search, with the pictures of this app, and none of the pages
// that speak of a browser.
import type { Page } from "@playwright/test";
import { expect, open, test } from "./project";

const help = (page: Page) => page.locator('section[data-place="help"]');
const title = (page: Page) => help(page).getByTestId("help-page").locator("h3");
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });

async function choose(page: Page, id: string): Promise<void> {
  await menus(page).locator('[data-menu="Help"]').click();
  await menus(page).locator(`[role="menu"] [data-item="${id}"]`).click();
}

test.describe("Using Zemp Desktop", () => {
  test("is a list in Help's menu, each of its pages opens, and every picture is there", async ({
    page,
    project,
  }) => {
    await open(page, await project({ "scripts/main.zeff": "print(1)\n" }));
    await choose(page, "help-using");
    await expect(title(page)).toHaveText("Using Zemp Desktop");
    const pages = await help(page).locator("article button.link").allInnerTexts();
    expect(pages).toHaveLength(18);
    let pictures = 0;
    for (const words of pages) {
      await choose(page, "help-using");
      await help(page).getByRole("button", { name: words, exact: true }).click();
      await expect(title(page)).toHaveText(words);
      for (const picture of await help(page).locator("article img").all()) {
        await picture.scrollIntoViewIfNeeded();
        await expect
          .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
          .toBe(1200);
        pictures += 1;
      }
    }
    expect(pictures).toBe(10);
  });

  test("is where the front of Help begins, and where its search finds the app's own pages", async ({
    page,
    project,
  }) => {
    await open(page, await project({ "scripts/main.zeff": "print(1)\n" }));
    await choose(page, "help-home");
    const start = help(page).getByTestId("help-start");
    await start.getByRole("button", { name: "Getting started" }).click();
    await expect(help(page)).toContainText("Zemp Desktop starts with lists eight example projects");
    await help(page).getByRole("button", { name: "Boxes and their codes" }).click();
    await expect(title(page)).toHaveText("Boxes and their codes");

    await choose(page, "help-home");
    await expect(help(page)).not.toContainText("Zemp Lite");
    await help(page).getByRole("combobox").fill("sending a project");
    await expect(help(page).getByRole("listbox")).toContainText("Sending a project to another");
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("Sending a project to another computer");
  });
});
