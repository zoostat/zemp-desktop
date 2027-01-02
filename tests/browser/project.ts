// A project's window in a browser test (release 0.1, step 4a): the page, with the stand-in for
// the app's core in front of it and a real project behind that, in a temporary folder of this
// computer, held by the bridge of the tests as a window of the app holds one.
import { test as base, type Page } from "@playwright/test";
import type { ProjectWindow } from "../../src/core/core";
import { OnDisk, type Given } from "../bridge";
import { standIn, USUAL_VIEW, type Script } from "./core";

/** The beginning of "Taking up training", the first of the example projects. */
export const TRAINING = `// Taking up training: who took up a course offered by lot
let staff = dataset(staff)

staff.summary([age, distance, tenure, productivity])

let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)
m1.summary(exponentiate: true)
`;

/** How a window shows the folder of the tests' project, as the core would say it. */
export const SHOWN = "~/Documents/Zeff/wages-panel";

/** What the core says a project's window is. */
export function windowOf(disk: OnDisk, over: Partial<ProjectWindow> = {}): ProjectWindow {
  return {
    kind: "project",
    folder: disk.root,
    shown: SHOWN,
    name: disk.bridge.name,
    manifest: disk.text("zeff.toml"),
    notes: [],
    view: USUAL_VIEW,
    checking: false,
    ...over,
  };
}

/** Open the window of a project in the page; `script` is what else the stand-in is told. */
export async function open(
  page: Page,
  disk: OnDisk,
  over: Partial<ProjectWindow> = {},
  script: Partial<Script> = {},
): Promise<void> {
  await standIn(page, { ...script, window: windowOf(disk, over) }, disk.bridge);
  await page.goto("/");
}

/** The first piece of code that is exactly this word. */
export const word = (page: Page, text: string) =>
  page
    .locator(".cm-line span")
    .filter({ hasText: new RegExp(`^${text}$`) })
    .first();

/** The rows of the list of files, each by its path. */
export const listed = (page: Page): Promise<(string | null)[]> =>
  page
    .getByRole("navigation", { name: "Files" })
    .locator("[data-path]")
    .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-path")));

export const test = base.extend<{
  /**
   * Make a project in a temporary folder; it is closed and taken away when the test ends.
   * With `engineWords`, its window's engine programs are started with those words more
   * (`NO_CLOCK` of `../bridge`).
   */
  project: (files?: Given, folders?: string[], engineWords?: string[]) => Promise<OnDisk>;
  /** A project as the command line makes one (`zeff new`). */
  made: () => Promise<OnDisk>;
}>({
  // eslint-disable-next-line no-empty-pattern
  project: async ({}, use) => {
    const open: OnDisk[] = [];
    await use(async (files = {}, folders = [], engineWords = undefined) => {
      const disk = await OnDisk.make(files, { folders, engineWords });
      open.push(disk);
      return disk;
    });
    await Promise.all(open.map((disk) => disk.close()));
  },
  // eslint-disable-next-line no-empty-pattern
  made: async ({}, use) => {
    const open: OnDisk[] = [];
    await use(async () => {
      const disk = await OnDisk.asZeffNew();
      open.push(disk);
      return disk;
    });
    await Promise.all(open.map((disk) => disk.close()));
  },
});
export { expect } from "@playwright/test";

/** The menus each place has of its own, as far as their methods are built; Code has its own look. */
export const OWN_MENUS: Record<"data" | "output" | "paper", string[]> = {
  data: ["Describe", "Transform", "Test", "Model", "Graphics"],
  output: ["Results", "Report"],
  paper: ["Paper"],
};
