// A project that names another engine than the one the app carries (release 0.1, step 27b). The
// page is the built one, in WebKit and in Chromium, and a script run here is run by the real
// engine program on a real folder: so the refusal is the engine's own, and so is the run after
// the project is moved.
import type { Page } from "@playwright/test";
import kept from "../kept/zeff-new.json" with { type: "json" };
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const CARRIED = kept.engine;
const TOML =
  '# The wages of a town\n[project]\nname = "Wages panel"\nzeff = "0.10.0"   # as published\nedition = "preview"\n';
const MOVED = TOML.replace('"0.10.0"', `"${CARRIED}"`);
const SAID = `This project names Zeff 0.10.0 in its zeff.toml, and Zemp Desktop runs Zeff ${CARRIED}. A project runs only on the engine it names.`;
const DONE = `This project now names Zeff ${CARRIED}. It named 0.10.0. Run it to see its results on this engine.`;

const other = (page: Page) => page.locator("[data-other-engine]");
const moved = (page: Page) => page.locator("[data-moved-engine]");
const move = (page: Page) => page.getByRole("button", { name: `Move to Zeff ${CARRIED}` });
const output = (page: Page) => page.getByRole("region", { name: "Output" });
const code = (page: Page) =>
  page.getByRole("navigation", { name: "Places" }).locator('[data-place="code"]');
const runAll = (page: Page) => page.locator("button[data-run]");

test.describe("a project that names another engine", () => {
  test("is refused by a run in the engine's words, moved by one press, and runs", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "print(6 * 7)\n" });
    disk.put("zeff.toml", TOML);
    await open(page, disk);
    await expect(other(page).locator("p")).toHaveText(SAID);

    await runAll(page).click();
    await expect(output(page)).toContainText("Z0710");
    await expect(output(page)).not.toContainText("42");
    expect(disk.text("zeff.toml")).toBe(TOML);

    await expect(move(page)).toHaveAttribute(
      "title",
      "Writes this version in the line of zeff.toml that names the engine, and changes nothing else.",
    );
    await move(page).click();
    await expect(moved(page).locator("p")).toHaveText(DONE);
    await expect(other(page)).toHaveCount(0);
    // One line of the file is another, and the rest is as it was, byte for byte.
    expect(disk.text("zeff.toml")).toBe(MOVED);
    expect(disk.text(SCRIPT)).toBe("print(6 * 7)\n");

    await code(page).click();
    await runAll(page).click();
    await expect(output(page)).toContainText("42");
    await expect(output(page)).not.toContainText("Z0710");
    await moved(page).getByRole("button", { name: "Close" }).click();
    await expect(moved(page)).toHaveCount(0);
  });

  test("with its zeff.toml in the editor, is moved there and saved", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: "print(6 * 7)\n" });
    disk.put("zeff.toml", TOML.replaceAll("\n", "\r\n"));
    await open(page, disk);
    await page
      .getByRole("navigation", { name: "Files" })
      .getByRole("button", { name: "zeff.toml" })
      .click();
    await expect(page.locator(".cm-line")).toHaveText(TOML.split("\n"));
    await move(page).click();
    await expect(page.locator(".cm-line")).toHaveText(MOVED.split("\n"));
    await expect(moved(page).locator("p")).toHaveText(DONE);
    await expect.poll(() => disk.text("zeff.toml")).toBe(MOVED.replaceAll("\n", "\r\n"));
  });

  test("is told as soon as the file names it, whoever wrote it, and no longer once it does not", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: "print(6 * 7)\n" });
    await open(page, disk);
    await expect(page.getByRole("contentinfo", { name: "Status" })).toContainText("Zeff");
    await expect(page.locator(".cm-line").first()).toBeVisible();
    await expect(other(page)).toHaveCount(0);
    await expect(moved(page)).toHaveCount(0);
    const own = disk.text("zeff.toml") ?? "";

    disk.put("zeff.toml", TOML);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(other(page).locator("p")).toHaveText(SAID);
    disk.put("zeff.toml", own);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(other(page)).toHaveCount(0);
    await expect(moved(page)).toHaveCount(0);
  });

  test("that cannot be written says so, and is not said to be moved", async ({ page, project }) => {
    const disk = await project({ [SCRIPT]: "print(6 * 7)\n" });
    disk.put("zeff.toml", TOML);
    await open(page, disk, {}, { fails: ["files_write"] });
    await move(page).click();
    await expect(page.getByText("the core could not answer files_write")).toBeVisible();
    await expect(other(page)).toHaveCount(1);
    await expect(moved(page)).toHaveCount(0);
    expect(disk.text("zeff.toml")).toBe(TOML);
  });
});
