import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

// Phase 4 exit criterion: adding src/pagekit/blocks/<name>/{index.tsx,component.yaml} makes the block appear in the
// running editor without editing any other file (the Vite recipe runs `pagekit generate --watch`).
const DEV = "http://127.0.0.1:4191";
const dir = path.resolve(import.meta.dirname, "../src/pagekit/blocks/e2e-pricing");
const cleanup = async () => {
  if (existsSync(dir)) await rm(dir, { recursive: true, force: true });
};
test.beforeAll(cleanup);
test.afterAll(async () => {
  await cleanup();
  await new Promise((r) => setTimeout(r, 500)); // let the watcher regenerate before the server stops
});

test("a new block folder shows up in the running editor (codegen watch + HMR)", async ({ page }) => {
  await page.goto(`${DEV}/index.html`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${DEV}/index.html`);
  const insert = page.locator("[data-pk-left]");
  // Discovered host block + host field from src/pagekit/ (committed generated registry).
  await expect(insert.getByText("Feature list").first()).toBeVisible({ timeout: 30_000 });
  await expect(insert.getByText("E2E pricing")).toHaveCount(0);

  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "index.tsx"), 'export default function E2EPricing({ plan }: { plan: string }) {\n  return <p data-pk="E2EPricing">{plan}</p>;\n}\n');
  await writeFile(path.join(dir, "component.yaml"), "label: E2E pricing\ncategory: marketing\nfields:\n  plan: { type: text, default: Pro }\n");

  await expect(insert.getByText("E2E pricing").first()).toBeVisible({ timeout: 30_000 });
});

test("the host field from fields/ renders in the inspector and edits the block", async ({ page }) => {
  await page.goto(`${DEV}/index.html`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${DEV}/index.html`);
  const row = page.locator("[data-pk-left]").getByText("Feature list").first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await page.getByRole("searchbox", { name: "Search blocks" }).fill("feature list");
  await page.getByRole("searchbox", { name: "Search blocks" }).press("ArrowDown");
  await page.keyboard.press("Enter");
  const block = page.frameLocator("iframe#preview-frame").locator('[data-pk="FeatureList"]');
  await expect(block).toBeVisible({ timeout: 20_000 });
  await block.click();
  await page.locator("[data-pk-right]").getByRole("radio", { name: "5 stars" }).click();
  await expect(block.getByLabel("Rated 5 of 5")).toBeVisible();
});
