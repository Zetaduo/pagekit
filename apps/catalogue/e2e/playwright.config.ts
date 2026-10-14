import { defineConfig, devices } from "@playwright/test";

/**
 * Visual baselines are pixel-exact, so they are only compared on the CI image (ubuntu-latest + Playwright's
 * bundled Chromium). Elsewhere (e.g. the dev box with PW_CHROME) the visual project is skipped unless PK_VISUAL=1.
 */
// Visual baselines are the static final state (#28): reduced motion disables every block animation.
const visual = process.env.PK_VISUAL === "1" || process.env.CI === "true";
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  reporter: [["list"]],
  // CI writes baselines that don't exist yet (first run → uploaded as an artifact to commit) and compares existing ones.
  updateSnapshots: process.env.CI === "true" ? "missing" : "none",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled", caret: "hide" } },
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
  use: {
    baseURL: "http://127.0.0.1:4180",
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
  },
  projects: [
    { name: "functional", testIgnore: /visual\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
    ...(visual ? [{ name: "visual", testMatch: /visual\.spec\.ts/, use: { ...devices["Desktop Chrome"], deviceScaleFactor: 1, reducedMotion: "reduce" as const } }] : []),
  ],
  webServer: {
    command: "bunx vite preview --host 127.0.0.1",
    cwd: "..",
    url: "http://127.0.0.1:4180/render.html",
    reuseExistingServer: false,
  },
});
