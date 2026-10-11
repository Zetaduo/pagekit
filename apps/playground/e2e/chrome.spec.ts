import { expect, test, type FrameLocator, type Page } from "@playwright/test";

// #16: selected-block chrome (outline states, label tab, toolbar, reorder rail).
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");

async function open(page: Page, query = "") {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/index.html${query}`);
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
}

/** Bounding boxes of the chrome pieces in canvas (iframe viewport) coordinates, plus the viewport width. */
async function boxes(f: FrameLocator) {
  return f.locator("body").evaluate(() => {
    const box = (sel: string) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top + window.scrollY, right: r.right, bottom: r.bottom + window.scrollY };
    };
    return { vw: window.innerWidth, bar: box("[data-pk-action-bar]"), tab: box("[data-pk-block-tab]"), rail: box("[data-pk-reorder]") };
  });
}

const inside = (b: { left: number; top: number; right: number } | null, vw: number) => !!b && b.left >= 0 && b.top >= 0 && b.right <= vw;
const overlaps = (a: { left: number; top: number; right: number; bottom: number }, b: { left: number; top: number; right: number; bottom: number }) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test("selected: solid outline, label tab with name and icon, toolbar and rail with accessible names", async ({ page }) => {
  await open(page);
  const f = frame(page);
  await f.locator('[data-pk="Text"]').first().click();
  const overlay = f.locator('[data-pk-block-overlay="selected"]');
  await expect(overlay).toHaveCount(1);
  const outline = await overlay.evaluate((el) => getComputedStyle(el.firstElementChild!).outlineStyle + " " + getComputedStyle(el.firstElementChild!).outlineWidth);
  expect(outline).toBe("solid 2px");
  const tab = f.locator("[data-pk-block-tab]");
  await expect(tab).toContainText("Text");
  await expect(tab.locator("svg")).toHaveCount(1);
  const bar = f.getByRole("toolbar", { name: "Text actions" });
  for (const name of ["Insert block after", "Select parent", "Duplicate", "Delete"]) await expect(bar.getByRole("button", { name })).toBeVisible();
  // A full-width block has no room for the side rail: move up / down ride in the toolbar.
  await expect(f.getByRole("group", { name: "Reorder" })).toHaveCount(0);
  await expect(bar.getByRole("button", { name: "Move up" })).toBeEnabled();
  await expect(bar.getByRole("button", { name: "Move down" })).toBeEnabled();
  // The parent (Section) gets the nested-selection context outline.
  expect(await f.locator('[data-pk="Section"]').evaluate((el) => getComputedStyle(el.closest("[data-puck-component]") ?? el).outlineStyle)).toBe("dashed");
  const b = await boxes(f);
  expect(overlaps(b.bar!, b.tab!)).toBe(false);
});

test("hover: thin outline and no toolbar", async ({ page }) => {
  await open(page);
  const f = frame(page);
  await f.locator('[data-pk="Image"]').first().hover();
  const overlay = f.locator('[data-pk-block-overlay="hover"]');
  await expect(overlay).toHaveCount(1);
  expect(await overlay.evaluate((el) => getComputedStyle(el.firstElementChild!).outlineWidth)).toBe("1px");
  // Puck keeps an unselected block's toolbar mounted but transparent and inert.
  for (const op of await f.locator("[data-pk-action-bar]").evaluateAll((els) => els.map((e) => getComputedStyle(e.closest('[class*="actionsOverlay"]')!).opacity))) expect(op).toBe("0");
  await expect(f.locator("[data-pk-block-tab]")).toHaveCount(0);
});

test("reorder rail and insert-after work from the keyboard", async ({ page }) => {
  await open(page);
  const f = frame(page);
  await f.locator('[data-pk="Text"]').first().click();
  const order = () => f.locator("[data-pk]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.pk));
  expect(await order()).toEqual(["Section", "Heading", "Text", "Button", "Image"]);
  await f.getByRole("toolbar", { name: "Text actions" }).getByRole("button", { name: "Move down" }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(order).toEqual(["Section", "Heading", "Button", "Text", "Image"]);
  await expect(f.locator('[data-pk-block-overlay="selected"]')).toHaveCount(1); // still selected
  await f.getByRole("toolbar", { name: "Text actions" }).getByRole("button", { name: "Move up" }).click();
  await expect.poll(order).toEqual(["Section", "Heading", "Text", "Button", "Image"]);
  await f.getByRole("toolbar", { name: "Text actions" }).getByRole("button", { name: "Insert block after" }).focus();
  await page.keyboard.press("Enter");
  const picker = page.locator("[data-pk-insert-picker]");
  await expect(picker).toBeVisible();
  await page.keyboard.type("Divider");
  await picker.getByRole("menuitem", { name: "Divider" }).click();
  await expect.poll(order).toEqual(["Section", "Heading", "Text", "Divider", "Button", "Image"]);
});

for (const [name, sel, pos] of [
  ["a block at the page top (Section)", '[data-pk="Section"]', { x: 300, y: 10 }],
  ["a block at the canvas left edge (Button)", '[data-pk="Button"]', undefined],
] as const) {
  test(`nothing is clipped: ${name}`, async ({ page }) => {
    await open(page);
    const f = frame(page);
    await f.locator(sel).first().click(pos ? { position: pos } : {});
    await expect(f.locator("[data-pk-action-bar]")).toBeVisible();
    await expect.poll(async () => { const b = await boxes(f); return inside(b.bar, b.vw) && inside(b.tab, b.vw) && (!b.rail || inside(b.rail, b.vw)); }).toBe(true);
    const b = await boxes(f);
    expect(overlaps(b.bar!, b.tab!)).toBe(false);
    if (b.rail) { expect(overlaps(b.rail, b.tab!)).toBe(false); expect(overlaps(b.rail, b.bar!)).toBe(false); }
    else await expect(f.locator("[data-pk-action-bar]").getByRole("button", { name: "Move down" })).toBeVisible();
  });
}

test("no dimming: the selected block's slot keeps a transparent background", async ({ page }) => {
  await open(page);
  const f = frame(page);
  await f.locator('[data-pk="Button"]').first().click();
  const bgs = await f.locator("[data-puck-dropzone]").evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor));
  expect(bgs.every((c) => c === "rgba(0, 0, 0, 0)")).toBe(true);
});
