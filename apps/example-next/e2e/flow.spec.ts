import { expect, test, type Page } from "@playwright/test";
import { conflictFlow, editAndPublishFlow, historyFlow } from "../../../tooling/e2e/persistence-flows";

const editorUrl = async (page: Page) => {
  await page.goto("/edit");
  const link = page.getByRole("link", { name: "Home", exact: true });
  await expect(link).toBeVisible();
  return `${await link.getAttribute("href")}?debounce=200`;
};

test("edit → autosave → publish → public RSC page", async ({ page }) => {
  await editAndPublishFlow(page, { editorUrl: await editorUrl(page), publicUrl: "/", seededHeading: "Hello from Next.js" });
  // generateMetadata from the published meta
  await page.goto("/");
  await expect(page).toHaveTitle("Home");
});

test("conflict: a stale tab gets Reload / Overwrite; Reload shows the other tab's version", async ({ browser, page }) => {
  await conflictFlow(browser, await editorUrl(page));
});

test("route handler: auth, validation and nested public slugs", async ({ page, request }) => {
  const auth = { authorization: "Bearer dev-token" };
  expect((await request.get("/api/pagekit/pages")).status()).toBe(401);
  expect((await request.post("/api/pagekit/pages", { headers: auth, data: { title: "Bad", slug: "Bad Slug" } })).status()).toBe(400);
  const created = await request.post("/api/pagekit/pages", { headers: auth, data: { title: "Intro", slug: "docs/intro" } });
  expect(created.status()).toBe(201);
  const p = await created.json();
  expect((await request.get("/docs/intro")).status()).toBe(404);
  const pub = await request.post(`/api/pagekit/pages/${p.id}/publish`, { headers: { ...auth, "if-match": '"1"' }, data: { revision: 1 } });
  expect(pub.status()).toBe(200);
  const res = await page.goto("/docs/intro");
  expect(res?.status()).toBe(200);
  await expect(page.locator(".pagekit__root").first()).toBeAttached();
});

test("revision history: restore a previous revision", async ({ page }) => {
  await historyFlow(page, await editorUrl(page));
});
