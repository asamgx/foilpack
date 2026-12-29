import { defineConfig, devices } from "@playwright/test";

/**
 * Two kinds of test. "unit" runs plain functions in Node with no browser. The browser
 * projects load demo/test.html, which puts the library's source on the page, and drive
 * it the way a visitor would. The demo server is started if it is not already running.
 */
export default defineConfig({
  testDir: "tests",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:5199" },
  webServer: {
    command: "npx vite demo --port 5199 --strictPort",
    url: "http://localhost:5199/test.html",
    reuseExistingServer: true,
  },
  projects: [
    { name: "unit", testDir: "tests/unit" },
    // The full browser in its new headless mode: it draws WebGL the way a visitor's Chrome does.
    { name: "chromium", testDir: "tests/browser", use: { ...devices["Desktop Chrome"], channel: "chromium" } },
    { name: "webkit", testDir: "tests/browser", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", testDir: "tests/browser", use: { ...devices["iPhone 14"] } },
  ],
});
