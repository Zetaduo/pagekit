import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4179",
    // Locally you can point at an installed Chrome: PW_CHROME=/usr/bin/google-chrome
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
  },
  webServer: {
    command: "bunx --bun vite preview --config e2e/vite.config.ts --host 127.0.0.1",
    cwd: "..",
    url: "http://127.0.0.1:4179/baseline.html",
    reuseExistingServer: false,
  },
});
