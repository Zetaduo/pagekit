import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// #25 fields v2: inspector anatomy (block title row + ⋯ menu), caret sections persisted through the UI store,
// inline rows and icon segmented controls; axe-clean in both themes.
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");
async function open(page: Page, theme = "light") {
  await page.goto(`/index.html?theme=${theme}`);
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 20_000 });
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
}

test("block title row, caret sections and persisted collapse state", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await open(page);
  await frame(page).locator('[data-pk="Heading"]').first().click();
  const right = page.locator("[data-pk-right]");
  await expect(right.locator("[data-pk-block-title]")).toContainText("Heading");
  const content = right.getByRole("button", { name: "Content", exact: true });
  const typo = right.getByRole("button", { name: "Typography", exact: true });
  await expect(content).toHaveAttribute("aria-expanded", "true");
  // Heading declares size + align under Typography; align is an icon segmented control.
  const align = right.getByRole("radiogroup", { name: "Align" });
  await expect(align).toHaveAttribute("data-pk-segmented", "icon");
  await align.getByRole("radio", { name: "Center" }).click();
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toHaveClass(/text-center/);
  // Inline rows: label left of the control.
  await expect(right.locator('[data-pk-field="text"]')).toHaveAttribute("data-pk-layout", "inline");

  await typo.click();
  await expect(typo).toHaveAttribute("aria-expanded", "false");
  await expect(align).toHaveCount(0);
  await page.waitForTimeout(400); // UI state write is debounced
  await page.reload();
  await open(page);
  await frame(page).locator('[data-pk="Heading"]').first().click();
  await expect(right.getByRole("button", { name: "Typography", exact: true })).toHaveAttribute("aria-expanded", "false");
  await expect(right.getByRole("radiogroup", { name: "Align" })).toHaveCount(0);
  await right.getByRole("button", { name: "Typography", exact: true }).click();
  await expect(right.getByRole("radiogroup", { name: "Align" })).toBeVisible();
});

test("⋯ opens the block menu for the selected block", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const headings = frame(page).locator('[data-pk="Heading"]');
  const before = await headings.count();
  await headings.first().click();
  await page.locator("[data-pk-block-more]").click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /^Duplicate/ }).click();
  await expect(headings).toHaveCount(before + 1);
  await headings.first().click();
  await page.locator("[data-pk-block-more]").click();
  await page.getByRole("menu").getByRole("menuitem", { name: /parent/i }).click();
  await expect(page.locator("[data-pk-block-title]")).not.toContainText("Heading");
});

for (const theme of ["light", "dark"] as const) {
  test(`axe: inspector with sections (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, theme);
    await frame(page).locator('[data-pk="Heading"]').first().click();
    await expect(page.locator("[data-pk-section-header]").first()).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("[data-pk-right]").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
