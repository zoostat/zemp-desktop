// A project's files changed by another program while its window is open (release 0.1, step
// 4d). The page is the built one, in WebKit and in Chromium. Behind the stand-in for the app's
// core, the bridge of the tests holds a real project in a temporary folder, and keeps and
// writes what is typed with the core's own code. A test changes the folder as another program
// would: on the disk itself, with no word to the page or to the bridge.
import type { Page } from "@playwright/test";
import type { OnDisk } from "../bridge";
import { asked, colour, filesAnswered } from "./core";
import { expect, listed, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const AS_READ = "let a = 1\nlet b = 2\n";

/** What the core says where another program changed a file, and where it took one away. */
const changed = (path: string): string =>
  `\`${path}\` has been changed by another program since this window last read or saved it. What was typed here was not written over that change.`;
const removed = (path: string): string =>
  `\`${path}\` has been removed, moved or renamed by another program since this window last read or saved it. What was typed here was not written in its place.`;

const KEEP = "Keep what was typed";
const SHOW = "Show the changed file";
const LEAVE = "Leave it removed";

/** How long a window is given to look at its folder of its own accord: it looks every three seconds. */
const A_LOOK = { timeout: 10_000 };

/** How the bar of the file shown says the file stands. */
const standing = (page: Page) =>
  page.getByRole("region", { name: "The file" }).locator("[data-saved]");

/** The lines the editor shows. */
const lines = (page: Page) => page.locator(".cm-line");

/** One of the answers the reader is given. */
const answer = (page: Page, name: string) =>
  page.getByRole("region", { name: "The file" }).getByRole("button", { name });

/** A row of the list of files, by its path. */
const row = (page: Page, path: string) =>
  page.getByRole("navigation", { name: "Files" }).locator(`[data-path="${path}"]`);

/** Type at the end of the file shown, as a reader does. */
async function typeAtEnd(page: Page, text: string): Promise<void> {
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.type(text);
}

/** The window is come back to, as when the reader returns to it from another program. */
const comeBack = (page: Page): Promise<void> =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
  });

/**
 * The window can be seen no longer, as when it lies behind others or is put away in the Dock:
 * it does not look at its folder of its own accord. A look that was under way is let end.
 */
async function putAway(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(250);
}

/** The window can be seen again. */
const broughtBack = (page: Page): Promise<void> =>
  page.evaluate(() => {
    Reflect.deleteProperty(document, "visibilityState");
    document.dispatchEvent(new Event("visibilitychange"));
  });

/**
 * Begin to note how the file shown stands, at every change of what the window draws: whether
 * the reader is being asked, and what the bar says. `stoodAs` then gives each standing that
 * was seen, once: a question that fell and came back is told from one that stood.
 */
const noteStanding = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const seen = new Set<string>();
    const note = (): void => {
      const asked = document.querySelector('[role="alert"]') !== null;
      const says = document.querySelector("[data-saved]")?.textContent?.trim() ?? "";
      seen.add(`${asked ? "asked" : "not asked"}, ${says}`);
    };
    note();
    new MutationObserver(note).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    (window as unknown as { __stood: Set<string> }).__stood = seen;
  });

/** Each standing of the file shown that was seen since `noteStanding`. */
const stoodAs = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...(window as unknown as { __stood: Set<string> }).__stood]);

/** Whether the core holds nothing of a file that waits to be written or was refused. */
const heldByTheCore = async (disk: OnDisk, path: string): Promise<unknown> => {
  const answer = (await disk.bridge.ask("files_kept", path)) as Record<string, unknown>;
  return "ok" in answer ? "nothing" : answer;
};

/** How many times the page has asked to read a file. */
const reads = async (page: Page, path: string): Promise<number> =>
  (await asked(page)).filter((one) => one.command === "files_read" && one.args["path"] === path)
    .length;

/**
 * A project whose script another program changes while a line typed in it waits: the window
 * has not seen the change when the line is typed. `theirs` is what the other program leaves;
 * `null`, that it takes the file away.
 */
async function met(page: Page, disk: OnDisk, theirs: string | null): Promise<void> {
  await open(page, disk);
  await expect(standing(page)).toHaveText("saved");
  await putAway(page);
  if (theirs === null) disk.remove(SCRIPT);
  else disk.put(SCRIPT, theirs);
  await typeAtEnd(page, "let c = 3");
  await expect(standing(page)).toHaveText("not saved");
}

test.describe("a file that another program changes while its window is open", () => {
  test("is shown anew when the window is come back to, and nothing is written", async ({
    page,
    project,
  }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    const disk = await project({ [SCRIPT]: AS_READ });
    await open(page, disk);
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", ""]);
    await putAway(page);

    const theirs = "let a = 1\nlet b = 20\n// from elsewhere\n";
    disk.put(SCRIPT, theirs);
    await comeBack(page);
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 20", "// from elsewhere", ""]);
    await expect(standing(page)).toHaveText("saved");
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(theirs);
    // The page gave the core nothing to keep: nothing was typed.
    expect((await asked(page)).filter((one) => one.command === "files_keep")).toEqual([]);
    expect(faults).toEqual([]);
  });

  test("is shown anew within a few seconds while the window can be seen, with nothing asked of it", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ, "notes.md": "# Notes\n" });
    await open(page, disk);
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", ""]);

    // The file shown is changed; another is added, and one is taken away.
    disk.put(SCRIPT, `${AS_READ}// from elsewhere\n`);
    disk.put("output/table.tex", "\\begin{tabular}\n");
    disk.remove("notes.md");
    await expect(lines(page)).toHaveText(
      ["let a = 1", "let b = 2", "// from elsewhere", ""],
      A_LOOK,
    );
    await expect
      .poll(() => listed(page), A_LOOK)
      .toEqual(["output", "scripts", SCRIPT, "zeff.toml"]);
    await expect(standing(page)).toHaveText("saved");

    // The file shown is taken away: the window says so, and writes nothing in its place.
    disk.remove(SCRIPT);
    await expect(page.getByRole("region", { name: "The file" })).toContainText(
      `\`${SCRIPT}\` is no longer in the project's folder.`,
      A_LOOK,
    );
    expect(disk.text(SCRIPT)).toBeNull();
    // And put back: it is shown again.
    disk.put(SCRIPT, "let back = 1\n");
    await expect(lines(page)).toHaveText(["let back = 1", ""], A_LOOK);
  });

  test("is not looked at by a window that cannot be seen, and is shown at once when it can be again", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    await open(page, disk);
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", ""]);
    // While it can be seen, the window looks every few seconds.
    const first = await reads(page, SCRIPT);
    await expect.poll(() => reads(page, SCRIPT), A_LOOK).toBeGreaterThan(first);

    await putAway(page);
    const before = await reads(page, SCRIPT);
    disk.put(SCRIPT, `${AS_READ}// from elsewhere\n`);
    // Longer than the window waits between two looks: it has not looked.
    await page.waitForTimeout(4000);
    expect(await reads(page, SCRIPT)).toBe(before);
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", ""]);

    await broughtBack(page);
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "// from elsewhere", ""], {
      timeout: 1500,
    });
  });

  test("leaves the reader where they were, and what is typed next is saved with the change", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    await open(page, disk);
    // The reader is at the end of the first line.
    await lines(page).first().click();
    await page.keyboard.press("End");
    await putAway(page);

    // Another program adds lines above where the reader is.
    const theirs = `// above\n// and above\n${AS_READ}`;
    disk.put(SCRIPT, theirs);
    await comeBack(page);
    await expect(lines(page)).toHaveText([
      "// above",
      "// and above",
      "let a = 1",
      "let b = 2",
      "",
    ]);
    await expect(page.locator(".cm-content")).toBeFocused();

    // What is typed now goes where the reader was, and is saved over what the window has
    // just read: the other program's lines are kept, and nothing is asked.
    await page.keyboard.type("0");
    await expect(lines(page)).toHaveText([
      "// above",
      "// and above",
      "let a = 10",
      "let b = 2",
      "",
    ]);
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe("// above\n// and above\nlet a = 10\nlet b = 2\n");
    await expect(page.getByRole("alert")).toHaveCount(0);

    // A line added below leaves the reader where they are as well.
    await putAway(page);
    disk.put(SCRIPT, "// above\n// and above\nlet a = 10\nlet b = 2\n// below\n");
    await comeBack(page);
    await expect(lines(page)).toHaveText([
      "// above",
      "// and above",
      "let a = 10",
      "let b = 2",
      "// below",
      "",
    ]);
    await page.keyboard.type("0");
    await expect(lines(page).nth(2)).toHaveText("let a = 100");
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe("// above\n// and above\nlet a = 100\nlet b = 2\n// below\n");

    // Undo takes back the key, then the other program's line below, each by itself; what
    // the reader takes back is what the file is to hold, and is saved.
    await page.keyboard.press("Meta+z");
    await expect(lines(page).nth(2)).toHaveText("let a = 10");
    await expect(lines(page)).toHaveCount(6);
    await page.keyboard.press("Meta+z");
    await expect(lines(page)).toHaveText([
      "// above",
      "// and above",
      "let a = 10",
      "let b = 2",
      "",
    ]);
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe("// above\n// and above\nlet a = 10\nlet b = 2\n");
  });

  test("is a step of Undo by itself, however soon after it more is typed beside it", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "let a = 1" });
    await open(page, disk);
    await page.locator(".cm-content").click();
    await page.keyboard.press("Meta+ArrowDown");
    await putAway(page);
    // Another program writes on, right where the reader is; and the reader types at once.
    disk.put(SCRIPT, "let a = 1 // theirs");
    await comeBack(page);
    await expect(lines(page)).toHaveText(["let a = 1 // theirs"]);
    await page.keyboard.type("0");
    await expect(lines(page)).toHaveText(["let a = 10 // theirs"]);
    // Undo takes back the key and leaves the other program's words.
    await page.keyboard.press("Meta+z");
    await expect(lines(page)).toHaveText(["let a = 1 // theirs"]);
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe("let a = 1 // theirs");
  });

  test("is not written over where it already holds the very text that was typed", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    await open(page, disk);
    await expect(standing(page)).toHaveText("saved");
    await putAway(page);
    // The other program writes what the reader is about to type.
    disk.put(SCRIPT, `${AS_READ}let c = 3`);
    await typeAtEnd(page, "let c = 3");
    await expect(standing(page)).toHaveText("saved");
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(`${AS_READ}let c = 3`);
  });
});

for (const theme of ["light", "dark"] as const) {
  test.describe(`a file changed by another program while what was typed in it waited, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is not written over, and the reader is asked which to keep", async ({
      page,
      project,
    }) => {
      const faults: string[] = [];
      page.on("pageerror", (error) => faults.push(error.message));
      const disk = await project({ [SCRIPT]: AS_READ });
      const theirs = `${AS_READ}// from elsewhere\n`;
      await met(page, disk, theirs);

      await expect(standing(page)).toHaveCSS("color", colour("warning", theme));
      const said = page.getByRole("alert");
      await expect(said).toHaveText(changed(SCRIPT));
      const file = page.getByRole("region", { name: "The file" });
      await expect(file.getByRole("button")).toHaveText([
        "Run all",
        "Run from cursor",
        "Check",
        KEEP,
        SHOW,
      ]);
      await expect(answer(page, KEEP)).toHaveAttribute(
        "title",
        "Saves what was typed in this window over the file as the other program left it.",
      );
      await expect(answer(page, SHOW)).toHaveAttribute(
        "title",
        "Shows the file as the other program left it. What was typed in this window is not saved, and Undo brings it back.",
      );
      // The two answers are alike: neither is chosen for the reader.
      for (const name of [KEEP, SHOW]) {
        await expect(answer(page, name)).toHaveAttribute("data-kind", "form");
        await expect(answer(page, name)).toBeEnabled();
      }
      // Nothing was written over the other program's change, and nothing typed has gone.
      expect(disk.text(SCRIPT)).toBe(theirs);
      await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "let c = 3"]);

      // More is typed: the question stands the while, and still nothing is written. The
      // text is tried again and refused again, and at no moment between does the question
      // fall or the bar say anything else.
      const keeps = async (): Promise<number> =>
        (await asked(page)).filter((one) => one.command === "files_keep").length;
      const before = await keeps();
      await noteStanding(page);
      await page.locator(".cm-content").click();
      await page.keyboard.press("Meta+ArrowDown");
      await page.keyboard.type("0");
      await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "let c = 30"]);
      await expect.poll(keeps).toBeGreaterThan(before);
      await page.waitForTimeout(700);
      await expect(said).toHaveText(changed(SCRIPT));
      await expect(standing(page)).toHaveText("not saved");
      expect(await stoodAs(page)).toEqual(["asked, not saved"]);
      expect(disk.text(SCRIPT)).toBe(theirs);

      // Another file is shown and the script again: it is as it was typed, and is asked about.
      await row(page, "zeff.toml").click();
      await expect(page.getByRole("alert")).toHaveCount(0);
      await row(page, SCRIPT).click();
      await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "let c = 30"]);
      await expect(said).toHaveText(changed(SCRIPT));
      await expect(file.getByRole("button")).toHaveText([
        "Run all",
        "Run from cursor",
        "Check",
        KEEP,
        SHOW,
      ]);

      // The window can be seen again, and is come back to: the file is tried again, found
      // changed still, and the question stands. What was typed is not read over.
      await broughtBack(page);
      await comeBack(page);
      await page.waitForTimeout(700);
      await expect(said).toHaveText(changed(SCRIPT));
      await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "let c = 30"]);
      expect(disk.text(SCRIPT)).toBe(theirs);
      expect(faults).toEqual([]);
    });
  });
}

test.describe("the reader's answer about a file that another program changed", () => {
  test("keeps what was typed: it is saved over the other program's change", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    await met(page, disk, `${AS_READ}// from elsewhere\n`);
    await answer(page, KEEP).click();
    await expect(standing(page)).toHaveText("saved");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(answer(page, KEEP)).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(`${AS_READ}let c = 3`);
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "let c = 3"]);
    // The reader is back in the text.
    await expect(page.locator(".cm-content")).toBeFocused();

    // The file is the window's to save again: more is typed and saved, with nothing asked.
    await page.keyboard.type("1");
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe(`${AS_READ}let c = 31`);
    // And a later change by another program is shown anew as any is.
    disk.put(SCRIPT, "let later = 1\n");
    await comeBack(page);
    await expect(lines(page)).toHaveText(["let later = 1", ""]);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("shows the changed file: what was typed is not saved, and Undo brings it back", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    const theirs = `// from elsewhere\n${AS_READ}`;
    await met(page, disk, theirs);
    await answer(page, SHOW).click();
    await expect(lines(page)).toHaveText(["// from elsewhere", "let a = 1", "let b = 2", ""]);
    await expect(standing(page)).toHaveText("saved");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(answer(page, SHOW)).toHaveCount(0);
    // The file is as the other program left it, and stays so. The core has given up what
    // was typed: nothing of it waits to be written, or to be asked about when the window
    // closes.
    expect(disk.text(SCRIPT)).toBe(theirs);
    expect(await heldByTheCore(disk, SCRIPT)).toBe("nothing");
    await page.waitForTimeout(700);
    expect(disk.text(SCRIPT)).toBe(theirs);
    expect(disk.all().filter((one) => one.startsWith("scripts/"))).toEqual([SCRIPT]);

    // The reader is back in the text, and Undo brings back what was typed: it is what the
    // file is to hold again, and is saved over the file the reader has now seen.
    await expect(page.locator(".cm-content")).toBeFocused();
    await page.keyboard.press("Meta+z");
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "let c = 3"]);
    await expect(standing(page)).toHaveText("saved");
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(`${AS_READ}let c = 3`);
    // And Redo shows the other program's file once more, which is saved in its turn.
    await page.keyboard.press("Meta+Shift+z");
    await expect(lines(page)).toHaveText(["// from elsewhere", "let a = 1", "let b = 2", ""]);
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe(theirs);
  });

  test("shows the changed file, and what is typed in it then is saved", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    const theirs = `${AS_READ}// from elsewhere\n`;
    await met(page, disk, theirs);
    await answer(page, SHOW).click();
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "// from elsewhere", ""]);
    await typeAtEnd(page, "let d = 4");
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe(`${theirs}let d = 4`);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("is asked for once more where the file changes again before it is written", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    await met(page, disk, `${AS_READ}// from elsewhere\n`);
    // The core is slow to take the text again: the other program writes once more meanwhile.
    await page.evaluate((script) => {
      window.__core.slow = { [`files_keep ${script}`]: 500 };
    }, SCRIPT);
    await answer(page, KEEP).click();
    const again = `${AS_READ}// from elsewhere, again\n`;
    disk.put(SCRIPT, again);
    await expect(page.getByRole("alert")).toHaveText(changed(SCRIPT));
    await expect(standing(page)).toHaveText("not saved");
    expect(disk.text(SCRIPT)).toBe(again);
    // Asked again, the reader keeps what was typed, and this time nothing comes between.
    await page.evaluate(() => {
      window.__core.slow = {};
    });
    await answer(page, KEEP).click();
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe(`${AS_READ}let c = 3`);
  });
});

test.describe("a file that another program takes away while what was typed in it waited", () => {
  test("is not written again unasked; kept, what was typed is written as the file again", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    await met(page, disk, null);
    await expect(page.getByRole("alert")).toHaveText(removed(SCRIPT));
    const file = page.getByRole("region", { name: "The file" });
    await expect(file.getByRole("button")).toHaveText([
      "Run all",
      "Run from cursor",
      "Check",
      KEEP,
      LEAVE,
    ]);
    await expect(answer(page, KEEP)).toHaveAttribute(
      "title",
      "Saves what was typed in this window as the file again.",
    );
    await expect(answer(page, LEAVE)).toHaveAttribute(
      "title",
      "Leaves the file removed. What was typed in this window is not saved.",
    );
    expect(disk.text(SCRIPT)).toBeNull();
    await expect(lines(page)).toHaveText(["let a = 1", "let b = 2", "let c = 3"]);

    await answer(page, KEEP).click();
    await expect(standing(page)).toHaveText("saved");
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(disk.text(SCRIPT)).toBe(`${AS_READ}let c = 3`);
  });

  test("is left removed where the reader says so, and what was typed is given up", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    await met(page, disk, null);
    await answer(page, LEAVE).click();
    const file = page.getByRole("region", { name: "The file" });
    await expect(file).toContainText(`\`${SCRIPT}\` is no longer in the project's folder.`);
    await expect(page.locator(".cm-content")).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(file.getByRole("button")).toHaveCount(0);
    await expect.poll(() => listed(page)).toEqual(["scripts", "zeff.toml"]);
    // The core has given up what was typed, and nothing is written in the file's place,
    // then or when the window is about to close.
    expect(await heldByTheCore(disk, SCRIPT)).toBe("nothing");
    await page.evaluate(() => {
      window.dispatchEvent(new Event("zemp-desktop:leaving"));
    });
    await expect.poll(async () => (await filesAnswered(page)).includes("leaving_given")).toBe(true);
    await page.waitForTimeout(700);
    expect(disk.text(SCRIPT)).toBeNull();
    expect(disk.all()).toEqual([".zeff/open.lock", "scripts/", "zeff.toml"]);
  });
});

test.describe("a window asked to close while its reader is asked about a file", () => {
  test("gives the core what it holds and says so, and nothing is written over the change", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: AS_READ });
    const theirs = `${AS_READ}// from elsewhere\n`;
    await met(page, disk, theirs);
    await page.evaluate(() => {
      window.dispatchEvent(new Event("zemp-desktop:leaving"));
    });
    await expect.poll(async () => (await filesAnswered(page)).includes("leaving_given")).toBe(true);
    await page.waitForTimeout(700);
    // In the app the core tries the file once more, is refused as before, and the window's
    // sheet asks whether to close without saving. Here the file is as the other program
    // left it, the core holds what was typed with the reason it is not written, and the
    // question stands.
    expect(disk.text(SCRIPT)).toBe(theirs);
    expect(await heldByTheCore(disk, SCRIPT)).toMatchObject({
      refused: { code: "changed-outside", said: changed(SCRIPT) },
    });
    await expect(page.getByRole("alert")).toHaveText(changed(SCRIPT));
  });
});
