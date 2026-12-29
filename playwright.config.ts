import { defineConfig, devices } from "@playwright/test";

// why: GitHub's Linux machines have no graphics card, so Chromium draws WebGL in software there.
const SOFTWARE_GL = process.env.CI && process.platform === "linux" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : [];

export default defineConfig({
  testDir: "tests",
  timeout: process.env.CI ? 90_000 : 30_000,
  expect: { timeout: process.env.CI ? 30_000 : 5_000 },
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
    { name: "chromium", testDir: "tests/browser", use: { ...devices["Desktop Chrome"], channel: "chromium", launchOptions: { args: SOFTWARE_GL } } },
    { name: "webkit", testDir: "tests/browser", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", testDir: "tests/browser", use: { ...devices["iPhone 14"] } },
  ],
});
