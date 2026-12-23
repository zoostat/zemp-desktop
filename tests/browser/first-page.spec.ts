// The first page (release 0.1, step 2): Desktop's own root drawing Zemp Lite's editor on a Zeff
// script, in Lite's theme and fonts, in both themes. What is asked of it is that the two are one
// code: the colours are read from Lite's own table of colours, not written out here.
import { expect, test, type Page } from "@playwright/test";
import { TOKENS, type Token } from "../../lite/src/theme/tokens";
import manifest from "../../package.json" with { type: "json" };
import lite from "../../lite/package.json" with { type: "json" };
import { FIRST_SCRIPT } from "../../src/app/first-script";

/** A colour of Lite's table as a browser reports a computed colour. */
function colour(token: Token, theme: "light" | "dark"): string {
  const value = Number.parseInt(TOKENS[token][theme].slice(1), 16);
  return `rgb(${value >> 16}, ${(value >> 8) & 255}, ${value & 255})`;
}

/** The first piece of code that is exactly this word. */
const word = (page: Page, text: string) =>
  page
    .locator(".cm-line span")
    .filter({ hasText: new RegExp(`^${text}$`) })
    .first();

for (const theme of ["light", "dark"] as const) {
  test.describe(`the first page, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is drawn: the name, the script in Lite's editor, and what is running", async ({
      page,
    }) => {
      const failed: string[] = [];
      page.on("pageerror", (error) => failed.push(error.message));
      await page.goto("/");

      await expect(page).toHaveTitle("Zemp Desktop");
      await expect(page.getByRole("heading", { name: "Zemp Desktop" })).toBeVisible();

      const editor = page.getByRole("textbox", { name: "The script" });
      await expect(editor).toBeVisible();
      const lines = FIRST_SCRIPT.trimEnd().split("\n");
      for (const [at, line] of lines.entries()) {
        await expect(page.locator(".cm-line").nth(at)).toHaveText(line);
      }

      // The versions are shown as the interface writes them: a patch of 0 is left out.
      const shown = (version: string): string => version.replace(/^(\d+\.\d+)\.0(?=$|-)/, "$1");
      const status = page.getByRole("contentinfo", { name: "Status" });
      await expect(status).toContainText(`Zemp Desktop ${shown(manifest.version)}`);
      await expect(status).toContainText(`Zemp Lite ${shown(lite.version)}`);
      expect(failed).toEqual([]);
    });

    test("is in Lite's theme and fonts", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("body")).toHaveCSS("background-color", colour("window", theme));
      await expect(page.locator("body")).toHaveCSS("color", colour("ink", theme));
      await expect(page.locator("body")).toHaveCSS("font-family", /^"?Atkinson Hyperlegible Next/);
      await expect(page.locator(".cm-content")).toHaveCSS("font-family", /JetBrains Mono/);
      // The two families are the files of Lite's own, loaded by the page, not the computer's.
      const loaded = await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts]
          .filter((face) => face.status === "loaded")
          .map((face) => face.family.replace(/"/g, ""));
      });
      expect(loaded).toContain("Atkinson Hyperlegible Next");
      expect(loaded).toContain("JetBrains Mono");
    });

    test("colours the script as Lite colours code, each kind of word in its colour", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(word(page, "let")).toHaveCSS("color", colour("code-keyword", theme));
      await expect(word(page, "dataset")).toHaveCSS("color", colour("code-function", theme));
      await expect(word(page, "exponentiate")).toHaveCSS("color", colour("code-option", theme));
      await expect(word(page, "~")).toHaveCSS("color", colour("code-operator", theme));
      await expect(word(page, "staff")).toHaveCSS("color", colour("code-variable", theme));
      // A value (`true`, `NA`) is coloured as a number is, in Lite.
      await expect(word(page, "true")).toHaveCSS("color", colour("code-number", theme));
      const comment = page.locator(".cm-line").first().locator("span").first();
      await expect(comment).toHaveCSS("color", colour("code-comment", theme));
      await expect(comment).toHaveCSS("font-style", "italic");
    });

    test("colours what is typed, as it is typed", async ({ page }) => {
      await page.goto("/");
      const editor = page.getByRole("textbox", { name: "The script" });
      await editor.click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.type('let cutoff = 2400\nlet note = "typed here"');
      const last = page.locator(".cm-line").last();
      await expect(last).toHaveText('let note = "typed here"');
      await expect(word(page, "2400")).toHaveCSS("color", colour("code-number", theme));
      await expect(last.locator("span").filter({ hasText: '"typed here"' })).toHaveCSS(
        "color",
        colour("code-text", theme),
      );
      await expect(last.locator("span").filter({ hasText: /^let$/ })).toHaveCSS(
        "color",
        colour("code-keyword", theme),
      );
    });
  });
}
