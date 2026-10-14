import { expect, test, type Page } from "@playwright/test";
import { VIEWPORTS } from "./viewports";

// Phase 6b exit criteria: every extended block renders server-side (render.html) and in the editor at three
// viewports; responsive props switch at the theme breakpoints; islands work.
export const MARKETING_BLOCKS = ["Hero", "NavHeader", "Footer", "Banner", "Cards", "FeatureGrid", "Steps", "Stats", "LogoCloud", "Testimonial", "Testimonials", "Pricing", "CTA", "FAQ", "Accordion", "Tabs", "Form"];
const cols = (page: Page, sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);

for (const vp of VIEWPORTS) {
  test.describe(`marketing @ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("every extended block renders, nothing overflows, responsive columns follow breakpoints", async ({ page }) => {
      await page.goto("/render.html?page=marketing");
      const root = page.locator(".pagekit__root").first();
      for (const name of MARKETING_BLOCKS) await expect(root.locator(`[data-pk="${name}"]`).first(), name).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      // FeatureGrid default { base: 1, sm: 2, md: 3 }; Stats { base: 2, md: 4 }; LogoCloud { base: 2, sm: 3, lg: 6 }
      expect(await cols(page, '[data-pk="FeatureGrid"] ul')).toBe(vp.width >= 768 ? 3 : vp.width >= 640 ? 2 : 1);
      expect(await cols(page, '[data-pk="Stats"] dl')).toBe(vp.width >= 768 ? 4 : 2);
      expect(await cols(page, '[data-pk="LogoCloud"] ul')).toBe(vp.width >= 1024 ? 6 : vp.width >= 640 ? 3 : 2);
      // Nav: desktop links from md, details menu below
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible({ visible: vp.width >= 768 });
    });

    test("editor canvas renders every extended block", async ({ page }) => {
      await page.goto("/editor.html?page=marketing");
      const root = page.frameLocator("iframe#preview-frame").locator(".pagekit__root").first();
      await expect(root).toBeVisible({ timeout: 20_000 });
      for (const name of MARKETING_BLOCKS) await expect(root.locator(`[data-pk="${name}"]`).first(), name).toBeAttached();
    });
  });
}

test.describe("islands and native interactivity", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test.beforeEach(async ({ page }) => page.goto("/render.html?page=marketing"));

  test("Tabs switch by click and arrow keys", async ({ page }) => {
    const tabs = page.locator('[data-pk="Tabs"]').getByRole("tab");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await tabs.nth(1).click();
    await expect(page.getByText("Publish safely")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(2)).toBeFocused();
    await expect(page.getByText("Scale with confidence")).toBeVisible();
    await expect(page.getByText("Publish safely")).toBeHidden();
  });

  test("Accordion is exclusive (details[name]); FAQ items open independently", async ({ page }) => {
    const acc = page.locator('[data-pk="Accordion"] details');
    await expect(acc.nth(0)).toHaveAttribute("open", "");
    await acc.nth(1).locator("summary").click();
    await expect(acc.nth(1)).toHaveAttribute("open", "");
    await expect(acc.nth(0)).not.toHaveAttribute("open", "");
    const faq = page.locator('[data-pk="FAQ"] details');
    await faq.nth(0).locator("summary").click();
    await faq.nth(1).locator("summary").click();
    await expect(faq.nth(0)).toHaveAttribute("open", "");
    await expect(faq.nth(1)).toHaveAttribute("open", "");
  });

  test("Form: required fields block submit; native validation only (no handler, no action)", async ({ page }) => {
    const form = page.locator('[data-pk="Form"] form');
    await form.getByRole("button", { name: "Send message" }).click();
    expect(await form.evaluate((f) => (f as HTMLFormElement).checkValidity())).toBe(false);
    await expect(page).toHaveURL(/render\.html/);
  });

  test("mobile nav opens a details menu", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByLabel("Menu").click();
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();
  });
});

test("reset to default restores a block prop in the editor", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/editor.html?page=marketing");
  const frame = page.frameLocator("iframe#preview-frame");
  await frame.locator('[data-pk="Stats"]').first().click();
  const reset = page.getByRole("button", { name: "Reset Dividers to default" });
  await expect(reset).toHaveCount(0);
  // Boolean toggles render as a switch (fields v2, #25).
  const sw = page.getByRole("switch", { name: "Dividers" });
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(reset).toBeVisible();
  await expect(frame.locator('[data-pk="Stats"] dl > div').first()).not.toHaveClass(/border-l-2/);
  await reset.click();
  await expect(reset).toHaveCount(0);
  await expect(frame.locator('[data-pk="Stats"] dl > div').first()).toHaveClass(/border-l-2/);
});
