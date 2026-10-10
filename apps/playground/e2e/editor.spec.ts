import { expect, test, type Page } from "@playwright/test";

const status = (page: Page) => page.locator("[data-pk-save-status]");
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");

async function open(page: Page, query = "") {
  await page.goto(`/index.html?debounce=200${query}`);
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 20_000 });
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
});

test("shell renders with editor UI tokens; the page renders scoped inside the iframe", async ({ page }) => {
  await open(page);
  const header = page.locator("[data-pk-header]");
  expect(await header.evaluate((el) => getComputedStyle(el).height)).toBe("48px");
  expect(await header.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
  expect(await page.locator("[data-pk-left]").evaluate((el) => getComputedStyle(el).width)).toBe("260px");
  expect(await page.locator("[data-pk-right]").evaluate((el) => getComputedStyle(el).width)).toBe("296px");
  // Puck token bridge: Puck's own variables resolve to our UI tokens inside the editor root.
  const bridged = await page.locator(".pagekit__editor").evaluate((el) => getComputedStyle(el).getPropertyValue("--puck-color-interactive").trim());
  const accent = await page.locator(".pagekit__editor").evaluate((el) => getComputedStyle(el).getPropertyValue("--pagekit-ui-accent").trim());
  expect(bridged).toBe(accent);
  // Inside the iframe: the root preset's wrapper, with scoped block CSS applied.
  const root = frame(page).locator(".pagekit__root").first();
  await expect(root).toBeAttached();
  const h1 = frame(page).locator('[data-pk="Heading"] h1, h1[data-pk="Heading"]').first();
  expect(await h1.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(30);
  // No Puck default chrome.
  await expect(page.locator("[class*='PuckLayout']")).toHaveCount(0);
});

test("insert via keyboard autosaves to localStorage and survives a reload", async ({ page }) => {
  await open(page);
  await page.getByRole("searchbox", { name: "Search blocks" }).fill("divider");
  await page.getByRole("searchbox", { name: "Search blocks" }).press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(status(page)).toHaveAttribute("data-pk-save-status", "saved", { timeout: 10_000 });
  await expect(status(page)).toHaveText("Draft saved");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("pagekit:playground") ?? "[]"));
  expect(stored.find((p: { id: string }) => p.id === "home").draft.content.map((c: { type: string }) => c.type)).toEqual(["Section", "Divider"]);
  await page.reload();
  await expect(frame(page).locator('[data-pk="Divider"]')).toBeAttached({ timeout: 20_000 });
});

test("Page tab edits envelope meta, validates, and saves with the draft", async ({ page }) => {
  await open(page);
  await page.getByRole("tab", { name: "Page" }).click();
  const form = page.getByRole("form", { name: "Page settings" });
  const title = form.locator("[data-pk-meta-field=title] input");
  await title.fill("");
  await expect(form.getByRole("alert")).toHaveText("Required");
  await title.fill("Home sweet home");
  await expect(page.locator("[data-pk-page-title]")).toHaveText("Home sweet home");
  await expect(status(page)).toHaveAttribute("data-pk-save-status", "saved", { timeout: 10_000 });
  await page.reload();
  await expect(page.locator("[data-pk-page-title]")).toHaveText("Home sweet home", { timeout: 20_000 });
});

test("selecting a block flips to Properties; link page picker uses Transport.listPages (portalled)", async ({ page }) => {
  await open(page);
  await page.getByRole("tab", { name: "Page" }).click();
  await frame(page).locator('[data-pk="Button"]').first().click();
  await expect(page.getByRole("tab", { name: "Properties" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: /choose page/ }).first().click();
  const dialog = page.getByRole("dialog", { name: /pages/ });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => !!el.closest(".pagekit__root.pagekit__portal-root"))).toBe(true);
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
  await dialog.getByRole("searchbox", { name: "Search pages" }).or(dialog.getByLabel("Search pages")).fill("abo");
  await dialog.getByRole("option", { name: /About us/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("[data-pk-right] input[value='/about']")).toBeVisible();
  await expect(status(page)).toHaveAttribute("data-pk-save-status", "saved", { timeout: 10_000 });
});

test("image upload goes through Transport.uploadAsset (inline data URL) into the canvas", async ({ page }) => {
  await open(page);
  await frame(page).locator('[data-pk="Image"]').first().click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.locator("[data-pk-right] input[type=file]").first().setInputFiles({ name: "tiny-pixel.png", mimeType: "image/png", buffer: png });
  await expect(frame(page).locator('[data-pk="Image"] img[src^="data:image/png"]')).toBeAttached({ timeout: 10_000 });
  await expect(page.locator("[data-pk-right]").getByRole("button", { name: "Replace image" })).toBeVisible();
});

test("viewport switcher resizes the canvas; preview hides panels", async ({ page }) => {
  await open(page);
  await page.getByRole("radio", { name: "Mobile" }).click();
  await expect(page.locator("[data-pk-viewport-size]")).toContainText("390");
  await expect.poll(() => page.locator("iframe#preview-frame").evaluate((el) => Math.round(el.getBoundingClientRect().width))).toBe(390);
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.locator("[data-pk-left]")).toHaveCount(0);
  await expect(page.locator("[data-pk-right]")).toHaveCount(0);
});

test("publish makes the page public; drafts stay private until the next publish", async ({ page }) => {
  await open(page);
  await page.goto("/view.html?page=home");
  await expect(page.locator("#not-published")).toBeVisible();
  await open(page);
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(status(page)).toHaveText("Published", { timeout: 10_000 });
  await page.goto("/view.html?page=home");
  await expect(page.locator('[data-pk="Heading"]')).toContainText("Build pages, not tickets");
});

test("narrow widths fold panels: rail below 840px, inspector drawer below 1100px", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await open(page);
  await expect(page.locator("[data-pk-right]")).toBeHidden();
  await page.getByRole("button", { name: "Toggle properties" }).click();
  await expect(page.locator("[data-pk-right]")).toBeVisible();
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(page.locator("[data-pk-left]")).toBeHidden();
  await expect(page.locator("[data-pk-rail]")).toBeVisible();
});

test("dark theme applies to chrome and portal", async ({ page }) => {
  await open(page, "&theme=dark");
  const bg = await page.locator("[data-pk-header]").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe("rgb(255, 255, 255)");
  expect(await page.locator(".pagekit__portal-root").first().getAttribute("data-theme")).toBe("dark");
});
