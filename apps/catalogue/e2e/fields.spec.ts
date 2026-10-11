import { expect, test } from "@playwright/test";

// Functional checks of the built-in field UIs in a real browser (styles, portals, keyboard).
test.beforeEach(async ({ page }) => {
  await page.goto("/fields.html");
});

test("controls use the DESIGN.md v2 control spec (28px filled well, 6px radius, accent focus ring)", async ({ page }) => {
  const input = page.locator('[data-pk-gallery="text"][data-state="default"] input');
  const s = await input.evaluate((el) => { const c = getComputedStyle(el); return { h: c.height, r: c.borderTopLeftRadius, b: c.borderTopColor, bg: c.backgroundColor, f: c.fontSize }; });
  expect(s).toEqual({ h: "28px", r: "6px", b: "rgba(0, 0, 0, 0)", bg: "rgb(236, 238, 242)", f: "13px" });
  await page.keyboard.press("Tab");
  await input.focus();
  expect(await input.evaluate((el) => getComputedStyle(el).boxShadow)).toContain("0px 0px 0px 2px");
  await expect.poll(() => input.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe("rgb(110, 75, 245)"); // 120ms transition
  const err = page.locator('[data-pk-gallery="text"][data-state="error"]');
  await expect(err.getByRole("alert")).toHaveText("Required");
  expect(await err.locator("input").evaluate((el) => getComputedStyle(el).borderTopColor)).toBe("rgb(217, 45, 32)");
  expect(await page.locator('[data-pk-gallery="text"][data-state="disabled"] input').evaluate((el) => getComputedStyle(el).opacity)).toBe("0.5");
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

test("spacing box (fields v2): side values, edge handle drag, centre link", async ({ page }) => {
  await page.goto("/fields.html");
  const card = page.locator('[data-pk-gallery="spacing"][data-state="default"]');
  await expect(card.locator('[data-pk-spacing="v2"]')).toBeVisible();
  const top = card.getByLabel("padding top");
  await expect(top).toHaveValue("6");
  // Drag the padding-top handle outward (up) by ~2 steps.
  const h = card.locator('[data-pk-handle="padding-top"]');
  await h.scrollIntoViewIfNeeded();
  const b = (await h.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y - 17, { steps: 4 });
  await page.mouse.up();
  // Unlinked (the margins differ): only the dragged side moves (6 → 12 is two token steps).
  await expect(top).toHaveValue("12");
  await expect(card.getByLabel("padding left")).toHaveValue("6");
  const link = card.getByRole("button", { name: /Link margin and padding/ });
  await expect(link).toHaveAttribute("aria-pressed", "false");
  await link.click(); // linking equalises every ring to its top value
  await expect(link).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByLabel("padding left")).toHaveValue("12");
  await card.getByLabel("margin right").selectOption({ value: "4" });
  await expect(card.getByLabel("margin left")).toHaveValue("4");
  await expect(card.getByLabel("margin bottom")).toHaveValue("4");
});
