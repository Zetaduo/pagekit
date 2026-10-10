import { expect, test, type Page } from "@playwright/test";
import { BLOCKS, VIEWPORTS } from "./viewports";

const css = (page: Page, sel: string, prop: string) =>
  page.locator(sel).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

for (const vp of VIEWPORTS) {
  test.describe(`render @ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("every block renders inside .pagekit__root and nothing overflows", async ({ page }) => {
      await page.goto("/render.html");
      const root = page.locator(".pagekit__root").first();
      await expect(root).toBeVisible();
      for (const name of BLOCKS) {
        await expect(root.locator(`[data-pk="${name}"]`).first(), name).toBeVisible();
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      // Icons are lazy client islands: they hydrate into SVGs.
      await expect(root.locator('[data-pk="Icon"] svg').first()).toBeVisible();
    });

    test("responsive layout: Multicolumn stacks below md, Grid has 3 columns from sm", async ({ page }) => {
      await page.goto("/render.html");
      const cols = await page.locator('[data-pk="Multicolumn"]').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
      expect(cols).toBe(vp.width >= 768 ? 12 : 1);
      const grid = await page.locator('[data-pk="Grid"] > *').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
      expect(grid).toBe(vp.width >= 640 ? 3 : 1);
    });
  });
}

test("host page is unaffected by pagekit CSS, and host CSS does not reach blocks", async ({ page }) => {
  await page.goto("/render.html");
  // host keeps its styles
  expect(await css(page, "#host-p", "line-height")).not.toBe("normal");
  expect(await css(page, "#host-p", "color")).toBe("rgb(0, 0, 255)");
  expect(await css(page, "#host-btn", "background-color")).toBe("rgb(0, 128, 0)");
  expect(await css(page, "body", "font-family")).toContain("Georgia");
  // blocks ignore layered host rules
  const h1 = '[data-pk="Heading"]';
  expect(await css(page, h1, "color")).not.toBe("rgb(255, 0, 0)");
  expect(await css(page, h1, "margin-top")).toBe("0px");
  expect(await css(page, '[data-pk="Text"]', "color")).not.toBe("rgb(0, 0, 255)");
  expect(await css(page, '[data-pk="Image"] img', "border-top-width")).toBe("0px");
  expect(await css(page, '[data-pk="List"]', "list-style-type")).toMatch(/disc|decimal/);
  expect(await css(page, "[data-pk-page]", "font-family")).toContain("Inter");
});

test("dark theme applies through data-theme on the root", async ({ page }) => {
  await page.goto("/render.html?theme=dark");
  const dark = await css(page, "[data-pk-page]", "background-color");
  await page.goto("/render.html");
  const light = await css(page, "[data-pk-page]", "background-color");
  expect(light).not.toBe("rgba(0, 0, 0, 0)");
  expect(dark).not.toBe("rgba(0, 0, 0, 0)");
  expect(dark).not.toBe(light);
});
