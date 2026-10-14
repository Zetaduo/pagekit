import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { rewriteHref, slugs as knownSlugs } from "../scripts/sync-docs";
import { PAGES, REPO, SECTIONS, starlightSidebar } from "../site";

const appDir = path.join(import.meta.dirname, "..");
const repoRoot = path.join(appDir, "../..");
const contentDir = path.join(appDir, "src/content/docs");
const dist = path.join(appDir, "dist");
const page = (src: string): (typeof PAGES)[number] => PAGES.find((p) => p.src === src) ?? PAGES[0]!;

describe("manifest", () => {
  it("every src exists and slugs are unique", () => {
    const slugs = new Set<string>();
    for (const p of PAGES) {
      expect(existsSync(path.join(repoRoot, p.src)), p.src).toBe(true);
      expect(slugs.has(p.slug), p.slug).toBe(false);
      slugs.add(p.slug);
    }
  });
  it("sidebar covers every sidebar page exactly once", () => {
    const items = starlightSidebar().flatMap((g) => g.items);
    const expected = PAGES.filter((p) => p.sidebar !== false).map((p) => p.slug);
    expect([...items].sort()).toEqual([...expected].sort());
    expect(SECTIONS.length).toBeGreaterThan(0);
  });
});

describe("link rewriting (sync-time)", () => {
  it("maps docs links to routes, repo files to GitHub, keeps external/anchors", () => {
    const gs = page("docs/getting-started.md");
    expect(rewriteHref("guides/error-handling.md#2-nextjs-app-router", gs)).toBe("/guides/error-handling#2-nextjs-app-router");
    expect(rewriteHref("../getting-started.md", page("docs/guides/upgrade.md"))).toBe("/getting-started");
    expect(rewriteHref("../../RELEASING.md", page("docs/guides/upgrade.md"))).toBe("/releasing");
    expect(rewriteHref("README.md", page("docs/recipes/next.md"))).toBe("/recipes");
    expect(rewriteHref("design/DESIGN.md", page("docs/roadmap.md"))).toBe("/design");
    expect(rewriteHref("reference/fields.md", page("docs/roadmap.md"))).toBe("/reference/fields");
    expect(rewriteHref("spikes/phase-0.md", page("docs/roadmap.md"))).toBe(`${REPO}/blob/main/docs/spikes/phase-0.md`);
    expect(rewriteHref("../../tooling/tokens/editor-ui.css", page("docs/design/DESIGN.md"))).toBe(
      `${REPO}/blob/main/tooling/tokens/editor-ui.css`,
    );
    expect(rewriteHref("api/index.html", page("docs/index.md"))).toBe("/api/");
    expect(rewriteHref("https://puckeditor.com", gs)).toBe("https://puckeditor.com");
    expect(rewriteHref("#top", gs)).toBe("#top");
  });
});

import { HOMEPAGE_HERO } from "../site";

const contentFile = (slug: string): string => path.join(contentDir, slug === "index" ? "index.mdx" : `${slug}.md`);

describe("synced content (run `bun run sync` first)", () => {
  it("syncs every page with frontmatter title/description/editUrl", () => {
    const missing: string[] = [];
    for (const p of PAGES) if (!existsSync(contentFile(p.slug))) missing.push(p.slug);
    if (missing.length > 0) throw new Error(`content missing, run sync first: ${missing.join(", ")}`);
    for (const p of PAGES) {
      const md = readFileSync(contentFile(p.slug), "utf8");
      expect(md.startsWith("---\n"), p.slug).toBe(true);
      const frontmatter = md.slice(0, md.indexOf("\n---\n"));
      expect(frontmatter, p.slug).toContain(`title: "${p.title}"`);
      expect(frontmatter, p.slug).toContain(`${REPO}/edit/main/${p.src}`);
      // No duplicate h1 at the top: Starlight renders frontmatter `title` as the heading.
      const body = md.slice(md.indexOf("\n---\n") + 5).replace(/^\s+/, "");
      expect(body.startsWith("# "), p.slug).toBe(false);
    }
  });
  it("homepage is a splash page with the hero, screenshots and overview copy", () => {
    const md = readFileSync(contentFile("index"), "utf8");
    expect(md).toContain("template: splash");
    expect(md).toContain(HOMEPAGE_HERO.tagline);
    for (const a of HOMEPAGE_HERO.actions) expect(md).toContain(a.link);
    for (const img of ["editor2.png", "editor.png", "editor-dark.png"]) {
      expect(md).toContain(`/screenshots/${img}`);
      expect(existsSync(path.join(appDir, `public/screenshots/${img}`)), img).toBe(true);
    }
    // Canonical overview copy is embedded below the designed sections.
    expect(md).toContain("visual editor that stays inside your design system");
  });
  it("leaves no relative .md links behind; absolute routes resolve to known slugs", () => {
    const broken: string[] = [];
    const known = new Set([...knownSlugs(), "api"]);
    for (const p of PAGES) {
      const md = readFileSync(contentFile(p.slug), "utf8");
      for (const match of md.matchAll(/\[[^\]]*\]\(([^)\s]+?)(?:\s+"[^"]*")?\)/g)) {
        const href = match[1] ?? "";
        if (/^([a-z]+:|\/\/|#)/i.test(href)) continue;
        if (href.endsWith(".md") || href.includes(".md#")) {
          broken.push(`${p.slug} → ${href} (unsynced .md link)`);
          continue;
        }
        if (href.startsWith("/")) {
          const slug = href.slice(1).split("#")[0]?.replace(/\/$/, "") ?? "";
          if (slug !== "" && !known.has(slug) && !slug.startsWith("api/") && !slug.startsWith("screenshots/")) {
            broken.push(`${p.slug} → ${href}`);
          }
        }
      }
    }
    expect(broken).toEqual([]);
  });
});

describe("built site (run `bun run build` first)", () => {
  it("builds the homepage, a guide page and the TypeDoc API reference", () => {
    if (!existsSync(path.join(dist, "index.html"))) throw new Error("dist/ missing: run the docs build first");
    for (const f of ["index.html", "getting-started/index.html", "api/index.html"]) {
      expect(existsSync(path.join(dist, f)), f).toBe(true);
    }
    const api = readFileSync(path.join(dist, "api/index.html"), "utf8");
    for (const m of ["core", "render", "editor", "fields", "blocks", "persistence", "cli"]) expect(api).toContain(m);
  });
  it("API reference documents key exports", () => {
    if (!existsSync(path.join(dist, "index.html"))) throw new Error("dist/ missing: run the docs build first");
    const names: string[] = [];
    const walk = (dir: string): void => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) {
          names.push(e.name);
          walk(path.join(dir, e.name));
        }
      }
    };
    walk(path.join(dist, "api"));
    const html = names.join(" ");
    for (const f of ["createpagekit", "pagerender", "pageeditor", "createrequesthandler"]) expect(html).toContain(f);
  });
});
