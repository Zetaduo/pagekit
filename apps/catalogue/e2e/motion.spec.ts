import { expect, test, type Page } from "@playwright/test";

// #28: animated blocks on the marketing fixture: CLS, marquee, count-up, carousel, reduced motion, editor.
test.use({ viewport: { width: 1280, height: 900 } });
const scrollThrough = async (page: Page) => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
  });
};

test("no layout shift (CLS 0) while the page loads and scrolls with motion on", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries() as Array<PerformanceEntry & { value: number; hadRecentInput: boolean }>) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value; })
      .observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/render.html?page=marketing");
  await expect(page.locator('[data-pk="Hero"]').first()).toBeVisible();
  // The fixture's web fonts swap in once (a pre-existing, motion-unrelated shift): measure from fonts-ready on.
  await page.evaluate(async () => { await document.fonts.ready; await new Promise((r) => setTimeout(r, 300)); (window as unknown as { __cls: number }).__cls = 0; });
  await scrollThrough(page);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBe(0);
});

test("marquee scrolls and pauses on hover; count-up ends on the authored value; carousel pages", async ({ page }) => {
  await page.goto("/render.html?page=marketing");
  const track = page.locator("[data-pk-marquee-track]");
  await page.locator("[data-pk-marquee]").evaluate((el) => el.scrollIntoView({ block: "center" }));
  const state = () => track.evaluate((el) => el.getAnimations()[0]?.playState);
  await expect.poll(state).toBe("running");
  await page.locator("[data-pk-marquee] li").first().hover({ force: true });
  await expect.poll(state).toBe("paused");
  await expect(page.locator("[data-pk-marquee-dup]")).toHaveAttribute("aria-hidden", "true");

  const stat = page.locator('[data-pk="Stats"] [data-pk-countup]').first();
  await stat.scrollIntoViewIfNeeded();
  await expect(stat).toHaveText("12k+", { timeout: 5000 });

  const list = page.locator('[data-pk="Testimonials"] [data-pk-carousel] ul');
  await list.scrollIntoViewIfNeeded();
  const left = () => list.evaluate((el) => el.scrollLeft);
  const start = await left();
  await page.locator('[data-pk="Testimonials"]').getByRole("button", { name: "Next" }).click();
  await expect.poll(left).toBeGreaterThan(start + 100);
});

test("count-up animates when the stats scroll into view", async ({ page }) => {
  await page.goto("/render.html?page=marketing");
  const stat = page.locator('[data-pk="Stats"] [data-pk-countup]').first();
  await expect(stat).toHaveText("0k+");
  await stat.scrollIntoViewIfNeeded();
  await expect(stat).not.toHaveText("0k+");
  await expect(stat).toHaveText("12k+", { timeout: 5000 });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("nothing animates: entrances, marquee (wrapped, copy hidden), count-up, tabs", async ({ page }) => {
    await page.goto("/render.html?page=marketing");
    await expect(page.locator('[data-pk="Hero"]').first()).toBeVisible();
    const running = await page.evaluate(() => document.getAnimations().filter((a) => !(a as CSSTransition).transitionProperty).length);
    expect(running).toBe(0);
    await expect(page.locator("[data-pk-marquee-dup]")).toBeHidden();
    await expect(page.locator('[data-pk="Stats"] [data-pk-countup]').first()).toHaveText("12k+");
    for (const sel of ['[data-pk="Cards"] li', '[data-pk="FeatureGrid"] li', '[data-pk="Pricing"] li']) {
      expect(await page.locator(sel).last().evaluate((el) => getComputedStyle(el).opacity), sel).toBe("1");
    }
  });
});

test("editor canvas keeps every block static", async ({ page }) => {
  await page.goto("/editor.html?page=marketing");
  const frame = page.frameLocator("iframe#preview-frame");
  await expect(frame.locator('[data-pk="Cards"]').first()).toBeAttached({ timeout: 20_000 });
  await page.waitForTimeout(500);
  const n = await frame.locator("body").evaluate((b) => [...b.querySelectorAll("[data-pk-anim], [data-pk-anim-item], [data-pk-marquee-track]")].reduce((k, el) => k + el.getAnimations().length, 0));
  expect(n).toBe(0);
  expect(await frame.locator('[data-pk="Stats"] [data-pk-countup]').first().textContent()).toBe("12k+");
});

test("without JS: marketing HTML is the final state (entrances visible, count-up shows final value)", async ({ browser, baseURL }) => {
  // Source markup from a reduced-motion render (islands keep the SSR final state), then view it with JS off and motion on.
  const src = await browser.newContext({ reducedMotion: "reduce", baseURL });
  const page = await src.newPage();
  await page.goto("/render.html?page=marketing");
  await expect(page.locator('[data-pk="Hero"]').first()).toBeVisible();
  const html = await page.evaluate(() => {
    const css = [...document.styleSheets].map((s) => { try { return [...s.cssRules].map((r) => r.cssText).join("\n"); } catch { return ""; } }).join("\n");
    const body = document.body.cloneNode(true) as HTMLElement;
    body.querySelectorAll("script").forEach((s) => s.remove());
    return `<!doctype html><html class="${document.documentElement.className}"><head><style>${css}</style></head><body>${body.innerHTML}</body></html>`;
  });
  await src.close();
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.setContent(html);
  for (const el of await p.locator("[data-pk-anim]").all()) {
    await el.evaluate((n) => n.scrollIntoView({ block: "center" }));
    await expect.poll(() => el.evaluate((n) => Number(getComputedStyle(n).opacity)), { timeout: 5000 }).toBe(1);
  }
  await expect(p.locator('[data-pk="Stats"] [data-pk-countup]').first()).toHaveText("12k+");
  await ctx.close();
});
