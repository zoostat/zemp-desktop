// The Output place (release 0.1, step 9a; `docs/design/window.md`, "The four places"): the
// results of a run in order, set as a report, each under the statement that made it; what
// the engine printed and said, to the byte; the chosen result marked by a bar at its left;
// and on a result Show in Code, Copy and Export. From step 9b: a plot as the engine draws it,
// its export, Stop for what lasts once a run is over, and the report of a problem. The page
// is the built one, and behind it is the real engine program on a real project
// (`running.spec.ts`).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { NO_CLOCK } from "../bridge";
import { asked, exportedResults, ZEFF } from "./core";
import { expect, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const PAY = "id,wage\n1,10\n2,20\n3,30\n";
/** Zemp Lite's example, with what the engine prints and says of it as Lite holds them. */
const example = (file: string): string =>
  readFileSync(`lite/tests/scripts/example/${file}`, "utf8");
/** Three results: a count over three lines, a summary, and a line printed. */
const THREE =
  'let pay = import("data/pay.csv")\npay\n  .where(wage > 10)\n  .n_rows()\npay.summary([wage])\nprint("done")\n';
/** A statement that fails while the script runs, after one that printed. */
const FAILS = 'print("before")\nlet gone = import("data/none.csv")\nprint("never")\n';
/** A script the engine's check refuses: nothing of it is run. */
const REFUSED = 'print("a")\nprint("b"\n';
/** A run that goes on until it is stopped. */
const SLOW =
  'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n';

/** A plot bound to a name and printed nowhere. */
const BOUND =
  "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
  "let shape = pay.plot(x: educ, y: wage).points()\n";
/** A plot printed, which the script also writes itself at the size Output shows it. */
const EXPORTED =
  "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
  "let shape = pay.plot(x: educ, y: wage).points()\nshape\n" +
  'shape.export("output/figure.svg", size: [183, 110])\n';
/** Twelve plots of some eighteen thousand points each: drawing them all takes seconds. */
const MANY =
  "let wages = dataset(wages)\n" +
  Array.from({ length: 12 }, () => "wages.scatter(educ, log(wage))\n").join("");
/**
 * A failure the engine names as its own, where the engine programs are started with a clock
 * that cannot be read (`NO_CLOCK`): no script brings such a failure about by itself.
 */
const INTERNAL = 'let pay = import("data/pay.csv")\nprint(pay.n_rows())\nprint(today())\n';
/**
 * The same failure after a second or two of work on a quick computer, so that the report of it
 * takes as long: long enough to be said at the foot, and short enough for a slow computer.
 */
const SLOW_INTERNAL =
  "let counts = [for i in 1..2000 {\n    dataset(wages).where(year == 2015).n_rows()\n}]\n" +
  "print(today())\n";

const place = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const report = (page: Page) => page.getByRole("region", { name: "Results" });
const results = (page: Page) => report(page).locator("[data-result]");
const result = (page: Page, id: string) => report(page).locator(`[data-result="${id}"]`);
const act = (page: Page, id: string, which: "show" | "copy" | "export" | "report") =>
  result(page, id).locator(`[data-act="${which}"]`);
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const item = (page: Page, id: string) => menus(page).locator(`[role="menu"] [data-item="${id}"]`);
const plot = (page: Page) => report(page).locator("[data-plot]");
/** The figure of a result, as the engine's SVG: what the picture shown is drawn from. */
const svgOf = async (page: Page, id: string): Promise<string> => {
  const src = (await result(page, id).locator("[data-plot] img").getAttribute("src")) ?? "";
  const head = "data:image/svg+xml;charset=utf-8,";
  expect(src.startsWith(head)).toBe(true);
  return decodeURIComponent(src.slice(head.length));
};
const sha256 = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");

/** The window, opened with its engine there, and its script run to the end: Output is in front. */
async function ran(
  page: Page,
  disk: Parameters<typeof open>[1],
  script: Parameters<typeof open>[3] = {},
): Promise<void> {
  await open(page, disk, {}, script);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
  await page.locator("button[data-run]").click();
  await expect(place(page, "output")).toHaveAttribute("aria-current", "page", {
    timeout: 60_000,
  });
  await expect(report(page).locator("[data-ended]")).not.toHaveAttribute("data-ended", "none");
}

test.describe("Output", () => {
  test("sets the results of a run in order, each under its statement, and each text is the engine's to the byte", async ({
    page,
    project,
  }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    const text = example("scripts/main.zeff");
    await ran(page, await project({ [SCRIPT]: text }));
    await expect(report(page).locator("[data-ended]")).toHaveAttribute("data-ended", "0");
    // One result for each statement that printed or was spoken of, in the script's order.
    const lines = [8, 12, 13, 16, 17, 20, 21];
    await expect(results(page)).toHaveCount(lines.length);
    expect(
      await results(page).evaluateAll((all) => all.map((one) => one.getAttribute("data-result"))),
    ).toEqual(lines.map(String));
    await expect(report(page).locator("[data-where]")).toHaveText(lines.map((n) => `line ${n}`));
    // Each stands under its statement, as the script has it.
    expect(await report(page).locator("[data-statement]").allTextContents()).toEqual(
      lines.map((n) => text.split("\n")[n - 1]),
    );
    // What was printed and what the engine said: end to end, the run's whole, to the byte.
    expect((await report(page).locator("[data-printed]").allTextContents()).join("")).toBe(
      example("expected/stdout.txt"),
    );
    expect((await report(page).locator("[data-said]").allTextContents()).join("")).toBe(
      example("expected/stderr.txt"),
    );
    // Within a result, what the engine said of the statement stands over what it printed.
    const first = result(page, "8");
    expect(await first.locator("[data-said]").textContent()).toBe(
      example("expected/stderr.txt").split("\n")[0] + "\n",
    );
    expect(
      (await first.locator("[data-printed]").textContent())?.startsWith("summary: by female\n"),
    ).toBe(true);
    // The foot counts them, and one rule lies between one result and the next.
    await expect(foot(page).locator("[data-results]")).toHaveText("7 results");
    for (const side of ["border-top-left-radius", "border-bottom-right-radius"]) {
      await expect(first).toHaveCSS(side, "0px");
    }
    await expect(first).toHaveCSS("border-bottom-width", "1px");
    await expect(first).toHaveCSS("box-shadow", "none");
    expect(faults).toEqual([]);
  });

  test("marks the chosen result by a bar at its left, and shows the digest of each printed text", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }));
    // The import, of which the engine notes what it read; the count; the summary; the line.
    await expect(report(page).locator("[data-where]")).toHaveText([
      "line 1",
      "lines 2 to 4",
      "line 5",
      "line 6",
    ]);
    expect(await result(page, "2").locator("[data-statement]").textContent()).toBe(
      "pay\n  .where(wage > 10)\n  .n_rows()",
    );
    // None is chosen until the reader chooses one.
    await expect(report(page).locator('[aria-current="true"]')).toHaveCount(0);
    const clear = "rgba(0, 0, 0, 0)";
    await expect(result(page, "5")).toHaveCSS("border-left-color", clear);
    await result(page, "5").locator("[data-printed]").click();
    await expect(result(page, "5")).toHaveAttribute("aria-current", "true");
    await expect(result(page, "5")).toHaveCSS("border-left-color", "rgb(36, 72, 168)");
    await expect(result(page, "5")).toHaveCSS("border-left-width", "3px");
    await expect(report(page).locator('[aria-current="true"]')).toHaveCount(1);
    // Another is chosen in its place, by the keys as by the pointer.
    await result(page, "6").focus();
    await expect(result(page, "6")).toHaveAttribute("aria-current", "true");
    await expect(result(page, "5")).toHaveCSS("border-left-color", clear);

    // Each printed text has its digest: SHA-256 of its bytes, shown by its first eight digits.
    for (const id of ["2", "5", "6"]) {
      const printed = (await result(page, id).locator("[data-printed]").textContent()) ?? "";
      const digest = sha256(printed);
      await expect(result(page, id).locator("[data-digest]")).toHaveAttribute(
        "data-digest",
        digest,
      );
      await expect(result(page, id).locator("[data-digest]")).toHaveText(
        `digest ${digest.slice(0, 4)} ${digest.slice(4, 8)}`,
      );
      await expect(result(page, id).locator("[data-digest]")).toHaveAttribute(
        "title",
        `SHA-256 of the printed text: ${digest}`,
      );
    }
    expect(await result(page, "2").locator("[data-printed]").textContent()).toBe("2\n");
    // A result that printed nothing has none.
    await expect(result(page, "1").locator("[data-digest]")).toHaveCount(0);
  });

  test("Show in Code brings the statement into sight in Code", async ({ page, project }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }));
    await act(page, "5", "show").click();
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".cm-activeLine")).toHaveText("pay.summary([wage])");
    // Output is as it was left: the result is still chosen.
    await place(page, "output").click();
    await expect(result(page, "5")).toHaveAttribute("aria-current", "true");
    await act(page, "2", "show").click();
    await expect(page.locator(".cm-activeLine")).toHaveText("pay");
  });

  test("Copy takes what the statement printed, as it is, and what the engine said where it printed nothing", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }));
    const printed = (await result(page, "5").locator("[data-printed]").textContent()) ?? "";
    expect(printed.startsWith("summary: pay\n")).toBe(true);
    await act(page, "5", "copy").click();
    await expect(report(page).locator("[data-did]")).toHaveText("Copied what it printed, line 5");
    const noted = (await result(page, "1").locator("[data-said]").textContent()) ?? "";
    expect(noted).toMatch(/^note: /);
    await act(page, "1", "copy").click();
    await expect(report(page).locator("[data-did]")).toHaveText(
      "Copied what the engine said, line 1",
    );
    const copied = (await asked(page)).filter((one) => one.command === "copy_text");
    expect(copied.map((one) => one.args["text"])).toEqual([printed, noted]);
  });

  test("Export saves the same text as a file where the reader chooses, and says where", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }), {
      resultPlace: "~/Downloads/summary of pay.txt",
    });
    const printed = (await result(page, "5").locator("[data-printed]").textContent()) ?? "";
    await act(page, "5", "export").click();
    await expect(report(page).locator("[data-did]")).toHaveText(
      "Exported as `~/Downloads/summary of pay.txt`",
    );
    // The file is the printed text and no more: its digest is the one the result shows.
    const saved = await exportedResults(page);
    expect(saved).toEqual([{ name: "main-line-5.txt", text: printed }]);
    await expect(result(page, "5").locator("[data-digest]")).toHaveAttribute(
      "data-digest",
      sha256(saved[0]?.text ?? ""),
    );
  });

  test("Export says nothing where no place is chosen", async ({ page, project }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }));
    await act(page, "6", "export").click();
    await expect
      .poll(async () => (await asked(page)).filter((one) => one.command === "export_result"))
      .toEqual([{ command: "export_result", args: { name: "main-line-6.txt", bytes: 5 } }]);
    await expect(report(page).locator("[data-did]")).toHaveCount(0);
    await expect(page.locator("[role='status'] p")).toHaveCount(0);
    expect(await exportedResults(page)).toEqual([]);
    // Another export can be asked for at once.
    await act(page, "5", "export").click();
    await expect
      .poll(async () => (await asked(page)).filter((one) => one.command === "export_result"))
      .toHaveLength(2);
  });

  test("Export says the core's own sentence where the file is not saved", async ({
    page,
    project,
  }) => {
    const refusal = {
      code: "system",
      said: "The result was not exported: `~/Downloads/main-line-6.txt` could not be written (No space left on device (os error 28)). Nothing was saved, and what was there before is as it was.",
    };
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }), {
      resultRefused: refusal,
    });
    await act(page, "6", "export").click();
    await expect(page.locator("[role='status'] p")).toHaveText([refusal.said]);
    await expect(report(page).locator("[data-did]")).toHaveCount(0);
    expect(await exportedResults(page)).toEqual([]);
  });

  test("has the chosen result's actions in its Results menu, which says so while none is chosen", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }));
    await menus(page).locator('[data-menu="Results"]').click();
    const menu = menus(page).getByRole("menu", { name: "Results" });
    await expect(menu.getByRole("menuitem")).toHaveText(["Show in Code", "Copy", /Export\s*ex/]);
    await expect(menu.getByRole("group")).toHaveAttribute("aria-label", "The chosen result");
    for (const id of ["show-in-code", "copy-result"]) {
      await expect(item(page, id)).toHaveAttribute("aria-disabled", "true");
      await expect(item(page, id)).toHaveAttribute("title", "No result is chosen.");
    }
    await expect(item(page, "ex")).toHaveAttribute("aria-disabled", "true");
    await expect(item(page, "ex")).toHaveAttribute("title", "No result of a statement is chosen.");
    await page.keyboard.press("Escape");
    await result(page, "6").click();
    await menus(page).locator('[data-menu="Results"]').click();
    await expect(item(page, "copy-result")).toHaveAttribute("aria-disabled", "false");
    await item(page, "copy-result").click();
    await expect(report(page).locator("[data-did]")).toHaveText("Copied what it printed, line 6");
    expect(
      (await asked(page))
        .filter((one) => one.command === "copy_text")
        .map((one) => one.args["text"]),
    ).toEqual(["done\n"]);
    await menus(page).locator('[data-menu="Results"]').click();
    await item(page, "show-in-code").click();
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".cm-activeLine")).toHaveText('print("done")');
  });

  test("shows a statement that failed with the engine's own message, under what ran before it", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: FAILS }));
    await expect(report(page).locator("[data-how]")).toHaveText("stopped by an error");
    await expect(report(page).locator("[data-where]")).toHaveText(["line 1", "line 2"]);
    expect(await result(page, "1").locator("[data-printed]").textContent()).toBe("before\n");
    await expect(result(page, "1").locator("[data-failed-here]")).toHaveCount(0);
    const failed = result(page, "2");
    await expect(failed.locator("[data-failed-here]")).toHaveText("failed");
    expect(await failed.locator("[data-statement]").textContent()).toBe(
      'let gone = import("data/none.csv")',
    );
    const message = (await failed.locator("[data-said]").textContent()) ?? "";
    expect(message).toMatch(/^error\[Z\d{4}\]: /);
    expect(message).toContain("data/none.csv");
    await expect(failed.locator("[data-said] pre")).toHaveClass(/error/);
    await expect(failed.locator("[data-printed], [data-digest]")).toHaveCount(0);
    // Copy takes the message as the engine wrote it.
    await act(page, "2", "copy").click();
    expect(
      (await asked(page))
        .filter((one) => one.command === "copy_text")
        .map((one) => one.args["text"]),
    ).toEqual([message]);
    await expect(foot(page).locator("[data-results]")).toHaveText("2 results");
  });

  test("shows what the engine's check found in a script it did not run, as a result of no line", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: REFUSED }));
    await expect(results(page)).toHaveCount(1);
    const found = result(page, "check");
    await expect(found.locator("[data-where]")).toHaveText("before the run");
    await expect(found.locator("[data-statement]")).toHaveCount(0);
    expect(await found.locator("[data-said]").textContent()).toMatch(/^error\[Z\d{4}\]: /);
    await expect(found.locator("[data-failed-here]")).toHaveText("failed");
    await expect(act(page, "check", "show")).toBeDisabled();
    await expect(act(page, "check", "show")).toHaveAttribute(
      "title",
      "This result is of no line of the script.",
    );
    await expect(act(page, "check", "copy")).toBeEnabled();
  });

  test("shows the results of a run as they come, and says of one the run was stopped under that it was stopped", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: THREE, "data/pay.csv": PAY });
    await ran(page, disk);
    await result(page, "6").click();
    // Another program writes a slow script over this one, and it is run.
    disk.put(SCRIPT, SLOW);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await place(page, "code").click();
    await expect(page.locator(".cm-line").first()).toHaveText('print("started")');
    await page.locator("button[data-run]").click();
    await expect(page.locator("[data-going]")).toHaveText(/pass [\d,]+ of 200,000$/);
    // Output shows this run and no other while it goes: no result of the run before it.
    await place(page, "output").click();
    await expect(report(page)).toHaveAttribute("aria-busy", "true");
    await expect(report(page).locator("[data-how]")).toHaveText("running");
    await expect(report(page).locator("[data-where]")).toHaveText(["line 1"]);
    expect(await result(page, "1").locator("[data-printed]").textContent()).toBe("started\n");
    await expect(report(page).locator('[aria-current="true"], [data-digest]')).toHaveCount(0);
    await expect(foot(page).locator("[data-results]")).toHaveText("1 result");
    // Stopped: what it printed stays, and nothing is said to have failed.
    await place(page, "code").click();
    await menus(page).locator('[data-menu="Script"]').click();
    await item(page, "stop").click();
    await expect(report(page).locator("[data-how]")).toHaveText("stopped");
    await expect(report(page)).toHaveAttribute("aria-busy", "false");
    await expect(report(page).locator("[data-where]")).toHaveText(["line 1"]);
    await expect(report(page).locator("[data-failed-here]")).toHaveCount(0);
    await expect(result(page, "1").locator("[data-digest]")).toHaveAttribute(
      "data-digest",
      sha256("started\n"),
    );
  });

  test("shows a plot under its statement as the engine drew it, in the window's light and in its dark", async ({
    page,
    project,
  }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    await ran(page, await project({ [SCRIPT]: example("scripts/main.zeff") }));
    // The two plots of Lite's example, each where it is printed: under the name alone on
    // its line, and not also where the name is bound.
    await expect(plot(page)).toHaveCount(2);
    await expect(results(page)).toHaveCount(7);
    await expect(result(page, "17").locator("[data-plot] img")).toHaveAttribute(
      "alt",
      "Plot: w2010, log(wage) against educ",
    );
    await expect(result(page, "16").locator("[data-plot]")).toHaveCount(0);
    await expect(result(page, "21").locator("[data-plot]")).toHaveCount(1);
    // The figure is the engine's own SVG, shown as a picture and drawn in full.
    const figure = result(page, "17").locator("[data-plot]");
    await expect(figure).toHaveAttribute("data-plot", "light");
    const light = await svgOf(page, "17");
    expect(light.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns=')).toBe(true);
    expect(light).toContain('width="518.74pt" height="311.811pt"');
    await expect
      .poll(() => figure.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    // It stands under what the statement printed, and has the ground it painted itself.
    const [print, drawn] = [
      await result(page, "17").locator("[data-printed]").boundingBox(),
      await figure.boundingBox(),
    ];
    expect(drawn?.y).toBeGreaterThanOrEqual((print?.y ?? 0) + (print?.height ?? 0));
    await expect(figure).toHaveCSS("background-color", "rgb(255, 255, 255)");
    for (const side of ["border-top-left-radius", "border-top-width"]) {
      await expect(figure).toHaveCSS(side, "0px");
    }

    // A figure read for Data is a run of the same script: the plots stay as they were.
    await place(page, "data").click();
    await page
      .getByRole("columnheader", { name: "wage", exact: true })
      .getByRole("button")
      .first()
      .click();
    await expect(page.getByRole("region", { name: "Summary" }).locator("dl")).toBeVisible();
    await place(page, "output").click();
    expect(await svgOf(page, "17")).toBe(light);

    // In the dark the same plot is the engine's drawing for the dark, with nothing asked.
    await menus(page).locator('[data-menu="View"]').click();
    await item(page, "theme-dark").click();
    await expect(figure).toHaveAttribute("data-plot", "dark");
    const dark = await svgOf(page, "17");
    expect(dark).not.toBe(light);
    expect(dark).toContain('width="518.74pt" height="311.811pt"');
    await expect(figure).toHaveCSS("background-color", "rgb(21, 23, 29)");
    expect(faults).toEqual([]);
  });

  test("counts a plot that is bound to a name and printed nowhere as a result, with its figure", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: BOUND }));
    await expect(plot(page)).toHaveCount(1);
    await expect(report(page).locator("[data-where]")).toHaveText(["line 2"]);
    expect(await result(page, "2").locator("[data-statement]").textContent()).toBe(
      "let shape = pay.plot(x: educ, y: wage).points()",
    );
    await expect(
      result(page, "2").locator("[data-printed], [data-said], [data-digest]"),
    ).toHaveCount(0);
    await expect(result(page, "2").locator("[data-plot] img")).toHaveAttribute(
      "alt",
      "Plot: shape",
    );
    await expect(foot(page).locator("[data-results]")).toHaveText("1 result");
  });

  test("Export of a plot saves it as the engine's own `export` writes it, byte for byte", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: EXPORTED });
    await ran(page, disk, { resultPlace: "~/Downloads/shape.svg" });
    await expect(plot(page)).toHaveCount(1);
    await expect(act(page, "3", "export")).toHaveAttribute(
      "title",
      "Saves this plot as an SVG file, where you choose.",
    );
    await act(page, "3", "export").click();
    await expect(report(page).locator("[data-did]")).toHaveText(
      "Exported as `~/Downloads/shape.svg`",
    );
    const saved = await exportedResults(page);
    expect(saved.map((one) => one.name)).toEqual(["main-line-3.svg"]);
    // The script wrote the same plot itself, at the size Output shows it.
    const own = disk.text("output/figure.svg");
    expect(own?.startsWith("<?xml")).toBe(true);
    expect(saved[0]?.text).toBe(own);
    // What is shown is another drawing of it, for the screen.
    expect(await svgOf(page, "3")).not.toBe(own);
  });

  test("offers Stop at the foot while plots are drawn, and says of each plot not drawn that it was not", async ({
    page,
    project,
  }) => {
    await open(page, await project({ [SCRIPT]: MANY }));
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await page.locator("button[data-run]").click();
    // The run is over and Output in front while its plots are still being drawn.
    await expect(foot(page).locator("[data-doing]")).toHaveText(
      /^scripts\/main\.zeff: Drawing plot \d+ of 12$/,
      { timeout: 60_000 },
    );
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    await expect(report(page).locator("[data-how]")).toHaveText("ran");
    await expect(page.locator("button[data-run]")).toBeDisabled();
    const stop = foot(page).locator('button[data-ends="stop"]');
    await expect(stop).toHaveText("Stop");
    await expect(stop).toHaveAttribute(
      "title",
      "Ends the engine at once. The plots not yet drawn are not shown, and the frames of the run go with the engine.",
    );
    await stop.click();
    await expect(foot(page).locator("[data-doing]")).toHaveCount(0);
    // Every plot is accounted for: drawn, or said not to be; and the run stands as it ended.
    const [drawn, undrawn] = [
      await plot(page).count(),
      await report(page).locator("[data-plot-said]").count(),
    ];
    expect(drawn + undrawn).toBe(12);
    expect(undrawn).toBeGreaterThan(0);
    await expect(report(page).locator("[data-plot-said]").first()).toHaveText(
      "The engine was ended before this plot was drawn. Run the script again to see it.",
    );
    await expect(report(page).locator("[data-how]")).toHaveText("ran");
    await expect(report(page).locator("[data-stopped]")).toHaveCount(0);
    await expect(page.locator("button[data-run]")).toBeEnabled();
  });

  test("builds the report of a problem the engine names as its own, shows it whole, and saves it where the reader chooses", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: INTERNAL, "data/pay.csv": PAY }, [], NO_CLOCK), {
      resultPlace: "~/Downloads/report.md",
    });
    // The failure is the engine's own: its code begins with Z9.
    const failed = result(page, "3");
    expect(await failed.locator("[data-said]").textContent()).toMatch(/^error\[Z9001\]: /);
    await expect(failed.getByRole("button")).toHaveText([
      "Show in Code",
      "Change",
      "Copy",
      "Export",
      "Report a problem",
    ]);
    // No other result has it.
    await expect(report(page).locator('[data-act="report"]')).toHaveCount(1);
    await expect(report(page).locator("[data-problem]")).toHaveCount(0);
    await act(page, "3", "report").click();
    const problem = failed.getByRole("region", { name: "Report of the problem" });
    await expect(problem.locator("[data-report-said]")).toHaveText(
      "The report keeps 1 of the script's 3 statements. Nothing is sent.",
    );
    const text = (await problem.locator("[data-report]").textContent()) ?? "";
    expect(text.startsWith("# Zeff bug report: an internal error\n")).toBe(true);
    expect(text).toContain("    print(today())\n");
    expect(text).not.toContain("1,10");
    // Nothing was saved or asked of the core by building it.
    expect((await asked(page)).filter((one) => one.command === "export_result")).toEqual([]);
    await problem.getByRole("button", { name: "Save the report" }).click();
    await expect(report(page).locator("[data-did]")).toHaveText(
      "Exported as `~/Downloads/report.md`",
    );
    const saved = await exportedResults(page);
    expect(saved.map((one) => one.name)).toEqual([
      expect.stringMatching(/^main-Z9001-[0-9a-f]{8}\.md$/),
    ]);
    expect(saved[0]?.text).toBe(text);
    await problem.getByRole("button", { name: "Close" }).click();
    await expect(report(page).locator("[data-problem]")).toHaveCount(0);
  });

  test("offers no report of a failure that is the script's own", async ({ page, project }) => {
    await ran(page, await project({ [SCRIPT]: FAILS }));
    await expect(result(page, "2").locator("[data-failed-here]")).toHaveText("failed");
    await expect(report(page).locator('[data-act="report"]')).toHaveCount(0);
  });

  test("offers Stop at the foot while a report is built, and shows nothing of a report that was stopped", async ({
    page,
    project,
  }) => {
    // The script is run, and then run again for the report: a slow computer is given time.
    test.setTimeout(120_000);
    await ran(page, await project({ [SCRIPT]: SLOW_INTERNAL }, [], NO_CLOCK));
    await expect(report(page).locator("[data-how]")).toHaveText("stopped by an error");
    await act(page, "4", "report").click();
    await expect(result(page, "4").locator("[data-report-building]")).toHaveText(
      "Building the report",
    );
    await expect(act(page, "4", "report")).toBeDisabled();
    await expect(foot(page).locator("[data-doing]")).toHaveText(
      "scripts/main.zeff: Building the report of a problem",
    );
    const stop = foot(page).locator('button[data-ends="stop"]');
    await expect(stop).toHaveAttribute(
      "title",
      "Ends the engine at once. No report is built, and the frames of the run go with the engine.",
    );
    await stop.click();
    await expect(foot(page).locator("[data-doing]")).toHaveCount(0);
    await expect(report(page).locator("[data-problem]")).toHaveCount(0);
    // The results of the run stay, and a report can be asked for again.
    await expect(result(page, "4").locator("[data-failed-here]")).toHaveText("failed");
    await expect(act(page, "4", "report")).toBeEnabled();
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
  });

  test("names every button of a result, and none ends in an ellipsis", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }));
    await expect(result(page, "5").getByRole("button")).toHaveText([
      "Show in Code",
      "Change",
      "Copy",
      "Export",
    ]);
    await expect(result(page, "5")).toHaveAccessibleName("Result, line 5");
    await expect(result(page, "2")).toHaveAccessibleName("Result, lines 2 to 4");
  });
});
