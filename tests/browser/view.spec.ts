// View (release 0.1, step 7d; `docs/design/window.md`, "Share, View and Help"): the side
// pane of the project's files, the size of the text, light and dark, in the menu bar of a
// project's window. The page is the built one, in WebKit and in Chromium, with the stand-in
// for the app's core in front of it. The theme and the size are the whole app's: the page
// asks the core for a view (`set_view`), is told to ask again as every window is, and wears
// what it is then told. The computer here is the browser's own setting, light or dark.
import type { Page } from "@playwright/test";
import type { View } from "../../src/core/core";
import { asked, colour, commands, rescript, standIn, START, ZEFF } from "./core";
import { expect, open, test, TRAINING, windowOf } from "./project";

const SCRIPT = "scripts/main.zeff";
const html = (page: Page) => page.locator("html");
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const word = (page: Page, name: string) => bar(page).locator(`[data-menu="${name}"]`);
const item = (page: Page, id: string) => bar(page).locator(`[role="menu"] [data-item="${id}"]`);
const files = (page: Page) => page.getByRole("navigation", { name: "Files" });
const notes = (page: Page) => page.locator(".notes .said p");
/** The items of the View menu that are ticked, by their names; the menu is opened for it. */
async function ticked(page: Page): Promise<string[]> {
  if ((await word(page, "View").getAttribute("aria-expanded")) !== "true") {
    await word(page, "View").click();
  }
  const names = await bar(page)
    .locator('[role="menu"] [aria-checked="true"] .name')
    .allTextContents();
  await page.keyboard.press("Escape");
  return names;
}
/** The window, opened and with its engine there. */
async function opened(
  page: Page,
  disk: Parameters<typeof open>[1],
  view?: View,
  script: Parameters<typeof open>[3] = {},
): Promise<void> {
  await open(page, disk, view === undefined ? {} : { view }, script);
  await expect(
    page.getByRole("contentinfo", { name: "Status" }).locator("[data-engine]"),
  ).toHaveText(ZEFF);
}
/** View, and an item of it, pressed. */
async function view(page: Page, id: string): Promise<void> {
  await word(page, "View").click();
  await item(page, id).click();
}
/** The views the page asked the core for, in order. */
const chosen = async (page: Page): Promise<unknown[]> =>
  (await asked(page)).filter((one) => one.command === "set_view").map((one) => one.args["view"]);
const telling = (page: Page): Promise<void> =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("zemp-desktop:told"));
  });

for (const theme of ["light", "dark"] as const) {
  /** The theme the computer is not in. */
  const other = theme === "light" ? "dark" : "light";

  test.describe(`View, on a computer that is ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is in every place, after Share, with its choices ticked as they stand", async ({
      page,
      project,
    }) => {
      const faults: string[] = [];
      page.on("pageerror", (error) => faults.push(error.message));
      await opened(page, await project({ [SCRIPT]: TRAINING }));
      await expect(bar(page).locator("[data-menu]")).toHaveText([
        "Script",
        "Share",
        "View",
        "Help",
      ]);
      const OWN: Record<string, string[]> = {
        data: ["Describe"],
        output: ["Results"],
        paper: ["Paper"],
      };
      for (const name of ["data", "output", "paper"]) {
        await places(page).locator(`[data-place="${name}"]`).click();
        await expect(bar(page).locator("[data-menu]")).toHaveText([
          ...(OWN[name] ?? []),
          "Share",
          "View",
          "Help",
        ]);
      }

      await word(page, "View").click();
      const menu = bar(page).getByRole("menu", { name: "View" });
      // Three groups, each under its small heading; no item ends in an ellipsis, and none
      // opens a box.
      await expect(menu.getByRole("group")).toHaveCount(3);
      await expect(menu.locator(".heading")).toHaveText(["Side pane", "Text size", "Theme"]);
      await expect(menu.locator(".code")).toHaveCount(0);
      // The side pane is on or off by itself; of the sizes and of the themes one is chosen.
      await expect(menu.getByRole("menuitemcheckbox").locator(".name")).toHaveText(["Files"]);
      await expect(menu.getByRole("menuitemradio").locator(".name")).toHaveText([
        "Standard",
        "Large",
        "Larger",
        "As the computer",
        "Light",
        "Dark",
      ]);
      await expect(menu.getByRole("menuitem")).toHaveCount(0);
      // As it opens: the pane shown, the standard size, as the computer is.
      await expect(menu.locator('[aria-checked="true"] .name')).toHaveText([
        "Files",
        "Standard",
        "As the computer",
      ]);
      // A tick stands where an item is chosen, and its column is kept where one is not, so
      // that the names stand under one another.
      await expect(menu.locator(".tick")).toHaveText(["✓", "✓", "", "", "✓", "", ""]);
      const lefts = await menu
        .locator(".name")
        .evaluateAll((names) => names.map((name) => Math.round(name.getBoundingClientRect().left)));
      expect(new Set(lefts).size).toBe(1);
      await expect(item(page, "view-files")).toHaveAttribute(
        "title",
        "Shows or hides the list of the project's files, at the left of Code.",
      );
      await expect(item(page, "text-large")).toHaveAttribute(
        "title",
        "Sets the size of the text in every window of Zemp Desktop. The code keeps its own size.",
      );
      await expect(item(page, "theme-computer")).toHaveAttribute(
        "title",
        "Shows every window light or dark as the computer is, and changes when it does.",
      );
      await expect(item(page, "theme-dark")).toHaveAttribute(
        "title",
        "Shows every window of Zemp Desktop in this theme.",
      );
      // The arrows go through its items as through any menu's.
      await item(page, "view-files").focus();
      await page.keyboard.press("ArrowDown");
      await expect(item(page, "text-standard")).toBeFocused();
      await page.keyboard.press("End");
      await expect(item(page, "theme-dark")).toBeFocused();
      await page.keyboard.press("Escape");
      // The window is as the computer is, and nothing was asked of the core by looking.
      await expect(html(page)).toHaveAttribute("data-theme", theme);
      expect(await chosen(page)).toEqual([]);
      expect(faults).toEqual([]);
    });

    test("Files hides the side pane of the project's files, and shows it again", async ({
      page,
      project,
    }) => {
      await opened(page, await project({ [SCRIPT]: TRAINING }));
      const file = page.getByRole("region", { name: "The file" });
      await expect(files(page)).toBeVisible();
      const beside = (await file.boundingBox())?.x ?? 0;
      expect(beside).toBeGreaterThan(200);

      await view(page, "view-files");
      await expect(files(page)).toBeHidden();
      // The file has the whole width, and is the file it was.
      expect((await file.boundingBox())?.x).toBe(0);
      await expect(file.locator("h2")).toHaveText(SCRIPT);
      await expect(page.locator(".cm-line").first()).toBeVisible();
      expect(await ticked(page)).toEqual(["Standard", "As the computer"]);

      await view(page, "view-files");
      await expect(files(page)).toBeVisible();
      expect((await file.boundingBox())?.x).toBe(beside);
      expect(await ticked(page)).toEqual(["Files", "Standard", "As the computer"]);
      // The pane is this window's own: the core is asked nothing.
      expect(await chosen(page)).toEqual([]);
    });

    test("a size of the text is chosen for the whole app, and the window is drawn in it", async ({
      page,
      project,
    }) => {
      await opened(page, await project({ [SCRIPT]: TRAINING }));
      const sizeOf = (locator: ReturnType<Page["locator"]>): Promise<number> =>
        locator.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
      const place = places(page).locator('[data-place="code"]');
      const [words, code] = [await sizeOf(place), await sizeOf(page.locator(".cm-line").first())];
      await expect(html(page)).toHaveAttribute("data-text-size", "standard");

      await view(page, "text-large");
      await expect(html(page)).toHaveAttribute("data-text-size", "large");
      // The core was asked for the view whole: the size chosen, and the theme as it stood.
      expect(await chosen(page)).toEqual([{ theme: "computer", text: "large" }]);
      // Zemp Lite's own size: 15 where the standard is 13.5. The code keeps its own.
      expect(await sizeOf(place)).toBeCloseTo((words * 15) / 13.5, 3);
      expect(await sizeOf(page.locator(".cm-line").first())).toBe(code);
      expect(await ticked(page)).toEqual(["Files", "Large", "As the computer"]);

      await view(page, "text-larger");
      await expect(html(page)).toHaveAttribute("data-text-size", "larger");
      expect(await sizeOf(place)).toBeCloseTo((words * 16.5) / 13.5, 3);
      await view(page, "text-standard");
      await expect(html(page)).toHaveAttribute("data-text-size", "standard");
      expect(await sizeOf(place)).toBe(words);
      expect(await chosen(page)).toEqual([
        { theme: "computer", text: "large" },
        { theme: "computer", text: "larger" },
        { theme: "computer", text: "standard" },
      ]);
      // The window was told to ask again each time, as every window of the app is.
      await expect
        .poll(async () => (await commands(page)).filter((one) => one === "this_window").length)
        .toBeGreaterThanOrEqual(4);
    });

    test("a theme is chosen for the whole app, and the computer's is one of the choices", async ({
      page,
      project,
    }) => {
      await opened(page, await project({ [SCRIPT]: TRAINING }));
      await expect(html(page)).toHaveAttribute("data-theme", theme);
      await expect(page.locator("body")).toHaveCSS("background-color", colour("window", theme));

      // The theme the computer is not in.
      await view(page, `theme-${other}`);
      await expect(html(page)).toHaveAttribute("data-theme", other);
      await expect(page.locator("body")).toHaveCSS("background-color", colour("window", other));
      await expect(page.locator("body")).toHaveCSS("color", colour("ink", other));
      // The script is in that theme's colours too.
      await expect(page.locator(".cm-line").first().locator("span").first()).toHaveCSS(
        "color",
        colour("code-comment", other),
      );
      expect(await chosen(page)).toEqual([{ theme: other, text: "standard" }]);
      expect(await ticked(page)).toEqual([
        "Files",
        "Standard",
        other === "dark" ? "Dark" : "Light",
      ]);

      // The computer's own theme, chosen by its name: the window is as the computer is,
      // and stays so when "as the computer" is chosen after it.
      await view(page, `theme-${theme}`);
      await expect(html(page)).toHaveAttribute("data-theme", theme);
      await view(page, "theme-computer");
      await expect(html(page)).toHaveAttribute("data-theme", theme);
      expect(await ticked(page)).toEqual(["Files", "Standard", "As the computer"]);
      expect(await chosen(page)).toEqual([
        { theme: other, text: "standard" },
        { theme, text: "standard" },
        { theme: "computer", text: "standard" },
      ]);
      // As the computer follows the computer when it changes.
      await page.emulateMedia({ colorScheme: other });
      await expect(html(page)).toHaveAttribute("data-theme", other);
      await page.emulateMedia({ colorScheme: theme });
      await expect(html(page)).toHaveAttribute("data-theme", theme);
    });

    test("a window is drawn in the view the reader chose before, from its first line", async ({
      page,
      project,
    }) => {
      // The page's own storage holds another view, left by another time: it is not asked.
      await page.addInitScript(
        ([kept]) => {
          window.localStorage.setItem("zeff-theme", kept ?? "");
          window.localStorage.setItem("zemp-text-size", "large");
        },
        [theme],
      );
      await opened(page, await project({ [SCRIPT]: TRAINING }), { theme: other, text: "larger" });
      await expect(html(page)).toHaveAttribute("data-theme", other);
      await expect(html(page)).toHaveAttribute("data-text-size", "larger");
      await expect(page.locator("body")).toHaveCSS("background-color", colour("window", other));
      expect(await ticked(page)).toEqual(["Files", "Larger", other === "dark" ? "Dark" : "Light"]);
      // A choice of the size keeps the theme the core gave.
      await view(page, "text-standard");
      expect(await chosen(page)).toEqual([{ theme: other, text: "standard" }]);
    });

    test("a view chosen in another window is worn by a project's window", async ({
      page,
      project,
    }) => {
      const disk = await project({ [SCRIPT]: TRAINING });
      await opened(page, disk);
      await expect(html(page)).toHaveAttribute("data-theme", theme);
      // Another window chose: the core tells this one to ask again, and says the view.
      await rescript(page, { window: windowOf(disk, { view: { theme: other, text: "large" } }) });
      await telling(page);
      await expect(html(page)).toHaveAttribute("data-theme", other);
      await expect(html(page)).toHaveAttribute("data-text-size", "large");
      expect(await ticked(page)).toEqual(["Files", "Large", other === "dark" ? "Dark" : "Light"]);
      // This window asked the core for no view: it was told one.
      expect(await chosen(page)).toEqual([]);
    });

    test("the start window, which has no View of its own, wears the app's view", async ({
      page,
    }) => {
      await standIn(page, { window: { ...START, view: { theme: other, text: "larger" } } });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your projects");
      await expect(html(page)).toHaveAttribute("data-theme", other);
      await expect(html(page)).toHaveAttribute("data-text-size", "larger");
      await rescript(page, { window: { ...START, view: { theme: "computer", text: "standard" } } });
      await telling(page);
      await expect(html(page)).toHaveAttribute("data-theme", theme);
      await expect(html(page)).toHaveAttribute("data-text-size", "standard");
    });

    test("a view the core does not take is said in the window, and the window stays as it was", async ({
      page,
      project,
    }) => {
      await opened(page, await project({ [SCRIPT]: TRAINING }), undefined, {
        fails: ["set_view"],
      });
      await view(page, `theme-${other}`);
      await expect(notes(page)).toHaveText(["the core could not answer set_view"]);
      await expect(html(page)).toHaveAttribute("data-theme", theme);
      expect(await ticked(page)).toEqual(["Files", "Standard", "As the computer"]);
    });

    test("a window has its theme's colour before any script of the page has run", async ({
      page,
    }) => {
      // The page's scripts never come: what is drawn is what the page itself says first.
      await page.route("**/*.js", (route) => route.abort());
      await page.goto("/");
      await expect(html(page)).toHaveCSS("background-color", colour("window", theme));
      await expect(html(page)).not.toHaveAttribute("data-theme", /.*/);
      expect(await html(page).evaluate((root) => getComputedStyle(root).colorScheme)).toBe(theme);
    });
  });
}
