import { defineConfig, devices } from "@playwright/test";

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
    { name: "chromium", testDir: "tests/browser", use: { ...devices["Desktop Chrome"], channel: "chromium" } },
    { name: "webkit", testDir: "tests/browser", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", testDir: "tests/browser", use: { ...devices["iPhone 14"] } },
  ],
});
