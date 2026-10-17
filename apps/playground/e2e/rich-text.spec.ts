import { expect, test, type Page } from "@playwright/test";

// #29: the rich-text field (Text block): toolbar formatting, link via the link field + providers, image via the
// media modal, autosave of ProseMirror JSON, and server-style output in the canvas.
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");
const status = (page: Page) => page.locator("[data-pk-save-status]");

async function openText(page: Page, query = "") {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/index.html?debounce=200${query}`);
  await expect(frame(page).locator('[data-pk="Text"]').first()).toBeVisible({ timeout: 20_000 });
  await frame(page).locator('[data-pk="Text"]').first().click();
  const editor = page.locator("[data-pk-right] [data-pk-rich-editor]");
  await expect(editor).toBeVisible();
  return editor;
}

test("legacy plain text becomes a document; toolbar formatting renders in the canvas", async ({ page }) => {
  const editor = await openText(page);
  const box = editor.getByRole("textbox", { name: "Text" });
  await expect(box).toHaveText("Edit this page: changes autosave to localStorage.");
  await box.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Rich ");
  await editor.getByRole("button", { name: "Bold" }).click();
  await expect(editor.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.type("bold");
  await editor.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.press("Enter");
  await editor.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.type("one");
  await page.keyboard.press("Enter");
  await page.keyboard.type("two");
  const text = frame(page).locator('[data-pk="Text"]').first();
  await expect(text.locator("p strong")).toHaveText("bold");
  await expect(text.locator("ul li")).toHaveText(["one", "two"]);
  await expect(text).toHaveClass(/pk-prose/);
  // Headings through the text-style select, alignment through the toolbar.
  await page.keyboard.press("ControlOrMeta+Home");
  await page.waitForTimeout(150); // ProseMirror reads the DOM selection on selectionchange (async)
  await editor.getByRole("combobox", { name: "Text style" }).selectOption("2");
  await editor.getByRole("button", { name: "Align center" }).click();
  await expect(text.locator("h2")).toHaveText("Rich bold");
  await expect(text.locator("h2")).toHaveCSS("text-align", "center");
  await expect(status(page)).toHaveAttribute("data-pk-save-status", "saved", { timeout: 10_000 });
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).toContain('\\"type\\":\\"bulletList\\"');
  // Undo inside the field reverts the last steps (heading + alignment, grouped) and keeps the text.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(text.locator("h2")).toHaveCount(0);
  // Only the field's history ran: Puck's document-level Ctrl/Cmd+Z must not also fire (it would deselect the block).
  await expect(editor).toBeVisible();
  await expect(text.locator("p strong")).toHaveText("bold");
  await expect(text.locator("ul li")).toHaveText(["one", "two"]);
});

test("links through the link field and its providers; unsafe hrefs are refused", async ({ page }) => {
  const editor = await openText(page);
  const box = editor.getByRole("textbox", { name: "Text" });
  await box.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Shop socks");
  await page.keyboard.press("Shift+ControlOrMeta+ArrowLeft");
  await editor.getByRole("button", { name: "Link" }).click();
  const pop = page.getByRole("dialog", { name: "Text: link" });
  await pop.getByRole("button", { name: /choose link/ }).click();
  const sources = page.getByRole("dialog", { name: /link sources/ });
  await sources.getByRole("radio", { name: "Products" }).click();
  await sources.getByLabel("Search Products").fill("merino");
  await sources.getByRole("option", { name: /Merino Crew/ }).click();
  await expect(pop.locator("[data-pk-field=link] input").first()).toHaveValue("/products/merino-crew");
  await pop.getByRole("button", { name: "Apply" }).click();
  const a = frame(page).locator('[data-pk="Text"] a').first();
  await expect(a).toHaveText("socks");
  await expect(a).toHaveAttribute("href", "/products/merino-crew");
  // A javascript: URL can't be applied.
  await box.locator("a").click();
  await editor.getByRole("button", { name: "Link" }).click();
  await pop.locator("[data-pk-field=link] input").first().fill("javascript:alert(1)");
  await expect(pop.getByRole("button", { name: "Apply" })).toBeDisabled();
  await pop.getByRole("button", { name: "Remove" }).click();
  await expect(frame(page).locator('[data-pk="Text"] a')).toHaveCount(0);
});

test("images through the media modal", async ({ page }) => {
  const editor = await openText(page, "&media=1");
  await editor.getByRole("textbox", { name: "Text" }).click();
  await page.keyboard.press("End");
  await editor.getByRole("button", { name: "Insert image" }).click();
  const modal = page.getByRole("dialog", { name: "Insert image" });
  await expect(modal.locator("[data-pk-media-item]")).toHaveCount(6);
  await modal.getByRole("option").first().click();
  await modal.getByRole("button", { name: "Select" }).click();
  await expect(modal).toBeHidden();
  const img = frame(page).locator('[data-pk="Text"] img').first();
  await expect(img).toHaveAttribute("src", /^data:image\//);
  await expect(editor.locator(".pk-rich-content img")).toHaveCount(1);
});
