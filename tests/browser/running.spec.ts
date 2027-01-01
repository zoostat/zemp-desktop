// The engine in a project's window (release 0.1, steps 5b and 5c). The page is the built one, in
// WebKit and in Chromium. In front of it stands the stand-in for the app's core (`core.ts`);
// behind that, the bridge of the tests holds a real project in a temporary folder and keeps
// the window's two engine programs by the core's own code: so a script run here is run by the
// real engine program, on the folder as the disk has it, and what a run kept is read from the
// disk itself.
import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";
import { CHECK_ASIDE } from "../../src/app/check-running";
import { asked, BUDGET, ZEFF, engineAsked, given } from "./core";
import { expect, listed, open, test } from "./project";

const SCRIPT = "scripts/main.zeff";
const PAY = "id,wage\n1,10\n2,20\n3,30\n";
const COUNT = 'let pay = import("data/pay.csv")\nprint(pay.n_rows())\n';
const FIGURE =
  "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
  'pay.plot(x: educ, y: wage).points().export("output/figure.svg", size: [120, 80])\n';
const REFUSED =
  "Zemp Desktop could not start the Zeff engine: No such file or directory (os error 2). Nothing can be run or checked in this window until it starts; the project's files are as they were, and can be edited.";

/** A run that goes on until it is stopped: Lite's own, of its test of the cancel flag. */
const SLOW =
  'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n';
const STOPPED =
  "The engine was ended in the middle of the run. Nothing the run wrote is kept, and the engine is started again at the next run.";

const foot = (page: Page) => page.getByRole("contentinfo", { name: "Status" });
const going = (page: Page) => page.locator("[data-going]");
const cancel = (page: Page) => page.locator("button[data-cancel]");
/** The menu bar, a menu of it by its word, and an item of the menu that is open. */
const menus = (page: Page) => page.getByRole("menubar", { name: "Menus" });
const menu = (page: Page, name: string) => menus(page).locator(`[data-menu="${name}"]`);
const item = (page: Page, id: string) => menus(page).locator(`[role="menu"] [data-item="${id}"]`);
/** Stop, which is in the Script menu of Code. */
async function pressStop(page: Page): Promise<void> {
  await page.getByRole("navigation", { name: "Places" }).locator('[data-place="code"]').click();
  await menu(page, "Script").click();
  await item(page, "stop").click();
}
/** The middle one of some times, so that one slow moment of a busy computer is no finding. */
const middle = (times: number[]): number =>
  [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)] ?? Infinity;
/** How often the program for runs was started. */
const runsStarted = async (page: Page): Promise<number> =>
  (await engineAsked(page)).filter((one) => one.command === "engine_start" && one.which === "runs")
    .length;

const ENDED =
  "The Zeff engine ended: the system ended it (signal 9). It is started again when it is next asked.";

/** The system ends every engine program the bridge holds, as it ends one that will not go. */
function killed(bridge: number): number {
  const programs = execFileSync("pgrep", ["-P", String(bridge)], { encoding: "utf8" })
    .split("\n")
    .filter((line) => line !== "")
    .map(Number);
  for (const pid of programs) process.kill(pid, "SIGKILL");
  return programs.length;
}

/** The slow script, run, and well into its loop. */
async function slowRun(page: Page): Promise<void> {
  await pressRun(page);
  await expect(run(page)).toHaveText("Running");
  await expect(going(page)).toHaveText(
    /^scripts\/main\.zeff: Statement 2 of 3, line 2, pass [\d,]+ of 200,000$/,
  );
}

/** Another program writes the quick script over the slow one, and the window shows it. */
async function quickScript(page: Page, disk: { put: (path: string, text: string) => void }) {
  disk.put(SCRIPT, COUNT);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator(".cm-line")).toHaveText(COUNT.split("\n"));
}
const results = (page: Page) => page.getByRole("region", { name: "Results" });
const run = (page: Page) => page.locator("button[data-run]");
/** A place at the top of the window, by its name in the table. */
const place = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Places" }).locator(`[data-place="${name}"]`);
/** Run the script shown, from Code: a run that ends leaves Output in front. */
async function pressRun(page: Page): Promise<void> {
  await place(page, "code").click();
  await run(page).click();
}
const standing = (page: Page) =>
  page.getByRole("region", { name: "The file" }).locator("[data-saved]");

/** Type at the end of the file shown, as a reader does. */
async function typeAtEnd(page: Page, text: string): Promise<void> {
  await place(page, "code").click();
  await page.locator(".cm-content").click();
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.type(text);
}

/** The window, opened and with its engine there. */
async function opened(page: Page, disk: Parameters<typeof open>[1]): Promise<void> {
  await open(page, disk);
  await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
}

test.describe("the engine in a project's window", () => {
  test("is named at the foot, with the memory a run may use, once its two programs are started", async ({
    page,
    project,
  }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    await opened(page, await project({ [SCRIPT]: COUNT, "data/pay.csv": PAY }));
    // The memory a run may use is what the engine's part says on being rested on.
    await expect(foot(page).locator("[data-engine]")).toHaveAttribute("title", BUDGET);
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await expect(foot(page).locator("[data-results]")).toHaveText("0 results");
    await expect(run(page)).toHaveText("Run all");
    await expect(run(page)).toBeEnabled();
    // One program for the runs and one for the checks, and nothing said of either.
    const starts = (await engineAsked(page)).filter((one) => one.command === "engine_start");
    expect(starts.map((one) => one.which).sort()).toEqual(["checks", "runs"]);
    await expect(page.locator("[data-engine-said], [data-left]")).toHaveCount(0);
    await expect(results(page)).toHaveCount(0);
    expect(faults).toEqual([]);
  });

  test("`today()` and `now()` print the day and the time this Mac has, and the engine notes each reading of the clock", async ({
    page,
    project,
  }) => {
    /** The day and the time the wall shows here at an instant, with no zone, as the engine prints them. */
    const wall = (at: Date): { day: string; time: string } => {
      const two = (n: number): string => String(n).padStart(2, "0");
      const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
      return {
        day,
        time: `${day}T${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`,
      };
    };
    const disk = await project({ [SCRIPT]: "print(today())\nprint(now())\n" });
    await opened(page, disk);
    const before = wall(new Date());
    await pressRun(page);
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "0");
    const after = wall(new Date());
    const [day = "", time = ""] = (await results(page).locator("[data-printed]").allTextContents())
      .join("")
      .trimEnd()
      .split("\n");
    expect([before.day, after.day]).toContain(day);
    // A time is printed without its fraction of a second where that is nought, and with six
    // digits of it otherwise.
    expect(time).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{6})?$/);
    const whole = time.slice(0, 19);
    expect(whole >= before.time && whole <= after.time, `${before.time} ≤ ${whole}`).toBe(true);
    // Each reading is noted, since a script that reads the clock prints another thing another day.
    const said = (await results(page).locator("[data-said]").allTextContents()).join("");
    expect(said).toContain(`note[W0703]: today() read the clock: ${day} (line 1)`);
    expect(said).toContain(`note[W0703]: now() read the clock: ${time} (line 2)`);
  });

  test("runs the script shown as it stands, and shows what it printed and what the engine said", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: COUNT, "data/pay.csv": PAY });
    await opened(page, disk);
    await pressRun(page);
    await expect(results(page).getByRole("heading", { level: 2 })).toHaveText(
      "Results of scripts/main.zeff",
    );
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "0");
    await expect(results(page).locator("[data-ended]")).toHaveText("ran");
    // What it printed is shown as it is, and what the engine said beside it.
    expect(await results(page).locator("[data-printed]").textContent()).toBe("3\n");
    await expect(results(page).locator("[data-said]")).toContainText(
      "note: data/pay.csv read as CSV: 3 rows × 2 variables",
    );
    await expect(run(page)).toHaveText("Run all");

    // What is typed is run as it stands, and is on the disk before the engine reads the folder.
    await typeAtEnd(page, "print(pay.nope)\n");
    await pressRun(page);
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "1");
    await expect(results(page).locator("[data-ended]")).toHaveText("stopped by an error");
    await expect(results(page).locator("[data-said]")).toContainText("error[");
    expect(disk.text(SCRIPT)).toBe(`${COUNT}print(pay.nope)\n`);
    // The run left Output in front, with nothing of it unseen; the file is as it was, in Code.
    await expect(place(page, "output")).toHaveAttribute("aria-current", "page");
    await expect(place(page, "output")).toHaveText("Output");
    await expect(page.getByRole("region", { name: "The file" })).toHaveCount(0);
    await place(page, "code").click();
    await expect(place(page, "code")).toHaveAttribute("aria-current", "page");
    await expect(results(page)).toHaveCount(0);
    await expect(standing(page)).toHaveText("saved");

    // Another program changes the data: the next run reads the file anew, by itself.
    disk.put("data/pay.csv", `${PAY}4,40\n`);
    disk.put(SCRIPT, COUNT);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.locator(".cm-line")).toHaveText(COUNT.split("\n"));
    await pressRun(page);
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "0");
    expect(await results(page).locator("[data-printed]").textContent()).toBe("4\n");
  });

  test("runs from the keyboard as Zemp Lite's editor asks for a run", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: 'print("from the keys")\n' }));
    await page.locator(".cm-content").click();
    await page.keyboard.press("Meta+Enter");
    await expect(results(page).locator("[data-printed]")).toHaveText("from the keys");
  });

  test("offers no run of a file that is no script", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: COUNT, "notes.md": "# Notes\n" }));
    await page.getByRole("navigation", { name: "Files" }).locator('[data-path="notes.md"]').click();
    await expect(page.getByRole("textbox", { name: "notes.md" })).toBeVisible();
    await expect(run(page)).toHaveCount(0);
  });

  test("checks the script as it is typed, and underlines what the check finds", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: COUNT, "data/pay.csv": PAY }));
    // A sound script has nothing underlined.
    const marked = page.locator(".cm-lintRange-error");
    await expect(marked).toHaveCount(0);
    await typeAtEnd(page, "print(pay.nope)");
    // The typing pauses, the second program checks the text, and the place is underlined.
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveText("pay.nope");
    await expect(page.locator(".cm-line").nth(2)).toHaveText("print(pay.nope)");
    // No run was asked for: the check is the editor's own.
    await expect(results(page)).toHaveCount(0);
    // Mended, the mark goes.
    for (let at = 0; at < "pay.nope)".length; at += 1) await page.keyboard.press("Backspace");
    await page.keyboard.type("pay.n_rows())");
    await expect(page.locator(".cm-line").nth(2)).toHaveText("print(pay.n_rows())");
    await expect(marked).toHaveCount(0);
  });

  test("keeps in the folder what a run wrote, and shows it among the files", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: FIGURE });
    await opened(page, disk);
    expect(disk.what("output")).toBeNull();
    // The window's look at its folder every few seconds is stilled, as where the window
    // cannot be seen: what is listed after the run, the run itself had listed.
    await page.evaluate(() =>
      Object.defineProperty(document, "visibilityState", { get: () => "hidden" }),
    );
    await pressRun(page);
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "0");
    await expect(results(page).locator("[data-kept]")).toHaveText(["output/figure.svg"]);
    await expect(results(page)).toContainText("Kept in the project's folder: output/figure.svg");
    expect(disk.text("output/figure.svg")?.includes("<svg xmlns")).toBe(true);
    // The window lists the folder the run made, at once and without being asked.
    await place(page, "code").click();
    await expect.poll(() => listed(page)).toContain("output");
    await place(page, "output").click();
    expect(await page.evaluate(() => document.visibilityState)).toBe("hidden");
    await expect(results(page).locator("[data-unkept]")).toHaveCount(0);
  });

  test("says as an error of the run what it wrote and the folder could not take", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: FIGURE, "output/figure.svg": "kept by hand\n" });
    disk.readOnly("output/figure.svg");
    await opened(page, disk);
    await pressRun(page);
    await expect(results(page).locator("[data-unkept]")).toHaveText(
      /^The run wrote output\/figure\.svg, and it could not be kept in the project's folder: .+\.$/,
    );
    await expect(results(page).locator("[data-unkept]")).toHaveAttribute("role", "alert");
    await expect(results(page).locator("[data-kept]")).toHaveCount(0);
    expect(disk.text("output/figure.svg")).toBe("kept by hand\n");
    disk.readOnly("output/figure.svg", false);
  });

  test("leaves the folder as it was after a run the interface made for itself", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: FIGURE });
    await open(page, disk, { checking: true });
    // The window's own check of its files is over, and the engine is there.
    const drawn = async (): Promise<Record<string, unknown>[]> =>
      (await asked(page))
        .filter((one) => one.command === "check_drawn")
        .map((one) => one.args["drawn"] as Record<string, unknown>);
    // The window tells what it shows after each look at its folder, every few seconds.
    await expect
      .poll(
        async () =>
          (await drawn()).some(
            (one) =>
              one["actions"] !== null && (one["engine"] as { version: unknown }).version === ZEFF,
          ),
        { timeout: 20_000 },
      )
      .toBe(true);
    const before = disk.all();
    await page.evaluate((event) => window.dispatchEvent(new Event(event)), CHECK_ASIDE);
    await expect.poll(async () => (await drawn()).at(-1)?.["aside"] ?? null).not.toBeNull();
    // The run wrote its figure in the engine, and nothing of it is in the folder.
    expect((await drawn()).at(-1)?.["aside"]).toEqual({
      exit: 0,
      written: ["output/figure.svg"],
      failed: null,
    });
    expect(disk.all()).toEqual(before);
    await expect(results(page)).toHaveCount(0);
  });

  test("reads a large data file itself: its bytes do not cross to the page", async ({
    page,
    project,
  }) => {
    // Some four megabytes of rows.
    const rows = Array.from({ length: 400_000 }, (_, at) => `${at + 1},${(at % 97) + 10}`);
    const big = `id,wage\n${rows.join("\n")}\n`;
    expect(big.length).toBeGreaterThan(3_000_000);
    const disk = await project({
      [SCRIPT]: 'let pay = import("data/big.csv")\nprint(pay.n_rows())\nprint(pay.mean(wage))\n',
      "data/big.csv": big,
    });
    await opened(page, disk);
    await pressRun(page);
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "0", {
      timeout: 60_000,
    });
    expect(await results(page).locator("[data-printed]").first().textContent()).toBe("400000\n");
    // Everything the core gave the page, by every command, is a small part of the file; and
    // the file was never read through the page.
    const crossed = await given(page);
    const all = Object.values(crossed.by).reduce((sum, bytes) => sum + bytes, 0);
    expect(all).toBeGreaterThan(0);
    expect(all).toBeLessThan(big.length / 20);
    expect(crossed.most).toBeLessThan(big.length / 20);
    const read = (await asked(page))
      .filter((one) => one.command === "files_read")
      .map((one) => one.args["path"]);
    // The script alone was read through the page: when it opened, and again after the run.
    expect([...new Set(read)]).toEqual([SCRIPT]);
  });

  test("starts its programs anew when its page is loaded anew", async ({ page, project }) => {
    await opened(page, await project({ [SCRIPT]: COUNT, "data/pay.csv": PAY }));
    await pressRun(page);
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "0");
    const first = (await engineAsked(page))
      .filter((one) => one.command === "engine_take")
      .map((one) => one.number);
    await page.reload();
    await expect(foot(page).locator("[data-engine]")).toHaveText(ZEFF);
    await expect(results(page)).toHaveCount(0);
    await pressRun(page);
    expect(await results(page).locator("[data-printed]").textContent()).toBe("3\n");
    // The page speaks to two programs it did not speak to before.
    const second = (await engineAsked(page))
      .filter((one) => one.command === "engine_take")
      .map((one) => one.number);
    expect(second.some((number) => first.includes(number))).toBe(false);
  });

  test("says why nothing can be run where the engine does not start, and leaves the files to be edited", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: COUNT, "data/pay.csv": PAY });
    await open(page, disk, {}, { engineRefused: { code: "no-engine", said: REFUSED } });
    const said = page.locator("[data-engine-said]");
    await expect(said).toHaveText(REFUSED);
    await expect(said).toHaveAttribute("role", "alert");
    await expect(foot(page).locator("[data-engine]")).toHaveCount(0);
    // Run says the same of that run, and nothing is said twice of the check.
    await pressRun(page);
    await expect(results(page).locator("[data-failed]")).toHaveText(REFUSED);
    await expect(results(page).locator("[data-ended]")).toHaveText("not run");
    await expect(page.locator("[data-unchecked]")).toHaveCount(0);
    // The file is edited and saved as before.
    await typeAtEnd(page, "print(1)");
    await expect(standing(page)).toHaveText("saved");
    expect(disk.text(SCRIPT)).toBe(`${COUNT}print(1)`);
  });

  test("says that the folder is no longer where it was opened, where a run finds it gone", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: COUNT, "data/pay.csv": PAY });
    await opened(page, disk);
    disk.moveAway();
    await pressRun(page);
    await expect(page.locator("[data-left]")).toHaveText(
      "The project's folder is no longer where it was opened. A run reads what was read of it before it went, and nothing a run writes is kept. Put the folder back where it was, or close this window and open the project where it now lies.",
    );
  });

  test("says which files of the folder the engine is not given, and why, beside the engine's own message", async ({
    page,
    project,
  }) => {
    const disk = await project({
      [SCRIPT]: COUNT.replace("data/pay.csv", "data/out.csv"),
      "data/pay.csv": PAY,
    });
    disk.link(disk.putElsewhere("out.csv", PAY), "data/out.csv");
    await opened(page, disk);
    await expect(page.locator("[data-left]")).toHaveText(
      /^A file of the folder is not given to the engine, and a script cannot read it: data\/out\.csv \(.+\)\.$/,
    );
    await pressRun(page);
    await expect(results(page).locator("[data-said]")).toContainText(
      "error[Z0715]: no file `data/out.csv` in the project",
    );
    await expect(results(page).locator("[data-beside]")).toHaveText(
      /^data\/out\.csv is in the project's folder, and the engine was not given it: .+\.$/,
    );
  });
});

test.describe("a run that is going", () => {
  test("tells where it has come to, and the window answers a click within a tenth of a second", async ({
    page,
    project,
  }) => {
    await opened(page, await project({ [SCRIPT]: SLOW, "data/pay.csv": PAY }));
    // Cancel is offered at the foot while a run goes, and not before; Stop is in the Script
    // menu, greyed until a run goes, and says why when it is rested on.
    await expect(page.locator("button[data-cancel], [data-going]")).toHaveCount(0);
    await expect(foot(page).locator("[data-state]")).toHaveText("Ready");
    await menu(page, "Script").click();
    await expect(item(page, "stop")).toHaveAttribute("aria-disabled", "true");
    await expect(item(page, "stop")).toHaveAttribute("title", "No run is going.");
    await expect(item(page, "run-all")).toHaveAttribute("aria-disabled", "false");
    await page.keyboard.press("Escape");
    await slowRun(page);
    await expect(cancel(page)).toHaveText("Cancel");
    await expect(foot(page).locator("button")).toHaveText(["Cancel"]);
    await menu(page, "Script").click();
    await expect(item(page, "stop")).toHaveAttribute("aria-disabled", "false");
    await expect(item(page, "run-all")).toHaveAttribute("aria-disabled", "true");
    await expect(item(page, "run-all")).toHaveAttribute("title", "A run is going.");
    // A greyed item does nothing when it is pressed, and the menu stays.
    await item(page, "run-all").click({ force: true });
    await expect(item(page, "run-all")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menus(page).getByRole("menu")).toHaveCount(0);
    // The page's own turn comes round at once while the engine computes: what a click
    // would wait before the page hears it.
    const turns = await page.evaluate(async () => {
      const waited: number[] = [];
      for (let at = 0; at < 41; at += 1) {
        const asked = performance.now();
        await new Promise((resolve) => setTimeout(resolve, 0));
        waited.push(performance.now() - asked);
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      return waited;
    });
    expect(middle(turns)).toBeLessThan(100);
    // And a click itself, on the list of files: the folder is closed, and opened again.
    const clicks = await page.evaluate(async () => {
      const row = document.querySelector<HTMLElement>(
        "nav[aria-label='Files'] [data-path='scripts']",
      );
      if (row === null) throw new Error("the folder of the script is listed");
      const answered: number[] = [];
      for (let at = 0; at < 6; at += 1) {
        const before = row.getAttribute("aria-expanded");
        const asked = performance.now();
        row.click();
        while (row.getAttribute("aria-expanded") === before) {
          await new Promise((resolve) => setTimeout(resolve, 1));
        }
        answered.push(performance.now() - asked);
      }
      return answered;
    });
    expect(middle(clicks)).toBeLessThan(100);
    // The run went on all the while, and has moved on.
    await expect(run(page)).toHaveText("Running");
    await pressStop(page);
    await expect(results(page).locator("[data-how]")).toHaveText("stopped");
  });

  test("Cancel ends it before its next step, in the engine's own words, and the same engine answers the next run", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: SLOW, "data/pay.csv": PAY });
    await opened(page, disk);
    await slowRun(page);
    await cancel(page).click();
    await expect(results(page).locator("[data-how]")).toHaveText("cancelled");
    await expect(results(page).locator("[data-ended]")).not.toHaveAttribute("data-ended", "0");
    expect(await results(page).locator("[data-printed]").textContent()).toBe("started\n");
    expect(await results(page).locator("[data-said]").textContent()).toMatch(
      /^error\[Z0705\]: the run was cancelled before pass \d+ of this loop\n/,
    );
    // The run is over: nothing is offered to end it, and nothing is said to be going.
    await expect(run(page)).toHaveText("Run all");
    await expect(page.locator("button[data-cancel], [data-going]")).toHaveCount(0);
    await expect(page.locator("[data-engine-said], [data-stopped]")).toHaveCount(0);
    // A run after it, by the program that was there: nothing was started again.
    await quickScript(page, disk);
    await pressRun(page);
    await expect(results(page).locator("[data-how]")).toHaveText("ran");
    expect(await results(page).locator("[data-printed]").textContent()).toBe("3\n");
    expect(await runsStarted(page)).toBe(1);
  });

  test("Stop ends the engine in the middle of it and says so, and the next run starts it again", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: SLOW, "data/pay.csv": PAY });
    await opened(page, disk);
    await slowRun(page);
    await pressStop(page);
    await expect(results(page).locator("[data-how]")).toHaveText("stopped");
    await expect(results(page).locator("[data-ended]")).toHaveAttribute("data-ended", "none");
    await expect(results(page).locator("[data-stopped]")).toHaveText(STOPPED);
    expect(await results(page).locator("[data-printed]").textContent()).toBe("started\n");
    await expect(run(page)).toHaveText("Run all");
    await expect(page.locator("button[data-cancel], [data-going]")).toHaveCount(0);
    // An engine the reader stopped has not failed: nothing is said of it at the window's head.
    await expect(page.locator("[data-engine-said]")).toHaveCount(0);
    // The next run starts the engine again, on the project as the disk has it.
    await quickScript(page, disk);
    await pressRun(page);
    await expect(results(page).locator("[data-how]")).toHaveText("ran");
    expect(await results(page).locator("[data-printed]").textContent()).toBe("3\n");
    await expect(page.locator("[data-stopped]")).toHaveCount(0);
    expect(await runsStarted(page)).toBe(2);
    // A run after that is cancelled as any other: Cancel reaches the engine started anew.
    disk.put(SCRIPT, SLOW);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.locator(".cm-line").first()).toHaveText('print("started")');
    await slowRun(page);
    await cancel(page).click();
    await expect(results(page).locator("[data-how]")).toHaveText("cancelled");
    expect(await runsStarted(page)).toBe(2);
  });

  test("says that the engine ended where the system ends it under a run, and starts it again for the next", async ({
    page,
    project,
  }) => {
    const disk = await project({ [SCRIPT]: SLOW, "data/pay.csv": PAY });
    await opened(page, disk);
    await slowRun(page);
    expect(killed(disk.bridge.pid)).toBe(2);
    // Said at the window's head, and as why the run did not end; nothing is left going.
    await expect(page.locator("[data-engine-said]")).toHaveText(ENDED);
    await expect(results(page).locator("[data-how]")).toHaveText("not run");
    await expect(results(page).locator("[data-failed]")).toHaveText(ENDED);
    await expect(run(page)).toHaveText("Run all");
    await expect(page.locator("button[data-cancel], [data-going]")).toHaveCount(0);
    // A check of the script is answered by the other program, started again: that is no
    // answer of the program for runs, and what is said of that one stands.
    disk.put(SCRIPT, `print(nothing)\n${SLOW}`);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.locator(".cm-lintRange-error")).toHaveCount(1);
    expect(
      (await engineAsked(page)).filter(
        (one) => one.command === "engine_start" && one.which === "checks",
      ),
    ).toHaveLength(2);
    await expect(page.locator("[data-engine-said]")).toHaveText(ENDED);
    disk.put(SCRIPT, SLOW);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.locator(".cm-lintRange-error")).toHaveCount(0);
    await expect(page.locator("[data-engine-said]")).toHaveText(ENDED);
    // The next run starts the engine again; once it answers, no more is said of the one
    // that ended, and the run is ended as any other.
    await slowRun(page);
    await expect(page.locator("[data-engine-said]")).toHaveCount(0);
    expect(await runsStarted(page)).toBe(2);
    await cancel(page).click();
    await expect(results(page).locator("[data-how]")).toHaveText("cancelled");
    expect(await runsStarted(page)).toBe(2);
  });
});
