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
