// Where the app's page cannot start, the page itself says so in plain words (release 0.1,
// step 3; `public/too-old.js`): a web view too old for the page, a file of the app that did
// not load, or the app's script stopping while it starts. A Mac's web view is as old as its
// macOS, and no test tool has an old one, so the tests take from a current browser what an
// old one lacks, and hand it the faults an old one would find.
import { expect, test, type Page } from "@playwright/test";
import { standIn, START } from "./core";

const TOO_OLD = "Zemp Desktop cannot draw its window on this Mac";
const UPDATE =
  "The window is drawn by WebKit, the part of macOS that also draws Safari's pages, and the one on this Mac is older than the app needs. Updating macOS brings a newer one.";

/** Give the page this in place of the app's own script. */
async function script(page: Page, body: string): Promise<void> {
  await page.route("**/assets/*.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body }),
  );
}

test.beforeEach(async ({ page }) => {
  await standIn(page, { window: START });
});

test("a web view that lacks what the page needs is told so, with what it lacks", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "ResizeObserver");
    Reflect.deleteProperty(String.prototype, "replaceAll");
  });
  await page.goto("/");
  const said = page.getByRole("alert");
  await expect(said.getByRole("heading", { level: 1 })).toHaveText(TOO_OLD);
  await expect(said.locator("p")).toHaveText([
    UPDATE,
    "What this web view lacks: String.prototype.replaceAll, ResizeObserver.",
  ]);
  // The app is not drawn over the words, and does not count itself started.
  await expect(page.getByText("Your projects")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-too-old", "");
  await expect(page.locator("html")).not.toHaveAttribute("data-started");
});

test("a web view that does not understand the app's script is told it is too old", async ({
  page,
}) => {
  await script(page, "const page = (this is not a script;");
  await page.goto("/");
  const said = page.getByRole("alert");
  await expect(said.getByRole("heading", { level: 1 })).toHaveText(TOO_OLD);
  await expect(said.locator("p").nth(0)).toHaveText(UPDATE);
  await expect(said.locator("p").nth(1)).toHaveText(
    /^What this web view said of the app's script: .*SyntaxError|^What this web view said of the app's script: .*(Unexpected|missing)/,
  );
});

test("a file of the app that did not load is named, with what brings it back", async ({ page }) => {
  await page.route("**/assets/*.js", (route) => route.abort());
  await page.goto("/");
  const said = page.getByRole("alert");
  await expect(said.getByRole("heading", { level: 1 })).toHaveText(
    "Zemp Desktop could not start: a part of it is missing",
  );
  await expect(said.locator("p")).toHaveText([
    /^The file index-[\w-]+\.js of the app did not load\. Putting the app in its place again, from the disk image it came in, brings the file back\.$/,
  ]);
});

test("the app's script stopping as it starts is said to be the app's own fault", async ({
  page,
}) => {
  await script(page, 'throw new Error("the list of places is empty");');
  await page.goto("/");
  const said = page.getByRole("alert");
  await expect(said.getByRole("heading", { level: 1 })).toHaveText(
    "Zemp Desktop could not start its window",
  );
  await expect(said.locator("p")).toHaveText([
    "The fault is the app's own, not this Mac's. Closing the window and opening the app again may help.",
    /^What stopped it: .*the list of places is empty$/,
  ]);
});

test("a page that has started is left to the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your projects");
  await expect(page.locator("html")).toHaveAttribute("data-started", "");
  // A fault after the start is not this script's to tell: nothing is drawn over the app.
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("a later fault");
    }, 0);
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your projects");
  await expect(page.getByRole("alert")).toHaveCount(0);
});
