import { expect, test } from "@playwright/test";

// Phase 6 exit criterion (golden half): migrated legacy fixtures match their golden screenshots.
for (const f of ["marketing-home", "about-bare", "pricing-published"]) {
  test(`legacy golden ${f}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/legacy.html?f=${f}&v=legacy`);
    await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".pagekit__root").first()).toHaveScreenshot(`legacy-${f}.png`);
  });
}
