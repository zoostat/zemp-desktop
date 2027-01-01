// Paper (release 0.1, step 11c): Zemp Lite's Paper over the papers of the project's folder,
// each set by the Typst the app carries. Nothing here stands in for Typst, for the engine or
// for the disk.
import type { Page } from "@playwright/test";
import { asked, exportedResults, ZEFF } from "./core";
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
/** How long Typst may take to start and set a first page, on the slowest Mac. */
const SET = { timeout: 30_000 };
/** How long a window is given to look at its folder of its own accord. */
const A_LOOK = { timeout: 15_000 };

async function choose(page: Page, id: string): Promise<void> {
  const menus = page.getByRole("menubar", { name: "Menus" });
  await menus.locator('[data-menu="Paper"]').click();
  await menus.locator(`[role="menu"] [data-item="${id}"]`).click();
}
/** The window opened, and its paper with it from the list of files, its page set. */
async function opened(
  page: Page,
  disk: Parameters<typeof open>[1],
  path: string,
  script: Parameters<typeof open>[3] = {},
): Promise<void> {
  await open(page, disk, {}, script);
  await expect(
    page.getByRole("contentinfo", { name: "Status" }).locator("[data-engine]"),
  ).toHaveText(ZEFF);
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
    await expect(paper(page)).toContainText("This project has no paper yet.");
    await choose(page, "pp");
    await paper(page).getByLabel("The new paper's name").fill("wages");
    await paper(page).getByRole("button", { name: "Make", exact: true }).click();
    await expect(pages(page).first().locator("img")).toBeVisible(SET);
    // The two files are on the disk, as Zemp Lite makes them.
    expect(disk.text("paper/wages.typ")).toBe("= Introduction\n\n");
    expect(disk.text("paper/wages.yml")).toContain("title: Wages\n");
    // What is typed is set, and is on the disk.
    await typeAtEnd(page, "Schooling pays.\n\n= Data\n");
    await paper(page).getByRole("button", { name: "Outline", exact: true }).first().click();
    await expect(outline(page)).toContainText("Data", SET);
    await expect
      .poll(() => disk.text("paper/wages.typ"))
      .toBe("= Introduction\n\nSchooling pays.\n\n= Data\n");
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
    await paper(page).getByTestId("run").click();
    await expect(pages(page).first().locator("img")).toBeVisible(SET);
    await expect(paper(page).getByTestId("paper-from")).toContainText(SCRIPT);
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
    await paper(page).getByRole("button", { name: "Outline", exact: true }).first().click();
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
    disk.put("paper/wages.typ", "= Theirs\n");
    await typeAtEnd(page, "mine\n");
    const show = paper(page).getByRole("button", { name: "Show the changed file" });
    await expect(show).toBeVisible();
    expect(disk.text("paper/wages.typ")).toBe("= Theirs\n");
    await show.click();
    await expect(source(page)).toHaveText("= Theirs");
    await expect(show).toHaveCount(0);
    // And the other answer: what was typed is written over the change.
    disk.put("paper/wages.typ", "= Theirs again\n");
    await typeAtEnd(page, "mine\n");
    await paper(page).getByRole("button", { name: "Keep what was typed" }).click();
    await expect.poll(() => disk.text("paper/wages.typ")).toBe("= Theirs\nmine\n");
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
    await paper(page).getByRole("button", { name: "Settings", exact: true }).click();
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
    await expect(paper(page).getByRole("button", { name: "paper/wages.typ" })).toBeVisible();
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
    await paper(page).getByTestId("paper-spelling").click();
    await expect(paper(page).locator(".cm-zemp-misspelt")).toHaveText("sentnce", SET);
    await typeAtEnd(page, "#nothing\n");
    await expect(paper(page).getByTestId("paper-problems")).toContainText("1", SET);
    await expect(paper(page).getByTestId("paper-standing")).toBeVisible();
    // The page of the text as it last set stays.
    await expect(pages(page)).toHaveCount(1);
    await page.reload();
    await row(page, "paper").click();
    await row(page, "paper/wages.typ").click();
    await expect(paper(page).getByTestId("paper-spelling")).toHaveAttribute("aria-pressed", "true");
  });
});
