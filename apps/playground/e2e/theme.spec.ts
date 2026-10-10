import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/index.html");
  const frame = page.frameLocator("iframe#preview-frame");
  await expect(frame.locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: "Theme" }).click();
  const panel = page.locator("[data-pk-panel=theme]");
  await expect(panel.locator("[data-pk-theme-status]")).not.toHaveAttribute("data-pk-theme-status", "loading");
  return { frame, panel, root: frame.locator("[data-pk-root]").first() };
};
const varOf = (loc: Locator, name: string) => loc.evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), name);

test("editing a colour token updates the canvas instantly, autosaves, survives reload; reset restores it", async ({ page }) => {
  const { panel, root, frame } = await open(page);
  await panel.getByLabel("Primary", { exact: true }).fill("#c2410c");
  await expect.poll(() => varOf(root, "--pagekit-color-primary")).toBe("#c2410c");
  await expect.poll(() => frame.locator('[data-pk="Button"]').first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(194, 65, 12)");
  await expect(panel.locator("[data-pk-theme-status]")).toHaveAttribute("data-pk-theme-status", "saved");
  await page.reload();
  await page.getByRole("tab", { name: "Theme" }).click();
  const root2 = page.frameLocator("iframe#preview-frame").locator("[data-pk-root]").first();
  await expect.poll(() => varOf(root2, "--pagekit-color-primary")).toBe("#c2410c");
  await page.locator("[data-pk-panel=theme]").getByRole("button", { name: "Reset Primary" }).click();
  await expect.poll(() => varOf(root2, "--pagekit-color-primary")).toBe("#3e5ed8");
});

test("dark set previews in the canvas while editing; contrast check flags a failing pair", async ({ page }) => {
  const { panel, root } = await open(page);
  await panel.getByRole("radio", { name: "Dark" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await panel.getByLabel("Muted text", { exact: true }).fill("#1d2230");
  await expect(panel.locator('[data-pk-contrast-result="fail"]')).toHaveCount(2); // muted-fg on bg and on muted;
  await page.getByRole("tab", { name: "Insert" }).click();
  await expect(root).toHaveAttribute("data-theme", "light");
});

test("presets, typography and scales apply live", async ({ page }) => {
  const { panel, root } = await open(page);
  await panel.getByLabel("Preset").selectOption({ label: "Mono" });
  await expect.poll(() => varOf(root, "--pagekit-radius-md")).toBe("0");
  await expect.poll(() => varOf(root, "--pagekit-font-heading")).toContain("ui-monospace");
  await panel.getByRole("button", { name: "Spacing & radius" }).click();
  await panel.getByRole("radio", { name: "6px" }).click();
  await expect.poll(() => varOf(root, "--pagekit-space-4")).toBe("1.5rem");
  await panel.getByLabel("Heading weight").selectOption({ label: "Extra bold" });
  const h = page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first();
  await expect.poll(() => h.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("800");
});

test("export → import round-trips identically; invalid JSON is rejected with the schema's issues", async ({ page }) => {
  const { panel, root } = await open(page);
  await panel.getByLabel("Preset").selectOption({ label: "Ocean" });
  const dl = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export" }).click();
  const file = path.join(tmpdir(), `pk-theme-${Date.now()}.json`);
  await (await dl).saveAs(file);
  const exported = JSON.parse(readFileSync(file, "utf8"));
  expect(exported).toMatchObject({ schemaVersion: 1, name: "Ocean" });

  await panel.getByLabel("Preset").selectOption({ label: "Default" });
  await expect.poll(() => varOf(root, "--pagekit-color-primary")).toBe("#3e5ed8");
  await panel.getByRole("button", { name: "Import" }).click();
  const dialog = page.getByRole("dialog", { name: "Import theme" });
  await dialog.getByRole("textbox").fill(JSON.stringify({ ...exported, colors: { ...exported.colors, light: { ...exported.colors.light, bg: "white" } } }));
  await dialog.getByRole("button", { name: "Import JSON" }).click();
  await expect(dialog.getByRole("alert")).toContainText("colors.light.bg: expected #rrggbb");
  await page.locator("[data-pk-theme-file]").setInputFiles(file);
  await expect(dialog).toBeHidden();
  await expect.poll(() => varOf(root, "--pagekit-color-primary")).toBe(exported.colors.light.primary);
  // Re-export equals the file byte for byte.
  const dl2 = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export" }).click();
  const file2 = path.join(tmpdir(), `pk-theme-${Date.now()}-2.json`);
  await (await dl2).saveAs(file2);
  expect(readFileSync(file2, "utf8")).toBe(readFileSync(file, "utf8"));
  writeFileSync(file, "");
});

test("block action bar stays inside the canvas and shows the parent button", async ({ page }) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/index.html");
  const frame = page.frameLocator("iframe#preview-frame");
  await frame.locator('[data-pk="Button"]').first().click();
  const bar = frame.locator("[data-pk-action-bar]");
  await expect(bar.getByTitle("Select parent")).toBeVisible();
  await expect.poll(() => bar.evaluate((el) => Math.round(el.getBoundingClientRect().left))).toBeGreaterThanOrEqual(0);
});
