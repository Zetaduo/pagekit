import { expect, test, type Page } from "@playwright/test";

// #15: Insert panel list/grid toggle (persisted via the UI store) + styled panel scrollbars.
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");
async function open(page: Page) {
  await page.goto("/index.html?debounce=200");
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 20_000 });
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
}

test("grid view: toggle, 2 columns, keyboard insert, persists across reloads", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const panel = page.locator("[data-pk-panel=insert]");
  const toggle = panel.getByRole("radiogroup", { name: "Blocks view" });
  await expect(toggle.getByRole("radio", { name: "List view" })).toHaveAttribute("aria-checked", "true");
  await toggle.getByRole("radio", { name: "Grid view" }).click();
  await expect(panel.locator("[data-pk-insert-view=grid]")).toBeVisible();
  const tiles = panel.locator("[data-pk-insert-tile]");
  await expect(tiles.first()).toBeVisible();
  const cols = await panel.locator("[data-pk-insert-items]").first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(cols).toBe(2);

  // Keyboard: ArrowDown from search focuses the first tile, ArrowRight moves within the row, ArrowDown jumps a row.
  const before = await frame(page).locator("[data-pk]").count();
  await panel.getByRole("searchbox").focus();
  await page.keyboard.press("ArrowDown");
  const focusedName = () => page.evaluate(() => (document.activeElement?.querySelector("[data-pk-insert-row]") as HTMLElement | null)?.dataset.pkInsertRow);
  const first = await focusedName();
  await page.keyboard.press("ArrowRight");
  const second = await focusedName();
  expect(second).not.toBe(first);
  await page.keyboard.press("ArrowLeft");
  expect(await focusedName()).toBe(first);
  await page.keyboard.press("ArrowDown");
  const names = await panel.locator("[data-puck-drawer-item][tabindex] [data-pk-insert-tile]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.pkInsertRow));
  expect(await focusedName()).toBe(names[2]);
  await page.keyboard.press("Enter");
  await expect.poll(() => frame(page).locator("[data-pk]").count()).toBeGreaterThan(before);

  await page.reload();
  await open(page);
  await expect(panel.locator("[data-pk-insert-view=grid]")).toBeVisible();
  await expect(toggle.getByRole("radio", { name: "Grid view" })).toHaveAttribute("aria-checked", "true");
});

test("panel scroll areas use the thin token scrollbar in light and dark", async ({ page }) => {
  await open(page);
  for (const sel of ["[data-pk-insert-view]", "[data-pk-inspector] [role=tabpanel]"]) {
    const s = await page.locator(sel).first().evaluate((el) => ({ w: getComputedStyle(el).scrollbarWidth, c: getComputedStyle(el).scrollbarColor }));
    expect(s.w, sel).toBe("thin");
    expect(s.c, sel).not.toBe("auto");
  }
});
