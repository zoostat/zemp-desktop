// The example projects in the start window (release 0.1, step 27; #443, third amendment;
// #433). The page is the built one, in WebKit and in Chromium, and the zips are those the
// build wrote for the app. Behind the start window stands the bridge of the tests: it gives
// the page an example's zip and makes the folder of it by the core's own code, in a real
// folder, which is then held to what the zip holds. That each example runs to the bytes kept
// and is verified as identical is held by `src/start/examples.node.test.ts`.
import fs from "node:fs";
import path from "node:path";
import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { readZip } from "../../lite/src/project/zip";
import { zipName } from "../../tools/examples.mjs";
import { allUnder, Home, OnDisk } from "../bridge";
import { commands, EXAMPLES, made, projects, rescript, standIn, START, watch } from "./core";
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

/** The eight studies, in the order the owner approved for Zemp Lite. */
const TITLES = [
  "Cholera and the water companies",
  "Two drugs for sleep",
  "The O-rings of the Challenger",
  "Small classes in Tennessee",
  "Working from home at a call centre",
  "The return to schooling",
  "What a training course is worth",
  "Six statements about work",
];

const table = (page: Page): Locator => page.getByRole("table", { name: "Example projects" });
const row = (page: Page, name: string): Locator => table(page).locator(`[data-example="${name}"]`);

async function start(page: Page, home: Home, more: object = {}): Promise<void> {
  await standIn(
    page,
    { window: { ...START, place: home.place }, recents: [], ...more },
    home.bridge,
  );
  await page.goto("/");
  await expect(table(page).locator("tbody tr")).toHaveCount(8);
}

/** What a zip the app carries holds, each file by its path. */
async function shipped(name: string): Promise<Map<string, Uint8Array>> {
  const zip = fs.readFileSync(path.join(EXAMPLES, zipName(name)));
  const { files } = await readZip(zip, { whole: 50_000_000, entries: 200 });
  return new Map(files.map((file) => [file.path, file.bytes]));
}

test.describe("the example projects", () => {
  test("are the eight studies, each with its question, study, data and licence", async ({
    page,
    home,
  }) => {
    const seen = watch(page);
    await start(page, home);
    await expect(page.getByRole("heading", { level: 2 })).toHaveText("Example projects");
    await expect(table(page).getByRole("columnheader")).toHaveText([
      "Project",
      "Study",
      "Data",
      "Licence",
    ]);
    const rows = table(page).locator("tbody tr");
    await expect(rows.locator("b")).toHaveText(TITLES);
    for (const cells of await rows.evaluateAll((all) =>
      all.map((one) => [...one.children].map((cell) => cell.textContent?.trim() ?? "")),
    )) {
      expect(cells).toHaveLength(4);
      for (const cell of cells) expect(cell).not.toBe("");
    }
    // What a press does is said where the pointer rests, and no sentence of it stands there.
    for (const title of await rows.evaluateAll((all) =>
      all.map((one) => one.getAttribute("title")),
    )) {
      expect(title).toBe("Opens a copy of it: a new folder on this computer.");
    }
    // With no project opened yet, the words that say so stand over the examples.
    await expect(projects(page)).toHaveCount(0);
    // The list is in the page: nothing was asked of the core for it, and no zip was read.
    expect(await commands(page)).toEqual(["this_window", "this_window", "recent_projects"]);
    expect(seen.outside()).toEqual([]);
    expect(seen.faults).toEqual([]);
  });

  test("one is opened as a copy in a new folder, and the one the app carries is unchanged", async ({
    page,
    home,
  }) => {
    const seen = watch(page);
    const carried = fs.readFileSync(path.join(EXAMPLES, zipName("cholera")));
    await start(page, home);
    await row(page, "cholera").getByRole("button").click();
    await expect.poll(() => made(page)).toHaveLength(1);
    const [folder = ""] = await made(page);
    expect(path.dirname(folder)).toBe(home.place.folder);

    // The folder holds the study to the byte, and the note of what it is, and nothing else.
    const held = await shipped("cholera");
    expect(allUnder(folder)).toEqual([...held.keys(), ".zemp/package.json"].sort());
    for (const [at, bytes] of held) {
      expect(fs.readFileSync(path.join(folder, at)).equals(bytes), at).toBe(true);
    }
    expect(
      JSON.parse(fs.readFileSync(path.join(folder, ".zemp/package.json"), "utf8")),
    ).toMatchObject({ file: "study-cholera.zip", shown: true, study: true });

    // A copy changed by its reader is the reader's: the next press gives the study again, in a
    // folder of its own, and the app's own zip is as it was.
    fs.writeFileSync(path.join(folder, "README.md"), "mine now");
    await expect(row(page, "cholera").getByRole("button")).toBeEnabled();
    await row(page, "cholera").locator("td").first().click();
    await expect.poll(() => made(page)).toHaveLength(2);
    const second = (await made(page))[1] ?? "";
    expect(second).toBe(`${folder} 2`);
    expect(
      fs
        .readFileSync(path.join(second, "README.md"))
        .equals(held.get("README.md") ?? new Uint8Array()),
    ).toBe(true);
    expect(fs.readFileSync(path.join(folder, "README.md"), "utf8")).toBe("mine now");
    expect(fs.readFileSync(path.join(EXAMPLES, zipName("cholera"))).equals(carried)).toBe(true);
    expect(seen.outside()).toEqual([]);
    expect(seen.faults).toEqual([]);

    // And the copy opens as a project does.
    const disk = await OnDisk.at(second);
    try {
      const window = await page.context().newPage();
      await standIn(window, { window: windowOf(disk, { shown: "~/copy" }) }, disk.bridge);
      await window.goto("/");
      for (const at of ["data", "paper", "scripts", "scripts/1_houses.zeff", "zeff.toml"]) {
        await expect.poll(() => listed(window), at).toContain(at);
      }
    } finally {
      await disk.close();
    }
  });

  test("one is opened from the keyboard, once for one press", async ({ page, home }) => {
    await start(page, home, { slow: { example_zip: 400 } });
    const button = row(page, "orings").getByRole("button");
    await button.focus();
    await page.keyboard.press("Enter");
    // While it is being made, no example can be pressed.
    await expect(row(page, "star").getByRole("button")).toBeDisabled();
    await page.keyboard.press("Enter");
    await expect.poll(() => made(page)).toHaveLength(1);
    await expect(button).toBeEnabled();
    expect((await commands(page)).filter((one) => one === "example_zip")).toHaveLength(1);
  });

  test("with no usual place for projects, the reader chooses one, or nothing is made", async ({
    page,
    home,
  }) => {
    await start(page, home, { window: { ...START, place: null }, placeChosen: null });
    await row(page, "orings").getByRole("button").click();
    await expect.poll(() => commands(page)).toContain("choose_place");
    await expect(row(page, "orings").getByRole("button")).toBeEnabled();
    expect(await commands(page)).not.toContain("example_zip");
    expect(await made(page)).toEqual([]);

    await rescript(page, { placeChosen: home.placeAt("Desktop") });
    await row(page, "orings").getByRole("button").click();
    await expect.poll(() => made(page)).toHaveLength(1);
    expect(path.dirname((await made(page))[0] ?? "")).toBe(home.at("Desktop"));
  });

  test("one that is not in the app says so under its name, and leaves nothing", async ({
    page,
    home,
  }) => {
    await start(page, home, { examples: home.at("nowhere") });
    await row(page, "star").getByRole("button").click();
    await expect(row(page, "star").getByRole("alert")).toHaveText(
      "The example project `star` is not in this copy of Zemp Desktop, so it was not opened. A new copy of the app has it.",
    );
    await expect(table(page).getByRole("alert")).toHaveCount(1);
    expect(home.all("Documents")).toEqual([]);
    // The next press is answered afresh, and the words go.
    await rescript(page, { examples: EXAMPLES });
    await row(page, "orings").getByRole("button").click();
    await expect.poll(() => made(page)).toHaveLength(1);
    await expect(table(page).getByRole("alert")).toHaveCount(0);
  });
});
