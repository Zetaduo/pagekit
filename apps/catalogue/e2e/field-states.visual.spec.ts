import { expect, test, type Locator } from "@playwright/test";

// Phase 3b visual baselines: every built-in field UI × (default, hover, focus, error, disabled) × (light, dark).
// Phase 6b adds the pagekit field types (color … shadow).
const TYPES = [
  "text", "textarea", "number", "select", "radio", "array", "object", "external",
  "color", "image", "link", "icon", "spacing", "typography", "responsive", "code", "date", "gradient", "shadow",
  // fields v2 (#25) control variants
  "toggle", "slider", "display", "overflow", "pair",
] as const;
const target = (card: Locator) => card.locator("input:not([type=range]), textarea, [role=combobox], [role=radio], [role=switch], [data-pk-row-toggle], select, button").first();

for (const theme of ["light", "dark"] as const) {
  test.describe(`field states (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1400, height: 1200 });
      await page.goto(`/fields.html?theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('[data-pk-gallery="code"] textarea').first().waitFor(); // lazy editor chunk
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
        await target(card("default")).evaluate((el) => { try { (el as HTMLInputElement).setSelectionRange?.(0, 0); } catch { /* date/number inputs */ } }); // Tab-focus selects text
        await expect(card("default")).toHaveScreenshot(`${type}-${theme}-focus.png`);
        await target(card("default")).blur();
        await expect(card("error")).toHaveScreenshot(`${type}-${theme}-error.png`);
        await expect(card("disabled")).toHaveScreenshot(`${type}-${theme}-disabled.png`);
      });
    }

    // Open overlays for the picker fields (popover rendered into the scoped portal).
    for (const [type, trigger] of [["color", /choose colour/], ["icon", /choose icon/]] as const) {
      test(`${type} picker open`, async ({ page }) => {
        const card = page.locator(`[data-pk-gallery="${type}"][data-state="default"]`);
        await card.getByRole("button", { name: trigger }).click();
        const dialog = page.getByRole("dialog", { name: /picker/ });
        await expect(dialog).toBeVisible();
        await page.mouse.move(0, 0);
        await expect(dialog).toHaveScreenshot(`${type}-${theme}-open.png`);
      });
    }
    test("link advanced open", async ({ page }) => {
      const card = page.locator('[data-pk-gallery="link"][data-state="default"]');
      await card.getByRole("button", { name: "Advanced" }).click();
      await page.mouse.move(0, 0);
      await expect(card).toHaveScreenshot(`link-${theme}-advanced.png`);
    });
  });
}
