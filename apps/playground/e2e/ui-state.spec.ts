import { expect, test, type Page } from "@playwright/test";

// #19: editor UI state (panels, tabs, categories) survives a reload; clearing storage restores the defaults.
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");
async function open(page: Page) {
  await page.goto("/index.html?debounce=200");
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 20_000 });
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
}

test("collapsed categories, the left tab, the inspector tab and the left panel persist across reloads", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await open(page);
  const left = page.locator("[data-pk-left]");
  const firstCategory = left.locator("[data-pk-panel=insert] button[aria-expanded]").first();
  await expect(firstCategory).toHaveAttribute("aria-expanded", "true");
  await firstCategory.click();
  await expect(firstCategory).toHaveAttribute("aria-expanded", "false");
  await page.locator("[data-pk-right]").getByRole("tab", { name: "Page" }).click();
  await page.reload();
  await open(page);
  await expect(left.locator("[data-pk-panel=insert] button[aria-expanded]").first()).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("[data-pk-right]").getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");

  await left.getByRole("tab", { name: "Layers" }).click();
  await page.reload();
  await open(page);
  await expect(left.getByRole("tab", { name: "Layers" })).toHaveAttribute("aria-selected", "true");

  await left.getByRole("button", { name: "Collapse panel" }).click();
  await expect(left).toBeHidden();
  await page.reload();
  await open(page);
  await expect(left).toBeHidden();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("pagekit:ui:default") ?? "null"));
  expect(stored).toMatchObject({ v: 1, s: { "left.open": false, "left.tab": "layers", "inspector.tab": "page" } });

  // Clearing storage restores the defaults.
  await page.evaluate(() => localStorage.removeItem("pagekit:ui:default"));
  await page.reload();
  await open(page);
  await expect(left).toBeVisible();
  await expect(left.getByRole("tab", { name: "Insert" })).toHaveAttribute("aria-selected", "true");
});
