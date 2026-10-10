/**
 * Spike (a): CSS scoping in a hostile host page. Findings are recorded in docs/spikes/phase-0.md.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";

const PROPS = ["color", "font-family", "font-size", "font-weight", "margin-top", "line-height", "background-color", "border-top-width", "padding-top", "box-sizing"] as const;

async function hostStyles(page: Page) {
  return page.evaluate((props) => {
    const out: Record<string, Record<string, string>> = {};
    for (const id of ["host-h2", "host-p", "host-btn", "host-input"]) {
      const cs = getComputedStyle(document.getElementById(id)!);
      out[id] = Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)]));
    }
    const b = getComputedStyle(document.body);
    out.body = { "font-family": b.fontFamily, margin: b.margin };
    return out;
  }, PROPS as unknown as string[]);
}

/** Resolve a token to the computed color Chrome produces, using a probe inside the given scope root. */
async function tokenColor(scope: Locator, token: string): Promise<string> {
  return scope.first().evaluate((root, t) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${t})`;
    root.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, token);
}

const style = (page: Page, selector: string, prop: string) =>
  page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.error("pageerror:", e.message));
});

test("host elements are untouched by pagekit CSS (scoped Preflight, tokens, utilities)", async ({ page }) => {
  await page.goto("/baseline.html");
  const baseline = await hostStyles(page);
  await page.goto("/");
  await expect(page.locator(".pagekit__root").first()).toBeAttached();
  expect(await hostStyles(page)).toEqual(baseline);
  // Token variables are defined on the wrapper only, never on :root.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--pagekit-color-bg"))).toBe("");
  expect(await style(page, ".pagekit__root", "--pagekit-color-bg")).not.toBe("");
});

test("editor chrome is styled from the scoped bundle; Puck CSS stays unwrapped and applies", async ({ page }) => {
  await page.goto("/");
  const chrome = page.locator(".pagekit__root > div.flex").first();
  await expect(chrome).toBeAttached();
  expect(await chrome.evaluate((el) => getComputedStyle(el).display)).toBe("flex");
  const bg = await chrome.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe(await tokenColor(page.locator(".pagekit__root"), "--pagekit-ui-canvas"));
  expect(bg).toBe("rgb(244, 246, 248)"); // DESIGN.md light canvas #F4F6F8
  expect(bg).not.toBe("rgba(0, 0, 0, 0)");
  // Puck's own (hashed CSS-module) classes still get Puck's styles.
  const puckEl = page.locator('[class*="_Puck_"]').first();
  await expect(puckEl).toBeAttached();
  expect(await puckEl.evaluate((el) => getComputedStyle(el).display)).not.toBe("inline");
});

test("blocks inside Puck's iframe are styled via the pageRoot wrapper + syncHostStyles", async ({ page }) => {
  await page.goto("/");
  const frame = page.frameLocator("iframe").first();
  const h = frame.locator("h2", { hasText: "Hello from pagekit" });
  await expect(h).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator(".pagekit__root[data-pk-root]")).toBeAttached();
  // syncHostStyles copies stylesheets into the iframe asynchronously: wait until block CSS has landed.
  await expect.poll(() => h.evaluate((el) => getComputedStyle(el).fontWeight), { timeout: 10_000 }).toBe("600");
  const cs = await h.evaluate((el) => { const s = getComputedStyle(el); return { color: s.color, weight: s.fontWeight, margin: s.marginTop }; });
  // Our utilities beat the host's LAYERED `h2 { color:red; font-weight:300; margin:20px }`.
  expect(cs.color).toBe(await tokenColor(frame.locator(".pagekit__root[data-pk-root]"), "--pagekit-color-fg"));
  expect(cs.color).not.toBe("rgb(255, 0, 0)");
  expect(cs.weight).toBe("600");
  expect(cs.margin).toBe("0px"); // scoped Preflight (base layer, higher specificity) wins over host layered base
});

test("dark theme switches through data-theme on the wrapper", async ({ page }) => {
  await page.goto("/");
  const root = page.locator(".pagekit__root[data-theme]").first();
  const light = await tokenColor(root, "--pagekit-color-bg");
  await root.evaluate((el) => el.setAttribute("data-theme", "dark"));
  const dark = await tokenColor(root, "--pagekit-color-bg");
  expect(dark).not.toBe(light);
  expect(dark).toMatch(/oklch\(0\.18|oklch\(18%/);
});

test("dialogs portalled into the scoped portal root are styled; body portals are not", async ({ page }) => {
  await page.goto("/");
  await page.click("#open-scoped");
  const scoped = page.locator("#scoped-dialog");
  await expect(scoped).toBeVisible();
  expect(await scoped.evaluate((el) => !!el.closest(".pagekit__portal-root.pagekit__root"))).toBe(true);
  expect(await scoped.evaluate((el) => getComputedStyle(el).display)).toBe("flex");
  // Portal root mirrors the provider's theme (dark).
  const portalRoot = page.locator(".pagekit__portal-root", { has: scoped });
  expect(await portalRoot.getAttribute("data-theme")).toBe("dark");
  expect(await scoped.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(await tokenColor(portalRoot, "--pagekit-ui-canvas"));
  expect(await scoped.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(10, 10, 10)"); // dark canvas #0A0A0A
  // KNOWN LIMITATION: unlayered host `button { background: red }` beats our layered utility.
  expect(await style(page, "#scoped-close", "background-color")).toBe("rgb(255, 0, 0)");
  await page.keyboard.press("Escape");

  await page.click("#open-body");
  const body = page.locator("#body-dialog");
  await expect(body).toBeVisible();
  expect(await body.evaluate((el) => !!el.closest(".pagekit__root"))).toBe(false);
  expect(await body.evaluate((el) => getComputedStyle(el).display)).toBe("block"); // `flex` utility did not apply
});
