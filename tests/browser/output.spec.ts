// The Output place (release 0.1, step 9a; `docs/design/window.md`, "The four places"): the
// results of a run in order, set as a report, each under the statement that made it; what
// the engine printed and said, to the byte; the chosen result marked by a bar at its left;
// and on a result Show in Code, Copy and Export. The page is the built one, and behind it is
// the real engine program on a real project (`running.spec.ts`).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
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

const place = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
const foot = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const report = (page: Page) => page.getByRole("region", { name: "Results" });
const results = (page: Page) => report(page).locator("[data-result]");
const result = (page: Page, id: string) => report(page).locator(`[data-result="${id}"]`);
const act = (page: Page, id: string, which: "show" | "copy" | "export") =>
  result(page, id).locator(`[data-act="${which}"]`);
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const item = (page: Page, id: string) => menus(page).locator(`[role="menu"] [data-item="${id}"]`);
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
      (await first.locator("[data-printed]").textContent())?.startsWith("summary · by female\n"),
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
    expect(printed.startsWith("summary · pay\n")).toBe(true);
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
    await expect(menu.getByRole("menuitem")).toHaveText(["Show in Code", "Copy"]);
    await expect(menu.getByRole("group")).toHaveAttribute("aria-label", "The chosen result");
    for (const id of ["show-in-code", "copy-result"]) {
      await expect(item(page, id)).toHaveAttribute("aria-disabled", "true");
      await expect(item(page, id)).toHaveAttribute("title", "No result is chosen.");
    }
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

  test("names every button of a result, and none ends in an ellipsis", async ({
    page,
    project,
  }) => {
    await ran(page, await project({ [SCRIPT]: THREE, "data/pay.csv": PAY }));
    await expect(result(page, "5").getByRole("button")).toHaveText([
      "Show in Code",
      "Copy",
      "Export",
    ]);
    await expect(result(page, "5")).toHaveAccessibleName("Result, line 5");
    await expect(result(page, "2")).toHaveAccessibleName("Result, lines 2 to 4");
  });
});
