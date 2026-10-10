import { expect, test, type Page } from "@playwright/test";

// #24: popovers are collision-aware (flip/shift/size via @floating-ui/react-dom).
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");

async function openHeadingInspector(page: Page) {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/index.html?debounce=200");
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 20_000 });
  await frame(page).locator('[data-pk="Heading"]').first().click();
  const combo = page.locator("[data-pk-right]").getByRole("combobox", { name: "Level" });
  await expect(combo).toBeVisible();
  return combo;
}

const inViewport = (page: Page) =>
  page.locator(".pagekit__portal-root [data-pk-popover]").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, vh: window.innerHeight, placement: el.getAttribute("data-placement") };
  });

test("a select near the bottom of the Properties panel opens upward and stays in the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const combo = await openHeadingInspector(page);
  // Shrink the viewport so the Level select sits right at the bottom edge of the panel.
  const box = (await combo.boundingBox())!;
  await page.setViewportSize({ width: 1440, height: Math.ceil(box.y + box.height + 12) });
  await expect(combo).toBeInViewport();
  await combo.click();
  const listbox = page.locator(".pagekit__portal-root [role=listbox]");
  await expect(listbox).toBeVisible();
  await expect.poll(async () => (await inViewport(page)).placement).toMatch(/^top/);
  const r = await inViewport(page);
  const c = (await combo.boundingBox())!;
  expect(r.top).toBeGreaterThanOrEqual(0);
  expect(r.bottom).toBeLessThanOrEqual(c.y + 1);
  // Keyboard behaviour is unchanged: arrows move, Enter picks, focus returns to the trigger.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(listbox).toBeHidden();
  await expect(combo).toBeFocused();
  // Escape closes and refocuses the trigger.
  await combo.click();
  await expect(listbox).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(listbox).toBeHidden();
  await expect(combo).toBeFocused();
});

test("with room below, the select still opens downward", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const combo = await openHeadingInspector(page);
  await combo.click();
  await expect(page.locator(".pagekit__portal-root [role=listbox]")).toBeVisible();
  await expect.poll(async () => (await inViewport(page)).placement).toMatch(/^bottom/);
  const r = await inViewport(page);
  expect(r.bottom).toBeLessThanOrEqual(r.vh);
});
