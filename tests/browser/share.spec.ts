// Share (release 0.1, step 7b; `docs/design/window.md`, "Share, View and Help"): **Export
// project** and **Open a zip**, in the menu bar of a project's window. The page is the built
// one, in WebKit and in Chromium. In front of it stands the stand-in for the app's core,
// which keeps the zip the page gives to be saved; behind that, the bridge of the tests holds
// a real project in a temporary folder, so the zip is written from a folder of the disk and
// is held here to that folder, byte for byte, by Zemp Lite's own reader.
import type { Page } from "@playwright/test";
import { readZip } from "../../lite/src/project/zip";
import { asked, colour, commands, exported, rescript, ZEFF } from "./core";
import { expect, open, test, TRAINING } from "./project";

const SCRIPT = "scripts/main.zeff";
const PLACE = "~/Downloads/Wages panel.zip";
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const word = (page: Page, name: string) => bar(page).locator(`[data-menu="${name}"]`);
const item = (page: Page, id: string) => bar(page).locator(`[role="menu"] [data-item="${id}"]`);
const notes = (page: Page) => page.locator(".notes .said p");
/** The window, opened and with its engine there. */
async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(
    page.getByRole("contentinfo", { name: "Status" }).locator("[data-engine]"),
  ).toHaveText(ZEFF);
}
/** Share, and an item of it, pressed. */
async function share(page: Page, id: string): Promise<void> {
  await word(page, "Share").click();
  await item(page, id).click();
}
/**
 * An export that was asked for is over: the item can be chosen again, which the window allows
 * only once the answer has come and whatever it says has been said.
 */
async function exportOver(page: Page): Promise<void> {
  await word(page, "Share").click();
  await expect(item(page, "export-project")).toHaveAttribute("aria-disabled", "false");
  await page.keyboard.press("Escape");
}
/** What a zip holds: each file's path with its bytes as text, and the folders that hold nothing. */
async function heldBy(zip: Uint8Array) {
  const held = await readZip(zip, { whole: 10_000_000, entries: 1000 });
  return {
    files: Object.fromEntries(
      held.files
        .map((file): [string, string] => [file.path, Buffer.from(file.bytes).toString("latin1")])
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
    folders: [...held.folders].sort(),
  };
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`Share, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is in every place, after a thin line, with its two items", async ({ page, project }) => {
      const faults: string[] = [];
      page.on("pageerror", (error) => faults.push(error.message));
      await opened(page, await project({ [SCRIPT]: TRAINING }));
      // In Code it follows Script and the line, in Output Results and the line, in Paper
      // its own menu, and in Data the menus of the boxes that are built (Describe, from
      // step 14c).
      await expect(bar(page).locator("[data-menu]")).toHaveText([
        "Script",
        "Share",
        "View",
        "Help",
      ]);
      await expect(bar(page).locator(".line")).toHaveCount(1);
      await expect(bar(page).locator(".line")).toHaveCSS(
        "border-left-color",
        colour("line", theme),
      );
      for (const name of ["data", "output", "paper"]) {
        await places(page).locator(`[data-place="${name}"]`).click();
        const own = { data: ["Describe"], output: ["Results"], paper: ["Paper"] }[name] ?? [];
        await expect(bar(page).locator("[data-menu]")).toHaveText([
          ...own,
          "Share",
          "View",
          "Help",
        ]);
        await expect(bar(page).locator(".line")).toHaveCount(own.length);
      }
      await word(page, "Share").click();
      const menu = bar(page).getByRole("menu", { name: "Share" });
      await expect(menu.getByRole("menuitem")).toHaveText(["Export project", "Open a zip"]);
      await expect(menu).toHaveCSS("background-color", colour("window", theme));
      await expect(item(page, "export-project")).toHaveCSS("color", colour("ink", theme));
      await expect(item(page, "export-project")).toHaveAttribute(
        "title",
        "Saves the whole project as one zip, where you choose.",
      );
      await expect(item(page, "open-zip")).toHaveAttribute(
        "title",
        "Shows the start window, to choose a zip there.",
      );
      await expect(menu.locator('[aria-disabled="true"]')).toHaveCount(0);
      expect(faults).toEqual([]);
    });
  });
}

test.describe("Export project", () => {
  test("writes the project as a zip that holds its folder to the byte, and says where it was saved", async ({
    page,
    project,
  }) => {
    // Every byte there is, in a file of the project: none is changed on its way into the zip.
    const every = Uint8Array.from({ length: 256 }, (_, byte) => byte);
    const disk = await project(
      {
        [SCRIPT]: TRAINING,
        "data/staff.csv": "age\n31\n",
        "data/every byte é.bin": every,
        "notes.md": "# Notes\n",
        ".gitignore": ".zeff/\n",
        // What the list of files leaves out is left out of the zip.
        ".DS_Store": "finder",
        "data/.DS_Store": "finder",
        "data/._staff.csv": "companion",
        ".git/HEAD": "ref: refs/heads/main\n",
      },
      ["output"],
    );
    await opened(page, disk);
    await rescript(page, { exportPlace: PLACE });
    await share(page, "export-project");

    await expect(notes(page)).toHaveText([
      /^Exported as `~\/Downloads\/Wages panel\.zip` \([\d.]+ k?B\)\.$/,
    ]);
    const zips = await exported(page);
    expect(zips.map((zip) => zip.name)).toEqual(["Wages panel.zip"]);
    const zip = zips[0]?.bytes ?? new Uint8Array();
    const text = (inside: string): string => disk.bytes(inside)?.toString("latin1") ?? "";
    expect(await heldBy(zip)).toEqual({
      files: {
        "Wages panel/.gitignore": text(".gitignore"),
        "Wages panel/data/every byte é.bin": Buffer.from(every).toString("latin1"),
        "Wages panel/data/staff.csv": text("data/staff.csv"),
        "Wages panel/notes.md": text("notes.md"),
        "Wages panel/scripts/main.zeff": text(SCRIPT),
        "Wages panel/zeff.toml": text("zeff.toml"),
      },
      folders: ["Wages panel/output"],
    });
    // The size the window says is the zip's own.
    const said = (await asked(page)).find((one) => one.command === "export_project");
    expect(said?.args).toEqual({ name: "Wages panel.zip", bytes: zip.length });
    // Nothing of the project was written or removed for it.
    expect(
      (await commands(page)).filter((one) => /^files_(write|make|remove|keep)$/.test(one)),
    ).toEqual([]);
  });

  test("holds what was typed a moment before, which is on the disk first", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "print(1)\n" });
    await opened(page, disk);
    await rescript(page, { exportPlace: PLACE });
    await page.locator(".cm-content").click();
    await page.keyboard.press("Meta+ArrowDown");
    await page.keyboard.type("print(2)");
    await share(page, "export-project");
    await expect(notes(page)).toHaveCount(1);
    const zip = (await exported(page))[0]?.bytes ?? new Uint8Array();
    expect((await heldBy(zip)).files["Wages panel/scripts/main.zeff"]).toBe("print(1)\nprint(2)");
    expect(disk.text(SCRIPT)).toBe("print(1)\nprint(2)");
  });

  test("says nothing where the reader gives the choice up, and why where the zip is not saved", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: TRAINING }));
    // The choice given up: nothing is said, and the item can be chosen again.
    await share(page, "export-project");
    await expect.poll(() => commands(page)).toContain("export_project");
    await exportOver(page);
    await expect(notes(page)).toHaveCount(0);
    expect(await exported(page)).toEqual([]);

    // A disk that refuses: the core's own sentence, in the window, to be closed.
    const refused =
      "The project was not exported: `/Volumes/Share/Wages panel.zip` could not be written (Read-only file system (os error 30)). Nothing was saved, and what was there before is as it was.";
    await rescript(page, { exportRefused: { code: "system", said: refused } });
    await share(page, "export-project");
    await expect(notes(page)).toHaveText([refused]);
    // Said once, however often it happens. The second answer is waited for: one that came
    // after the notes were closed would rightly be said anew.
    await exportOver(page);
    await share(page, "export-project");
    await exportOver(page);
    await expect(notes(page)).toHaveText([refused]);
    await page.locator(".notes").getByRole("button", { name: "Close" }).click();
    await expect(notes(page)).toHaveCount(0);

    // Saved twice in the same place: said once.
    await rescript(page, { exportRefused: undefined, exportPlace: PLACE });
    await share(page, "export-project");
    await expect(notes(page)).toHaveCount(1);
    await share(page, "export-project");
    await expect.poll(async () => (await exported(page)).length).toBe(2);
    await exportOver(page);
    await expect(notes(page)).toHaveCount(1);
  });
});

test.describe("Open a zip, in Share", () => {
  test("asks the core for the start window, and changes nothing in this one", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: TRAINING }));
    await share(page, "open-zip");
    await expect.poll(() => commands(page)).toContain("ask_for_zip");
    expect((await asked(page)).filter((one) => one.command === "ask_for_zip")).toEqual([
      { command: "ask_for_zip", args: {} },
    ]);
    await expect(bar(page).getByRole("menu")).toHaveCount(0);
    await expect(notes(page)).toHaveCount(0);
    await expect(page.locator(".cm-line")).toHaveText(TRAINING.split("\n"));
  });
});
