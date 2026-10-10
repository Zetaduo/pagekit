import { expect, type Browser, type Page } from "@playwright/test";

/* Shared Phase 5 exit-criterion flows, run by every example app's E2E against its own backend. */

export const status = (page: Page) => page.locator("[data-pk-save-status]");
export const frame = (page: Page) => page.frameLocator("iframe#preview-frame");

export async function openEditor(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 30_000 });
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 30_000 });
}

export async function insertBlock(page: Page, search: string) {
  const box = page.getByRole("searchbox", { name: "Search blocks" });
  await box.fill(search);
  await box.press("ArrowDown");
  await page.keyboard.press("Enter");
}

/** Edit the seeded heading, insert a block, wait for autosave, check the public page is unchanged, publish, check it. */
export async function editAndPublishFlow(page: Page, o: { editorUrl: string; publicUrl: string; seededHeading: string }) {
  await openEditor(page, o.editorUrl);
  // Draft-only page: nothing public yet.
  const before = await page.request.get(o.publicUrl);
  expect(before.status()).toBe(404);

  await frame(page).locator('[data-pk="Heading"]').first().click();
  const text = page.locator("[data-pk-right]").getByRole("textbox", { name: "Text" });
  await expect(text).toHaveValue(o.seededHeading);
  await text.fill("Edited end to end");
  await insertBlock(page, "divider");
  await expect(status(page)).toHaveText("Draft saved", { timeout: 15_000 });
  expect((await page.request.get(o.publicUrl)).status()).toBe(404);

  await page.getByRole("button", { name: "Publish" }).click();
  await expect(status(page)).toHaveText("Published", { timeout: 15_000 });

  const pub = await page.context().newPage();
  const res = await pub.goto(o.publicUrl);
  expect(res?.status()).toBe(200);
  await expect(pub.locator(".pagekit__root h1")).toHaveText("Edited end to end");
  await expect(pub.locator(".pagekit__root")).toHaveCount(1); // no nested scope (Phase 7)
  await expect(pub.locator('[data-pk="Divider"]')).toHaveCount(1);
  // Server-rendered: the content is in the HTML, not added by client JS.
  expect(await (await page.request.get(o.publicUrl)).text()).toContain("Edited end to end");
  // Drafts after publishing don't leak to the public page.
  await insertBlock(page, "divider");
  await expect(status(page)).toHaveText("Draft saved", { timeout: 15_000 });
  await pub.reload();
  await expect(pub.locator('[data-pk="Divider"]')).toHaveCount(1);
  await pub.close();
}

/** Two tabs on one page: A saves; B (stale) gets the conflict bar; Reload brings A's version into B. */
export async function conflictFlow(browser: Browser, editorUrl: string) {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  await openEditor(a, editorUrl);
  await openEditor(b, editorUrl);
  const count = await frame(a).locator('[data-pk="Spacer"]').count();
  await insertBlock(a, "spacer");
  await expect(status(a)).toHaveText("Draft saved", { timeout: 15_000 });

  await insertBlock(b, "divider");
  const bar = b.locator("[data-pk-conflict]");
  await expect(bar).toBeVisible({ timeout: 15_000 });
  await expect(b.getByRole("button", { name: "Publish" })).toBeDisabled();
  await bar.getByRole("button", { name: "Reload" }).click();
  await expect(bar).toBeHidden({ timeout: 15_000 });
  await expect(frame(b).locator('[data-pk="Spacer"]')).toHaveCount(count + 1);

  // B can keep working on the fresh revision.
  await insertBlock(b, "spacer");
  await expect(status(b)).toHaveText("Draft saved", { timeout: 15_000 });
  await a.context().close();
  await b.context().close();
}

/** Phase 6: two saves, then restore the previous revision from the History panel; it autosaves and survives reload. */
export async function historyFlow(page: Page, editorUrl: string) {
  await openEditor(page, editorUrl);
  const heading = frame(page).locator('[data-pk="Heading"]').first();
  const text = page.locator("[data-pk-right]").getByRole("textbox", { name: "Text" });
  for (const v of ["History A", "History B"]) {
    await heading.click();
    await text.fill(v);
    await expect(status(page)).toHaveText("Draft saved", { timeout: 15_000 });
    await expect(heading).toHaveText(v);
  }
  await page.getByRole("button", { name: "Revision history" }).click();
  const dialog = page.getByRole("dialog", { name: "Revision history" });
  const items = dialog.getByRole("listitem");
  await expect(items.first()).toContainText("Current");
  await expect(items.first()).toContainText("Draft saved");
  // Compare (Phase 8): diff vs the current draft + read-only preview of the revision.
  await items.nth(1).getByRole("button", { name: /^Compare r\d+$/ }).click();
  const cmp = page.locator("[data-pk-history-compare]");
  await expect(cmp.locator('[data-pk-diff-kind="changed"]').first()).toContainText("Heading");
  await expect(cmp.locator('[data-pk-diff-kind="changed"]').first()).toContainText("text");
  await expect(cmp.locator('[data-pk-history-preview] [data-pk="Heading"]').first()).toHaveText("History A");
  await cmp.getByRole("button", { name: /All revisions/ }).click();
  await items.nth(1).getByRole("button", { name: /^Restore r\d+$/ }).click();
  await expect(dialog).toBeHidden();
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toHaveText("History A");
  await expect(status(page)).toHaveText("Draft saved", { timeout: 15_000 });
  await openEditor(page, editorUrl);
  await expect(frame(page).locator('[data-pk="Heading"]').first()).toHaveText("History A");
}
