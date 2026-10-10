import { expect, test, type Page } from "@playwright/test";

// CSS host matrix (Phase 7): no leakage in either direction for each host stylesheet.
const PROPS = ["color", "background-color", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-transform", "text-decoration-line",
  "margin-top", "margin-bottom", "margin-left", "padding-top", "padding-left", "border-top-width", "border-top-style", "border-radius", "box-sizing", "display", "list-style-type", "width", "height"] as const;

type Snap = Record<string, Record<string, string>>;
async function load(page: Page, q: string) {
  await page.goto(`/host.html?${q}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
  // Lucide icons load lazily: wait until the icon count is stable.
  let last = -1;
  for (let i = 0; i < 40; i++) {
    const n = await page.locator("#root svg").count();
    if (n === last && n > 0) break;
    last = n;
    await page.waitForTimeout(150);
  }
}
const snap = (page: Page, scope: string): Promise<Snap> =>
  page.evaluate(([sel, props]) => {
    const out: Record<string, Record<string, string>> = {};
    const key = (el: Element): string => {
      const parent = el.parentElement;
      if (!parent || parent.matches(sel)) return el.tagName.toLowerCase();
      const same = [...parent.children].filter((c) => c.tagName === el.tagName);
      return `${key(parent)}>${el.tagName.toLowerCase()}${same.length > 1 ? `:${same.indexOf(el)}` : ""}`;
    };
    document.querySelectorAll<HTMLElement>(`${sel} *`).forEach((el) => {
      if (el.closest("svg")) return; // lazily loaded icons
      const cs = getComputedStyle(el);
      out[key(el)] = Object.fromEntries((props as readonly string[]).map((p) => [p, cs.getPropertyValue(p)]));
    });
    return out;
  }, [scope, PROPS] as const);
const diff = (a: Snap, b: Snap) => {
  const out: string[] = [];
  for (const k of Object.keys(a)) if (b[k]) for (const p of Object.keys(a[k]!)) if (a[k]![p] !== b[k]?.[p]) out.push(`${k} ${p}: ${a[k]![p]} ≠ ${b[k]?.[p]}`);
  return out;
};

export const MATRIX = { tw3: "important", tw4: "standard", bootstrap: "important", global: "important" } as const;

for (const [host, css] of Object.entries(MATRIX)) {
  test(`${host} host + ${css} build: host CSS doesn't reach blocks`, async ({ page }) => {
    await load(page, `host=none&css=${css}`);
    const clean = await snap(page, "#root");
    await load(page, `host=${host}&css=${css}`);
    const hosted = await snap(page, "#root");
    expect(Object.keys(hosted).length).toBeGreaterThan(50);
    expect(Object.keys(hosted).filter((k) => clean[k]).length / Object.keys(clean).length).toBeGreaterThan(0.95);
    expect(diff(clean, hosted).slice(0, 25)).toEqual([]);
  });
  test(`${host} host + ${css} build: pagekit CSS doesn't reach the host (either order)`, async ({ page }) => {
    await load(page, `host=${host}&css=off`);
    const bare = await snap(page, "#host");
    for (const order of ["host-first", "host-last"]) {
      await load(page, `host=${host}&css=${css}&order=${order}`);
      expect(diff(bare, await snap(page, "#host")), order).toEqual([]);
    }
  });
}

test("diagnostic: which hosts leak into the standard build (documents the important-build decision)", async ({ page }) => {
  const leaks: Record<string, number> = {};
  await load(page, "host=none&css=standard");
  const clean = await snap(page, "#root");
  for (const host of Object.keys(MATRIX)) {
    await load(page, `host=${host}&css=standard`);
    leaks[host] = diff(clean, await snap(page, "#root")).length;
  }
  console.log("standard-build leaks per host:", JSON.stringify(leaks));
  expect(leaks.tw4).toBe(0);
});

test("editor canvas: syncHostStyles:false keeps a host's global CSS out of the iframe; pagekit + Puck CSS stay", async ({ page }) => {
  const bodyFont = async () => {
    const f = page.frameLocator("iframe#preview-frame");
    await f.locator('[data-pk="Heading"]').first().waitFor({ timeout: 20_000 });
    return {
      font: await f.locator("body").evaluate((el) => getComputedStyle(el).fontFamily),
      heading: await f.locator('[data-pk="Heading"]').first().evaluate((el) => getComputedStyle(el).fontWeight),
    };
  };
  await page.goto("/editor.html?hostcss=global");
  expect((await bodyFont()).font).toContain("Comic Sans");
  await page.goto("/editor.html?hostcss=global&sync=0");
  await expect.poll(async () => (await bodyFont()).font).not.toContain("Comic Sans");
  expect((await bodyFont()).heading).not.toBe("300"); // pagekit block CSS still applies
  await page.frameLocator("iframe#preview-frame").locator('[data-pk="Heading"]').first().click();
  await expect(page.frameLocator("iframe#preview-frame").locator("[data-pk-action-bar]")).toBeVisible();
});
