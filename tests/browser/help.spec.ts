// Help (release 0.1, step 11): a tab of a project's window, its pages those of the carried
// engine, set by Zemp Lite's Help. The engine program here is the real one.
import type { Page } from "@playwright/test";
import { HELPED } from "../../src/core/core";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const place = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const tab = (page: Page) => place(page, "help");
const help = (page: Page) => page.getByTestId("help");
const title = (page: Page) => page.getByTestId("help-title");
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });
async function choose(page: Page, id: string): Promise<void> {
  await menus(page).locator('[data-menu="Help"]').click();
  await menus(page).locator(`[role="menu"] [data-item="${id}"]`).click();
}
async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(
    page.getByRole("contentinfo", { name: "Status" }).locator("[data-engine]"),
  ).toHaveText(ZEFF);
}

test.describe("Help in a project's window", () => {
  test("opens as a tab, and closes to the place it was opened from", async ({ page, project }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    await opened(page, await project({ [SCRIPT]: "print(1)\n" }));
    await expect(tab(page)).toHaveCount(0);
    await place(page, "data").click();
    await choose(page, "help-home");
    await expect(tab(page)).toHaveAttribute("aria-current", "page");
    await expect(help(page)).toContainText("packages");
    // Lite's words on F1 are of a column beside the script, which this window has not.
    await expect(page.getByTestId("help-hint")).toBeHidden();
    // Help ends where the status bar begins: it scrolls within itself.
    const box = await help(page).boundingBox();
    const status = await page.getByRole("contentinfo", { name: "Status" }).boundingBox();
    if (box === null || status === null) throw new Error("Help or the status bar is not drawn");
    expect(box.y + box.height).toBeLessThanOrEqual(status.y + 1);
    // The places stay, and Help stays open behind them.
    await place(page, "code").click();
    await expect(help(page)).toBeHidden();
    await tab(page).click();
    await expect(help(page)).toBeVisible();
    await page.getByRole("button", { name: "Close Help" }).click();
    await expect(tab(page)).toHaveCount(0);
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    expect(faults).toEqual([]);
  });

  test("finds a page by its name, runs its examples, and goes back", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: "print(1)\n" }));
    await choose(page, "help-home");
    const field = help(page).getByRole("combobox");
    await field.fill("t_test");
    await expect(help(page).getByRole("option").first()).toContainText("t_test");
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("t_test");
    await expect(help(page)).toContainText("USAGE", { ignoreCase: true });
    // Its examples are run by the window's engine, and what each printed stands under it.
    await expect(help(page).getByTestId("example-output").first()).toContainText("t", {
      timeout: 20_000,
    });
    await help(page).getByRole("button", { name: "Back", exact: true }).click();
    await expect(title(page)).toHaveCount(0);
  });

  test("has the language, the functions and the methods in its menu", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: "print(1)\n" }));
    for (const [id, name] of [
      ["help-language", "The language"],
      ["help-functions", "Functions"],
      ["help-methods", "Methods"],
      ["help-codes", "Messages"],
    ] as const) {
      await choose(page, id);
      await expect(title(page)).toHaveText(name);
    }
  });

  test("the page for those who come from R or Stata is made with no network", async ({
    page,
    project,
  }) => {
    const asked: string[] = [];
    page.on("request", (request) => {
      if (!/^(http:\/\/(localhost|127\.0\.0\.1)[:/]|data:|blob:)/.test(request.url()))
        asked.push(request.url());
    });
    await opened(page, await project({ [SCRIPT]: "print(1)\n" }));
    await choose(page, "help-home");
    await help(page).getByText("Coming from R or Stata").first().click();
    // A page and its title come together, when the page's file has been read: on GitHub's
    // Intel Mac that takes WebKit five seconds and more, so the title is given the page's time.
    await expect(title(page)).toHaveText("Coming from R or Stata", { timeout: 20_000 });
    await expect(help(page)).toContainText("t.test", { timeout: 20_000 });
    expect(asked).toEqual([]);
  });

  test("opens from the Mac's own menu bar", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: "print(1)\n" }));
    await page.evaluate((name) => window.dispatchEvent(new Event(name)), HELPED);
    await expect(tab(page)).toHaveAttribute("aria-current", "page");
    await expect(help(page)).toBeVisible();
  });

  test("F1 in the script opens the page of the name at the cursor", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: "print(1)\n" }));
    await page.locator(".cm-content").click();
    await page.keyboard.press("Meta+ArrowUp");
    await page.keyboard.press("F1");
    await expect(title(page)).toHaveText("print");
    await expect(help(page)).toContainText("Print values");
  });
});
