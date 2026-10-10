import { expect, test } from "@playwright/test";

// The editor shell against DESIGN.md: light/dark, nothing selected and a block selected.
for (const theme of ["light", "dark"] as const) {
  test(`editor shell (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    await expect(frame.locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`shell-${theme}.png`);
    await frame.locator('[data-pk="Button"]').first().click();
    await expect(page.getByRole("tab", { name: "Properties" })).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveScreenshot(`shell-${theme}-selected.png`);
  });
}

test("editor shell: narrow overlay (light)", async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 800 });
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/index.html");
  await expect(page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
  await page.locator("[data-pk-rail]").getByRole("button", { name: "Insert" }).click();
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("shell-light-narrow-overlay.png");
});

// Phase 6c: the Theme tab against DESIGN.md (colours open, contrast list), light and dark chrome.
for (const theme of ["light", "dark"] as const) {
  test(`theme panel (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    await expect(page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole("tab", { name: "Theme" }).click();
    await expect(page.locator("[data-pk-theme-status]")).not.toHaveAttribute("data-pk-theme-status", "loading");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("[data-pk-panel=theme]")).toHaveScreenshot(`theme-panel-${theme}.png`);
  });
}

// #15: Insert panel grid view and the panel scrollbar, light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`insert grid + scrollbar (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    await expect(page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole("radio", { name: "Grid view" }).click();
    const panel = page.locator("[data-pk-left]");
    await expect(panel.locator("[data-pk-insert-tile]").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(panel).toHaveScreenshot(`insert-grid-${theme}.png`);
    await panel.locator("[data-pk-insert-view]").hover();
    await expect(panel).toHaveScreenshot(`insert-grid-${theme}-scroll-hover.png`);
  });
}
