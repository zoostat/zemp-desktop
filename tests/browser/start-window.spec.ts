// The start window (release 0.1, step 3): where a project is chosen. The page is the built
// one, in WebKit and in Chromium, with a scripted stand-in for the app's core (`core.ts`).
import { expect, test } from "@playwright/test";
import type { Recent } from "../../src/core/core";
import {
  answered,
  asked,
  colour,
  commands,
  projects,
  rescript,
  RUNNING,
  standIn,
  START,
  watch,
  zeffToml,
} from "./core";

// The times of the list are said in the reader's own time; the tests' reader keeps this one.
test.use({ timezoneId: "UTC" });
const NOW = Date.UTC(2026, 11, 23, 17, 5);

const WAGES: Recent = {
  folder: "/Users/reader/Documents/Zeff/wages-panel",
  shown: "~/Documents/Zeff/wages-panel",
  manifest: zeffToml("Wages panel"),
  missing: null,
  opened: Date.UTC(2026, 11, 23, 10, 42),
};
const PRICES: Recent = {
  folder: "/Users/reader/Documents/Zeff/prices",
  shown: "~/Documents/Zeff/prices",
  manifest: zeffToml("Prices", "0.10.0"),
  missing: null,
  opened: Date.UTC(2026, 11, 22, 9, 0),
};
const GONE: Recent = {
  folder: "/Volumes/Stick/old-study",
  shown: "/Volumes/Stick/old-study",
  manifest: null,
  missing: "The folder was not found",
  opened: Date.UTC(2026, 10, 3, 9, 0),
};

for (const theme of ["light", "dark"] as const) {
  test.describe(`the start window, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is drawn: what can be begun, the projects opened last, and what is running", async ({
      page,
    }) => {
      const seen = watch(page);
      await page.clock.setFixedTime(NOW);
      await standIn(page, {
        window: START,
        recents: [WAGES, PRICES, GONE],
      });
      await page.goto("/");

      await expect(page).toHaveTitle("Zemp Desktop");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your projects");

      // What can be begun: a project made, and a folder opened. Nothing leads to a part not
      // built.
      const start = page.getByRole("region", { name: "Start" });
      await expect(start.getByRole("button")).toHaveText([
        "New project",
        "Open folder",
        "Open a zip",
      ]);
      // No sentence of help stands in the pane: what each does is said where the pointer
      // rests on it (`docs/design/plain-style.md`, rule 11).
      await expect(start.locator("p:visible")).toHaveText(["Start"]);
      expect(
        await start
          .getByRole("button")
          .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("title"))),
      ).toEqual([
        "Makes a project: a new folder on this computer.",
        "Opens a project: a folder on this computer.",
        "Unpacks a zip as a new folder on this computer, and opens it.",
      ]);

      // The projects opened last, the latest first, each as its own `zeff.toml` names it.
      const table = projects(page);
      await expect(table.getByRole("columnheader")).toHaveText([
        "Project",
        "Folder",
        "Engine",
        "Opened",
      ]);
      const rows = table.locator("tbody tr");
      await expect(rows).toHaveCount(3);
      await expect(rows.nth(0).locator("th, td")).toHaveText([
        "Wages panel",
        "~/Documents/Zeff/wages-panel",
        "Zeff 0.11.0",
        "today, 10:42",
      ]);
      await expect(rows.nth(1).locator("th, td")).toHaveText([
        "Prices",
        "~/Documents/Zeff/prices",
        "Zeff 0.10.0",
        "yesterday",
      ]);
      // A folder that is no project now is listed by its folder, with why it does not open.
      await expect(rows.nth(2).locator("th, td")).toHaveText([
        /^old-study\s*The folder was not found$/,
        "/Volumes/Stick/old-study",
        "",
        "3 November",
      ]);

      const status = page.getByRole("contentinfo", { name: "Status" });
      await expect(status.locator("span:not(:empty)")).toHaveText(["No project open", ...RUNNING]);

      // The page asked the core what it is (to know which window to draw, and again once the
      // start window listens for news) and what to list, and nothing else; it loaded its own
      // files and nothing from anywhere else; and nothing in it failed.
      expect(await commands(page)).toEqual(["this_window", "this_window", "recent_projects"]);
      expect(seen.outside()).toEqual([]);
      expect(seen.faults).toEqual([]);
      await expect(page.locator("html")).toHaveAttribute("data-started", "");
    });

    test("is in Lite's theme and fonts", async ({ page }) => {
      await standIn(page, { window: START, recents: [WAGES, GONE] });
      await page.goto("/");
      const body = page.locator("body");
      await expect(body).toHaveCSS("background-color", colour("window", theme));
      await expect(body).toHaveCSS("color", colour("ink", theme));
      await expect(body).toHaveCSS("font-family", /^"?Atkinson Hyperlegible Next/);
      const rows = projects(page).locator("tbody tr");
      await expect(rows.nth(0).locator("td").first()).toHaveCSS("font-family", /JetBrains Mono/);
      await expect(rows.nth(0).locator("b")).toHaveCSS("color", colour("ink", theme));
      // What does not open is in the grey of what cannot be used.
      await expect(rows.nth(1).locator("b")).toHaveCSS("color", colour("ink-3", theme));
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
  });
}

test.describe("the start window", () => {
  test("says how a project is opened when none has been", async ({ page }) => {
    await standIn(page, { window: START, recents: [] });
    await page.goto("/");
    await expect(page.getByRole("main")).toContainText(
      "No project has been opened yet. New project makes one, and Open folder opens one: a folder with a zeff.toml in it.",
    );
    await expect(projects(page)).toHaveCount(0);
  });

  test("Open folder asks the core for the choice of a folder, and the list is read again", async ({
    page,
  }) => {
    await standIn(page, {
      window: START,
      recents: [WAGES],
      folderOpening: {
        outcome: "refused",
        label: null,
        said: { title: "This folder is not a Zeff project", body: "photos has no zeff.toml." },
      },
    });
    await page.goto("/");
    await expect(projects(page).locator("tbody tr")).toHaveCount(1);
    await rescript(page, { recents: [PRICES, WAGES] });
    await page.getByRole("button", { name: "Open folder" }).click();
    await expect(projects(page).locator("tbody tr")).toHaveCount(2);
    // The page asks what its window is; the start window, once it listens for news, asks
    // again, and reads the list.
    expect(await asked(page)).toEqual([
      { command: "this_window", args: {} },
      { command: "this_window", args: {} },
      { command: "recent_projects", args: {} },
      { command: "open_folder", args: {} },
      { command: "recent_projects", args: {} },
    ]);
    // What the core refused it said itself, in a sheet of the system's: the page adds nothing.
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("a project is opened by its name from the keyboard, and by a press anywhere on its row", async ({
    page,
  }) => {
    await standIn(page, {
      window: START,
      recents: [WAGES, PRICES],
      openings: {
        [WAGES.folder]: { outcome: "refused", label: null, said: null },
        [PRICES.folder]: { outcome: "refused", label: null, said: null },
      },
    });
    await page.goto("/");

    const name = page.getByRole("button", { name: "Wages panel" });
    await name.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => commands(page)).toContain("open_project");

    await projects(page).locator("tbody tr").nth(1).locator("td").nth(2).click();
    await expect
      .poll(async () => (await asked(page)).filter((one) => one.command === "open_project"))
      .toEqual([
        { command: "open_project", args: { folder: WAGES.folder } },
        { command: "open_project", args: { folder: PRICES.folder } },
      ]);

    // A press on the name itself opens the project once, not once for the name and once for
    // the row.
    await page.getByRole("button", { name: "Prices" }).click();
    await expect
      .poll(async () => (await asked(page)).filter((one) => one.command === "open_project").length)
      .toBe(3);
  });

  test("reads the list again when the window is come back to", async ({ page }) => {
    await standIn(page, { window: START, recents: [WAGES] });
    await page.goto("/");
    await expect(projects(page).locator("tbody tr")).toHaveCount(1);
    await rescript(page, {
      recents: [{ ...WAGES, manifest: null, missing: "No longer a folder" }],
    });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(projects(page).locator("tbody tr").first()).toContainText("No longer a folder");
  });

  test("counts at its foot the projects open, and again when the app says a window has closed", async ({
    page,
  }) => {
    // Shown beside two projects' windows (File, Start window).
    await standIn(page, { window: { ...START, open: "2 projects open" }, recents: [WAGES] });
    await page.goto("/");
    const foot = page.getByRole("contentinfo", { name: "Status" }).locator("span:not(:empty)");
    await expect(foot).toHaveText(["2 projects open", ...RUNNING]);

    // One of them is closed: the core says there is news, and the window asks.
    await rescript(page, { window: { ...START, open: "1 project open" } });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect(foot).toHaveText(["1 project open", ...RUNNING]);

    // The other is closed while this window lies behind; it asks when it is come back to.
    await rescript(page, { window: START });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(foot).toHaveText(["No project open", ...RUNNING]);
  });

  test("is not left with an older answer when a newer one was asked for meanwhile", async ({
    page,
  }) => {
    // The start window comes back while the last project's window is still closing: it is
    // told that one project is open, and that answer is slow. The news that the project has
    // gone comes before the answer does.
    await standIn(page, {
      window: { ...START, open: "1 project open" },
      late: [0, 600],
      recents: [WAGES],
    });
    await page.goto("/");
    const windowAsked = async (): Promise<number> =>
      (await commands(page)).filter((command) => command === "this_window").length;
    await expect.poll(windowAsked).toBe(2);
    await rescript(page, { window: START });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));

    // Every answer has come: the foot says what the last one asked for said.
    await expect.poll(windowAsked).toBe(3);
    await expect.poll(() => answered(page)).toBe(3);
    const foot = page.getByRole("contentinfo", { name: "Status" }).locator("span:not(:empty)");
    await expect(foot).toHaveText(["No project open", ...RUNNING]);
  });

  test("says so where the list cannot be read", async ({ page }) => {
    await standIn(page, {
      window: START,
      fails: ["recent_projects"],
    });
    await page.goto("/");
    await expect(page.getByRole("alert")).toHaveText(
      "The list of projects could not be read: the core could not answer recent_projects",
    );
  });

  test("tells the app what it drew, when the app checks itself", async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await standIn(page, { window: { ...START, checking: true }, recents: [WAGES] });
    await page.goto("/");
    await expect.poll(() => commands(page)).toContain("check_drawn");
    const told = (await asked(page)).find((one) => one.command === "check_drawn");
    expect(told?.args["drawn"]).toMatchObject({
      title: "Zemp Desktop",
      heading: "Your projects",
      buttons: ["New project", "Open folder", "Open a zip", "Wages panel"],
      making: null,
      columns: ["Project", "Folder", "Engine", "Opened"],
      rows: [["Wages panel", "~/Documents/Zeff/wages-panel", "Zeff 0.11.0", "today, 10:42"]],
      code: [],
      editor: null,
      status: ["No project open", ...RUNNING],
      refused: [],
    });
    const fonts = (told?.args["drawn"] as { fonts: string[] }).fonts;
    expect(fonts).toContain("Atkinson Hyperlegible Next");
    expect(fonts).toContain("JetBrains Mono");
  });

  test("says so where the app does not answer what the window is", async ({ page }) => {
    await standIn(page, { window: START, fails: ["this_window"] });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "This window could not reach Zemp Desktop",
    );
    await expect(page.getByRole("alert")).toContainText(
      "the app did not answer: the core could not answer this_window.",
    );
  });
});
