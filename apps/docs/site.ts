// Docs site structure + markdown → HTML (pure functions, unit-tested).
import { Marked } from "marked";
import path from "node:path";

export const REPO = "https://github.com/Zetaduo/pagekit";
export interface Page { src: string; out: string; title: string }
export interface Section { title: string; pages: Page[] }

/** Navigation. `src` is relative to the repo root; `out` relative to dist/. */
export const SECTIONS: Section[] = [
  { title: "Start", pages: [
    { src: "docs/index.md", out: "index.html", title: "Overview" },
    { src: "docs/getting-started.md", out: "getting-started.html", title: "Getting started" },
  ] },
  { title: "Guides", pages: [
    { src: "docs/guides/error-handling.md", out: "guides/error-handling.html", title: "Error handling" },
    { src: "docs/guides/editor.md", out: "guides/editor.html", title: "Editor" },
    { src: "docs/guides/permissions.md", out: "guides/permissions.html", title: "Permissions" },
    { src: "docs/guides/media.md", out: "guides/media.html", title: "Media library" },
    { src: "docs/guides/link-providers.md", out: "guides/link-providers.html", title: "Link providers" },
    { src: "docs/guides/css-hosts.md", out: "guides/css-hosts.html", title: "Hosting CSS" },
    { src: "docs/guides/upgrade.md", out: "guides/upgrade.html", title: "Upgrading" },
  ] },
  { title: "Recipes", pages: [
    { src: "docs/recipes/README.md", out: "recipes/README.html", title: "Codegen recipes" },
    { src: "docs/recipes/vite.md", out: "recipes/vite.html", title: "Vite" },
    { src: "docs/recipes/next.md", out: "recipes/next.html", title: "Next.js" },
    { src: "docs/recipes/bun.md", out: "recipes/bun.html", title: "Bun" },
    { src: "docs/recipes/glob.md", out: "recipes/glob.html", title: "Glob" },
  ] },
  { title: "Reference", pages: [
    { src: "docs/reference/fields.md", out: "reference/fields.html", title: "Fields" },
    { src: "docs/reference/blocks.md", out: "reference/blocks.html", title: "Blocks" },
    { src: "docs/reference/theme.md", out: "reference/theme.html", title: "Theme" },
  ] },
  { title: "Project", pages: [
    { src: "docs/security.md", out: "security.html", title: "Security" },
    { src: "RELEASING.md", out: "releasing.html", title: "Releasing" },
    { src: "docs/design/DESIGN.md", out: "design/DESIGN.html", title: "Design system" },
    { src: "docs/roadmap.md", out: "roadmap.html", title: "Roadmap" },
  ] },
];
export const PAGES = SECTIONS.flatMap((s) => s.pages);
const bySrc = new Map(PAGES.map((p) => [p.src, p]));

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const slugify = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");

/**
 * Rewrite a markdown link found in `page`: links to other docs pages → their .html, links to the API → api/,
 * anything else inside the repo → GitHub. External and anchor links pass through.
 */
export function rewriteHref(href: string, page: Page): string {
  if (/^([a-z]+:|#|\/\/)/i.test(href)) return href;
  const [file, hash] = href.split("#") as [string, string | undefined];
  const fromDir = path.posix.dirname(page.out);
  if (file.startsWith("api/")) return path.posix.relative(fromDir, file) + (hash ? `#${hash}` : "");
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(page.src), file));
  const hit = bySrc.get(target);
  if (hit) return (path.posix.relative(fromDir, hit.out) || path.posix.basename(hit.out)) + (hash ? `#${hash}` : "");
  return `${REPO}/blob/main/${target}${hash ? `#${hash}` : ""}`;
}

export function renderMarkdown(md: string, page: Page): string {
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        return `<h${depth} id="${slugify(text)}">${text}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        return `<a href="${esc(rewriteHref(href, page))}"${title ? ` title="${esc(title)}"` : ""}>${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  return marked.parse(md, { async: false }) as string;
}

export function layout(page: Page, body: string): string {
  const rel = (to: string) => path.posix.relative(path.posix.dirname(page.out), to) || path.posix.basename(to);
  const nav = SECTIONS.map((s) => `<h2>${s.title}</h2><ul>${s.pages.map((p) => `<li><a href="${rel(p.out)}"${p === page ? ' aria-current="page"' : ""}>${p.title}</a></li>`).join("")}${s.title === "Reference" ? `<li><a href="${rel("api/index.html")}">API reference</a></li>` : ""}</ul>`).join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)} · pagekit</title><link rel="stylesheet" href="${rel("site.css")}"></head>
<body><a class="skip" href="#main">Skip to content</a>
<header><a class="brand" href="${rel("index.html")}">pagekit</a><nav aria-label="External"><a href="${REPO}">GitHub</a></nav></header>
<div class="wrap"><nav class="side" aria-label="Docs">${nav}</nav><main id="main">${body}
<p class="edit"><a href="${REPO}/edit/main/${page.src}">Edit this page</a></p></main></div></body></html>
`;
}

export const CSS = `:root{--fg:#161b26;--muted:#5f6571;--bg:#fff;--line:#e3e5e9;--accent:#3e5ed8;--code:#f4f5f7;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--fg:#e8eaee;--muted:#a3a9b5;--bg:#0f1218;--line:#262b35;--accent:#8ea5ff;--code:#1a1e27}}
*{box-sizing:border-box}body{margin:0;font:16px/1.65 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--fg);background:var(--bg)}
a{color:var(--accent)}.skip{position:absolute;left:-999px}.skip:focus{left:8px;top:8px;background:var(--bg);padding:4px 8px}
header{display:flex;justify-content:space-between;align-items:center;padding:12px 24px;border-bottom:1px solid var(--line)}
.brand{font-weight:700;color:var(--fg);text-decoration:none;font-size:18px}.wrap{display:flex;max-width:1200px;margin:0 auto}
.side{width:240px;flex-shrink:0;padding:16px 24px;border-right:1px solid var(--line);position:sticky;top:0;align-self:flex-start;max-height:100vh;overflow:auto}
.side h2{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:20px 0 6px}.side ul{list-style:none;margin:0;padding:0}
.side a{display:block;padding:3px 0;color:var(--fg);text-decoration:none;font-size:14px}.side a[aria-current]{color:var(--accent);font-weight:600}
main{min-width:0;flex:1;padding:16px 40px 64px;max-width:860px}h1{font-size:2.1em;line-height:1.2}h2{margin-top:2em}
pre{background:var(--code);padding:14px 16px;border-radius:8px;overflow:auto;font-size:13.5px;line-height:1.5}code{font:0.9em ui-monospace,SFMono-Regular,Menlo,monospace}
:not(pre)>code{background:var(--code);padding:.1em .35em;border-radius:4px}table{border-collapse:collapse;width:100%;font-size:14px;display:block;overflow:auto}
th,td{border:1px solid var(--line);padding:6px 10px;text-align:left;vertical-align:top}.edit{margin-top:48px;font-size:14px;color:var(--muted)}
@media (max-width:800px){.wrap{flex-direction:column}.side{width:auto;position:static;max-height:none;border-right:0;border-bottom:1px solid var(--line)}main{padding:16px 20px}}`;
