import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { createRequestHandler, inlineAssetStore, memoryMedia, type Storage } from "@pagekitjs/persistence";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { Hono } from "hono";
import { renderToString } from "react-dom/server";
import { renderKit } from "../src/kit.render";
import { diskAssetStore } from "./assets";
import { catalogLinkProvider, createCatalog, type Catalog } from "./catalog";

const require = createRequire(import.meta.url);
const BLOCKS_CSS = require.resolve("@pagekitjs/blocks/styles.css");
const MIME: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".woff2": "font/woff2", ".avif": "image/avif" };

async function file(p: string, cache = "public, max-age=31536000, immutable"): Promise<Response | null> {
  if (!existsSync(p)) return null;
  return new Response(await readFile(p), { headers: { "content-type": MIME[path.extname(p)] ?? "application/octet-stream", "cache-control": cache } });
}
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export interface AppOptions {
  storage: Storage;
  /** Demo auth: editors send `Authorization: Bearer <token>`. Real hosts plug in their session/JWT check. */
  token: string;
  /** Upload folder (served at /uploads). `null` = inline data URLs (tests). */
  uploadsDir: string | null;
  /** Built SPA (vite build), served at /edit. */
  distDir?: string;
  /** Product catalogue (#36 link provider demo). Default: a small in-memory one. */
  catalog?: Catalog;
}

/**
 * HOST CODE (Hono). pagekit only provides `createRequestHandler` (Web Request → Response); mounting, auth,
 * static files and SSR of public pages are this app's job.
 */
export function createApp(o: AppOptions) {
  const app = new Hono();
  const api = createRequestHandler({
    storage: o.storage,
    basePath: "/api",
    assets: o.uploadsDir ? diskAssetStore(o.uploadsDir) : inlineAssetStore(),
    // Media library routes (/api/media…). In-memory here; a real host backs it with a DB table + object storage.
    media: { media: memoryMedia() },
    // Migrate on read + validate block props on save against the kit (render kit: built-in field rules).
    kit: renderKit,
    authorize: (req, action) => (action === "view" ? true : req.headers.get("authorization") === `Bearer ${o.token}` ? { userId: "editor" } : false),
  });
  app.all("/api/*", (c) => api(c.req.raw));

  // #36: the editor's "Products" link provider searches this host endpoint; SSR re-resolves refs in-process.
  const catalog = o.catalog ?? createCatalog();
  const links = [catalogLinkProvider(catalog)];
  app.get("/catalog/products", (c) => c.json(catalog.search(c.req.query("q") ?? "", c.req.query("cursor"))));

  if (o.uploadsDir) {
    const dir = o.uploadsDir;
    app.get("/uploads/:name", async (c) => (await file(path.join(dir, path.basename(c.req.param("name"))))) ?? c.notFound());
  }
  app.get("/pagekit-blocks.css", async (c) => (await file(BLOCKS_CSS, "public, max-age=300")) ?? c.notFound());

  if (o.distDir) {
    const dist = o.distDir;
    app.get("/assets/*", async (c) => (await file(path.join(dist, "assets", path.basename(c.req.path)))) ?? c.notFound());
    const spa = async () => (await file(path.join(dist, "index.html"), "no-store")) ?? new Response("Run `vite build` first", { status: 503 });
    app.get("/edit", spa);
    app.get("/edit/*", spa);
  }

  // Draft preview link. The token is the credential; a missing or expired token is the same 404.
  app.get("/preview/:token", async (c) => {
    if (!o.storage.readPreview) return c.notFound();
    const access = await o.storage.readPreview(c.req.param("token"));
    if (!access) return c.html(`<!doctype html><title>Not found</title><p>Preview unavailable</p>`, 404);
    const { published: _published, ...draftPage } = access.page;
    const [data, site] = await Promise.all([
      resolvePage(draftPage, renderKit, { published: false, links }),
      o.storage.getTheme?.(),
    ]);
    const body = renderToString(<PageRender kit={renderKit} data={data} siteTheme={site?.theme ?? null} />);
    const title = access.page.meta.title;
    return c.html(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title><link rel="stylesheet" href="/pagekit-blocks.css"><style>body{margin:0}</style></head><body>${body}</body></html>`,
      200,
      { "cache-control": "no-store" },
    );
  });

  // Public pages: SSR of the PUBLISHED snapshot only. "/" is the page with slug "home".
  app.get("/*", async (c) => {
    const slug = decodeURIComponent(c.req.path).replace(/^\/+|\/+$/g, "") || "home";
    const page = await o.storage.getBySlug(slug, { published: true });
    if (!page?.published) return c.html(`<!doctype html><title>Not found</title><p>Nothing published at /${escape(slug)}</p>`, 404);
    const [data, site] = await Promise.all([resolvePage(page, renderKit, { published: true, links }), o.storage.getTheme?.()]);
    const body = renderToString(<PageRender kit={renderKit} data={data} siteTheme={site?.theme ?? null} />);
    const meta = page.published.meta;
    const description = typeof meta.description === "string" ? `<meta name="description" content="${escape(meta.description)}">` : "";
    return c.html(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(meta.title)}</title>${description}<link rel="stylesheet" href="/pagekit-blocks.css"><style>body{margin:0}</style></head><body>${body}</body></html>`,
    );
  });
  return app;
}
