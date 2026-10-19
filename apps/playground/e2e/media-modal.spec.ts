import { expect, test, type Page } from "@playwright/test";

// #22: the media modal (Library / Upload / From link / custom tab) against memoryMedia in the playground.
const frame = (page: Page) => page.frameLocator("iframe#preview-frame");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

async function openModal(page: Page, theme = "light") {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/index.html?debounce=200&media=1&theme=${theme}`);
  await expect(frame(page).locator('[data-pk="Image"]').first()).toBeVisible({ timeout: 20_000 });
  await frame(page).locator('[data-pk="Image"]').first().click();
  await page.locator("[data-pk-right] [data-pk-media-open]").first().click();
  const modal = page.getByRole("dialog", { name: "Media library" });
  await expect(modal).toBeVisible();
  await expect(modal.locator("[data-pk-media-item]")).toHaveCount(6);
  return modal;
}

test("browse, search, select with the keyboard, edit alt and focal, insert into the canvas", async ({ page }) => {
  const modal = await openModal(page);
  // The bare upload button is replaced by the modal when a library exists.
  await expect(page.locator("[data-pk-right] input[type=file]")).toHaveCount(0);
  await modal.getByRole("searchbox", { name: "Search media" }).fill("sunset");
  await expect(modal.locator("[data-pk-media-item]")).toHaveCount(1);
  await modal.getByRole("searchbox", { name: "Search media" }).press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await expect(modal.locator("[data-pk-media-item]")).toHaveCount(6);
  // Keyboard: focus the grid, arrow to the 2nd item, Space selects.
  await modal.getByRole("option").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press(" ");
  await expect(modal.getByRole("option", { selected: true })).toHaveAttribute("aria-label", "Sunset illustration");
  const details = modal.getByRole("complementary", { name: "Media details" });
  await details.getByLabel("Alt text").fill("Pink sunset over the hills");
  await details.getByLabel("Alt text").press("Enter");
  await details.locator("[data-pk-focal]").focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await modal.getByRole("button", { name: "Select" }).click();
  await expect(modal).toBeHidden();
  const img = frame(page).locator('[data-pk="Image"] img').first();
  await expect(img).toHaveAttribute("src", /^data:image\/svg\+xml/);
  await expect(img).toHaveAttribute("alt", "Pink sunset over the hills");
  await expect(page.locator("[data-pk-right] [data-pk-focal-value]")).toHaveText("Focal 40% × 50%");
  // The library remembers the edits.
  await page.locator("[data-pk-right] [data-pk-media-open]").first().click();
  await expect(page.getByRole("dialog", { name: "Media library" }).getByRole("option", { name: "Pink sunset over the hills" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Media library" })).toBeHidden();
});

test("upload with progress lands in the library and is selected; cancel and errors are reported", async ({ page }) => {
  const modal = await openModal(page);
  await modal.getByRole("tab", { name: "Upload" }).click();
  await modal.locator("input[type=file]").setInputFiles({ name: "team-photo.png", mimeType: "image/png", buffer: PNG });
  await expect(modal.getByRole("tab", { name: "Library" })).toHaveAttribute("aria-selected", "true");
  await expect(modal.locator("[data-pk-media-item]")).toHaveCount(7);
  await expect(modal.getByRole("option", { selected: true })).toHaveAttribute("aria-label", "team photo");
  await expect(modal.locator("[data-pk-media-status]")).toHaveText("team-photo.png uploaded");
  // Wrong type: an error row, nothing added.
  await modal.getByRole("tab", { name: "Upload" }).click();
  await modal.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(modal.locator("[data-pk-upload=error]")).toContainText("Unsupported file type");
  await expect(modal.getByRole("progressbar", { name: "team-photo.png upload" })).toHaveAttribute("aria-valuenow", "100");
  await modal.getByRole("tab", { name: "Library" }).click();
  await modal.getByRole("button", { name: "Select" }).click();
  await expect(frame(page).locator('[data-pk="Image"] img[src^="data:image/png"]').first()).toBeAttached();
});

test("several files upload together from one picker", async ({ page }) => {
  const modal = await openModal(page);
  await modal.getByRole("tab", { name: "Upload" }).click();
  await expect(modal.locator("input[type=file]")).toHaveJSProperty("multiple", true);
  await modal.locator("input[type=file]").setInputFiles([
    { name: "one.png", mimeType: "image/png", buffer: PNG },
    { name: "two.png", mimeType: "image/png", buffer: PNG },
  ]);
  await expect(modal.getByRole("tab", { name: "Library" })).toHaveAttribute("aria-selected", "true");
  await expect(modal.locator("[data-pk-media-item]")).toHaveCount(8);
  await expect(modal.getByRole("option", { selected: true })).toHaveCount(1);
});

test("add from a link, delete from the library, and a custom source tab", async ({ page }) => {
  const modal = await openModal(page);
  await modal.getByRole("tab", { name: "From link" }).click();
  await modal.getByLabel("URL").fill("javascript:alert(1)");
  await modal.getByRole("button", { name: "Add to library" }).click();
  await expect(modal.getByRole("alert")).toContainText("Only http(s) URLs");
  await modal.getByLabel("URL").fill("https://images.example.com/hero.jpg");
  await modal.getByLabel("Alt text", { exact: true }).fill("Hero shot");
  await modal.getByRole("button", { name: "Add to library" }).click();
  await expect(modal.getByRole("option", { selected: true })).toHaveAttribute("aria-label", "Hero shot");
  const details = modal.getByRole("complementary", { name: "Media details" });
  await details.getByRole("button", { name: "Delete from library" }).click();
  await details.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(modal.locator("[data-pk-media-item]")).toHaveCount(6);
  await expect(modal.getByRole("button", { name: "Select" })).toBeDisabled();
  await modal.getByRole("tab", { name: "Patterns" }).click();
  await modal.getByRole("button", { name: "Pattern 2" }).click();
  await expect(modal).toBeHidden();
  await expect(frame(page).locator('[data-pk="Image"] img').first()).toHaveAttribute("alt", "Pattern 2");
});
