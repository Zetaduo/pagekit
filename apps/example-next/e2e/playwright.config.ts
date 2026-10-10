import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 90_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4310",
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    // `next build` runs in test:e2e; a fresh JSON data file per run.
    command: "rm -rf .e2e && PAGEKIT_DATA=.e2e/pages.json bunx next start -p 4310 -H 127.0.0.1",
    cwd: "..",
    url: "http://127.0.0.1:4310/edit",
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
