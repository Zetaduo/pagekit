import { expect, test, type Locator, type Page } from "@playwright/test";

// #27: CSS-first motion runtime on the public page and the editor canvas.
const openView = async (page: Page) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/view.html?page=motion");
  await expect(page.locator('[data-pk="Heading"]').first()).toBeVisible({ timeout: 20_000 });
};
const opacity = (l: Locator) => l.evaluate((el) => Number(getComputedStyle(el).opacity));
const animations = (l: Locator) => l.evaluate((el) => el.getAnimations().length);
const inview = (page: Page) => page.locator('[data-pk="Section"][data-pk-trigger="in-view"]');

test("in-view: hidden below the fold, revealed by native scroll timeline (no motion JS loaded)", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (r) => { if (r.resourceType() === "script") scripts.push(r.url()); });
  await openView(page);
  expect(await page.evaluate(() => CSS.supports("animation-timeline: view()"))).toBe(true);
  const el = inview(page);
  await expect(el).toHaveAttribute("data-pk-anim", "zoom-in");
  expect(await opacity(el)).toBeLessThan(0.05);
  await el.evaluate((n) => n.scrollIntoView({ block: "center" }));
  await expect.poll(() => opacity(el)).toBe(1);
  // load trigger is a time-based animation that ends at the element's own style
  const load = page.locator('[data-pk-trigger="load"]');
  await expect.poll(() => opacity(load)).toBe(1);
  // Only the opt-in spring island may load motion code on a CSS-capable browser.
  expect(scripts.filter((u) => /motion-runtime/.test(u)).length).toBeLessThanOrEqual(1);
});

test("spring hover is an opt-in lazy island", async ({ page }) => {
  await openView(page);
  const box = page.locator('[data-pk="Box"][data-pk-spring]');
  await expect(box).toHaveAttribute("data-pk-spring-ready", "", { timeout: 10_000 });
  await box.scrollIntoViewIfNeeded();
  await box.hover();
  await expect.poll(() => box.evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");
});

test("fallback island (no scroll timelines): reveals with IntersectionObserver", async ({ page }) => {
  await page.addInitScript(() => {
    const orig = CSS.supports.bind(CSS);
    CSS.supports = ((q: string, v?: string) => (/animation-timeline/.test(q) ? false : v === undefined ? orig(q) : orig(q, v))) as typeof CSS.supports;
  });
  await openView(page);
  const el = inview(page);
  await expect(el).toHaveAttribute("data-pk-pending", "", { timeout: 10_000 });
  await el.evaluate((n) => n.scrollIntoView({ block: "center" }));
  await expect(el).toHaveAttribute("data-pk-seen", "");
  await expect(el).not.toHaveAttribute("data-pk-pending");
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("nothing moves and everything is visible", async ({ page }) => {
    await openView(page);
    for (const sel of ['[data-pk-trigger="load"]', '[data-pk-trigger="in-view"]', '[data-pk-trigger="scroll"]']) {
      const el = page.locator(sel);
      expect(await animations(el), sel).toBe(0);
      expect(await opacity(el), sel).toBe(1);
    }
    const box = page.locator('[data-pk="Box"][data-pk-spring]');
    await page.waitForTimeout(500);
    await expect(box).not.toHaveAttribute("data-pk-spring-ready");
    await box.scrollIntoViewIfNeeded();
    await box.hover();
    expect(await box.evaluate((el) => getComputedStyle(el).translate)).toBe("none");
  });
});

test("editor canvas: static by default, 'Play animations' toggles, replay plays the selected block", async ({ page }) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/index.html?page=motion");
  const frame = page.frameLocator("iframe#preview-frame");
  const load = frame.locator('[data-pk="Section"][data-pk-trigger="load"]');
  await expect(load).toBeVisible({ timeout: 20_000 });
  expect(await animations(load)).toBe(0);
  expect(await opacity(load)).toBe(1);
  const toggle = page.getByRole("button", { name: "Play animations" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => animations(load)).toBeGreaterThan(0);
  await toggle.click();
  await expect.poll(() => animations(load)).toBe(0);
  // Select the section (click its padding, not the heading) and replay from the field.
  await load.click({ position: { x: 10, y: 10 } });
  const replay = page.getByRole("button", { name: "Animation: replay" });
  await expect(replay).toBeVisible();
  await replay.click();
  await expect.poll(() => load.evaluate((el) => el.hasAttribute("data-pk-anim-play"))).toBe(true);
  await expect.poll(() => animations(load)).toBeGreaterThan(0);
  // Live preview: changing the effect replays too.
  await page.waitForTimeout(1500);
  await page.getByLabel("Animation: effect").selectOption("blur-in");
  await expect(load).toHaveAttribute("data-pk-anim", "blur-in");
  await expect.poll(() => load.evaluate((el) => el.hasAttribute("data-pk-anim-play"))).toBe(true);
});

test("without JS: the rendered HTML is the final state (every animated element visible)", async ({ page, browser }) => {
  await openView(page);
  await page.waitForTimeout(500);
  // Snapshot the markup with styles inlined from the same origin, then load it with JS disabled.
  const html = await page.evaluate(() => {
    const css = [...document.styleSheets].map((s) => { try { return [...s.cssRules].map((r) => r.cssText).join("\n"); } catch { return ""; } }).join("\n");
    const body = document.body.cloneNode(true) as HTMLElement;
    body.querySelectorAll("script").forEach((s) => s.remove());
    body.querySelectorAll("[data-pk-pending],[data-pk-seen],[data-pk-spring-ready]").forEach((el) => { el.removeAttribute("data-pk-pending"); el.removeAttribute("data-pk-seen"); el.removeAttribute("data-pk-spring-ready"); });
    return `<!doctype html><html class="${document.documentElement.className}"><head><style>${css}</style></head><body>${body.innerHTML}</body></html>`;
  });
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.setContent(html);
  const els = p.locator("[data-pk-anim]");
  expect(await els.count()).toBeGreaterThan(0);
  for (const el of await els.all()) {
    await el.evaluate((n) => n.scrollIntoView({ block: "center" }));
    await expect.poll(() => el.evaluate((n) => Number(getComputedStyle(n).opacity)), { timeout: 5000 }).toBe(1);
  }
  await ctx.close();
});
