import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
for (const theme of ["dark", "light"]) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1100 } });
  p.on("pageerror", (e) => console.log("err", e.message));
  await p.goto("http://127.0.0.1:4190/index.html"); await p.evaluate(() => localStorage.clear());
  await p.goto(`http://127.0.0.1:4190/index.html?theme=${theme}`);
  const f = p.frameLocator("iframe#preview-frame");
  await f.locator('[data-pk="Heading"]').first().waitFor();
  await f.locator('[data-pk="Heading"]').first().click(); await p.waitForTimeout(400);
  await p.locator("[data-pk-right]").screenshot({ path: `/tmp/insp-Heading-${theme}.png` });
  await p.locator("[data-pk-block-more]").click(); await p.waitForTimeout(300);
  await p.screenshot({ path: `/tmp/menu-${theme}.png`, clip: { x: 1000, y: 0, width: 440, height: 400 } });
  await p.getByRole("menuitem", { name: /parent/i }).click(); await p.waitForTimeout(400);
  await p.locator("[data-pk-right]").screenshot({ path: `/tmp/insp-Section-${theme}.png` });
  await p.close();
}
await b.close();
