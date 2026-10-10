import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4300",
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    // Fresh SQLite DB + uploads per run; the server serves the built SPA (vite build runs in test:e2e).
    command: "rm -rf .e2e && DB_PATH=.e2e/pages.db UPLOADS_DIR=.e2e/uploads PORT=4300 bun server/index.ts",
    cwd: "..",
    url: "http://127.0.0.1:4300/edit",
    reuseExistingServer: false,
  },
});
