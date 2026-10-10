import { expect, test } from "@playwright/test";
import { VIEWPORTS } from "./viewports";

// Visual baselines (roadmap Phase 2 exit criterion): blocks × themes × viewports.
for (const vp of VIEWPORTS) {
  for (const theme of ["light", "dark"] as const) {
    test(`catalogue ${theme} @ ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/render.html?theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('[data-pk="Icon"] svg').first()).toBeVisible();
      await expect(page.locator(".pagekit__root").first()).toHaveScreenshot(`catalogue-${theme}-${vp.name}.png`);
    });
  }
}
