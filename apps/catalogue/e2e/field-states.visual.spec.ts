import { expect, test, type Locator } from "@playwright/test";

// Phase 3b visual baselines: every built-in field UI × (default, hover, focus, error, disabled) × (light, dark).
const TYPES = ["text", "textarea", "number", "select", "radio", "array", "object", "external"] as const;
const target = (card: Locator) => card.locator("input, textarea, [role=combobox], [role=radio], [data-pk-row-toggle], button").first();

for (const theme of ["light", "dark"] as const) {
  test.describe(`field states (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1400, height: 1200 });
      await page.goto(`/fields.html?theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, 0);
    });
    for (const type of TYPES) {
      test(`${type}`, async ({ page }) => {
        const card = (s: string) => page.locator(`[data-pk-gallery="${type}"][data-state="${s}"]`);
        await expect(card("default")).toHaveScreenshot(`${type}-${theme}-default.png`);
        await target(card("default")).hover();
        await expect(card("default")).toHaveScreenshot(`${type}-${theme}-hover.png`);
        await page.mouse.move(0, 0);
        await page.keyboard.press("Tab"); // keyboard modality, so :focus-visible applies to the programmatic focus
        await target(card("default")).focus();
        await target(card("default")).evaluate((el) => (el as HTMLInputElement).setSelectionRange?.(0, 0)); // Tab-focus selects text
        await expect(card("default")).toHaveScreenshot(`${type}-${theme}-focus.png`);
        await target(card("default")).blur();
        await expect(card("error")).toHaveScreenshot(`${type}-${theme}-error.png`);
        await expect(card("disabled")).toHaveScreenshot(`${type}-${theme}-disabled.png`);
      });
    }
  });
}
