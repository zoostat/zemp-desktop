// New project (release 0.1, step 4c): the form in the start window that asks for a name and
// says where the project will lie, and the project it makes. The page is the built one, in
// WebKit and in Chromium. Where a test only looks at the form, the scripted stand-in answers
// for the app's core (`core.ts`); where a project is made, the bridge of the tests stands
// behind the start window, and the core's own code makes it in a real folder (`../bridge.ts`),
// which is then held to what the engine's command line makes (`tests/kept/zeff-new.json`).
import { expect, test as base, type Locator, type Page } from "@playwright/test";
import type { Place, Refusal } from "../../src/core/core";
import { allUnder, Home, OnDisk, ZEFF_NEW } from "../bridge";
import {
  asked,
  colour,
  commands,
  made,
  rescript,
  RUNNING,
  standIn,
  START,
  USUAL,
  watch,
  zeffToml,
} from "./core";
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

const form = (page: Page): Locator => page.getByRole("form", { name: "New project" });
const nameField = (page: Page): Locator => page.getByLabel("The name of the new project");
const place = (page: Page): Locator => form(page).locator("[data-place]");
const create = (page: Page): Locator => form(page).getByRole("button", { name: "Create" });
const problem = (page: Page): Locator => form(page).getByRole("alert");

/** Open the form from the start window's own button. */
async function begin(page: Page): Promise<void> {
  await page.getByRole("button", { name: "New project" }).click();
  await expect(nameField(page)).toBeFocused();
}

/** What was asked of the core by one command, in order. */
const askedFor = async (page: Page, command: string): Promise<Record<string, unknown>[]> =>
  (await asked(page)).filter((one) => one.command === command).map((one) => one.args);

/** What `zeff new` leaves in a folder, as `allUnder` lists a folder: its files, and the folders that hold none. */
const ZEFF_NEW_LISTED = [
  ...Object.keys(ZEFF_NEW.files),
  ...ZEFF_NEW.folders
    .filter((folder) => !Object.keys(ZEFF_NEW.files).some((file) => file.startsWith(`${folder}/`)))
    .map((folder) => `${folder}/`),
].sort();

const EXISTS: Refusal = {
  code: "exists",
  said: "`~/Documents/Zeff/wages` is there already, and a folder that is there is not changed. Choose another name, or another place.",
};

for (const theme of ["light", "dark"] as const) {
  test.describe(`the form of a new project, ${theme}`, () => {
    test.use({ colorScheme: theme });

    test("is drawn in the column, as Zemp Lite's own is, and says where the project will lie", async ({
      page,
    }) => {
      const seen = watch(page);
      await standIn(page, { window: START, recents: [] });
      await page.goto("/");
      const start = page.getByRole("region", { name: "Start" });
      await expect(start.getByRole("button")).toHaveText([
        "New project",
        "Open folder",
        "Open a zip",
      ]);
      await begin(page);

      // The form takes the button's place; **Open folder** stays under it.
      await expect(start.getByRole("button")).toHaveText([
        "Choose place",
        "Create",
        "Cancel",
        "Open folder",
        "Open a zip",
      ]);
      await expect(form(page).locator("label")).toHaveText("The name of the new project");
      await expect(form(page).locator(".place")).toHaveText("In ~/Documents/Zeff");
      await expect(place(page)).toHaveAttribute("title", USUAL.folder);
      await expect(place(page)).toHaveCSS("font-family", /JetBrains Mono/);
      await expect(problem(page)).toHaveCount(0);

      // One edge of the accent round the form, a corner of 3 px, and Lite's own controls.
      await expect(form(page)).toHaveCSS("border-top-color", colour("accent", theme));
      await expect(form(page)).toHaveCSS("border-top-left-radius", "3px");
      await expect(form(page)).toHaveCSS("background-color", colour("window", theme));
      await expect(form(page).locator("label")).toHaveCSS("color", colour("ink", theme));
      await expect(form(page).locator(".place")).toHaveCSS("color", colour("ink-2", theme));
      const field = nameField(page);
      await expect(field).toHaveAttribute("data-kind", "field");
      await expect(field).toHaveCSS("height", "26px");
      await expect(field).toHaveCSS("border-top-left-radius", "3px");
      await expect(field).toHaveCSS("color", colour("ink", theme));
      // A name is not a word of any language: nothing corrects it, and nothing offers one.
      await expect(field).toHaveAttribute("spellcheck", "false");
      await expect(field).toHaveAttribute("autocomplete", "off");
      await expect(field).toHaveAttribute("autocapitalize", "off");
      await expect(field).toHaveAttribute("maxlength", "64");

      // Create is the one filled button, and waits for a name.
      await expect(create(page)).toBeDisabled();
      await expect(create(page)).toHaveAttribute("data-kind", "filled");
      await expect(create(page)).toHaveCSS("color", colour("ink-3", theme));
      await page.keyboard.type("wages");
      await expect(create(page)).toBeEnabled();
      await expect(create(page)).toHaveCSS("background-color", colour("button", theme));
      await expect(create(page)).toHaveCSS("color", colour("button-ink", theme));
      for (const other of ["Choose place", "Cancel"]) {
        const button = form(page).getByRole("button", { name: other });
        await expect(button).toHaveAttribute("data-kind", "form");
        await expect(button).toHaveCSS("height", "26px");
        await expect(button).toHaveCSS("border-top-left-radius", "3px");
      }

      // The form fits the column: nothing of it is cut, and the column does not scroll sideways.
      const fits = await start.evaluate((column) => {
        const within = column.getBoundingClientRect();
        return [...column.querySelectorAll("form, form *")].every((part) => {
          const box = part.getBoundingClientRect();
          return box.left >= within.left && box.right <= within.right;
        });
      });
      expect(fits).toBe(true);

      // What the core refuses is said under the form, in the colour of a warning.
      await rescript(page, { makings: { wages: { refused: EXISTS } } });
      await page.keyboard.press("Enter");
      await expect(problem(page)).toHaveText(EXISTS.said);
      await expect(problem(page)).toHaveCSS("color", colour("warning", theme));

      // No control ends in an ellipsis, and nothing was loaded from anywhere else.
      for (const words of await start.getByRole("button").allTextContents()) {
        expect(words).not.toMatch(/(\.\.\.|…)$/);
      }
      expect(seen.outside()).toEqual([]);
      expect(seen.faults).toEqual([]);
    });
  });
}

test.describe("the form of a new project", () => {
  test("writes the name as a project's name is written, as it is typed, and keeps the caret's place", async ({
    page,
  }) => {
    await standIn(page, { window: START, recents: [] });
    await page.goto("/");
    await begin(page);
    const field = nameField(page);
    // Each capital of the English alphabet its small letter, each space an underscore.
    await page.keyboard.type("Wages Panel 2027");
    await expect(field).toHaveValue("wages_panel_2027");
    // In the middle of the name: the caret stays where the typing is.
    for (let back = 0; back < 10; back += 1) await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("X Y");
    await expect(field).toHaveValue("wages_x_ypanel_2027");
    expect(await field.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(9);
    // A name put in whole, as from the clipboard, is written the same way.
    await field.fill("Étude Du Blé");
    await expect(field).toHaveValue("Étude_du_blé");
    await field.fill("a\tb\u00a0c\u3000d");
    await expect(field).toHaveValue("a_b_c_d");
    // No more than a name may have.
    await field.fill("");
    await page.keyboard.type("n".repeat(70));
    await expect(field).toHaveValue("n".repeat(64));
  });

  test("leaves a letter that is still being put together alone, and writes the name when it is done", async ({
    page,
  }) => {
    await standIn(page, { window: START, recents: [] });
    await page.goto("/");
    await begin(page);
    const field = nameField(page);
    // As a keyboard that makes a letter from several keys reports it: the text so far, still
    // being composed, and then the end of the composing.
    await field.evaluate((input: HTMLInputElement) => {
      input.value = "Wages P";
      input.dispatchEvent(
        new InputEvent("input", { bubbles: true, isComposing: true, inputType: "insertText" }),
      );
    });
    await expect(field).toHaveValue("Wages P");
    await field.evaluate((input: HTMLInputElement) => {
      input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "P" }));
    });
    await expect(field).toHaveValue("wages_p");
    await expect(create(page)).toBeEnabled();
  });

  test("Create asks the core once, with the name and the place, and the form goes when the project is opened", async ({
    page,
  }) => {
    await standIn(page, { window: START, recents: [], slow: { new_project: 400 } });
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("Wages");
    await page.keyboard.press("Enter");
    // While the project is made nothing more is asked: every button of the form waits.
    for (const name of ["Choose place", "Create", "Cancel"]) {
      await expect(form(page).getByRole("button", { name })).toBeDisabled();
    }
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(form(page)).toHaveCount(0);
    expect(await askedFor(page, "new_project")).toEqual([{ name: "wages", place: USUAL.folder }]);
    // The window is as it began: the button is back, and the next project begins afresh.
    await begin(page);
    await expect(nameField(page)).toHaveValue("");
    // The list was read again once the project was made.
    expect((await commands(page)).slice(-1)).toEqual(["recent_projects"]);
  });

  test("says what the core refuses under the form, keeps the name to be mended, and stops saying it when the name changes", async ({
    page,
  }) => {
    await standIn(page, {
      window: START,
      recents: [],
      makings: { wages: { refused: EXISTS } },
    });
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("wages");
    await create(page).click();
    await expect(problem(page)).toHaveText(EXISTS.said);
    await expect(nameField(page)).toHaveValue("wages");
    await expect(nameField(page)).toBeFocused();
    await expect(create(page)).toBeEnabled();
    // The name mended: what was said of the old one is said no longer, and Create makes it.
    await page.keyboard.type("-2");
    await expect(problem(page)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(form(page)).toHaveCount(0);
    expect(await askedFor(page, "new_project")).toEqual([
      { name: "wages", place: USUAL.folder },
      { name: "wages-2", place: USUAL.folder },
    ]);
  });

  test("says so where the core fails for a reason of its own", async ({ page }) => {
    await standIn(page, { window: START, recents: [], fails: ["new_project"] });
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("wages");
    await page.keyboard.press("Enter");
    await expect(problem(page)).toHaveText(
      "The project could not be made: the core could not answer new_project",
    );
    await expect(nameField(page)).toHaveValue("wages");
  });

  test("Escape and Cancel close the form, and the next project begins with no name in the usual place", async ({
    page,
  }) => {
    const desktop: Place = { folder: "/Users/reader/Desktop", shown: "~/Desktop" };
    await standIn(page, { window: START, recents: [], placeChosen: desktop });
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("wages");
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("~/Desktop");
    await page.keyboard.press("Escape");
    await expect(form(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "New project" })).toBeVisible();

    await begin(page);
    await expect(nameField(page)).toHaveValue("");
    await expect(place(page)).toHaveText("~/Documents/Zeff");
    await page.keyboard.type("prices");
    await form(page).getByRole("button", { name: "Cancel" }).click();
    await expect(form(page)).toHaveCount(0);
    // Nothing was made: the core was asked for a place once, and for no project.
    expect(await askedFor(page, "new_project")).toEqual([]);
    expect(await askedFor(page, "choose_place")).toEqual([{}]);
  });

  test("Choose place asks the core for the choice of a folder, and the project is made in the place chosen", async ({
    page,
  }) => {
    const stick: Place = { folder: "/Volumes/Stick/projects", shown: "/Volumes/Stick/projects" };
    await standIn(page, { window: START, recents: [] });
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("wages");
    // The choice given up: the place stays as it was, and the caret is back in the name.
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect.poll(() => askedFor(page, "choose_place")).toEqual([{}]);
    await expect(place(page)).toHaveText("~/Documents/Zeff");
    await expect(nameField(page)).toBeFocused();
    // A place chosen: it is shown, and the name is as it was.
    await rescript(page, { placeChosen: stick });
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("/Volumes/Stick/projects");
    await expect(place(page)).toHaveAttribute("title", stick.folder);
    await expect(nameField(page)).toHaveValue("wages");
    await expect(nameField(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(form(page)).toHaveCount(0);
    expect(await askedFor(page, "new_project")).toEqual([{ name: "wages", place: stick.folder }]);
  });

  test("a place chosen takes away what was said of the old one", async ({ page }) => {
    const inside: Refusal = {
      code: "inside-project",
      said: "`~/Documents/Zeff` lies in another project, whose file is `~/Documents/zeff.toml`. A project inside another is read as part of it, so none is made there. Choose a place outside `~/Documents`.",
    };
    await standIn(page, {
      window: START,
      recents: [],
      makings: { wages: { refused: inside } },
      placeChosen: { folder: "/Users/reader/Desktop", shown: "~/Desktop" },
    });
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("wages");
    await page.keyboard.press("Enter");
    await expect(problem(page)).toHaveText(inside.said);
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("~/Desktop");
    await expect(problem(page)).toHaveCount(0);
  });

  test("where the system names no folder of documents, a place is chosen before a project is made", async ({
    page,
  }) => {
    const desktop: Place = { folder: "/Users/reader/Desktop", shown: "~/Desktop" };
    await standIn(page, {
      window: { ...START, place: null },
      recents: [],
      placeChosen: desktop,
    });
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("wages");
    await expect(place(page)).toHaveText("no place yet");
    await expect(create(page)).toBeDisabled();
    await page.keyboard.press("Enter");
    expect(await askedFor(page, "new_project")).toEqual([]);
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("~/Desktop");
    await expect(create(page)).toBeEnabled();
  });

  test("opens when File, New project is chosen: in a window made for it, and in one that is there", async ({
    page,
  }) => {
    // The window is made because New project was chosen: the form is open as it is drawn.
    await standIn(page, { window: { ...START, begin: "new-project" }, recents: [] });
    await page.goto("/");
    await expect(nameField(page)).toBeFocused();
    await page.keyboard.type("wages");
    // It is said once: the window asking again does not begin the form anew.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(async () => (await askedFor(page, "this_window")).length).toBe(3);
    await expect(nameField(page)).toHaveValue("wages");
    await page.keyboard.press("Escape");
    await expect(form(page)).toHaveCount(0);

    // The window is there, and the menu is used: the core says there is news, and the form
    // opens with the caret in the name.
    await rescript(page, { window: { ...START, begin: "new-project" } });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toHaveValue("");
    // Chosen again while a name stands in the form: the name stays.
    await page.keyboard.type("prices");
    await page.locator("h1").click();
    await rescript(page, { window: { ...START, begin: "new-project" } });
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:told")));
    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toHaveValue("prices");
  });

  test("takes the usual place from the core each time the window asks", async ({ page }) => {
    await standIn(page, { window: START, recents: [] });
    await page.goto("/");
    await begin(page);
    await expect(place(page)).toHaveText("~/Documents/Zeff");
    await rescript(page, {
      window: { ...START, place: { folder: "/Users/reader/Papers/Zeff", shown: "~/Papers/Zeff" } },
    });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(place(page)).toHaveText("~/Papers/Zeff");
  });

  test("tells the app what the form shows, and makes a project when the app asks, while the app checks itself", async ({
    page,
  }) => {
    await standIn(page, {
      window: { ...START, checking: true },
      recents: [],
      makings: { "wages-panel": { refused: EXISTS } },
    });
    await page.goto("/");
    await expect.poll(() => commands(page)).toContain("check_drawn");
    const drawn = async (): Promise<Record<string, unknown>[]> =>
      (await askedFor(page, "check_drawn")).map((args) => args["drawn"] as Record<string, unknown>);
    expect((await drawn())[0]).toMatchObject({
      buttons: ["New project", "Open folder", "Open a zip"],
      making: null,
    });
    // The app asks: the name is typed as keys would type it, and Create pressed.
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:check-new")));
    await expect(problem(page)).toHaveText(EXISTS.said);
    expect(await askedFor(page, "new_project")).toEqual([
      { name: "wages-panel", place: USUAL.folder },
    ]);
    await expect
      .poll(async () => (await drawn()).at(-1)?.["making"])
      .toEqual({ name: "wages-panel", place: "~/Documents/Zeff", refused: EXISTS.said });
    expect((await drawn()).at(-1)).toMatchObject({
      buttons: ["Choose place", "Create", "Cancel", "Open folder", "Open a zip"],
      status: ["No project open", ...RUNNING],
      // The form that is open is the one of a new project, and the app is not told of another.
      unzipping: null,
    });
  });

  test("makes nothing at the app's asking when the app is not checking itself", async ({
    page,
  }) => {
    await standIn(page, { window: START, recents: [] });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "New project" })).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("zemp-desktop:check-new")));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(async () => (await askedFor(page, "this_window")).length).toBe(3);
    await expect(form(page)).toHaveCount(0);
    expect(await askedFor(page, "new_project")).toEqual([]);
  });
});

test.describe("a new project, made by the app's core", () => {
  test("is what `zeff new` makes, in Zeff of the reader's documents, and opens in a window of its own", async ({
    page,
    home,
  }) => {
    const seen = watch(page);
    await standIn(page, { window: { ...START, place: home.place }, recents: [] }, home.bridge);
    await page.goto("/");
    await begin(page);
    await expect(place(page)).toHaveText("~/Documents/Zeff");
    // Zeff is not in the documents yet: it is made with the first project.
    expect(home.all()).toEqual(["Documents/"]);
    await page.keyboard.type("Wages-Panel");
    await expect(nameField(page)).toHaveValue(ZEFF_NEW.name);
    await page.keyboard.press("Enter");
    await expect(form(page)).toHaveCount(0);

    // The folder is the engine's own to the character: what its command line makes.
    const folder = home.at(`Documents/Zeff/${ZEFF_NEW.name}`);
    expect(await made(page)).toEqual([folder]);
    expect(home.all()).toEqual(
      ZEFF_NEW_LISTED.map((at) => `Documents/Zeff/${ZEFF_NEW.name}/${at}`),
    );
    for (const [at, text] of Object.entries(ZEFF_NEW.files)) {
      expect(home.text(`Documents/Zeff/${ZEFF_NEW.name}/${at}`), at).toBe(text);
    }
    expect(seen.faults).toEqual([]);

    // And it opens as a project does: its window lists what was made, and shows its script.
    const disk = await OnDisk.at(folder);
    try {
      const second = await page.context().newPage();
      await standIn(
        second,
        { window: windowOf(disk, { shown: `~/Documents/Zeff/${ZEFF_NEW.name}` }) },
        disk.bridge,
      );
      await second.goto("/");
      await expect(second.getByRole("heading", { level: 1 })).toHaveText(ZEFF_NEW.name);
      expect(await listed(second)).toEqual([
        "data",
        "scripts",
        "scripts/main.zeff",
        ".gitignore",
        "zeff.toml",
      ]);
      await expect(second.locator(".cm-line")).toHaveText([
        "// scripts/main.zeff — the script `zeff run` starts from.",
        '// Put your data in data/ and read it with import("data/yourfile.csv").',
        "",
      ]);
      // Opening it wrote the lock, in the engine's own folder, and nothing else.
      expect(allUnder(folder)).toEqual([...ZEFF_NEW_LISTED, ".zeff/open.lock"].sort());
    } finally {
      await disk.close();
    }
  });

  test("is never made over a folder that is there, and each name that will not do is refused in a sentence", async ({
    page,
    home,
  }) => {
    // A project of that name is there, with work in it.
    home.put("Documents/Zeff/wages/zeff.toml", zeffToml("Wages"));
    home.put("Documents/Zeff/wages/scripts/main.zeff", "let a = 1\n");
    const before = home.all();
    await standIn(page, { window: { ...START, place: home.place }, recents: [] }, home.bridge);
    await page.goto("/");
    await begin(page);

    await page.keyboard.type("Wages");
    await page.keyboard.press("Enter");
    await expect(problem(page)).toHaveText(EXISTS.said);
    expect(home.all()).toEqual(before);
    expect(home.text("Documents/Zeff/wages/zeff.toml")).toBe(zeffToml("Wages"));
    expect(home.text("Documents/Zeff/wages/scripts/main.zeff")).toBe("let a = 1\n");

    // A letter no name has: the field leaves it to be seen, and the core says how a name is
    // written.
    await nameField(page).fill("étude");
    await expect(problem(page)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(problem(page)).toHaveText(
      "`étude` is not written as a project's name is: in lowercase letters and digits, with `_` or `-` between words, beginning with a letter or a digit, and of 64 characters at most.",
    );
    // A name that begins with what is no letter or digit.
    await nameField(page).fill("_wages");
    await page.keyboard.press("Enter");
    await expect(problem(page)).toContainText("`_wages` is not written as a project's name is");
    expect(home.all()).toEqual(before);
    expect(await made(page)).toEqual([]);

    // Mended, it is made beside the one that was there, which is as it was.
    await nameField(page).fill("wages-2");
    await page.keyboard.press("Enter");
    await expect(form(page)).toHaveCount(0);
    expect(await made(page)).toEqual([home.at("Documents/Zeff/wages-2")]);
    expect(home.all()).toEqual(
      [...before, ...ZEFF_NEW_LISTED.map((at) => `Documents/Zeff/wages-2/${at}`)].sort(),
    );
    // Its file names it, and is otherwise the engine's own, its notes in their column.
    const named = (name: string): string => `name = "${name}"`.padEnd(26);
    expect(home.text("Documents/Zeff/wages-2/zeff.toml")).toBe(
      (ZEFF_NEW.files["zeff.toml"] as string).replace(named(ZEFF_NEW.name), named("wages-2")),
    );
    expect(home.text("Documents/Zeff/wages-2/zeff.toml")).toContain(
      'name = "wages-2"          # the project\'s name\n',
    );
  });

  test("is never made inside another project, and is made in a place the reader chose", async ({
    page,
    home,
  }) => {
    home.put("Documents/Zeff/wages/zeff.toml", zeffToml("Wages"));
    home.folder("Documents/Zeff/wages/data");
    home.folder("Desktop");
    const before = home.all();
    await standIn(
      page,
      {
        window: { ...START, place: home.place },
        recents: [],
        placeChosen: home.placeAt("Documents/Zeff/wages/data"),
      },
      home.bridge,
    );
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("inner");
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("~/Documents/Zeff/wages/data");
    await page.keyboard.press("Enter");
    await expect(problem(page)).toHaveText(
      "`~/Documents/Zeff/wages/data` lies in another project, whose file is `~/Documents/Zeff/wages/zeff.toml`. A project inside another is read as part of it, so none is made there. Choose a place outside `~/Documents/Zeff/wages`.",
    );
    expect(home.all()).toEqual(before);

    // Another place chosen, outside it: the project is made there, and nowhere else.
    await rescript(page, { placeChosen: home.placeAt("Desktop") });
    await form(page).getByRole("button", { name: "Choose place" }).click();
    await expect(place(page)).toHaveText("~/Desktop");
    await expect(problem(page)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(form(page)).toHaveCount(0);
    expect(await made(page)).toEqual([home.at("Desktop/inner")]);
    expect(home.all("Desktop")).toEqual(ZEFF_NEW_LISTED.map((at) => `inner/${at}`));
    expect(home.all("Documents")).toEqual(["Zeff/wages/data/", "Zeff/wages/zeff.toml"]);
  });

  test("is not made where the usual place is no folder, or may not be written in, and says so", async ({
    page,
    home,
  }) => {
    // Zeff, in the documents, is a file.
    home.put("Documents/Zeff", "not a folder\n");
    await standIn(page, { window: { ...START, place: home.place }, recents: [] }, home.bridge);
    await page.goto("/");
    await begin(page);
    await page.keyboard.type("wages");
    await page.keyboard.press("Enter");
    await expect(problem(page)).toHaveText(
      "`~/Documents/Zeff` is not a folder, so no project is made there. Choose another place.",
    );
    expect(home.all()).toEqual(["Documents/Zeff"]);
    expect(home.text("Documents/Zeff")).toBe("not a folder\n");

    // A folder now, which the reader may not write in.
    home.remove("Documents/Zeff");
    home.folder("Documents/Zeff");
    home.readOnly("Documents/Zeff");
    await create(page).click();
    await expect(problem(page)).toHaveText(
      "The Mac does not let Zemp Desktop write in `~/Documents/Zeff`. Choose another place.",
    );
    expect(home.all()).toEqual(["Documents/Zeff/"]);

    // Given back to be written in, the same name is made: nothing was left in the way.
    home.readOnly("Documents/Zeff", false);
    await create(page).click();
    await expect(form(page)).toHaveCount(0);
    expect(home.all()).toEqual(ZEFF_NEW_LISTED.map((at) => `Documents/Zeff/wages/${at}`));
  });
});
