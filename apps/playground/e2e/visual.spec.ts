import { expect, test } from "@playwright/test";

// The editor shell against DESIGN.md: light/dark, nothing selected and a block selected.
for (const theme of ["light", "dark"] as const) {
  test(`editor shell (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    await expect(frame.locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`shell-${theme}.png`);
    await frame.locator('[data-pk="Button"]').first().click();
    await expect(page.getByRole("tab", { name: "Properties" })).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveScreenshot(`shell-${theme}-selected.png`);
  });
}

test("editor shell: narrow overlay (light)", async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 800 });
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/index.html");
  await expect(page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
  await page.locator("[data-pk-rail]").getByRole("button", { name: "Insert" }).click();
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("shell-light-narrow-overlay.png");
});

// Phase 6c: the Theme tab against DESIGN.md (colours open, contrast list), light and dark chrome.
for (const theme of ["light", "dark"] as const) {
  test(`theme panel (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    await expect(page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole("tab", { name: "Theme" }).click();
    await expect(page.locator("[data-pk-theme-status]")).not.toHaveAttribute("data-pk-theme-status", "loading");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("[data-pk-panel=theme]")).toHaveScreenshot(`theme-panel-${theme}.png`);
  });
}

// #22: media modal, library with a selection and the details pane, light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`media modal (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?media=1&theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    await expect(frame.locator('[data-pk="Image"]').first()).toBeVisible({ timeout: 20_000 });
    await frame.locator('[data-pk="Image"]').first().click();
    await page.locator("[data-pk-right] [data-pk-media-open]").first().click();
    const modal = page.getByRole("dialog", { name: "Media library" });
    await modal.getByRole("option").nth(1).click();
    await page.evaluate(() => document.fonts.ready);
    await expect(modal).toHaveScreenshot(`media-modal-${theme}.png`);
    await modal.getByRole("tab", { name: "Upload" }).click();
    await expect(modal).toHaveScreenshot(`media-modal-upload-${theme}.png`);
  });
}

// #15: Insert panel grid view and the panel scrollbar, light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`insert grid + scrollbar (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    await expect(page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole("radio", { name: "Grid view" }).click();
    const panel = page.locator("[data-pk-left]");
    await expect(panel.locator("[data-pk-insert-tile]").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(panel).toHaveScreenshot(`insert-grid-${theme}.png`);
    await panel.locator("[data-pk-insert-view]").hover();
    await expect(panel).toHaveScreenshot(`insert-grid-${theme}-scroll-hover.png`);
  });
}

// #17: the canvas context menu (block) and the insert picker it opens, light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`context menu (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    await expect(frame.locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    await frame.locator('[data-pk="Heading"]').first().click({ button: "right", position: { x: 40, y: 20 } });
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Select parent" })).toBeFocused();
    await expect(menu).toHaveScreenshot(`context-menu-${theme}.png`);
    await menu.getByRole("menuitem", { name: "Insert after…" }).click();
    await expect(page.getByRole("searchbox", { name: "Search blocks" }).last()).toBeFocused();
    await expect(page.getByRole("menu")).toHaveScreenshot(`context-menu-picker-${theme}.png`);
  });
}

// #36: link picker with providers (pages + products, grouped results), light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`link picker (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    await expect(frame.locator('[data-pk="Button"]').first()).toBeVisible({ timeout: 20_000 });
    await frame.locator('[data-pk="Button"]').first().click();
    await page.locator("[data-pk-right]").getByRole("button", { name: /choose link/ }).first().click();
    const dialog = page.getByRole("dialog", { name: /link sources/ });
    await dialog.getByRole("radio", { name: "Products" }).click();
    await expect(dialog.getByRole("group", { name: "Socks" })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(dialog).toHaveScreenshot(`link-picker-${theme}.png`);
  });
}

// #27: the animation field (effect, trigger, timing, easing, interactions, spring), light and dark. The canvas runs
// with reduced motion so nothing is mid-animation.
for (const theme of ["light", "dark"] as const) {
  test(`animation field (${theme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?page=motion&theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    const box = frame.locator('[data-pk="Box"]').first();
    await expect(box).toBeAttached({ timeout: 20_000 });
    await box.scrollIntoViewIfNeeded();
    await box.click({ position: { x: 6, y: 6 } });
    const field = page.locator("[data-pk-right] [data-pk-animation]");
    await field.getByLabel("Animation: effect").selectOption("fade-up");
    await expect(field.getByRole("radiogroup", { name: "Animation: trigger" })).toBeVisible();
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await expect(field).toHaveScreenshot(`animation-field-${theme}.png`);
  });
}

// #29: the rich-text field (toolbar + formatted content), light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`rich-text field (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    await expect(frame.locator('[data-pk="Text"]').first()).toBeVisible({ timeout: 20_000 });
    await frame.locator('[data-pk="Text"]').first().click();
    const editor = page.locator("[data-pk-right] [data-pk-rich-editor]");
    const box = editor.getByRole("textbox");
    await box.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Release notes");
    await editor.getByRole("combobox", { name: "Text style" }).selectOption("3");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Rich text with ");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type("bold");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type(" and a list:");
    await page.keyboard.press("Enter");
    await editor.getByRole("button", { name: "Bulleted list" }).click();
    await page.keyboard.type("Headings, lists, quotes");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Links and images");
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await expect(editor).toHaveScreenshot(`rich-text-${theme}.png`, { caret: "hide" });
  });
}
