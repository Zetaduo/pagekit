import { expect, test } from "@playwright/test";

// Phase 6 exit criterion (functional half): every legacy fixture, imported + migrated in the browser, renders
// pixel-identically to the committed expected envelope (draft and, where present, the published snapshot).
const CASES = [
  { f: "marketing-home", published: false },
  { f: "about-bare", published: false },
  { f: "pricing-published", published: false },
  { f: "pricing-published", published: true },
];

for (const c of CASES) {
  test(`legacy ${c.f}${c.published ? " (published)" : ""} renders identically to its expected envelope`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const shot = async (v: string) => {
      await page.goto(`/legacy.html?f=${c.f}&v=${v}${c.published ? "&published=1" : ""}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
      await page.evaluate(() => document.fonts.ready);
      return { png: await page.locator(".pagekit__root").first().screenshot({ animations: "disabled" }), html: await page.locator("#root").innerHTML(), missing: await page.evaluate(() => document.documentElement.dataset.missing) };
    };
    const legacy = await shot("legacy");
    const expected = await shot("expected");
    expect(legacy.html).toBe(expected.html);
    expect(legacy.png.equals(expected.png)).toBe(true);
    if (c.f === "pricing-published") {
      expect(legacy.missing).toBe("LegacyCarousel"); // removed block: logged, not rendered
      await expect(page.getByText(c.published ? "Pricing" : "Pricing (draft: new plans)", { exact: true })).toBeVisible();
    }
  });
}
