import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// axe audit (Phase 7): WCAG 2.1 A/AA rules on rendered pages, the field gallery and the editor shell.
// Disabled/read-only gallery instances are inactive UI, exempt from contrast (WCAG 1.4.3); they're excluded.
const audit = async (page: Page, include?: string) => {
  let b = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude('[data-state="disabled"]');
  if (include) b = b.include(include);
  const r = await b.analyze();
  return r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} [${n.failureSummary?.split("\n").slice(-1)[0]}]`).join(", ")}`);
};

for (const theme of ["light", "dark"] as const) {
  for (const p of ["catalogue", "marketing"] as const) {
    test(`axe: ${p} page (${theme})`, async ({ page }) => {
      await page.goto(`/render.html?theme=${theme}${p === "marketing" ? "&page=marketing" : ""}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
      await page.waitForTimeout(300);
      expect(await audit(page, "#root")).toEqual([]);
    });
  }
  test(`axe: field gallery (${theme})`, async ({ page }) => {
    await page.goto(`/fields.html?theme=${theme}`);
    await page.locator('[data-pk-gallery="code"] textarea').first().waitFor();
    expect(await audit(page)).toEqual([]);
  });
}
