// What is typed in a project's window, and how it is saved (release 0.1, step 4b). The page is
// the built one, in WebKit and in Chromium. In front of it stands the stand-in for the app's
// core (`core.ts`); behind that, the bridge of the tests holds a real project in a temporary
// folder and keeps and writes what is typed with the core's own code: so a file a test reads
// from the disk here was written as the app writes one.
import type { Page } from "@playwright/test";
import { asked, colour, filesAnswered, mostKeeping } from "./core";
import { expect, open, test, TRAINING } from "./project";

const SCRIPT = "scripts/main.zeff";
const READ_ONLY = "Read only: this file is shown to be read, and is not changed here.";
const STAYS =
  "What was typed stays in this window, and is tried again when more is typed and when the window is come back to.";

/** How the bar of the file shown says the file stands. */
const standing = (page: Page) =>
  page.getByRole("region", { name: "The file" }).locator("[data-saved]");

/** A row of the list of files, by its path. */
const row = (page: Page, path: string) =>
  page.getByRole("navigation", { name: "Files" }).locator(`[data-path="${path}"]`);

/** Type at the end of the file shown, as a reader does. */
async function typeAtEnd(page: Page, text: string, delay = 0): Promise<void> {
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.type(text, { delay });
}

/** The window is come back to, as when the reader returns to it from another program. */
const comeBack = (page: Page): Promise<void> =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
  });

/** The commands on files the page has asked for, each with its path. */
const filesAsked = async (page: Page): Promise<string[]> =>
  (await asked(page))
    .filter((one) => one.command.startsWith("files_"))
    .map((one) => `${one.command} ${String(one.args["path"] ?? "")}`.trim());

for (const theme of ["light", "dark"] as const) {
  test.describe(`a script edited in a project's window, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is coloured as it is typed, and saved in the project's folder", async ({
      page,
      project,
    }) => {
      const faults: string[] = [];
      page.on("pageerror", (error) => faults.push(error.message));
      const disk = await project({ [SCRIPT]: TRAINING });
      // The core is a little slow to say that the file is on the disk, so that the moment in
      // which it is on its way can be seen.
      await open(page, disk, {}, { slow: { [`files_kept ${SCRIPT}`]: 600 } });
      await expect(standing(page)).toHaveText("saved");
      await expect(standing(page)).toHaveCSS("color", colour("ok", theme));

      await typeAtEnd(page, "let wage = 12");
      await expect(standing(page)).toHaveText("saving");
      await expect(standing(page)).toHaveCSS("color", colour("ink-2", theme));
      // What was typed is code like the rest, in Lite's colours.
      const typed = page.locator(".cm-line").last();
      await expect(typed).toHaveText("let wage = 12");
      await expect(typed.locator("span").filter({ hasText: /^let$/ })).toHaveCSS(
        "color",
        colour("code-keyword", theme),
      );
      await expect(typed.locator("span").filter({ hasText: /^12$/ })).toHaveCSS(
        "color",
        colour("code-number", theme),
      );

      await expect(standing(page)).toHaveText("saved");
      expect(disk.text(SCRIPT)).toBe(`${TRAINING}let wage = 12`);
      // Nothing is left beside the file of the way it was written.
      expect(disk.all().filter((one) => one.startsWith("scripts/"))).toEqual([SCRIPT]);
      await expect(page.getByRole("alert")).toHaveCount(0);
      expect(faults).toEqual([]);
    });
  });
}

test.describe("what is typed in a project's window", () => {
  test("is saved in the project file and in a note; a file that is only read is not typed in", async ({
    page,
    project,
  }) => {
    const disk = await project({
      [SCRIPT]: TRAINING,
      "notes.md": "# Notes\n",
      "staff.csv": "age,wage\n31,12\n",
    });
    await open(page, disk);
    const toml = disk.text("zeff.toml") ?? "";

    await row(page, "notes.md").click();
    await expect(page.getByRole("textbox", { name: "notes.md" })).toBeVisible();
    await expect(standing(page)).toHaveText("saved");
    await typeAtEnd(page, "Ask about the 2019 wave.");
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text("notes.md")).toBe("# Notes\nAsk about the 2019 wave.");

    await row(page, "zeff.toml").click();
    await expect(page.getByRole("textbox", { name: "zeff.toml" })).toBeVisible();
    await typeAtEnd(page, "# checked");
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text("zeff.toml")).toBe(`${toml}# checked`);

    await row(page, "staff.csv").click();
    const file = page.getByRole("region", { name: "The file" });
    await expect(file).toContainText(READ_ONLY);
    await expect(standing(page)).toHaveCount(0);
    await typeAtEnd(page, "40,15");
    await expect(page.locator(".cm-content")).not.toContainText("40,15");
    expect(disk.text("staff.csv")).toBe("age,wage\n31,12\n");

    // The core was given what was typed in the two files that are edited, and nothing of the third.
    const kept = (await filesAsked(page)).filter((one) => one.startsWith("files_keep"));
    expect([...new Set(kept)]).toEqual(["files_keep notes.md", "files_keep zeff.toml"]);
  });

  test("says why a file was not written, keeps what was typed, and saves it once it can", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "let a = 1\n" });
    disk.readOnly(SCRIPT);
    await open(page, disk);
    await typeAtEnd(page, "let b = 2");
    await expect(standing(page)).toHaveText("not saved");
    await expect(standing(page)).toHaveCSS("color", colour("warning", "light"));
    await expect(page.getByRole("alert")).toHaveText(
      `\`${SCRIPT}\` is marked read only on this computer, so it was not changed. Get Info in the Finder shows who may write it. ${STAYS}`,
    );
    // Nothing was written, and nothing typed has gone.
    expect(disk.text(SCRIPT)).toBe("let a = 1\n");
    await expect(page.locator(".cm-line")).toHaveText(["let a = 1", "let b = 2"]);

    // More is typed: it is tried again, and refused again, with the text as it now is kept.
    await page.keyboard.type("3");
    await expect(standing(page)).toHaveText("saving");
    await expect(standing(page)).toHaveText("not saved");
    expect(disk.text(SCRIPT)).toBe("let a = 1\n");

    // Shown again from the list, the file is as it was typed, not as the disk has it.
    await row(page, "zeff.toml").click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await row(page, SCRIPT).click();
    await expect(page.locator(".cm-line")).toHaveText(["let a = 1", "let b = 23"]);
    await expect(standing(page)).toHaveText("not saved");

    // The reader mends it in the Finder and comes back to the window: it is saved.
    disk.readOnly(SCRIPT, false);
    await comeBack(page);
    await expect(standing(page)).toHaveText("saved");
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe("let a = 1\nlet b = 23");
    await expect(page.locator(".cm-line")).toHaveText(["let a = 1", "let b = 23"]);
  });

  test("saves what was typed in a file while another is shown, and shows it as typed on return", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "let a = 1\n", "notes.md": "# Notes\n" });
    await open(page, disk, {}, { slow: { [`files_kept ${SCRIPT}`]: 900 } });
    await typeAtEnd(page, "let b = 2");
    await expect(standing(page)).toHaveText("saving");

    // Another file is chosen at once. It is as the disk has it, and nothing is typed in it.
    await row(page, "notes.md").click();
    await expect(page.locator(".cm-line").first()).toHaveText("# Notes");
    await expect(standing(page)).toHaveText("saved");

    // Back at the script while it is still on its way: it is shown as it was typed.
    await row(page, SCRIPT).click();
    await expect(page.locator(".cm-line")).toHaveText(["let a = 1", "let b = 2"]);
    await expect(standing(page)).toHaveText("saving");
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe("let a = 1\nlet b = 2");
    expect(disk.text("notes.md")).toBe("# Notes\n");
  });

  test("gives the core one text of a file at a time, and the file ends as it was typed", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "" });
    // The core is slow to take each text: more is typed while one is on its way.
    await open(page, disk, {}, { slow: { [`files_keep ${SCRIPT}`]: 120 } });
    await expect(standing(page)).toHaveText("saved");
    const line = "// one text of a file at a time";
    await typeAtEnd(page, line, 25);
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe(line);
    // Many keys, fewer messages, and never two of the file on their way at once.
    const keeps = (await filesAsked(page)).filter((one) => one === `files_keep ${SCRIPT}`);
    expect(keeps.length).toBeGreaterThan(1);
    expect(keeps.length).toBeLessThan(line.length);
    expect(await mostKeeping(page)).toBe(1);
  });

  test("does not take back what is being typed when the window is come back to", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "let a = 1\n" });
    // The disk is slow to be read: the file as it was is answered after more is typed.
    await open(page, disk, {}, { slow: { [`files_read ${SCRIPT}`]: 500 } });
    await expect(page.locator(".cm-line").first()).toHaveText("let a = 1");
    const before = (await filesAnswered(page)).filter(
      (one) => one === `files_read ${SCRIPT}`,
    ).length;
    await comeBack(page);
    await typeAtEnd(page, "let b = 2");
    // The answer about the file as it was has come, and is not shown over what was typed.
    await expect
      .poll(
        async () =>
          (await filesAnswered(page)).filter((one) => one === `files_read ${SCRIPT}`).length,
      )
      .toBeGreaterThan(before);
    await expect(page.locator(".cm-line")).toHaveText(["let a = 1", "let b = 2"]);
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe("let a = 1\nlet b = 2");
    await expect(page.locator(".cm-line")).toHaveText(["let a = 1", "let b = 2"]);
  });

  test("gives the core what it holds when the window is about to close, and then says so", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "let a = 1\n" });
    // The core is slow to take the text: the window is asked to close while it is on its way.
    await open(page, disk, {}, { slow: { [`files_keep ${SCRIPT}`]: 400 } });
    await typeAtEnd(page, "let b = 2");
    await page.evaluate(() => {
      window.dispatchEvent(new Event("zemp-desktop:leaving"));
    });
    await expect.poll(async () => (await filesAnswered(page)).includes("leaving_given")).toBe(true);
    // Everything typed had reached the core before the window said so.
    const answered = await filesAnswered(page);
    const kept = (await filesAsked(page)).filter((one) => one === `files_keep ${SCRIPT}`);
    const given = answered.indexOf("leaving_given");
    expect(answered.slice(0, given).filter((one) => one === `files_keep ${SCRIPT}`)).toHaveLength(
      kept.length,
    );
    expect(kept.length).toBeGreaterThan(0);
    // A window that was not asked to close says nothing of the kind.
    await expect(standing(page)).toHaveText("saved");
    expect((await filesAnswered(page)).filter((one) => one === "leaving_given")).toHaveLength(1);
    expect(disk.text(SCRIPT)).toBe("let a = 1\nlet b = 2");
  });

  test("writes a file from a Windows computer back as that computer wrote it", async ({
    page,
    project,
  }) => {
    const marked = Uint8Array.from([0xef, 0xbb, 0xbf, ...Buffer.from("one\r\ntwo\r\n")]);
    const disk = await project({ [SCRIPT]: "let a = 1\n", "notes.txt": marked });
    await open(page, disk);
    await row(page, "notes.txt").click();
    await expect(page.locator(".cm-line")).toHaveText(["one", "two", ""]);
    await typeAtEnd(page, "three");
    await page.keyboard.press("Enter");
    await expect(standing(page)).toHaveText("saved");
    expect([...(disk.bytes("notes.txt") ?? [])]).toEqual([
      0xef,
      0xbb,
      0xbf,
      ...Buffer.from("one\r\ntwo\r\nthree\r\n"),
    ]);
  });
});
