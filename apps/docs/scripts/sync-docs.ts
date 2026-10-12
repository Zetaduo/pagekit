// Syncs canonical repo-root docs into Starlight content (generated; do not edit).
//
// Source files stay GitHub-friendly (relative `.md` links, no frontmatter).
// This script, run before `astro dev` / `astro build` / `vitest`, writes
// src/content/docs/<slug>.md with:
// - frontmatter (title, description, per-page editUrl pointing at the real source)
// - the leading `# Title` dropped (Starlight renders frontmatter `title` as the h1)
// - cross-page `.md` links rewritten to Starlight routes (/slug)
// - links to files outside the manifest (spikes, inspiration, tooling, api html)
//   rewritten to absolute GitHub / /api/ targets so starlight-links-validator
//   only sees resolvable internal links.
//
// The homepage (slug "index") is emitted as index.mdx with the splash template:
// splash frontmatter (hero from site.ts HOMEPAGE_HERO) + the hand-designed
// src/homepage.mdx fragment, whose `<!--overview-->` marker is replaced with
// the synced docs/index.md body.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { editUrl, HOMEPAGE_HERO, PAGES, REPO, type DocPage } from "../site";

const appDir = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(appDir, "../..");
export const outDir = path.join(appDir, "src/content/docs");

const bySrc = new Map(PAGES.map((p) => [p.src, p]));
const bySlug = new Map(PAGES.map((p) => [p.slug, p]));

const yaml = (s: string): string => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * Rewrite one markdown link target found in `page`. Same contract the old
 * custom site used: docs links → routes, repo files → GitHub, external → passthrough.
 */
export function rewriteHref(href: string, page: DocPage): string {
  if (/^([a-z]+:|#|\/\/)/i.test(href)) return href;
  const hashIndex = href.indexOf("#");
  const file = hashIndex === -1 ? href : href.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : href.slice(hashIndex);
  if (!file) return href;
  if (file === "api/index.html" || file.startsWith("api/")) {
    const rest = file === "api/index.html" ? "" : file.slice("api/".length).replace(/(^|\/)index\.html$/, "$1");
    return `/api/${rest}${hash}`;
  }
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(page.src), file));
  const hit = bySrc.get(target);
  if (hit) return (hit.slug === "index" ? "/" : `/${hit.slug}`) + hash;
  return `${REPO}/blob/main/${target}${hash}`;
}

// Image links (`![alt](src)`) are left alone: screenshots live in public/ and
// are referenced with absolute URLs that the validator resolves in dist/.
const LINK_RE = /((?:^|[^!])\[[^\]]*\]\()([^)\s]+?)((?:\s+"[^"]*")?\))/gm;

export function rewriteLinks(md: string, page: DocPage): string {
  return md.replace(LINK_RE, (m, pre: string, href: string, post: string) => `${pre}${rewriteHref(href, page)}${post}`);
}

export function toFrontmatter(page: DocPage): string {
  if (page.slug === "index") {
    const hero = HOMEPAGE_HERO;
    const actions = hero.actions.map((a) => `\n      - text: ${a.text}\n        link: ${a.link}\n        variant: ${a.variant}`).join("");
    return `---\ntitle: ${yaml(page.title)}\ndescription: ${yaml(page.description)}\neditUrl: ${yaml(editUrl(page))}\ntemplate: splash\nhero:\n  title: ${yaml(hero.title)}\n  tagline: ${yaml(hero.tagline)}\n  actions:${actions}\n---\n`;
  }
  return `---\ntitle: ${yaml(page.title)}\ndescription: ${yaml(page.description)}\neditUrl: ${yaml(editUrl(page))}\n---\n`;
}

/** Drop a leading `# Title` line: Starlight renders frontmatter `title` as the h1. */
export function stripLeadingH1(md: string): string {
  return md.replace(/^#[ \t]+[^\n]*\n/, "").replace(/^\n/, "");
}

export async function syncDocs(): Promise<string[]> {
  await rm(outDir, { recursive: true, force: true });
  const fragment = await readFile(path.join(appDir, "src/homepage.mdx"), "utf8");
  const written: string[] = [];
  for (const page of PAGES) {
    const raw = await readFile(path.join(repoRoot, page.src), "utf8");
    const body = rewriteLinks(stripLeadingH1(raw.replace(/^---\n[\s\S]*?\n---\n/, "")), page);
    const isHome = page.slug === "index";
    const out = path.join(outDir, isHome ? "index.mdx" : `${page.slug}.md`);
    const content = isHome ? fragment.replace("<!--overview-->", () => body) : body;
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, `${toFrontmatter(page)}\n${content}`);
    written.push(path.relative(appDir, out));
  }
  return written;
}

export function slugs(): string[] {
  return [...bySlug.keys()];
}

if (import.meta.main) {
  const written = await syncDocs();
  console.log(`docs: synced ${written.length} pages → src/content/docs/`);
}
