import { expect, test } from "@playwright/test";
import { BLOCKS, VIEWPORTS } from "./viewports";

for (const vp of VIEWPORTS) {
  test(`every block renders in the editor canvas @ ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/editor.html");
    const frame = page.frameLocator("iframe#preview-frame");
    const root = frame.locator(".pagekit__root").first();
    await expect(root).toBeVisible({ timeout: 20_000 });
    for (const name of BLOCKS) await expect(root.locator(`[data-pk="${name}"]`).first(), name).toBeAttached();
    // Scoped block CSS applies inside the iframe (syncHostStyles + wrapper).
    const pad = await root.locator('[data-pk="Box"]').first().evaluate((el) => getComputedStyle(el).paddingTop);
    expect(pad).not.toBe("0px");
  });
}

test("field popovers open inside the scoped portal container", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/editor.html");
  const frame = page.frameLocator("iframe#preview-frame");
  await frame.locator('[data-pk="Icon"]').first().click();
  const trigger = page.getByRole("button", { name: /choose icon/ }).first();
  await expect(trigger).toBeVisible();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: /picker/ });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => !!el.closest(".pagekit__root.pagekit__portal-root"))).toBe(true);
  expect(await dialog.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("8px");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
