import { defineConfig, devices } from "@playwright/test";

/** Editor-shell visual baselines: compared only on CI's image (see apps/catalogue/e2e/playwright.config.ts). */
// Visual baselines are the static final state (#28): reduced motion disables every block animation.
const visual = process.env.PK_VISUAL === "1" || process.env.CI === "true";
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  reporter: [["list"]],
  updateSnapshots: process.env.CI === "true" ? "missing" : "none",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled", caret: "hide" } },
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
  use: {
    baseURL: "http://127.0.0.1:4190",
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
  },
  projects: [
    { name: "functional", testIgnore: /visual\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    ...(visual ? [{ name: "visual", testMatch: /visual\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" as const } }] : []),
  ],
  webServer: [
    {
      command: "bunx vite preview --host 127.0.0.1",
      cwd: "..",
      url: "http://127.0.0.1:4190/index.html",
      reuseExistingServer: false,
    },
    // Dev server with the codegen watch recipe, for codegen.spec.ts (Phase 4 exit criterion).
    {
      command: "bunx --bun vite --host 127.0.0.1 --port 4191 --strictPort",
      cwd: "..",
      url: "http://127.0.0.1:4191/index.html",
      reuseExistingServer: false,
    },
  ],
});
