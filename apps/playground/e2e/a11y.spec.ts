import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// axe audit (Phase 7) of the editor chrome (outside the canvas iframe; the canvas is audited in the catalogue).
// Known upstream exception: Puck's Outline (layer tree) nests buttons in draggable role=button rows.
const audit = async (page: Page, disable: string[] = []) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("iframe").disableRules(disable).analyze();
  return r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} [${n.failureSummary?.split("\n").slice(-1)[0]}]`).join(", ")}`);
};
const open = async (page: Page, theme: string) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/index.html?theme=${theme}`);
  await expect(page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
};

for (const theme of ["light", "dark"] as const) {
  test(`axe: editor shell, selection, layers, theme tab (${theme})`, async ({ page }) => {
    await open(page, theme);
    expect(await audit(page), "shell").toEqual([]);
    await page.getByRole("radio", { name: "Grid view" }).click();
    await expect(page.locator("[data-pk-insert-view=grid]")).toBeVisible();
    expect(await audit(page), "insert grid").toEqual([]);
    await page.getByRole("radio", { name: "List view" }).click();
    await page.frameLocator("iframe#preview-frame").locator('[data-pk="Button"]').first().click();
    await expect(page.getByRole("tab", { name: "Properties" })).toHaveAttribute("aria-selected", "true");
    expect(await audit(page), "selected").toEqual([]);
    await page.getByRole("tab", { name: "Layers" }).click();
    expect(await audit(page, ["nested-interactive"]), "layers").toEqual([]);
    await page.getByRole("tab", { name: "Theme" }).click();
    await expect(page.locator("[data-pk-theme-status]")).not.toHaveAttribute("data-pk-theme-status", "loading");
    expect(await audit(page), "theme").toEqual([]);
    await page.getByRole("tab", { name: "Page" }).click();
    expect(await audit(page), "page").toEqual([]);
  });
}

// #22: the media modal (library with a selection + details pane, upload tab), light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`axe: media modal (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?media=1&theme=${theme}`);
    const frame = page.frameLocator("iframe#preview-frame");
    await expect(frame.locator('[data-pk="Image"]').first()).toBeVisible({ timeout: 20_000 });
    await frame.locator('[data-pk="Image"]').first().click();
    await page.locator("[data-pk-right] [data-pk-media-open]").first().click();
    const modal = page.getByRole("dialog", { name: "Media library" });
    await modal.getByRole("option").first().click();
    expect(await audit(page), "library").toEqual([]);
    await modal.getByRole("tab", { name: "Upload" }).click();
    expect(await audit(page), "upload").toEqual([]);
    await modal.getByRole("tab", { name: "From link" }).click();
    expect(await audit(page), "link").toEqual([]);
  });
}

// #36: the link picker with providers (tabs, grouped results), light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`axe: link picker (${theme})`, async ({ page }) => {
    await open(page, theme);
    await page.frameLocator("iframe#preview-frame").locator('[data-pk="Button"]').first().click();
    await page.locator("[data-pk-right]").getByRole("button", { name: /choose link/ }).first().click();
    const dialog = page.getByRole("dialog", { name: /link sources/ });
    await dialog.getByRole("radio", { name: "Products" }).click();
    await expect(dialog.getByRole("group", { name: "Socks" })).toBeVisible();
    expect(await audit(page), "link picker").toEqual([]);
  });
}

// #27: the animation field (all controls visible) and the "Play animations" toggle.
for (const theme of ["light", "dark"] as const) {
  test(`axe: animation field (${theme})`, async ({ page }) => {
    await page.goto("/index.html");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/index.html?page=motion&theme=${theme}`);
    const box = page.frameLocator("iframe#preview-frame").locator('[data-pk="Box"]').first();
    await expect(box).toBeAttached({ timeout: 20_000 });
    await box.scrollIntoViewIfNeeded();
    await box.click({ position: { x: 6, y: 6 } });
    const field = page.locator("[data-pk-right] [data-pk-animation]");
    await field.getByLabel("Animation: effect").selectOption("fade-up");
    await field.getByLabel("Animation: easing").selectOption("custom");
    await expect(field.locator("[data-pk-bezier]")).toBeVisible();
    await page.getByRole("button", { name: "Play animations" }).click();
    // The transient "Saving…" status is out of scope here (wait for autosave).
    await expect(page.locator("[data-pk-save-status]")).toHaveAttribute("data-pk-save-status", "saved", { timeout: 10_000 });
    expect(await audit(page), "animation field").toEqual([]);
  });
}

// #29: the rich-text field with its toolbar and the link popover, light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`axe: rich-text field (${theme})`, async ({ page }) => {
    await open(page, theme);
    await page.frameLocator("iframe#preview-frame").locator('[data-pk="Text"]').first().click();
    const editor = page.locator("[data-pk-right] [data-pk-rich-editor]");
    await expect(editor.getByRole("toolbar")).toBeVisible();
    expect(await audit(page), "rich-text").toEqual([]);
    await editor.getByRole("textbox").click();
    await editor.getByRole("button", { name: "Link" }).click();
    await expect(page.getByRole("dialog", { name: "Text: link" })).toBeVisible();
    expect(await audit(page), "rich-text link").toEqual([]);
  });
}
