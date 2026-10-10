import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PAGES, REPO, rewriteHref } from "../site";

const dist = path.join(import.meta.dirname, "../dist");
const page = (src: string) => PAGES.find((p) => p.src === src)!;

describe("link rewriting", () => {
  it("maps docs links to pages, repo files to GitHub, keeps external/anchors", () => {
    const gs = page("docs/getting-started.md");
    expect(rewriteHref("guides/error-handling.md#2-nextjs-app-router", gs)).toBe("guides/error-handling.html#2-nextjs-app-router");
    expect(rewriteHref("../getting-started.md", page("docs/guides/upgrade.md"))).toBe("../getting-started.html");
    expect(rewriteHref("../../RELEASING.md", page("docs/guides/upgrade.md"))).toBe("../releasing.html");
    expect(rewriteHref("../packages/core/src/theme.ts", page("docs/security.md"))).toBe(`${REPO}/blob/main/packages/core/src/theme.ts`);
    expect(rewriteHref("api/index.html", page("docs/index.md"))).toBe("api/index.html");
    expect(rewriteHref("https://puckeditor.com", gs)).toBe("https://puckeditor.com");
    expect(rewriteHref("#top", gs)).toBe("#top");
  });
});

describe("built site (run `bun run build` first)", () => {
  beforeAll(() => { if (!existsSync(path.join(dist, "index.html"))) throw new Error("dist/ missing: run the docs build first"); });
  it("builds every page and the API reference for every package", () => {
    for (const p of PAGES) expect(existsSync(path.join(dist, p.out)), p.out).toBe(true);
    const mods = readFileSync(path.join(dist, "api/index.html"), "utf8");
    for (const m of ["core", "render", "editor", "fields", "blocks", "persistence", "cli"]) expect(mods).toContain(`@pagekitjs/${m}`);
  });
  it("has no broken relative links or anchors between docs pages", () => {
    const broken: string[] = [];
    for (const p of PAGES) {
      const html = readFileSync(path.join(dist, p.out), "utf8");
      for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
        if (/^([a-z]+:|\/\/)/i.test(href!)) continue;
        const [file, hash] = href!.split("#");
        const target = file ? path.join(dist, path.dirname(p.out), file) : path.join(dist, p.out);
        if (!existsSync(target)) { broken.push(`${p.out} → ${href}`); continue; }
        if (hash && target.endsWith(".html") && !readFileSync(target, "utf8").includes(`id="${hash}"`)) broken.push(`${p.out} → ${href} (anchor)`);
      }
    }
    expect(broken).toEqual([]);
  });
  it("API reference documents key exports", () => {
    const fns = readdirSync(path.join(dist, "api/functions")).join(" ");
    for (const f of ["createPagekit", "PageRender", "PageEditor", "createRequestHandler", "diffPages", "flattenIssues", "themeToCss"]) expect(fns).toContain(f);
  });
});
