// The top and the foot of a project's window (release 0.1, step 7a; `docs/design/window.md`,
// "The top of the window" and "The status bar"): the four places, the one menu bar, and the
// status bar of parts. The page is the built one, in WebKit and in Chromium, in front of the
// stand-in for the app's core, as in `project-window.spec.ts`.
import type { Page } from "@playwright/test";
import { BUDGET, colour, ZEFF } from "./core";
import { OWN_MENUS, expect, open, SHOWN, test, TRAINING } from "./project";

const SCRIPT = "scripts/main.zeff";
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const place = (page: Page, name: string) => places(page).locator(`[data-place="${name}"]`);
const bar = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const word = (page: Page, name: string) => bar(page).locator(`[data-menu="${name}"]`);
const item = (page: Page, id: string) => bar(page).locator(`[role="menu"] [data-item="${id}"]`);
const foot = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const results = (page: Page) => page.getByRole("region", { name: "Results" });
/** The window, opened and with its engine there. */
async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
}
/** The colour of a line of an element, as the browser has it. */
const lineOf = (page: Page, selector: string, side: "Top" | "Bottom") =>
  page
    .locator(selector)
    .first()
    .evaluate((one, side) => getComputedStyle(one)[`border${side}Color`], side);

for (const theme of ["light", "dark"] as const) {
  test.describe(`the top of a project's window, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("has the four places, the script's in front, each with its own line", async ({
      page,
      project,
    }) => {
      const faults: string[] = [];
      page.on("pageerror", (error) => faults.push(error.message));
      await opened(page, await project({ [SCRIPT]: TRAINING }));

      // Four words, in their order; nothing is unseen, so none has a count.
      await expect(places(page).getByRole("button")).toHaveText([
        "Data",
        "Output",
        "Code",
        "Paper",
      ]);
      await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
      await expect(places(page).locator("[aria-current]")).toHaveCount(1);
      // Each says its key when it is rested on.
      await expect(place(page, "data")).toHaveAttribute("title", "Data (⌘1)");
      await expect(place(page, "paper")).toHaveAttribute("title", "Paper (⌘4)");
      // The place in front is in ink, the others in grey.
      await expect(place(page, "code")).toHaveCSS("color", colour("ink", theme));
      await expect(place(page, "data")).toHaveCSS("color", colour("ink-2", theme));
      // The project's name is at their right, in the grey of what is only named.
      const name = page.getByRole("heading", { level: 1 });
      await expect(name).toHaveText("Wages panel");
      await expect(name).toHaveAttribute("title", SHOWN);
      await expect(name).toHaveCSS("color", colour("ink-2", theme));

      // The place in front gives the menu bar its line: each place its own colour.
      for (const [name, token] of [
        ["code", "place-script"],
        ["data", "place-data"],
        ["output", "place-plots"],
        ["paper", "place-paper"],
      ] as const) {
        await place(page, name).click();
        await expect(place(page, name)).toHaveAttribute("aria-current", "page");
        expect(await lineOf(page, ".bar:has(> [role='menubar'])", "Top")).toBe(
          colour(token, theme),
        );
      }
      expect(faults).toEqual([]);
    });
  });
}

test.describe("the places of a project's window", () => {
  test("show one place at a time, and leave each as it was", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: TRAINING, "notes.md": "# Notes\n" }));
    const files = page.getByRole("navigation", { name: "Files" });
    const file = page.getByRole("region", { name: "The file" });
    await expect(files).toBeVisible();
    await expect(file).toBeVisible();

    // Data, Output and Paper hold nothing yet: no file and no list. Data and Paper say what
    // brings something there, in Zemp Lite's words, and Output says nothing.
    const said = {
      data: /Run the script: the frames it makes are shown here\./,
      output: "",
      paper: /None yet\. New paper makes one\./,
    };
    for (const [name, words] of Object.entries(said)) {
      await place(page, name).click();
      await expect(files).toHaveCount(0);
      await expect(file).toHaveCount(0);
      await expect(page.locator(`main [data-place="${name}"]`)).toBeVisible();
      await expect(page.locator(`main [data-place="${name}"]`)).toHaveText(words);
      await expect(page.locator("main section.place[data-place]:visible")).toHaveCount(1);
    }

    // Code is as it was left: the script, and what is typed in it after coming back.
    await place(page, "code").click();
    await expect(page.locator(".cm-line")).toHaveText(TRAINING.split("\n"));
    await page.locator(".cm-content").click();
    await page.keyboard.press("Meta+ArrowDown");
    await page.keyboard.type("// typed");
    await place(page, "paper").click();
    await place(page, "code").click();
    await expect(page.locator(".cm-line").last()).toHaveText("// typed");
    await expect(file.locator("[data-saved]")).toHaveText("saved");
  });

  test("come to the front by Command with their digit, from anywhere in the window", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: TRAINING }));
    // The keys are in the script, as a reader's are.
    await page.locator(".cm-content").click();
    for (const [key, name] of [
      ["1", "data"],
      ["2", "output"],
      ["4", "paper"],
      ["3", "code"],
    ] as const) {
      await page.keyboard.press(`Meta+${key}`);
      await expect(place(page, name)).toHaveAttribute("aria-current", "page");
    }
    // The digit was not typed in the script; nor does a digit alone move the place.
    await expect(page.locator(".cm-line")).toHaveText(TRAINING.split("\n"));
    // Command-5 is no place's key, and Shift with Command-1 is the Mac's own Start window.
    await page.keyboard.press("Meta+5");
    await page.keyboard.press("Meta+Shift+1");
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
  });
});

test.describe("the menu bar of a project's window", () => {
  test("shows the menus that are built, and none that is empty", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: TRAINING }));
    // Code has its Script menu, and every place has Share, View and Help.
    await expect(bar(page).locator("[data-menu]")).toHaveText(["Script", "Share", "View", "Help"]);
    await expect(bar(page).getByRole("menu")).toHaveCount(0);
    // Output has its Results menu, for the chosen result, and Paper its own. Data has the
    // menus of the boxes that are built: Describe, from step 14c, with the one item Summary.
    // The bar is as high in each place, so that nothing under it moves.
    const height = (await bar(page).boundingBox())?.height;
    for (const name of ["data", "output", "paper"] as const) {
      await place(page, name).click();
      await expect(bar(page).locator("[data-menu]")).toHaveText([
        ...OWN_MENUS[name],
        "Share",
        "View",
        "Help",
      ]);
      await expect(bar(page)).toBeVisible();
      expect((await bar(page).boundingBox())?.height).toBe(height);
    }
  });

  test("opens a menu under its word, with what each item does and whether it can be used", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: TRAINING, "notes.md": "# Notes\n" }));
    await expect(word(page, "Script")).toHaveAttribute("aria-expanded", "false");
    await word(page, "Script").click();
    await expect(word(page, "Script")).toHaveAttribute("aria-expanded", "true");
    const menu = bar(page).getByRole("menu", { name: "Script" });
    // The items that are built, in the design's order, under their group.
    await expect(menu.getByRole("menuitem")).toHaveText([
      "Run all",
      "Run from cursor",
      "Stop",
      "Check",
      /^\s*Function\s*fn\s*$/,
      /^\s*Repeat\s*rp\s*$/,
      /^\s*Lists\s*ls\s*$/,
      /^\s*Messages\s*ck\s*$/,
      /^\s*Seed, timer\s*sd\s*$/,
    ]);
    await expect(menu.getByRole("group").nth(0)).toHaveAttribute("aria-label", "Run");
    await expect(menu.getByRole("group").nth(1)).toHaveAttribute("aria-label", "Write code");
    // An item that opens a box has its code at its right, and a command has none.
    await expect(menu.locator(".code")).toHaveText(["fn", "rp", "ls", "ck", "sd"]);
    await expect(item(page, "run-all")).toHaveAttribute("aria-disabled", "false");
    await expect(item(page, "run-all")).toHaveAttribute(
      "title",
      "Runs the script shown as it stands here, and shows what it prints in Output.",
    );
    await expect(item(page, "stop")).toHaveAttribute("aria-disabled", "true");
    await expect(item(page, "stop")).toHaveAttribute("title", "No run is going.");
    // The menu lies over the page, under its word, and within the window.
    const [at, under] = [await word(page, "Script").boundingBox(), await menu.boundingBox()];
    expect(under?.x).toBe(at?.x);
    expect(under?.y).toBeGreaterThanOrEqual((at?.y ?? 0) + (at?.height ?? 0));

    // A press elsewhere closes it; so does a second press on its word.
    await page.getByRole("heading", { level: 1 }).click();
    await expect(menu).toHaveCount(0);
    await word(page, "Script").click();
    await word(page, "Script").click();
    await expect(menu).toHaveCount(0);

    // Run all cannot be used while the file shown is not a script, and says why.
    await page
      .getByRole("navigation", { name: "Files" })
      .getByRole("button", { name: "notes.md" })
      .click();
    await word(page, "Script").click();
    await expect(item(page, "run-all")).toHaveAttribute("aria-disabled", "true");
    await expect(item(page, "run-all")).toHaveAttribute("title", "The file shown is not a script.");
    // The menu of a place goes with its place.
    await page.keyboard.press("Meta+1");
    await expect(menu).toHaveCount(0);
  });

  test("is worked by the keys alone", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: 'print("ran by the keys")\n' }));
    await word(page, "Script").focus();
    // Down opens the menu on its first item; the arrows go round it; Escape gives the keys
    // back to the word.
    await page.keyboard.press("ArrowDown");
    const ids = ["run-all", "run-from-cursor", "stop", "check", "fn", "rp", "ls", "ck", "sd"];
    for (const id of [...ids, "run-all"]) {
      await expect(item(page, id)).toBeFocused();
      await page.keyboard.press("ArrowDown");
    }
    await page.keyboard.press("End");
    await expect(item(page, "sd")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(item(page, "run-all")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(bar(page).getByRole("menu")).toHaveCount(0);
    await expect(word(page, "Script")).toBeFocused();
    // Up opens it on its last item; Return on a greyed item does nothing.
    await page.keyboard.press("ArrowUp");
    await expect(item(page, "sd")).toBeFocused();
    for (let at = 0; at < 6; at += 1) await page.keyboard.press("ArrowUp");
    await expect(item(page, "stop")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(item(page, "stop")).toBeVisible();
    // Return on Run all runs the script: the menu closes, and Output comes with the result.
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await expect(bar(page).getByRole("menu")).toHaveCount(0);
    await expect(results(page).locator("[data-ended]")).toHaveText("ran");
    expect(await results(page).locator("[data-printed]").textContent()).toBe("ran by the keys\n");
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
  });
});

test.describe("the status bar of a project's window", () => {
  test("is parts: how the window stands, the count of results, and the engine", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: 'print("one")\n' }));
    const parts = foot(page).locator("span:not(:empty):not(.mono)");
    await expect(parts).toHaveText(["Ready", "0 results", ZEFF]);
    await expect(foot(page).locator("[data-engine]")).toHaveAttribute("title", BUDGET);
    await expect(foot(page).getByRole("button")).toHaveCount(0);
    // No part is a sentence.
    for (const part of await parts.allTextContents()) expect(part).not.toMatch(/[.:;]$/);

    // A run is counted when it ends, and Output shows it; a second run of the script takes
    // the place of the first, so the count stays.
    await page.locator("button[data-run]").click();
    await expect(results(page).locator("[data-ended]")).toHaveText("ran");
    await expect(parts).toHaveText(["Ready", "1 result", ZEFF]);
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    await expect(place(page, "output")).toHaveText("Output");
    await place(page, "code").click();
    await page.locator("button[data-run]").click();
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    await expect(parts).toHaveText(["Ready", "1 result", ZEFF]);
  });
});
