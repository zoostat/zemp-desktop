// Paper (release 0.1, step 11c): Zemp Lite's Paper over the papers of the project's folder,
// each set by the Typst the app carries. Nothing here stands in for Typst, for the engine or
// for the disk. From step 13c Paper is Lite's of its release 0.4.1: what its bar's own two
// menus hold is in the window's **Paper** and **View**, the paper's facts are in the status
// bar, and a run is asked for in the source with ⌘↵.
import type { Page } from "@playwright/test";
import { asked, exportedResults, filesAnswered, ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
/** A script that writes a table for a paper, and prints one result. */
const EXPORTS =
  'let w = dataset(wages).where(year == 2019)\nreport([w.reg(wage ~ educ)]).export("output/fit.typ")\nprint(w.n_rows())\n';
const WRITING = '= Introduction\n\nWe ask.\n\n#include "/output/fit.typ"\n';
const SETTINGS = "title: Wages and schooling\n";

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const place = (page: Page, name: string) => places(page).locator(`[data-place="${name}"]`);
const paper = (page: Page) => page.locator('section[data-place="paper"]');
const pages = (page: Page) => paper(page).getByTestId("paper-page");
const source = (page: Page) => paper(page).locator(".cm-content");
const outline = (page: Page) => paper(page).getByTestId("paper-outline");
const row = (page: Page, path: string) =>
  page.getByRole("navigation", { name: "Files" }).locator(`[data-path="${path}"]`);
const status = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const item = (page: Page, id: string) => menus(page).locator(`[role="menu"] [data-item="${id}"]`);
/** How long Typst may take to start and set a first page, on the slowest Mac. */
const SET = { timeout: 30_000 };
/** How long a window is given to look at its folder of its own accord. */
const A_LOOK = { timeout: 15_000 };

/** Choose an item of the window's Paper menu, or of another. */
async function choose(page: Page, id: string, menu = "Paper"): Promise<void> {
  await menus(page).locator(`[data-menu="${menu}"]`).click();
  await item(page, id).click();
}
/** Choose an item of the window's View menu. */
const view = (page: Page, id: string): Promise<void> => choose(page, id, "View");

/**
 * Keep the window from looking at its folder, as a window that cannot be seen does not, and
 * wait until no look it had begun is still going: every command on a file that it asked has
 * been answered. What another program then writes is met by the window's next writing, and
 * by no look before it.
 */
async function unseen(page: Page): Promise<void> {
  await page.evaluate(() =>
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }),
  );
  await expect
    .poll(async () => {
      const commands = (await asked(page)).filter((one) => one.command.startsWith("files_"));
      const answers = (await filesAnswered(page)).filter((one) => one.startsWith("files_"));
      return commands.length - answers.length;
    })
    .toBe(0);
}
/** The window can be seen again, and looks as it did. */
async function seen(page: Page): Promise<void> {
  await page.evaluate(() => {
    delete (document as { visibilityState?: string }).visibilityState;
  });
}
/** The window opened, and its paper with it from the list of files, its page set. */
async function opened(
  page: Page,
  disk: Parameters<typeof open>[1],
  path: string,
  script: Parameters<typeof open>[3] = {},
): Promise<void> {
  await open(page, disk, {}, script);
  await expect(status(page).locator("[data-engine]")).toHaveText(ZEFF);
  await row(page, "paper").click();
  await row(page, path).click();
  await expect(place(page, "paper")).toHaveAttribute("aria-current", "page");
  await expect(pages(page).first().locator("img")).toBeVisible(SET);
}
/** Type at the end of the source shown. */
async function typeAtEnd(page: Page, text: string): Promise<void> {
  await source(page).click();
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.type(text);
}

test.describe("Paper in a project's window", () => {
  test("makes a paper in the folder, and sets its page with the network cut", async ({
    page,
    project,
  }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    const disk = await project({ [SCRIPT]: "print(1)\n" });
    await open(page, disk);
    // Whatever is asked of another place than the app's own files is refused, and noted.
    const own = new URL(page.url()).origin;
    const elsewhere: string[] = [];
    await page.route(
      (url) => url.origin !== own && url.protocol.startsWith("http"),
      (route) => {
        elsewhere.push(route.request().url());
        return route.abort();
      },
    );
    await place(page, "paper").click();
    await expect(paper(page)).toContainText("None yet. New paper makes one.");
    await choose(page, "pp");
    await paper(page).getByLabel("The new paper's name").fill("wages");
    await paper(page).getByRole("button", { name: "Make", exact: true }).click();
    await expect(pages(page).first().locator("img")).toBeVisible(SET);
    // The two files are on the disk, as Zemp Lite makes them.
    expect(disk.text("paper/wages.typ")).toBe("= Introduction\n\n");
    expect(disk.text("paper/wages.yml")).toContain("title: Wages\n");
    // What is typed is set, and is on the disk.
    await typeAtEnd(page, "Schooling pays.\n\n= Data\n");
    await view(page, "paper-outline");
    await expect(outline(page)).toContainText("Data", SET);
    // Lite's own two menus of the bar are not there: the window has one menu of each name.
    await expect(paper(page).getByRole("button", { name: /^(Paper|View)\b/ })).toHaveCount(0);
    await expect(paper(page).getByRole("button", { name: /^Insert/ })).toBeVisible();
    // The paper's length is in the status bar, a fact a part.
    await expect(status(page).locator('[data-paper="length"]').first()).toHaveText("4 words");
    await expect
      .poll(() => disk.text("paper/wages.typ"))
      .toBe("= Introduction\n\nSchooling pays.\n\n= Data\n");
    await expect(paper(page).getByTestId("shown-file")).toHaveText(/^wages\.typ\s+saved$/);
    expect(elsewhere).toEqual([]);
    expect(faults).toEqual([]);
  });

  test("runs the script behind a table, and sets the paper again with it", async ({
    page,
    project,
  }) => {
    const disk = await project({
      [SCRIPT]: EXPORTS,
      "paper/wages.typ": WRITING,
      "paper/wages.yml": SETTINGS,
    });
    await open(page, disk);
    await row(page, "paper").click();
    await row(page, "paper/wages.typ").click();
    // Typst has no table to set: the place says which script writes it.
    await expect(paper(page).getByTestId("paper-lacking")).toContainText(SCRIPT, SET);
    // A run is asked for in the source, with the key that runs a script in Code.
    await source(page).click();
    await page.keyboard.press("Meta+Enter");
    await expect(pages(page).first().locator("img")).toBeVisible(SET);
    await expect(status(page).locator('[data-paper="from"]')).toHaveText(`table from ${SCRIPT}`);
    await expect(status(page).locator('[data-paper="typst"]').first()).toHaveText(/^Typst \d/);
    // Paper stays in front, and Output's name says that a result has come.
    await expect(place(page, "paper")).toHaveAttribute("aria-current", "page");
    await expect(place(page, "output")).toHaveText("Output (1)");
    expect(disk.text("output/fit.typ")).toContain("table");
    // The script is changed: the table is of the script as it was, and the paper says so.
    await expect(paper(page).getByTestId("paper-stale")).toHaveCount(0);
    await place(page, "code").click();
    await page.locator('[data-place="code"] .cm-content').click();
    await page.keyboard.press("Meta+ArrowDown");
    await page.keyboard.type("// one line more\n");
    await place(page, "paper").click();
    await typeAtEnd(page, "And so.\n");
    await expect(paper(page).getByTestId("paper-stale")).toContainText(SCRIPT, SET);
  });

  test("sets the paper again where another program writes a file of it", async ({
    page,
    project,
  }) => {
    const disk = await project({
      [SCRIPT]: "print(1)\n",
      "paper/wages.typ": '= Introduction\n\n#include "part.typ"\n',
      "paper/part.typ": "= First part\n",
    });
    await opened(page, disk, "paper/wages.typ");
    await view(page, "paper-outline");
    await expect(outline(page)).toContainText("First part");
    // A file the page is set from, and then the paper's own.
    disk.put("paper/part.typ", "= Second part\n");
    await expect(outline(page)).toContainText("Second part", A_LOOK);
    disk.put("paper/wages.typ", '= Opening\n\n#include "part.typ"\n');
    await expect(outline(page)).toContainText("Opening", A_LOOK);
    await expect(source(page)).toContainText("Opening");
  });

  test("asks which to keep where another program changed what is being typed", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "print(1)\n", "paper/wages.typ": "= One\n" });
    await opened(page, disk, "paper/wages.typ");
    // The other program writes between two looks of the window, and the reader types before
    // the next: the window is kept from looking meanwhile, so that the order is this one on
    // the slowest computer too. (A window that looks first shows the changed file, and asks
    // nothing.)
    await unseen(page);
    disk.put("paper/wages.typ", "= Theirs\n");
    await typeAtEnd(page, "mine\n");
    const show = paper(page).getByRole("button", { name: "Show the changed file" });
    await expect(show).toBeVisible();
    expect(disk.text("paper/wages.typ")).toBe("= Theirs\n");
    await show.click();
    await expect(source(page)).toHaveText("= Theirs");
    await expect(show).toHaveCount(0);
    // And the other answer: what was typed is written over the change.
    await unseen(page);
    disk.put("paper/wages.typ", "= Theirs again\n");
    await typeAtEnd(page, "mine\n");
    await paper(page).getByRole("button", { name: "Keep what was typed" }).click();
    await expect.poll(() => disk.text("paper/wages.typ")).toBe("= Theirs\nmine\n");
    // Seen again, the window looks as before: what another program writes is shown.
    await seen(page);
    disk.put("paper/wages.typ", "= Theirs at last\n");
    await expect(source(page)).toHaveText("= Theirs at last", A_LOOK);
  });

  test("shares its settings with Code: what is typed in one is in the other", async ({
    page,
    project,
  }) => {
    const disk = await project({
      [SCRIPT]: "print(1)\n",
      "paper/wages.typ": "= One\n",
      "paper/wages.yml": SETTINGS,
    });
    await opened(page, disk, "paper/wages.typ");
    // The paper's files are in the window's Paper menu, the one shown ticked.
    await menus(page).locator('[data-menu="Paper"]').click();
    await expect(item(page, "paper-writing")).toHaveAttribute("aria-checked", "true");
    await expect(item(page, "paper-settings")).toHaveAttribute("aria-checked", "false");
    await expect(item(page, "paper-references")).toHaveCount(0);
    await item(page, "paper-settings").click();
    await expect(source(page)).toContainText("Wages and schooling");
    await place(page, "code").click();
    await row(page, "paper/wages.yml").click();
    const code = page.locator('[data-place="code"] .cm-content');
    await code.click();
    await page.keyboard.press("Meta+ArrowDown");
    await page.keyboard.type("# from Code\n");
    await place(page, "paper").click();
    await expect(source(page)).toContainText("# from Code");
    await typeAtEnd(page, "# from Paper\n");
    await expect
      .poll(() => disk.text("paper/wages.yml"))
      .toBe(`${SETTINGS}# from Code\n# from Paper\n`);
    await place(page, "code").click();
    await expect(code).toContainText("# from Paper");
    await expect(page.getByRole("region", { name: "The file" }).locator("[data-saved]")).toHaveText(
      "saved",
    );
  });

  test("saves the paper as a PDF where the reader chooses, and closes it", async ({
    page,
    project,
  }) => {
    await opened(
      page,
      await project({ [SCRIPT]: "print(1)\n", "paper/wages.typ": "= One\n" }),
      "paper/wages.typ",
      { resultPlace: "~/Downloads/wages.pdf" },
    );
    await choose(page, "paper-pdf");
    await expect(page.locator("[data-paper-said]")).toHaveText("Saved as ~/Downloads/wages.pdf.");
    const saved = await exportedResults(page);
    expect(saved.map((one) => one.name)).toEqual(["wages.pdf"]);
    expect(saved[0]?.text.startsWith("%PDF-")).toBe(true);
    await choose(page, "paper-close");
    await expect(pages(page)).toHaveCount(0);
    await expect(
      paper(page)
        .getByTestId("paper-row")
        .getByRole("button", { name: /paper\/wages\.typ/ }),
    ).toBeVisible();
    // It has no settings file, and so no template.
    await expect(paper(page).getByTestId("paper-row")).toContainText("None, A4");
    // Nothing of it but the PDF was sent out of the window's folder.
    expect((await asked(page)).filter((one) => one.command === "export_result")).toHaveLength(1);
  });

  test("shows what Typst refuses at its line, and underlines a misspelt word", async ({
    page,
    project,
  }) => {
    await opened(
      page,
      await project({ [SCRIPT]: "print(1)\n", "paper/wages.typ": "= One\n\nA sentnce.\n" }),
      "paper/wages.typ",
    );
    // Spelling is off until the reader asks for it, as in Zemp Lite, and is then kept on.
    await menus(page).locator('[data-menu="View"]').click();
    await expect(item(page, "paper-spelling")).toHaveAttribute("aria-checked", "false");
    await item(page, "paper-spelling").click();
    await expect(paper(page).locator(".cm-zemp-misspelt")).toHaveText("sentnce", SET);
    // The page at the right is a pane of the View menu: hidden, and shown again.
    await menus(page).locator('[data-menu="View"]').click();
    await expect(item(page, "paper-page")).toHaveAttribute("aria-checked", "true");
    await item(page, "paper-page").click();
    await expect(pages(page)).toHaveCount(0);
    await view(page, "paper-page");
    await expect(pages(page).first().locator("img")).toBeVisible(SET);
    await typeAtEnd(page, "#nothing\n");
    await expect(paper(page).getByTestId("paper-standing")).toContainText("(1 error)", SET);
    // The page of the text as it last set stays.
    await expect(pages(page)).toHaveCount(1);
    await page.reload();
    await row(page, "paper").click();
    await row(page, "paper/wages.typ").click();
    await expect(source(page)).toContainText("#nothing");
    await menus(page).locator('[data-menu="View"]').click();
    await expect(item(page, "paper-spelling")).toHaveAttribute("aria-checked", "true");
  });
});
