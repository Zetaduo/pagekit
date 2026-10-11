import { expect, test, type Page } from "@playwright/test";

const frame = (page: Page) => page.frameLocator("iframe#preview-frame");
const menu = (page: Page) => page.getByRole("menu");
const item = (page: Page, name: string | RegExp) => menu(page).getByRole("menuitem", { name });

async function open(page: Page, query = "") {
  await page.goto(`/index.html?debounce=200${query}`);
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 20_000 });
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
}
const headings = (page: Page) => frame(page).locator('[data-pk="Heading"]');

test.beforeEach(async ({ page }) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
});

test("right-click a block inside the iframe: menu in the scoped portal, within the viewport", async ({ page }) => {
  await open(page);
  await headings(page).first().click({ button: "right" });
  await expect(menu(page)).toBeVisible();
  // Rendered into the scoped portal container in the editor document, not the iframe.
  await expect(page.locator(".pagekit__portal-root [data-pk-context-menu]")).toBeVisible();
  await expect(item(page, "Select parent")).toBeFocused();
  await expect(item(page, "Move up")).toHaveAttribute("aria-disabled", "true");
  const box = (await menu(page).boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  // The block got selected.
  await expect(page.getByRole("tab", { name: "Properties" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
});

test("duplicate, move and delete go through undo/redo", async ({ page }) => {
  await open(page);
  await headings(page).first().click({ button: "right" });
  await item(page, "Duplicate").click();
  await expect(headings(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(headings(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(headings(page)).toHaveCount(2);

  // Move the Text block up above both headings, by keyboard: arrows + Enter.
  const text = frame(page).locator('[data-pk="Text"]').first();
  await text.click({ button: "right" });
  await page.keyboard.press("m"); // typeahead: "Move up"
  await expect(item(page, "Move up")).toBeFocused();
  await page.keyboard.press("Enter");
  // Order was Heading-hero, <copy>, Text-hero; one step up puts Text between the two headings.
  await expect.poll(async () => {
    const order = await frame(page).locator("[data-puck-component]").evaluateAll((els) => els.map((e) => e.getAttribute("data-puck-component") ?? ""));
    const copy = order.findIndex((id) => id.startsWith("Heading") && id !== "Heading-hero");
    return order.indexOf("Text-hero") < copy && order.indexOf("Heading-hero") < order.indexOf("Text-hero");
  }).toBe(true);

  await headings(page).first().click({ button: "right" });
  await item(page, "Delete").click();
  await expect(headings(page)).toHaveCount(1);
  await page.waitForTimeout(400); // Puck records history entries after a short debounce
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(headings(page)).toHaveCount(2);
});

test("select parent; insert after opens the picker; empty slots offer insert here; copy/paste", async ({ page }) => {
  await open(page);
  await headings(page).first().click({ button: "right" });
  await item(page, "Select parent").click();
  await expect(page.locator("[data-pk-right]")).toContainText(/Section/);

  // Insert after… → picker → Section (an empty slot appears).
  await frame(page).locator('[data-pk="Button"]').first().click({ button: "right" });
  await item(page, "Insert after…").click();
  await expect(page.getByRole("searchbox", { name: "Search blocks" }).last()).toBeFocused();
  await page.keyboard.type("section");
  await page.keyboard.press("Enter");
  await expect(frame(page).locator('[data-pk="Section"]')).toHaveCount(2);

  // Right-click the new section's empty slot: "Insert block here…".
  const zone = frame(page).locator('[data-pk="Section"]').nth(1).locator("[data-puck-dropzone]").first();
  await zone.click({ button: "right" });
  await expect(menu(page)).toHaveAttribute("aria-label", "Drop area actions");
  await expect(item(page, "Paste here")).toHaveAttribute("aria-disabled", "true");
  await item(page, "Insert block here…").click();
  await expect(page.getByRole("searchbox", { name: "Search blocks" }).last()).toBeFocused();
  await page.keyboard.type("divider");
  await page.keyboard.press("Enter");
  await expect(frame(page).locator('[data-pk="Section"]').nth(1).locator('[data-pk="Divider"]')).toHaveCount(1);

  // Copy the heading, paste it into the (now non-empty) layout after the divider.
  await headings(page).first().click({ button: "right" });
  await item(page, "Copy").click();
  await frame(page).locator('[data-pk="Divider"]').first().click({ button: "right" });
  await item(page, "Paste after").click();
  await expect(headings(page)).toHaveCount(2);
  const ids = await frame(page).locator("[data-puck-component]").evaluateAll((els) => els.map((e) => e.getAttribute("data-puck-component")));
  expect(new Set(ids).size).toBe(ids.length);
});

test("keyboard trigger: Shift+F10 on the selected block; host items are appended", async ({ page }) => {
  await open(page, "&menu=host");
  await headings(page).first().click();
  await page.keyboard.press("Shift+F10");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("End");
  await expect(item(page, "Log block id")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveTitle("menu:Heading-hero");
  // Native menu elsewhere: right-clicking the inspector doesn't open ours.
  await page.locator("[data-pk-right]").click({ button: "right" });
  await expect(menu(page)).toHaveCount(0);
});
