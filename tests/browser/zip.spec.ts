// Open a zip (release 0.1, step 4e): a zip exported from Zemp Lite, or a project's folder
// zipped on the computer, opened as a new folder. The page is the built one, in WebKit and in
// Chromium, and it proves the zip itself, with Zemp Lite's own reader. Behind the start window
// stands the bridge of the tests (`../bridge.ts`): it reads the file the test's reader chose,
// as the app's core does, and makes the folder of what the page proved by the core's own code,
// in a real folder, which is then held to what the zip holds.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { writeZip, type ZipHeld } from "../../lite/src/project/zip";
import { Home, OnDisk } from "../bridge";
import { asked, colour, commands, made, rescript, standIn, START, watch } from "./core";
import { listed, windowOf } from "./project";

const test = base.extend<{
  /** A reader's own folder in a temporary place, with the bridge behind the start window. */
  home: Home;
}>({
  // eslint-disable-next-line no-empty-pattern
  home: async ({}, use) => {
    const home = await Home.make();
    await use(home);
    await home.close();
  },
});

const text = (said: string): Uint8Array => new TextEncoder().encode(said);
const TOML = '[project]\nname = "wages"\nzeff = "0.10.0"\nedition = "preview"\n';
/** Every byte there is, once: a file that is no text. */
const EVERY = Uint8Array.from({ length: 256 }, (_, at) => at);
const AT = new Date(2026, 11, 23, 12, 0, 0);

/** A project as Export project of Zemp Lite writes it: in one folder at the zip's top. */
const exported = (): ZipHeld => ({
  files: [
    { path: "wages/zeff.toml", bytes: text(TOML) },
    { path: "wages/scripts/main.zeff", bytes: text("let a = 1\n") },
    { path: "wages/data/raw/every.bin", bytes: EVERY },
    { path: "wages/notes/summer.md", bytes: text("# Notes\n") },
  ],
  folders: ["wages/output"],
});

/** What the folder of that project holds, as `Home.all` lists a folder. */
const HELD = ["data/raw/every.bin", "notes/summer.md", "output/", "scripts/main.zeff", "zeff.toml"];

/** Every place where a zip's bytes spell `from`, spelt `to`, which is as long. */
function respelt(zip: Uint8Array, from: string, to: string): Uint8Array {
  const [was, now] = [text(from), text(to)];
  expect(now.length).toBe(was.length);
  const out = zip.slice();
  let found = 0;
  for (let at = 0; at + was.length <= out.length; at += 1) {
    if (was.every((byte, i) => out[at + i] === byte)) {
      out.set(now, at);
      found += 1;
    }
  }
  // Once before the file and once in the zip's list of what it holds.
  expect(found).toBe(2);
  return out;
}

/** The start window, with the bridge behind it, and the file the reader will choose. */
async function start(page: Page, home: Home, zip: string | null): Promise<void> {
  await standIn(
    page,
    { window: { ...START, place: home.place }, recents: [], zipChosen: zip },
    home.bridge,
  );
  await page.goto("/");
}

/** Put a zip of Zemp Lite's own writing in the reader's downloads, and say where it lies. */
async function downloaded(home: Home, held: ZipHeld, name = "wages.zip"): Promise<string> {
  home.put(`Downloads/${name}`, await writeZip(held, AT));
  return home.at(`Downloads/${name}`);
}

const side = (page: Page): Locator => page.getByRole("region", { name: "Start" });
const control = (page: Page): Locator => page.getByRole("button", { name: "Open a zip" });
const form = (page: Page): Locator => page.getByRole("form", { name: "Open a zip" });
const open = (page: Page): Locator => form(page).getByRole("button", { name: "Open", exact: true });
const place = (page: Page): Locator => form(page).locator("[data-place]");
const problem = (page: Page): Locator => side(page).getByRole("alert");

/** The zip's commands that were asked of the core, each with what it was asked for, in order. */
const zipAsked = async (page: Page): Promise<string[]> =>
  (await asked(page))
    .filter((one) => one.command.includes("zip"))
    .map((one) => {
      const of = one.args["path"] ?? one.args["place"] ?? one.args["zip"];
      return of === undefined ? one.command : `${one.command} ${String(of)}`;
    });

for (const theme of ["light", "dark"] as const) {
  test.describe(`the form of a zip, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("says what the zip is and where its folder will lie, and nothing is written meanwhile", async ({
      page,
      home,
    }) => {
      const seen = watch(page);
      const zip = await downloaded(home, exported());
      const before = home.all();
      await start(page, home, zip);
      await expect(side(page).getByRole("button")).toHaveText([
        "New project",
        "Open folder",
        "Open a zip",
      ]);
      await control(page).click();

      // The form takes the control's place, under the two above it.
      await expect(side(page).getByRole("button")).toHaveText([
        "New project",
        "Open folder",
        "Choose place",
        "Open",
        "Cancel",
      ]);
      await expect(form(page).locator(".title")).toHaveText("Open a zip");
      await expect(form(page).locator("[data-zip]")).toHaveText("wages.zip");
      await expect(form(page).locator("[data-held]")).toHaveText("4 files, 335 B");
      await expect(place(page)).toHaveText("~/Documents/Zeff");
      await expect(place(page)).toHaveAttribute("title", home.place.folder);
      await expect(place(page)).toHaveCSS("font-family", /JetBrains Mono/);
      await expect(form(page).locator("[data-zip]")).toHaveCSS("font-family", /JetBrains Mono/);
      await expect(problem(page)).toHaveCount(0);
      // Return opens it: the caret is on the one filled button.
      await expect(open(page)).toBeFocused();
      await expect(open(page)).toHaveAttribute("data-kind", "filled");
      await expect(open(page)).toHaveCSS("background-color", colour("button", theme));
      await expect(open(page)).toHaveCSS("color", colour("button-ink", theme));

      // One edge of the accent round the form, a corner of 3 px, and Lite's own controls.
      await expect(form(page)).toHaveCSS("border-top-color", colour("accent", theme));
      await expect(form(page)).toHaveCSS("border-top-left-radius", "3px");
      await expect(form(page)).toHaveCSS("background-color", colour("window", theme));
      await expect(form(page).locator(".title")).toHaveCSS("color", colour("ink", theme));
      await expect(form(page).locator(".title")).toHaveCSS("font-weight", "700");
      for (const words of await form(page).locator(".place").all()) {
        await expect(words).toHaveCSS("color", colour("ink-2", theme));
      }
      for (const other of ["Choose place", "Cancel"]) {
        const button = form(page).getByRole("button", { name: other });
        await expect(button).toHaveAttribute("data-kind", "form");
        await expect(button).toHaveCSS("height", "26px");
        await expect(button).toHaveCSS("border-top-left-radius", "3px");
      }

      // The form fits the column: nothing of it is cut, and the column does not scroll sideways.
      const fits = await side(page).evaluate((column) => {
        const within = column.getBoundingClientRect();
        return [...column.querySelectorAll("form, form *")].every((part) => {
          const box = part.getBoundingClientRect();
          return box.left >= within.left && box.right <= within.right;
        });
      });
      expect(fits).toBe(true);

      // The zip was proved, and nothing was written: not even the place its folder will lie in.
      expect(await zipAsked(page)).toEqual(["choose_zip"]);
      expect(home.all()).toEqual(before);

      // What is refused is said under the form, in the colour of a warning.
      await rescript(page, { fails: ["zip_begin"] });
      await page.keyboard.press("Enter");
      await expect(problem(page)).toHaveText(
        "The zip could not be opened: the core could not answer zip_begin",
      );
      await expect(problem(page)).toHaveCSS("color", colour("warning", theme));
      await expect(open(page)).toBeFocused();

      // No control ends in an ellipsis, and nothing was loaded from anywhere else.
      for (const words of await side(page).getByRole("button").allTextContents()) {
        expect(words).not.toMatch(/(\.\.\.|…)$/);
      }
      expect(seen.outside()).toEqual([]);
      expect(seen.faults).toEqual([]);
    });
  });
}

test.describe("a zip, opened as a new folder by the app's core", () => {
  test("exported from Zemp Lite: the folder holds what the zip holds, in Zeff of the reader's documents, and opens as a project", async ({
    page,
    home,
  }) => {
    const seen = watch(page);
    const held = exported();
    // What an exported zip leaves out is left out here too, were it in one.
    held.files.push(
      { path: "wages/.zemp/views.json", bytes: text("{}") },
      { path: "wages/.zeff/open.lock", bytes: text("held elsewhere") },
    );
    await start(page, home, await downloaded(home, held));
    // Zeff is not in the documents yet: it is made with the folder.
    expect(home.all("Documents")).toEqual([]);
    await control(page).click();
    await open(page).click();
    await expect(form(page)).toHaveCount(0);

    // Called what the project is called, and holding the zip's project to the byte.
    const folder = home.at("Documents/Zeff/wages");
    expect(await made(page)).toEqual([folder]);
    expect(home.all("Documents")).toEqual(HELD.map((at) => `Zeff/wages/${at}`));
    expect(home.text("Documents/Zeff/wages/zeff.toml")).toBe(TOML);
    expect(home.text("Documents/Zeff/wages/scripts/main.zeff")).toBe("let a = 1\n");
    expect(home.text("Documents/Zeff/wages/notes/summer.md")).toBe("# Notes\n");
    expect([...fs.readFileSync(path.join(folder, "data/raw/every.bin"))]).toEqual([...EVERY]);
    // The zip is where it was, as it was.
    expect(home.all("Downloads")).toEqual(["wages.zip"]);

    // The core was given the project's own file first, then the rest in the zip's order.
    expect(await zipAsked(page)).toEqual([
      "choose_zip",
      `zip_begin ${home.place.folder}`,
      "zip_file zeff.toml",
      "zip_file data/raw/every.bin",
      "zip_file notes/summer.md",
      "zip_file scripts/main.zeff",
      "zip_folder output",
      "zip_finish wages.zip",
    ]);
    await expect(control(page)).toBeFocused();
    expect(seen.faults).toEqual([]);

    // And it opens as a project does: its window lists what the zip held, and shows its script.
    const disk = await OnDisk.at(folder);
    try {
      const second = await page.context().newPage();
      await standIn(
        second,
        { window: windowOf(disk, { shown: "~/Documents/Zeff/wages" }) },
        disk.bridge,
      );
      await second.goto("/");
      await expect(second.getByRole("heading", { level: 1 })).toHaveText("wages");
      // Waited for: the folder of the script shown is opened a moment after the list appears.
      for (const at of ["data", "notes", "output", "scripts", "scripts/main.zeff", "zeff.toml"]) {
        await expect.poll(() => listed(second), at).toContain(at);
      }
      await expect(second.locator(".cm-line")).toHaveText(["let a = 1", ""]);
    } finally {
      await disk.close();
    }
  });

  test("a project's folder zipped on the Mac: the folder holds the project, without what the Finder adds", async ({
    page,
    home,
  }) => {
    test.skip(process.platform !== "darwin", "the zip is made by the Mac's own tool");
    // A folder as a reader has one, called otherwise than its project, with the Finder's
    // own file in it and a note of the Finder's on a file.
    const own = "Desktop/wages-2026";
    home.put(`${own}/zeff.toml`, TOML);
    home.put(`${own}/scripts/main.zeff`, "let a = 1\n");
    home.put(`${own}/data/raw/every.bin`, EVERY);
    home.put(`${own}/notes/summer.md`, "# Notes\n");
    home.put(`${own}/.DS_Store`, "the Finder's own");
    home.folder(`${own}/output`);
    home.folder("Downloads");
    execFileSync("xattr", [
      "-w",
      "com.apple.metadata:kMDItemComment",
      "x",
      home.at(`${own}/zeff.toml`),
    ]);
    // As the Finder's Compress makes one.
    const zip = home.at("Downloads/wages-2026.zip");
    execFileSync("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", home.at(own), zip]);
    const names = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" });
    expect(names).toContain("wages-2026/.DS_Store");
    expect(names).toContain("__MACOSX/");

    await start(page, home, zip);
    await control(page).click();
    await expect(form(page).locator("[data-zip]")).toHaveText("wages-2026.zip");
    await expect(form(page).locator("[data-held]")).toHaveText("4 files, 335 B");
    await open(page).click();
    await expect(form(page)).toHaveCount(0);
    // Called what the project is called in its own file, as a new project's folder is.
    expect(await made(page)).toEqual([home.at("Documents/Zeff/wages")]);
    expect(home.all("Documents")).toEqual(HELD.map((at) => `Zeff/wages/${at}`));
    expect(home.text("Documents/Zeff/wages/zeff.toml")).toBe(TOML);
    expect([...fs.readFileSync(home.at("Documents/Zeff/wages/data/raw/every.bin"))]).toEqual([
      ...EVERY,
    ]);
  });

  test("where a folder of the name is there, the new one is given a number, and what is there is never changed", async ({
    page,
    home,
  }) => {
    home.put("Documents/Zeff/wages/own.txt", "the reader's own");
    home.put("Documents/Zeff/wages 2", "a file of the reader's");
    await start(page, home, await downloaded(home, exported()));
    await control(page).click();
    await open(page).click();
    await expect(form(page)).toHaveCount(0);
    expect(await made(page)).toEqual([home.at("Documents/Zeff/wages 3")]);
    // And again: the next number.
    await control(page).click();
    await open(page).click();
    await expect(form(page)).toHaveCount(0);
    expect(await made(page)).toEqual([
      home.at("Documents/Zeff/wages 3"),
      home.at("Documents/Zeff/wages 4"),
    ]);
    expect(home.all("Documents/Zeff")).toEqual(
      [
        "wages/own.txt",
        "wages 2",
        ...HELD.map((at) => `wages 3/${at}`),
        ...HELD.map((at) => `wages 4/${at}`),
      ].sort(),
    );
    expect(home.text("Documents/Zeff/wages/own.txt")).toBe("the reader's own");
    expect(home.text("Documents/Zeff/wages 2")).toBe("a file of the reader's");
    // The file a project is named in is the zip's own, whatever its folder is called.
    expect(home.text("Documents/Zeff/wages 4/zeff.toml")).toBe(TOML);
  });

  test("one that holds no project is refused in Zemp Lite's own words, and nothing is written", async ({
    page,
    home,
  }) => {
    const zip = await downloaded(home, {
      files: [{ path: "notes/readme.txt", bytes: text("no project here") }],
      folders: ["notes/empty"],
    });
    const before = home.all();
    await start(page, home, zip);
    await control(page).click();
    await expect(problem(page)).toHaveText(
      "That zip holds no project: a project's zip has `zeff.toml` at its top, or in the one folder at its top, as Export project writes it.",
    );
    // No form opens: there is nothing to open. The control stays, and the caret on it.
    await expect(form(page)).toHaveCount(0);
    await expect(control(page)).toBeFocused();
    expect(await zipAsked(page)).toEqual(["choose_zip"]);
    expect(home.all()).toEqual(before);
    // What was said goes when another file is chosen.
    await rescript(page, { zipChosen: await downloaded(home, exported(), "good.zip") });
    await control(page).click();
    await expect(form(page)).toBeVisible();
    await expect(problem(page)).toHaveCount(0);
  });

  test("one that would write outside its folder is refused, and nothing is written anywhere", async ({
    page,
    home,
  }) => {
    const held = exported();
    held.files.push({ path: "wages/xx/evil.txt", bytes: text("outside") });
    const whole = await writeZip(held, AT);
    home.folder("Downloads");
    await start(page, home, null);
    for (const outside of ["../../../evil.txt", "wages/../evil.txt", "/tmp/zemp-bad.txt"]) {
      home.put("Downloads/wages.zip", respelt(whole, "wages/xx/evil.txt", outside));
      const before = home.all();
      await rescript(page, { zipChosen: home.at("Downloads/wages.zip") });
      await control(page).click();
      await expect(problem(page)).toHaveText(
        `That zip holds \`${outside}\`, which would be written outside the project. It is not opened.`,
      );
      await expect(form(page)).toHaveCount(0);
      expect(home.all()).toEqual(before);
    }
    expect(fs.existsSync("/tmp/zemp-bad.txt")).toBe(false);
    expect(fs.existsSync(path.join(home.home, "..", "evil.txt"))).toBe(false);
    // The core was asked for the file each time, and for nothing more.
    expect(await zipAsked(page)).toEqual(["choose_zip", "choose_zip", "choose_zip"]);
  });

  test("a file that is no zip, one that is gone, and a choice given up are each said, or passed over", async ({
    page,
    home,
  }) => {
    home.put("Downloads/wages.csv", "name,wage\nasha,1\n");
    const before = home.all();
    // The choice given up in the system's dialog: nothing is said, and nothing opens.
    await start(page, home, null);
    await control(page).click();
    await expect.poll(() => zipAsked(page)).toEqual(["choose_zip"]);
    await expect(control(page)).toBeEnabled();
    await expect(problem(page)).toHaveCount(0);
    await expect(form(page)).toHaveCount(0);

    await rescript(page, { zipChosen: home.at("Downloads/wages.csv") });
    await control(page).click();
    await expect(problem(page)).toHaveText("That file is not a zip, or it is cut short.");

    // Gone between the dialog and the reading: the core's own sentence, shown from the
    // reader's own folder.
    await rescript(page, { zipChosen: home.at("Downloads/gone.zip") });
    await control(page).click();
    await expect(problem(page)).toHaveText(
      "`~/Downloads/gone.zip` is no longer there, so it was not opened.",
    );
    await rescript(page, { zipChosen: home.at("Downloads") });
    await control(page).click();
    await expect(problem(page)).toHaveText(
      "`~/Downloads` is not a file, so it is not opened as a zip. A project's folder is opened with Open folder.",
    );
    // Where the core fails for a reason of its own, that is said too.
    await rescript(page, { fails: ["choose_zip"] });
    await control(page).click();
    await expect(problem(page)).toHaveText(
      "The zip could not be opened: the core could not answer choose_zip",
    );
    await expect(form(page)).toHaveCount(0);
    expect(home.all()).toEqual(before);
  });

  test("Cancel and Escape close the form, and nothing is written", async ({ page, home }) => {
    const zip = await downloaded(home, exported());
    const before = home.all();
    await start(page, home, zip);
    await rescript(page, { placeChosen: home.placeAt("Elsewhere") });
    await control(page).click();
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("~/Elsewhere");
    await form(page).getByRole("button", { name: "Cancel" }).click();
    await expect(form(page)).toHaveCount(0);
    await expect(control(page)).toBeFocused();
    // The place chosen for the zip went with its form: a new project begins in the usual one.
    const naming = page.getByRole("form", { name: "New project" });
    await page.getByRole("button", { name: "New project" }).click();
    await expect(naming.locator("[data-place]")).toHaveText("~/Documents/Zeff");
    await page.keyboard.press("Escape");
    await expect(naming).toHaveCount(0);
    // The next zip goes to the usual place again.
    await control(page).click();
    await expect(place(page)).toHaveText("~/Documents/Zeff");
    await page.keyboard.press("Escape");
    await expect(form(page)).toHaveCount(0);
    await expect(control(page)).toBeFocused();
    expect((await zipAsked(page)).filter((one) => one !== "choose_zip")).toEqual([]);
    expect(home.all()).toEqual(before);
  });

  test("is made in the place the reader chose, and never inside another project", async ({
    page,
    home,
  }) => {
    await start(page, home, await downloaded(home, exported()));
    await rescript(page, { placeChosen: home.placeAt("Elsewhere") });
    await control(page).click();
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("~/Elsewhere");
    await expect(open(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(form(page)).toHaveCount(0);
    expect(await made(page)).toEqual([home.at("Elsewhere/wages")]);
    expect(home.all("Elsewhere")).toEqual(HELD.map((at) => `wages/${at}`));
    // Nothing went to the usual place.
    expect(home.all("Documents")).toEqual([]);

    // A place inside that project: refused in the core's sentence, and the form stays for
    // another place.
    await rescript(page, { placeChosen: home.placeAt("Elsewhere/wages/data") });
    await control(page).click();
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await open(page).click();
    await expect(problem(page)).toHaveText(
      "`~/Elsewhere/wages/data` lies in another project, whose file is `~/Elsewhere/wages/zeff.toml`. A project inside another is read as part of it, so none is made there. Choose a place outside `~/Elsewhere/wages`.",
    );
    await expect(form(page)).toBeVisible();
    await expect(open(page)).toBeFocused();
    expect(home.all("Elsewhere")).toEqual(HELD.map((at) => `wages/${at}`));
    // Another place chosen: what was said goes, and the folder is made there.
    await rescript(page, { placeChosen: home.placeAt("Third") });
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(problem(page)).toHaveCount(0);
    await open(page).click();
    await expect(form(page)).toHaveCount(0);
    expect(home.all("Third")).toEqual(HELD.map((at) => `wages/${at}`));
  });

  test("the whole project is made or none of it: where the core refuses a file, nothing is left", async ({
    page,
    home,
  }) => {
    test.skip(process.platform !== "darwin", "a Mac's disk takes the two names for one");
    // Two names that differ in how an accented letter is written, and not in their
    // capitals: Zemp Lite's reader takes them for two, and a Mac's disk for one.
    const held = exported();
    held.files.push(
      { path: "wages/notes/\u00e9t\u00e9.md", bytes: text("# One\n") },
      { path: "wages/notes/e\u0301te\u0301.md", bytes: text("# Other\n") },
    );
    await start(page, home, await downloaded(home, held));
    await control(page).click();
    await expect(form(page).locator("[data-held]")).toHaveText("6 files, 349 B");
    await open(page).click();
    await expect(problem(page)).toHaveText(
      /^Nothing was made from the zip: it holds `notes\/.+\.md` twice, or under two names that this disk takes for one\.$/,
    );
    // Nothing of the project is left: not under its name, and not beside it.
    expect(await made(page)).toEqual([]);
    expect(home.all("Documents")).toEqual(["Zeff/"]);
    expect(fs.readdirSync(home.at("Documents/Zeff"))).toEqual([]);
    // The core gave the folder up at the file it refused: nothing was asked of it after.
    const after = await zipAsked(page);
    expect(after.at(-1)).toMatch(/^zip_file notes\//);
    expect(after).not.toContain("zip_finish wages.zip");
    await expect(form(page)).toBeVisible();
    await expect(open(page)).toBeEnabled();
  });

  test("shares the column with the form of a new project, one at a time", async ({
    page,
    home,
  }) => {
    await start(page, home, await downloaded(home, exported()));
    const naming = page.getByRole("form", { name: "New project" });
    await page.getByRole("button", { name: "New project" }).click();
    await page.keyboard.type("panel");
    await expect(naming).toBeVisible();
    // A zip chosen: the form of a new project goes, and the zip's comes.
    await control(page).click();
    await expect(form(page)).toBeVisible();
    await expect(naming).toHaveCount(0);
    await expect(side(page).getByRole("button")).toHaveText([
      "New project",
      "Open folder",
      "Choose place",
      "Open",
      "Cancel",
    ]);
    // New project pressed: the zip's form goes, and nothing was written for it.
    await page.getByRole("button", { name: "New project" }).click();
    await expect(naming).toBeVisible();
    await expect(form(page)).toHaveCount(0);
    await expect(page.getByLabel("The name of the new project")).toHaveValue("");
    await expect(page.getByLabel("The name of the new project")).toBeFocused();
    expect(await commands(page)).not.toContain("zip_begin");
    expect(home.all("Documents")).toEqual([]);
  });

  test("asks for one file at a time, and opens one folder for one press", async ({
    page,
    home,
  }) => {
    await start(page, home, await downloaded(home, exported()));
    await rescript(page, { slow: { choose_zip: 300, zip_finish: 300 } });
    await control(page).click();
    // While the file is being chosen the control waits.
    await expect(control(page)).toBeDisabled();
    await expect(form(page)).toBeVisible();
    expect(await zipAsked(page)).toEqual(["choose_zip"]);
    // Return pressed twice: the folder is made once, and the form's controls wait meanwhile.
    await page.keyboard.press("Enter");
    await expect(open(page)).toBeDisabled();
    await expect(form(page).getByRole("button", { name: "Cancel" })).toBeDisabled();
    await expect(form(page).getByRole("button", { name: "Choose place" })).toBeDisabled();
    await form(page).evaluate((made) => (made as HTMLFormElement).requestSubmit());
    await expect(form(page)).toHaveCount(0);
    expect(await made(page)).toEqual([home.at("Documents/Zeff/wages")]);
    expect((await zipAsked(page)).filter((one) => one.startsWith("zip_begin"))).toHaveLength(1);
    expect(fs.readdirSync(home.at("Documents/Zeff"))).toEqual(["wages"]);
  });

  test("is asked for when File, Open a zip is chosen: in a window made for it, and in one that is there", async ({
    page,
    home,
  }) => {
    const zip = await downloaded(home, exported());
    // The window is made because Open a zip was chosen: the file is asked for at once.
    await standIn(
      page,
      { window: { ...START, place: home.place, begin: "open-zip" }, recents: [], zipChosen: zip },
      home.bridge,
    );
    await page.goto("/");
    await expect(form(page).locator("[data-zip]")).toHaveText("wages.zip");
    await expect(open(page)).toBeFocused();
    // It is said once: the window asking again does not ask for the file anew.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect
      .poll(async () => (await commands(page)).filter((one) => one === "this_window").length)
      .toBe(3);
    expect(await zipAsked(page)).toEqual(["choose_zip"]);
    await page.keyboard.press("Escape");
    await expect(form(page)).toHaveCount(0);

    // The window is there, and the menu is used: the core says there is news, and the file
    // is asked for as the control asks for it.
    await rescript(page, { window: { ...START, place: home.place, begin: "open-zip" } });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect(form(page).locator("[data-zip]")).toHaveText("wages.zip");
    expect(await zipAsked(page)).toEqual(["choose_zip", "choose_zip"]);
    await page.keyboard.press("Escape");

    // Chosen while the form of a new project is open: a zip that is proved takes its place.
    await page.getByRole("button", { name: "New project" }).click();
    await expect(page.getByRole("form", { name: "New project" })).toBeVisible();
    await rescript(page, { window: { ...START, place: home.place, begin: "open-zip" } });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect(form(page)).toBeVisible();
    await expect(page.getByRole("form", { name: "New project" })).toHaveCount(0);
    // Nothing was written by any of it.
    expect(await commands(page)).not.toContain("zip_begin");
    expect(home.all("Documents")).toEqual([]);
  });

  test("the window reads its list while the file is being chosen from the menu", async ({
    page,
    home,
  }) => {
    const zip = await downloaded(home, exported());
    await standIn(
      page,
      {
        window: { ...START, place: home.place },
        recents: [],
        zipChosen: zip,
        slow: { choose_zip: 600 },
      },
      home.bridge,
    );
    await page.goto("/");
    await expect(control(page)).toBeVisible();
    const before = (await commands(page)).filter((one) => one === "recent_projects").length;
    await rescript(page, { window: { ...START, place: home.place, begin: "open-zip" } });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    // The choice is on the screen, and the window has read its list again all the same.
    await expect(control(page)).toBeDisabled();
    await expect
      .poll(async () => (await commands(page)).filter((one) => one === "recent_projects").length)
      .toBe(before + 1);
    await expect(control(page)).toBeDisabled();
    await expect(form(page)).toBeVisible();
  });

  test("tells the app what the form shows, and opens the zip when the app asks, while the app checks itself", async ({
    page,
    home,
  }) => {
    const zip = await downloaded(home, exported());
    await standIn(
      page,
      {
        window: { ...START, place: home.place, checking: true, begin: "open-zip" },
        recents: [],
        zipChosen: zip,
        // The choice takes a moment, as a reader's does: the window has asked what it is,
        // and told the app what it shows, before the zip is there.
        slow: { choose_zip: 300 },
      },
      home.bridge,
    );
    await page.goto("/");
    const drawn = async (): Promise<Record<string, unknown>[]> =>
      (await asked(page))
        .filter((one) => one.command === "check_drawn")
        .map((one) => one.args["drawn"] as Record<string, unknown>);
    // The zip was asked for as the window was made, and nobody pressed anything: the app is
    // told what the window shows before the choice, and of the form once the zip is proved.
    await expect.poll(async () => (await drawn()).length).toBeGreaterThan(0);
    expect((await drawn())[0]).toMatchObject({ unzipping: null });
    await expect
      .poll(async () => (await drawn()).at(-1)?.["unzipping"])
      .toEqual({
        zip: "wages.zip",
        held: "4 files, 335 B",
        place: "~/Documents/Zeff",
        refused: null,
      });
    expect((await drawn()).at(-1)).toMatchObject({
      buttons: ["New project", "Open folder", "Choose place", "Open", "Cancel"],
      making: null,
    });
    expect(home.all("Documents")).toEqual([]);
    // The app asks: Open is pressed, and the folder is made.
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:check-zip")));
    await expect(form(page)).toHaveCount(0);
    expect(await made(page)).toEqual([home.at("Documents/Zeff/wages")]);
    expect(home.all("Documents")).toEqual(HELD.map((at) => `Zeff/wages/${at}`));
    await expect.poll(async () => (await drawn()).at(-1)?.["unzipping"]).toBeNull();
  });

  test("a zip that is refused is told to the app as it is said, while the app checks itself", async ({
    page,
    home,
  }) => {
    const zip = await downloaded(home, {
      files: [{ path: "notes.md", bytes: text("# Notes\n") }],
      folders: [],
    });
    await standIn(
      page,
      {
        window: { ...START, place: home.place, checking: true, begin: "open-zip" },
        recents: [],
        zipChosen: zip,
      },
      home.bridge,
    );
    await page.goto("/");
    await expect(problem(page)).toContainText("That zip holds no project");
    const last = async (): Promise<Record<string, unknown> | undefined> =>
      (await asked(page))
        .filter((one) => one.command === "check_drawn")
        .map((one) => one.args["drawn"] as Record<string, unknown>)
        .at(-1);
    await expect
      .poll(async () => String((await last())?.["words"]))
      .toContain("That zip holds no project");
    expect((await last())?.["unzipping"]).toBeNull();
  });

  test("opens nothing at the app's asking when the app is not checking itself", async ({
    page,
    home,
  }) => {
    await start(page, home, await downloaded(home, exported()));
    await control(page).click();
    await expect(form(page)).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:check-zip")));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect
      .poll(async () => (await commands(page)).filter((one) => one === "this_window").length)
      .toBe(3);
    await expect(form(page)).toBeVisible();
    expect(await commands(page)).not.toContain("zip_begin");
    expect(await commands(page)).not.toContain("check_drawn");
    expect(home.all("Documents")).toEqual([]);
  });
});
