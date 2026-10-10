import { expect, test, type Page } from "@playwright/test";
import { conflictFlow, editAndPublishFlow, historyFlow } from "../../../tooling/e2e/persistence-flows";

const editorUrl = async (page: Page) => {
  await page.goto("/edit");
  const link = page.getByRole("link", { name: "Home", exact: true });
  await expect(link).toBeVisible();
  return `${await link.getAttribute("href")}?debounce=200`;
};

test("edit → autosave → publish → public SSR page", async ({ page }) => {
  await editAndPublishFlow(page, { editorUrl: await editorUrl(page), publicUrl: "/", seededHeading: "Hello from Hono + SQLite" });
});

test("conflict: a stale tab gets Reload / Overwrite; Reload shows the other tab's version", async ({ browser, page }) => {
  await conflictFlow(browser, await editorUrl(page));
});

test("pages list → create → edit; uploads land on disk and are served", async ({ page, request }) => {
  await page.goto("/edit");
  await page.getByLabel("Title").fill("About us");
  await page.getByLabel("Slug").fill("about");
  await page.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/edit\/pg_/);
  await expect(page.locator("[data-pk-shell]")).toBeVisible({ timeout: 20_000 });
  expect((await request.get("/about")).status()).toBe(404);

  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");
  const up = await request.post("/api/assets", { headers: { authorization: "Bearer dev-token" }, multipart: { file: { name: "pixel.png", mimeType: "image/png", buffer: png } } });
  expect(up.status()).toBe(201);
  const { src } = await up.json();
  expect(src).toMatch(/^\/uploads\/.+\.png$/);
  const got = await request.get(src);
  expect(got.status()).toBe(200);
  expect(got.headers()["content-type"]).toBe("image/png");
  expect((await request.post("/api/assets", { multipart: { file: { name: "p.png", mimeType: "image/png", buffer: png } } })).status()).toBe(401);
});

test("revision history: restore a previous revision", async ({ page }) => {
  await historyFlow(page, await editorUrl(page));
});
