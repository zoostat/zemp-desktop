// The search of the menu bar (release 0.1, step 26; `docs/design/window.md`, "The search"),
// in the built page over the real engine program: a box opened by the name SPSS and R have
// for it, a command done by its words, what cannot be done now greyed, and the keys.
import type { Locator, Page } from "@playwright/test";
import { ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";
const foot = (page: Page): Locator => page.getByRole("contentinfo", { name: "Status" });
const field = (page: Page): Locator => page.getByRole("combobox", { name: "Search" });
const list = (page: Page): Locator => page.getByRole("listbox", { name: "Found" });
const one = (page: Page, id: string): Locator => list(page).locator(`[data-found="${id}"]`);

async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
}

test.describe("the search of the menu bar", () => {
  test("opens a method by the name another program has for it", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: STAFF }));
    await page.locator("button[data-run]").click();
    await expect(page.getByRole("region", { name: "Results" })).toBeVisible({ timeout: 60_000 });
    await page.keyboard.press("Meta+k");
    await expect(field(page)).toBeFocused();
    await page.keyboard.type("crosstabs");
    await expect(one(page, "fr")).toHaveText(
      /^Frequency table\s*SPSS CROSSTABS\s*Data, Describe\s*fr$/,
    );
    // R's names come from the engine's own pages.
    await field(page).fill("lm");
    await expect(list(page).getByRole("option").first()).toHaveText(
      /^Linear regression\s*R lm\(\)\s*Data, Model\s*lg$/,
    );
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Linear regression" })).toBeVisible();
    await expect(field(page)).toHaveValue("");
    await expect(list(page)).toHaveCount(0);
    // With a box open the key does nothing: the box has the keys.
    await page.keyboard.press("Meta+k");
    await expect(field(page)).not.toBeFocused();
  });

  test("does a command, and greys what cannot be done now, with its reason", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: STAFF }));
    await field(page).fill("summary");
    // Nothing has run: there is no frame to describe.
    await expect(one(page, "su")).toHaveAttribute("aria-disabled", "true");
    await expect(one(page, "su")).toHaveAttribute("title", /\S/);
    // Pressed all the same, as a reader may: it does nothing.
    await one(page, "su").click({ force: true });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await field(page).fill("dark");
    await one(page, "theme-dark").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(list(page)).toHaveCount(0);
  });

  test("is moved through by the arrows, and left by Escape", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: STAFF }));
    await field(page).fill("causal");
    await expect(list(page).getByRole("option")).toHaveCount(7);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(list(page).getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowUp");
    await expect(one(page, "da")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Escape");
    await expect(list(page)).toHaveCount(0);
    await expect(field(page)).toHaveValue("causal");
    await page.keyboard.press("ArrowDown");
    await expect(list(page)).toBeVisible();
    await field(page).fill("zzzz");
    await expect(page.getByRole("search").getByRole("status")).toHaveText("Nothing found.");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(field(page)).toHaveValue("");
    await expect(field(page)).not.toBeFocused();
    // Nothing typed here reached the script.
    await expect(page.locator(".cm-content").first()).toHaveText("let staff = dataset(staff)");
  });
});
