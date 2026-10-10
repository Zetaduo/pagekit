import { expect, test } from "@playwright/test";
import { VIEWPORTS } from "./viewports";

// Phase 6b visual baselines: the marketing page (every extended block) × themes × viewports.
for (const vp of VIEWPORTS) {
  for (const theme of ["light", "dark"] as const) {
    test(`marketing ${theme} @ ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/render.html?page=marketing&theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      // Images are loading="lazy": bring each into view and wait for it to decode.
      for (const img of await page.locator(".pagekit__root img").all()) {
        await img.scrollIntoViewIfNeeded();
        await img.evaluate((el: HTMLImageElement) => (el.complete ? null : new Promise((r) => { el.onload = el.onerror = r; })));
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(page.locator('[data-pk="FeatureGrid"] svg').first()).toBeVisible();
      await expect(page.locator(".pagekit__root").first()).toHaveScreenshot(`marketing-${theme}-${vp.name}.png`);
    });
  }
}
