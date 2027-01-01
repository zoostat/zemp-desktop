import { defineConfig, devices } from "@playwright/test";

// The browser tests run against the built interface in two engines: WebKit, which the Mac's own
// web view is (Zemp Specification, section 3), and Chromium, which the web views of the systems
// that come later are. They are the two Zemp Lite is tested in.
// The tests serve the build on a port of their own: Vite's usual one (4173) may hold a preview
// the owner keeps open, and 4174 is the port of Zemp Lite's tests, which may run beside these.
const port = 4184;

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  forbidOnly: true,
  reporter: "list",
  // The pictures of the window (`tests/browser/pictures.spec.ts`): one of each scene, theme
  // and browser, taken at one dot for each point of the page. A picture is held to the one
  // kept dot by dot. A dot counts as another where its colour is a little other (`threshold`,
  // of 1): little enough that the palest pastel on a bar is one, which the usual 0.2 lets
  // through. A hundred and fifty dots of the 900,000 may be another. It was three hundred
  // until step 13a, set against the 91 dots GitHub's Macs had drawn otherwise (126 later).
  // Those dots were traced on 1 January 2027 to the tests' own doing and mended there (a
  // part not held that was as wide as its figures, and the editor's lines measured before a
  // font had come), while the least true change met was the engine's version at the foot
  // with one figure another, 212 dots, which three hundred let through on the Mac the
  // pictures are taken on, as it nearly did a picture kept of WebKit's other way with a
  // heavier weight (278). One word more in the menu bar is some 900 dots and one hairline
  // in another colour some 1,200 (each a test there, with the version's figure). Since then
  // GitHub's Intel Mac has once drawn Help 143 dots otherwise at a first take, which is not
  // explained (`docs/decisions.md`, step 13a): the allowance stands between that and 212.
  // A picture that is not kept is a failure, here as on GitHub's Macs: one is made only
  // by `npm run pictures`.
  updateSnapshots: "none",
  snapshotPathTemplate: "{testDir}/pictures/{arg}-{projectName}{ext}",
  expect: {
    toHaveScreenshot: {
      scale: "css",
      animations: "disabled",
      caret: "hide",
      threshold: 0.02,
      maxDiffPixels: 150,
    },
  },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
  },
  projects: [
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
  },
});
