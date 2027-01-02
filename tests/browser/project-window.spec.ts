// The window of a project (release 0.1, steps 3 and 4a): its name, where it lies, its files,
// and the one chosen in Zemp Lite's editor. What is typed there, and how it is saved, is in
// `editing.spec.ts`. The page is the built one, in WebKit and in Chromium. In front of it stands the stand-in for the app's core (`core.ts`); behind
// that, the bridge of the tests holds a real project in a temporary folder with the core's
// own code, so that what is seen of a folder here is what the app does with one.
import fs from "node:fs";
import { asked, BUDGET, colour, commands, ZEFF, filesAnswered, rescript } from "./core";
import { expect, listed, open, SHOWN, test, TRAINING, windowOf, word } from "./project";

const CLEARED =
  "A lock left by zeff repl, process 4121, since 2026-12-15 17:02, which had ended, was cleared";
const READ_ONLY = "Read only: this file is shown to be read, and is not changed here.";
/** The commands a page has asked for that are not the window's own question. */
const ofFiles = async (page: Parameters<typeof commands>[0]): Promise<string[]> =>
  (await commands(page)).filter((one) => one.startsWith("files_"));

for (const theme of ["light", "dark"] as const) {
  test.describe(`the window of a project, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is drawn: the project, its folder, its files, and its script in Lite's editor", async ({
      page,
      project,
    }) => {
      const faults: string[] = [];
      const loaded: string[] = [];
      page.on("pageerror", (error) => faults.push(error.message));
      page.on("request", (request) => loaded.push(request.url()));
      const disk = await project(
        { "scripts/main.zeff": TRAINING, "data/staff.csv": "age\n31\n", "notes.md": "# Notes\n" },
        ["output"],
      );
      await open(page, disk);

      // The project is named at the right of the places, and says where its folder lies when
      // it is rested on. No sentence of help stands in the window.
      const name = page.getByRole("heading", { level: 1 });
      await expect(name).toHaveText("Wages panel");
      await expect(name).toHaveAttribute("title", SHOWN);
      await expect(page.locator("body")).not.toContainText("Open in this window");

      // The files of the project's folder, folders first; the folder of the script shown is
      // open. The engine's own folder, which holds the lock, is not among them.
      const files = page.getByRole("navigation", { name: "Files" });
      await expect(files.getByRole("heading", { level: 2 })).toHaveText("Files");
      await expect(files.locator("[data-path]")).toHaveText([
        "›data",
        "›output",
        "›scripts",
        "main.zeff",
        "notes.md",
        "zeff.toml",
      ]);
      await expect
        .poll(() => listed(page))
        .toEqual(["data", "output", "scripts", "scripts/main.zeff", "notes.md", "zeff.toml"]);
      await expect(files.getByRole("button", { name: "scripts" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      await expect(files.getByRole("button", { name: "data" })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await expect(files.getByRole("button", { name: "main.zeff" })).toHaveAttribute(
        "aria-current",
        "true",
      );

      // The script a run starts from, in Lite's editor, to be edited. Nothing has been typed:
      // what the window shows is what the disk holds.
      const file = page.getByRole("region", { name: "The file" });
      await expect(file.getByRole("heading", { level: 2 })).toHaveText("scripts/main.zeff");
      await expect(file.locator("[data-saved]")).toHaveText("saved");
      await expect(file).not.toContainText("Read only");
      const editor = page.getByRole("textbox", { name: "scripts/main.zeff" });
      await expect(editor).toBeVisible();
      await expect(editor).toHaveAttribute("contenteditable", "true");
      await expect(page.locator(".cm-line")).toHaveText(TRAINING.split("\n"));

      // Nothing is said until there is something to say.
      await expect(page.getByRole("status")).toBeEmpty();
      const status = page.getByRole("contentinfo", { name: "Status" });
      // The foot is parts, not sentences: Ready, the count of results and, once the window's
      // engine program has said so, the Zeff that runs, which says the memory a run may use
      // when it is rested on.
      await expect(status.locator("span:not(:empty):not(.mono)")).toHaveText([
        "Ready",
        "0 results",
        ZEFF,
      ]);
      await expect(status.locator("[data-engine]")).toHaveAttribute("title", BUDGET);

      // The page asked what it is, listed the project's folder and the script's, and read
      // the script; it asked for nothing else, and loaded nothing but itself.
      expect(await asked(page)).toEqual([
        { command: "this_window", args: {} },
        { command: "files_list", args: { path: "" } },
        { command: "files_list", args: { path: "scripts" } },
        { command: "files_read", args: { path: "scripts/main.zeff" } },
      ]);
      const own = new URL(page.url()).origin;
      expect(
        loaded.filter((url) => !url.startsWith(`${own}/`) && !url.startsWith("data:")),
      ).toEqual([]);
      expect(faults).toEqual([]);
    });

    test("is in Lite's theme and fonts, the file and the files in the letters of code", async ({
      page,
      project,
    }) => {
      await open(page, await project({ "scripts/main.zeff": TRAINING }));
      await expect(page.locator("body")).toHaveCSS("background-color", colour("window", theme));
      await expect(page.locator("body")).toHaveCSS("color", colour("ink", theme));
      await expect(page.locator(".cm-content")).toHaveCSS("font-family", /JetBrains Mono/);
      // The words of the interface are not in the letters of code.
      await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
        "font-family",
        /Atkinson Hyperlegible Next/,
      );
      const row = page.getByRole("navigation", { name: "Files" }).getByRole("button").first();
      await expect(row).toHaveCSS("font-family", /JetBrains Mono/);
      await expect(row).toHaveCSS("color", colour("ink", theme));
    });

    test("colours the script as Lite colours code, each kind of word in its colour", async ({
      page,
      project,
    }) => {
      await open(page, await project({ "scripts/main.zeff": TRAINING }));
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

    test("opens on a project as the command line makes one", async ({ page, made }) => {
      const disk = await made();
      await open(page, disk);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("wages-panel");
      await expect
        .poll(() => listed(page))
        .toEqual(["data", "scripts", "scripts/main.zeff", ".gitignore", "zeff.toml"]);
      await expect(page.locator(".cm-line")).toHaveText([
        "// scripts/main.zeff — the script `zeff run` starts from.",
        '// Put your data in data/ and read it with import("data/yourfile.csv").',
        "",
      ]);
      const comment = page.locator(".cm-line").first().locator("span").first();
      await expect(comment).toHaveCSS("color", colour("code-comment", theme));
      // Nothing was written in it but the lock, in the engine's own folder.
      expect(disk.all()).toEqual([
        ".gitignore",
        ".zeff/open.lock",
        "data/",
        "scripts/main.zeff",
        "zeff.toml",
      ]);
    });
  });
}

test.describe("the window of a project", () => {
  test("shows a file that is only read, and does not change it", async ({ page, project }) => {
    const disk = await project({ "scripts/main.zeff": TRAINING, "staff.csv": "age,wage\n31,12\n" });
    await open(page, disk);
    await page.getByRole("navigation", { name: "Files" }).getByText("staff.csv").click();
    const file = page.getByRole("region", { name: "The file" });
    await expect(file).toContainText(READ_ONLY);
    await expect(file.locator("[data-saved]")).toHaveCount(0);
    const editor = page.getByRole("textbox", { name: "staff.csv" });
    await expect(editor).toHaveAttribute("aria-readonly", "true");
    await editor.click();
    await page.keyboard.type("typed over");
    await page.keyboard.press("Backspace");
    await expect(page.locator(".cm-line").first()).toHaveText("age,wage");
    await expect(page.locator(".cm-content")).not.toContainText("typed over");
    expect(disk.text("staff.csv")).toBe("age,wage\n31,12\n");
    // Nothing was given to the core to be kept.
    expect(await ofFiles(page)).toEqual(["files_list", "files_list", "files_read", "files_read"]);
  });

  test("shows the first script by name where none is called main, as in an example project", async ({
    page,
    project,
  }) => {
    const disk = await project({
      "scripts/2_then.zeff": "let b = 2\n",
      "scripts/1_first.zeff": "let a = 1\n",
    });
    await open(page, disk);
    await expect(page.locator(".cm-line")).toHaveText(["let a = 1", ""]);
    await expect
      .poll(() => listed(page))
      .toEqual(["scripts", "scripts/1_first.zeff", "scripts/2_then.zeff", "zeff.toml"]);
    await expect(
      page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "1_first.zeff" }),
    ).toHaveAttribute("aria-current", "true");
  });

  test("shows the project file where the project has no script", async ({ page, project }) => {
    const disk = await project({ "scripts/notes.txt": "to do\n" });
    await open(page, disk);
    // The folder of scripts is listed to look for a script, and is left closed.
    await expect.poll(() => listed(page)).toEqual(["scripts", "zeff.toml"]);
    const files = page.getByRole("navigation", { name: "Files" });
    await expect(files.getByRole("button", { name: "zeff.toml" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.getByRole("textbox", { name: "zeff.toml" })).toBeVisible();
    await expect(page.locator(".cm-line")).toHaveText([
      "[project]",
      'name = "Wages panel"',
      'zeff = "0.11.0"',
      'edition = "preview"',
      "",
    ]);
    // It is read in Zeff's colours, as Lite's editor shows the plain text it edits.
    await expect(
      page.locator(".cm-line span").filter({ hasText: '"Wages panel"' }).first(),
    ).toHaveCSS("color", colour("code-text", "light"));
  });

  test("opens a folder and closes it, and shows the file that is chosen", async ({
    page,
    project,
  }) => {
    const disk = await project(
      {
        "scripts/main.zeff": TRAINING,
        "data/staff.csv": "age,distance\n31,4.5\n",
        "data/raw/2026/first.csv": "a\n1\n",
      },
      ["output"],
    );
    await open(page, disk);
    const files = page.getByRole("navigation", { name: "Files" });
    const data = files.getByRole("button", { name: "data", exact: true });
    await data.click();
    await expect(data).toHaveAttribute("aria-expanded", "true");
    await expect
      .poll(() => listed(page))
      .toEqual([
        "data",
        "data/raw",
        "data/staff.csv",
        "output",
        "scripts",
        "scripts/main.zeff",
        "zeff.toml",
      ]);

    // A file that is only read is shown plain, as Lite shows one.
    await files.getByRole("button", { name: "staff.csv" }).click();
    const file = page.getByRole("region", { name: "The file" });
    await expect(file.getByRole("heading", { level: 2 })).toHaveText("data/staff.csv");
    await expect(page.getByRole("textbox", { name: "data/staff.csv" })).toBeVisible();
    await expect(page.locator(".cm-line")).toHaveText(["age,distance", "31,4.5", ""]);
    await expect(page.locator(".cm-line span")).toHaveCount(0);
    await expect(files.getByRole("button", { name: "staff.csv" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(files.getByRole("button", { name: "main.zeff" })).not.toHaveAttribute(
      "aria-current",
    );

    // Folders inside folders, each listed when it is opened.
    await files.getByRole("button", { name: "raw" }).click();
    await files.getByRole("button", { name: "2026" }).click();
    await files.getByRole("button", { name: "first.csv" }).click();
    await expect(file.getByRole("heading", { level: 2 })).toHaveText("data/raw/2026/first.csv");
    await expect(page.locator(".cm-line")).toHaveText(["a", "1", ""]);

    // An empty folder opens on nothing, and a folder closed hides what it holds.
    await files.getByRole("button", { name: "output" }).click();
    await expect(files.getByRole("button", { name: "output" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await data.click();
    await expect
      .poll(() => listed(page))
      .toEqual(["data", "output", "scripts", "scripts/main.zeff", "zeff.toml"]);
    // The file shown stays shown.
    await expect(page.locator(".cm-line")).toHaveText(["a", "1", ""]);
    expect(await ofFiles(page)).not.toContain("files_write");
  });

  test("is not left with an older file when a newer one was chosen meanwhile", async ({
    page,
    project,
  }) => {
    const disk = await project({
      "scripts/main.zeff": TRAINING,
      "a-slow.txt": "slow\n",
      "b-quick.txt": "quick\n",
    });
    await open(page, disk, {}, { slow: { "files_read a-slow.txt": 600 } });
    const files = page.getByRole("navigation", { name: "Files" });
    const file = page.getByRole("region", { name: "The file" });
    await expect(page.locator(".cm-line").nth(1)).toHaveText("let staff = dataset(staff)");

    // A file whose answer is slow: its name stands at once, and the text of the file shown
    // before it is not left under that name.
    await files.getByRole("button", { name: "a-slow.txt" }).click();
    await expect(file.getByRole("heading", { level: 2 })).toHaveText("a-slow.txt");
    await expect(page.locator(".cm-content")).toHaveCount(0);
    expect(await filesAnswered(page)).not.toContain("files_read a-slow.txt");

    // Another is chosen before the answer comes, and the answer that then comes is not
    // shown over it.
    await files.getByRole("button", { name: "b-quick.txt" }).click();
    await expect(page.locator(".cm-line")).toHaveText(["quick", ""]);
    await expect.poll(() => filesAnswered(page)).toContain("files_read a-slow.txt");
    await expect(file.getByRole("heading", { level: 2 })).toHaveText("b-quick.txt");
    await expect(page.locator(".cm-line")).toHaveText(["quick", ""]);
    await expect(files.getByRole("button", { name: "b-quick.txt" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("says in a sentence why a file is not shown", async ({ page, project }) => {
    const disk = await project({
      "scripts/main.zeff": TRAINING,
      "figure.png": Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]),
      "large.csv": "a".repeat(2_500_000),
      "notes.txt": "kept\n",
    });
    await open(page, disk);
    const files = page.getByRole("navigation", { name: "Files" });
    const file = page.getByRole("region", { name: "The file" });

    await files.getByRole("button", { name: "figure.png" }).click();
    await expect(file).toContainText(
      "`figure.png` is not text, so there is nothing in it to read here. It is in the project's folder, to be opened from there.",
    );
    await expect(file.getByRole("textbox")).toHaveCount(0);
    await expect(file).not.toContainText("Read only");

    // A file larger than a megabyte is said to be so, and is not read at all.
    const before = (await ofFiles(page)).filter((one) => one === "files_read").length;
    await files.getByRole("button", { name: "large.csv" }).click();
    await expect(file).toContainText(
      "`large.csv` is 2.5 MB, and a file is shown here up to 1.0 MB. It is in the project's folder, to be opened from there.",
    );
    expect((await ofFiles(page)).filter((one) => one === "files_read").length).toBe(before);

    // A file taken away by another program since it was listed.
    disk.remove("notes.txt");
    await files.getByRole("button", { name: "notes.txt" }).click();
    await expect(file).toContainText("`notes.txt` is no longer in the project's folder.");
    // None of these is a fault, so none is said as a warning.
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("says so of a link that leads out of the project's folder, and does not follow it", async ({
    page,
    project,
  }) => {
    const disk = await project({ "scripts/main.zeff": TRAINING, "data/staff.csv": "age\n31\n" });
    const secret = disk.putElsewhere("secret.csv", "not the project's\n");
    disk.link(secret, "data/secret.csv");
    disk.link(disk.elsewhere, "data/shared");
    disk.link("staff.csv", "data/latest.csv");
    await open(page, disk);
    const files = page.getByRole("navigation", { name: "Files" });
    await files.getByRole("button", { name: "data", exact: true }).click();
    // A link out is listed, and a folder it leads to is not a folder to open.
    await expect
      .poll(() => listed(page))
      .toEqual([
        "data",
        "data/latest.csv",
        "data/secret.csv",
        "data/shared",
        "data/staff.csv",
        "scripts",
        "scripts/main.zeff",
        "zeff.toml",
      ]);
    await expect(files.getByRole("button", { name: "shared" })).not.toHaveAttribute(
      "aria-expanded",
    );

    await files.getByRole("button", { name: "secret.csv" }).click();
    await expect(page.getByRole("alert")).toHaveText(
      `\`data/secret.csv\` is a link that leads out of the project's folder, to ${secret}. A project reads and writes only its own folder, so the link is not followed. Copy what is needed into the project.`,
    );
    await expect(page.locator(".cm-content")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("not the project's");

    await files.getByRole("button", { name: "shared" }).click();
    await expect(page.getByRole("alert")).toHaveText(
      `\`data/shared\` is a link that leads out of the project's folder, to ${disk.elsewhere}. A project reads and writes only its own folder, so the link is not followed. Copy what is needed into the project.`,
    );

    // A link that stays inside the project is followed.
    await files.getByRole("button", { name: "latest.csv" }).click();
    await expect(page.locator(".cm-line")).toHaveText(["age", "31", ""]);
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(disk.all(disk.elsewhere)).toEqual(["secret.csv"]);
  });

  test("says why a folder cannot be listed, and leaves it closed", async ({ page, project }) => {
    const disk = await project({ "scripts/main.zeff": TRAINING }, ["private"]);
    fs.chmodSync(disk.at("private"), 0o000);
    try {
      await open(page, disk);
      const files = page.getByRole("navigation", { name: "Files" });
      const closed = files.getByRole("button", { name: "private" });
      await closed.click();
      await expect(files.getByRole("alert")).toHaveText(
        "`private` could not be listed: Permission denied (os error 13).",
      );
      await expect(closed).toHaveAttribute("aria-expanded", "false");
      // The rest of the project is there all the same.
      await expect(page.locator(".cm-line").first()).toHaveText(
        "// Taking up training: who took up a course offered by lot",
      );
    } finally {
      fs.chmodSync(disk.at("private"), 0o755);
    }
  });

  test("keeps the heading of the files in view over a list longer than the window", async ({
    page,
    project,
  }) => {
    const many = Object.fromEntries(
      Array.from({ length: 80 }, (_, at) => [`notes/${String(at + 1).padStart(2, "0")}.md`, ""]),
    );
    await open(page, await project({ "scripts/main.zeff": TRAINING, ...many }));
    const files = page.getByRole("navigation", { name: "Files" });
    await files.getByRole("button", { name: "notes" }).click();
    const last = files.getByRole("button", { name: "80.md" });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    // The list has moved, and its heading has not: it is where the list begins, over the rows.
    const heading = files.getByRole("heading", { name: "Files" });
    await expect(heading).toBeInViewport();
    const [pane, head] = await Promise.all([files.boundingBox(), heading.boundingBox()]);
    expect(head?.y).toBe(pane?.y);
    expect(await files.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
    const covered = await heading.evaluate((h) => {
      const box = h.getBoundingClientRect();
      return document.elementFromPoint(box.left + 4, box.top + box.height / 2) === h;
    });
    expect(covered).toBe(true);
  });

  test("says what it was given to say, once, until it is closed", async ({ page, project }) => {
    await open(page, await project(), { notes: [CLEARED] });
    const said = page.getByRole("status");
    await expect(said.locator("p")).toHaveText([CLEARED]);
    await said.getByRole("button", { name: "Close" }).click();
    await expect(said).toBeEmpty();
  });

  test("asks again when the app says there is news, and when it is come back to", async ({
    page,
    project,
  }) => {
    const disk = await project({ "scripts/main.zeff": TRAINING, "data/staff.csv": "age\n31\n" });
    await open(page, disk, { notes: [CLEARED] });
    const said = page.getByRole("status");
    await expect(said.locator("p")).toHaveText([CLEARED]);
    const files = page.getByRole("navigation", { name: "Files" });
    await files.getByRole("button", { name: "data", exact: true }).click();
    await expect(page.locator(".cm-line").nth(1)).toHaveText("let staff = dataset(staff)");

    // The project was asked for a second time: the app brings this window forward and tells
    // its page to ask. Meanwhile another program has changed the script, added a file and
    // taken one away: the window shows the folder and the file as they stand.
    disk.put("scripts/main.zeff", "// changed by another program\nlet a = 1\n");
    disk.put("data/more.csv", "b\n2\n");
    disk.put("scripts/second.zeff", "let b = 2\n");
    disk.remove("data/staff.csv");
    await rescript(page, { window: windowOf(disk, { notes: ["Already open in this window"] }) });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect(said.locator("p")).toHaveText([CLEARED, "Already open in this window"]);
    await expect(page.locator(".cm-line")).toHaveText([
      "// changed by another program",
      "let a = 1",
      "",
    ]);
    await expect
      .poll(() => listed(page))
      .toEqual([
        "data",
        "data/more.csv",
        "scripts",
        "scripts/main.zeff",
        "scripts/second.zeff",
        "zeff.toml",
      ]);

    // Asked for a third time, it says the same thing once, not twice; and a folder that has
    // gone is gone from the list.
    disk.remove("data");
    await rescript(page, { window: windowOf(disk, { notes: ["Already open in this window"] }) });
    const before = (await commands(page)).filter((one) => one === "this_window").length;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect
      .poll(async () => (await commands(page)).filter((one) => one === "this_window").length)
      .toBe(before + 1);
    await expect(said.locator("p")).toHaveText([CLEARED, "Already open in this window"]);
    await expect
      .poll(() => listed(page))
      .toEqual(["scripts", "scripts/main.zeff", "scripts/second.zeff", "zeff.toml"]);
    // The file shown has not changed, so the editor was left as it was.
    await expect(page.locator(".cm-line").first()).toHaveText("// changed by another program");
  });

  test("says so where the file shown has been taken away by another program", async ({
    page,
    project,
  }) => {
    const disk = await project({ "scripts/main.zeff": TRAINING });
    await open(page, disk);
    await expect(page.locator(".cm-line").first()).toBeVisible();
    disk.remove("scripts/main.zeff");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByRole("region", { name: "The file" })).toContainText(
      "`scripts/main.zeff` is no longer in the project's folder.",
    );
    await expect(page.locator(".cm-content")).toHaveCount(0);
    await expect.poll(() => listed(page)).toEqual(["scripts", "zeff.toml"]);
  });

  test("says so where the project's folder is no longer where it was", async ({
    page,
    project,
  }) => {
    const disk = await project({ "scripts/main.zeff": TRAINING });
    await open(page, disk);
    await expect(page.getByRole("navigation", { name: "Files" })).toBeVisible();
    // The window's engine programs have started on the folder before it goes.
    await expect(page.locator("footer [data-engine]")).toHaveText(/^Zeff \d/);
    disk.moveAway();
    await rescript(page, { window: windowOf(disk, { manifest: null }) });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByRole("alert")).toHaveText(
      "The project's folder is no longer where it was when the project was opened: it may have been moved, renamed or deleted. Close this window, and open the project from where it lies now.",
    );
    // Nothing of the folder that was is left on the screen to be taken for what is there.
    await expect(page.getByRole("navigation", { name: "Files" })).toHaveCount(0);
    await expect(page.locator(".cm-content")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wages panel");
  });

  test("says one thing, of the folder, where the folder was gone before the engine started", async ({
    page,
    project,
  }) => {
    const disk = await project({ "scripts/main.zeff": TRAINING });
    disk.moveAway();
    await open(page, disk, { manifest: null });
    // An engine started on a folder that is gone ends at once. The window does not say that
    // beside its sentence of the folder, which says what to do; the foot says there is none.
    await expect(
      page.getByRole("contentinfo", { name: "Status" }).locator("[data-state]"),
    ).toHaveText("No engine");
    await expect(page.getByRole("alert")).toHaveText(
      "The project's folder is no longer where it was when the project was opened: it may have been moved, renamed or deleted. Close this window, and open the project from where it lies now.",
    );
    await expect(page.locator("[data-engine-said]")).toHaveCount(0);
  });

  test("tells the app what it drew and what came of each action on a file, when the app checks itself", async ({
    page,
    made,
  }) => {
    const disk = await made();
    await open(page, disk, { notes: [CLEARED], checking: true });
    await expect.poll(() => commands(page)).toContain("check_drawn");
    const told = (await asked(page)).find((one) => one.command === "check_drawn");
    const drawn = told?.args["drawn"] as Record<string, unknown>;
    expect(drawn).toMatchObject({
      heading: "wages-panel",
      where: SHOWN,
      place: "code",
      menus: ["Script", "Share", "View", "Help"],
      buttons: ["Close", "Run all", "Run from cursor", "Check", "History"],
      files: {
        listed: ["data", "scripts", "scripts/main.zeff", ".gitignore", "zeff.toml"],
        open: ["scripts"],
        chosen: "scripts/main.zeff",
      },
      code: [
        "// scripts/main.zeff — the script `zeff run` starts from.",
        '// Put your data in data/ and read it with import("data/yourfile.csv").',
        "",
      ],
      marks: [
        {
          text: "// scripts/main.zeff — the script `zeff run` starts from.",
          colour: colour("code-comment", "light"),
          slanted: true,
        },
        {
          text: '// Put your data in data/ and read it with import("data/yourfile.csv").',
          colour: colour("code-comment", "light"),
          slanted: true,
        },
      ],
      editor: { laidOut: true },
      notes: [CLEARED],
      status: ["0 results"],
      refused: [],
      // The six actions, through the page's own door to the core.
      actions: {
        made: "folder",
        bytes: "the same",
        empty: 0,
        absent: "nothing",
        listed: [
          ["empty.txt", 0],
          ["every byte é.bin", 256],
        ],
        outside: "bad-path",
        engines: "engines-own",
        removed: null,
        failed: null,
      },
    });
    expect((drawn["editor"] as { family: string }).family).toContain("JetBrains Mono");
    // What the actions made they took away again.
    expect(disk.all()).toEqual([
      ".gitignore",
      ".zeff/open.lock",
      "data/",
      "scripts/main.zeff",
      "zeff.toml",
    ]);

    // Told that there is news, the window asks, shows it, and says again what it shows.
    disk.put("scripts/main.zeff", "let a = 1\n");
    await rescript(page, {
      window: windowOf(disk, { notes: ["Already open in this window"], checking: true }),
    });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect
      .poll(async () => (await commands(page)).filter((one) => one === "check_drawn").length)
      .toBe(2);
    const again = (await asked(page)).filter((one) => one.command === "check_drawn").at(-1);
    expect(again?.args["drawn"]).toMatchObject({
      notes: [CLEARED, "Already open in this window"],
      code: ["let a = 1", ""],
      actions: { bytes: "the same", failed: null },
    });
  });
});
