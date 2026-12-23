// The window of a project (release 0.1, step 3): its name, where it lies, and its `zeff.toml`
// as it stands, in Zemp Lite's editor. The page is the built one, in WebKit and in Chromium,
// with a scripted stand-in for the app's core (`core.ts`).
import { expect, test } from "@playwright/test";
import type { ProjectWindow } from "../../src/core/core";
import { asked, colour, commands, rescript, RUNNING, standIn, watch, zeffToml } from "./core";

const WAGES: ProjectWindow = {
  kind: "project",
  folder: "/Users/reader/Documents/Zeff/wages-panel",
  shown: "~/Documents/Zeff/wages-panel",
  name: "Wages panel",
  manifest: zeffToml("Wages panel"),
  notes: [],
  checking: false,
};
const CLEARED =
  "A lock left by zeff repl, process 4121, since 2026-12-15 17:02, which had ended, was cleared";

for (const theme of ["light", "dark"] as const) {
  test.describe(`the window of a project, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is drawn: the project, its folder, and its zeff.toml in Lite's editor", async ({
      page,
    }) => {
      const seen = watch(page);
      await standIn(page, { window: WAGES });
      await page.goto("/");

      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wages panel");
      const top = page.getByRole("banner");
      await expect(top).toContainText("~/Documents/Zeff/wages-panel");
      await expect(top).toContainText(
        "Open in this window. While it is, no other program opens this project, so that two never write its files at once.",
      );

      await expect(page.getByRole("heading", { level: 2 })).toHaveText("zeff.toml");
      const editor = page.getByRole("textbox", { name: "zeff.toml" });
      await expect(editor).toBeVisible();
      await expect(editor).toHaveAttribute("aria-readonly", "true");
      await expect(page.locator(".cm-line")).toHaveText([
        "[project]",
        'name = "Wages panel"',
        'zeff = "0.10.0"',
        'edition = "preview"',
        "",
      ]);

      // Nothing is said until there is something to say.
      await expect(page.getByRole("status")).toBeEmpty();
      const status = page.getByRole("contentinfo", { name: "Status" });
      await expect(status.locator("span:not(:empty)")).toHaveText(["Wages panel", ...RUNNING]);

      expect(await commands(page)).toEqual(["this_window"]);
      expect(seen.outside()).toEqual([]);
      expect(seen.faults).toEqual([]);
    });

    test("is in Lite's theme and fonts, the file in the letters of code", async ({ page }) => {
      await standIn(page, { window: WAGES });
      await page.goto("/");
      await expect(page.locator("body")).toHaveCSS("background-color", colour("window", theme));
      await expect(page.locator("body")).toHaveCSS("color", colour("ink", theme));
      await expect(page.locator(".cm-content")).toHaveCSS("font-family", /JetBrains Mono/);
      await expect(page.getByRole("banner").locator(".mono")).toHaveCSS(
        "font-family",
        /JetBrains Mono/,
      );
    });
  });
}

test.describe("the window of a project", () => {
  test("shows the file and does not change it", async ({ page }) => {
    await standIn(page, { window: WAGES });
    await page.goto("/");
    const editor = page.getByRole("textbox", { name: "zeff.toml" });
    await editor.click();
    await page.keyboard.type("typed over");
    await page.keyboard.press("Backspace");
    await expect(page.locator(".cm-line").first()).toHaveText("[project]");
    await expect(page.locator(".cm-content")).not.toContainText("typed over");
  });

  test("says what it was given to say, once, until it is closed", async ({ page }) => {
    await standIn(page, { window: { ...WAGES, notes: [CLEARED] } });
    await page.goto("/");
    const said = page.getByRole("status");
    await expect(said.locator("p")).toHaveText([CLEARED]);
    await said.getByRole("button", { name: "Close" }).click();
    await expect(said).toBeEmpty();
  });

  test("asks again when the app says there is news, and when it is come back to", async ({
    page,
  }) => {
    await standIn(page, { window: { ...WAGES, notes: [CLEARED] } });
    await page.goto("/");
    const said = page.getByRole("status");
    await expect(said.locator("p")).toHaveText([CLEARED]);

    // The project was asked for a second time: the app brings this window forward and tells
    // its page to ask. The file is read again as it stands, too.
    await rescript(page, {
      window: {
        ...WAGES,
        manifest: zeffToml("Wages panel", "0.11.0"),
        notes: ["Already open in this window"],
      },
    });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect(said.locator("p")).toHaveText([CLEARED, "Already open in this window"]);
    await expect(page.locator(".cm-line").nth(2)).toHaveText('zeff = "0.11.0"');

    // Asked for a third time, it says the same thing once, not twice.
    await rescript(page, { window: { ...WAGES, notes: ["Already open in this window"] } });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(async () => (await commands(page)).length).toBe(3);
    await expect(said.locator("p")).toHaveText([CLEARED, "Already open in this window"]);
    expect(await commands(page)).toEqual(["this_window", "this_window", "this_window"]);
  });

  test("says so where the file can no longer be read", async ({ page }) => {
    await standIn(page, { window: { ...WAGES, manifest: null } });
    await page.goto("/");
    await expect(page.getByRole("alert")).toHaveText(
      "The file can no longer be read. The folder may have been moved, renamed or deleted while the project was open.",
    );
    await expect(page.getByRole("textbox", { name: "zeff.toml" })).toHaveCount(0);
  });

  test("tells the app what it drew, when the app checks itself", async ({ page }) => {
    await standIn(page, { window: { ...WAGES, notes: [CLEARED], checking: true } });
    await page.goto("/");
    await expect.poll(() => commands(page)).toContain("check_drawn");
    const told = (await asked(page)).find((one) => one.command === "check_drawn");
    expect(told?.args["drawn"]).toMatchObject({
      heading: "Wages panel",
      buttons: ["Close"],
      code: ["[project]", 'name = "Wages panel"', 'zeff = "0.10.0"', 'edition = "preview"', ""],
      editor: { laidOut: true },
      notes: [CLEARED],
      status: ["Wages panel", ...RUNNING],
      refused: [],
    });
    const editor = (told?.args["drawn"] as { editor: { family: string } }).editor;
    expect(editor.family).toContain("JetBrains Mono");

    // Told that there is news, the window asks, shows it, and says again what it shows.
    await rescript(page, {
      window: { ...WAGES, notes: ["Already open in this window"], checking: true },
    });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect
      .poll(async () => (await commands(page)).filter((one) => one === "check_drawn").length)
      .toBe(2);
    const again = (await asked(page)).filter((one) => one.command === "check_drawn").at(-1);
    expect(again?.args["drawn"]).toMatchObject({
      notes: [CLEARED, "Already open in this window"],
    });
  });
});
