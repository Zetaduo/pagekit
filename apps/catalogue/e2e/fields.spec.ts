import { expect, test } from "@playwright/test";

// Functional checks of the built-in field UIs in a real browser (styles, portals, keyboard).
test.beforeEach(async ({ page }) => {
  await page.goto("/fields.html");
});

test("controls use the DESIGN.md control spec (32px, 6px radius, input border, focus ring)", async ({ page }) => {
  const input = page.locator('[data-pk-gallery="text"][data-state="default"] input');
  const s = await input.evaluate((el) => { const c = getComputedStyle(el); return { h: c.height, r: c.borderTopLeftRadius, b: c.borderTopColor, f: c.fontSize }; });
  expect(s).toEqual({ h: "32px", r: "6px", b: "rgb(138, 148, 161)", f: "13px" });
  await page.keyboard.press("Tab");
  await input.focus();
  expect(await input.evaluate((el) => getComputedStyle(el).boxShadow)).toContain("0px 0px 0px 2px");
  await expect.poll(() => input.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe("rgb(100, 107, 240)"); // 120ms transition
  const err = page.locator('[data-pk-gallery="text"][data-state="error"]');
  await expect(err.getByRole("alert")).toHaveText("Required");
  expect(await err.locator("input").evaluate((el) => getComputedStyle(el).borderTopColor)).toBe("rgb(217, 45, 32)");
  expect(await page.locator('[data-pk-gallery="text"][data-state="disabled"] input').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(233, 237, 241)");
});

test("select list opens in the scoped portal and is keyboard operable", async ({ page }) => {
  const combo = page.locator('[data-pk-gallery="select"][data-state="default"] [role=combobox]');
  await combo.click();
  const list = page.locator(".pagekit__portal-root [role=listbox]");
  await expect(list).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(combo).toContainText("Large");
  await expect(list).toBeHidden();
});

test("external picker opens a modal, selects a row", async ({ page }) => {
  const card = page.locator('[data-pk-gallery="external"][data-state="default"]');
  await card.getByRole("button", { name: "Clear Author" }).click();
  await expect(card).toContainText("Nothing selected");
  await card.getByRole("button", { name: "Choose author" }).click();
  const dialog = page.getByRole("dialog", { name: "Choose author" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("row", { name: /Select/ }).first().click();
  await expect(card).toContainText("Ada Lovelace");
});

test("array rows reorder by Alt+Arrow and edit nested fields", async ({ page }) => {
  const card = page.locator('[data-pk-gallery="array"][data-state="default"]');
  await card.getByRole("button", { name: /^Pricing/ }).focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(card.locator("[data-pk-row-toggle]").first()).toContainText("Docs");
  await card.getByRole("button", { name: /^Pricing/ }).click();
  await card.getByLabel("Label").fill("Plans");
  await expect(card.locator("[data-pk-row-toggle]").nth(1)).toContainText("Plans");
});
