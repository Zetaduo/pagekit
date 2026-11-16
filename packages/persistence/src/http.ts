import { httpMedia, routeMedia, type HttpMediaOptions, type MediaRouteOptions } from "./media-http";
import { migratePage, parseSchemaDocument, parseTheme, validatePage, type Pagekit, type PageEnvelope, type SchemaDocument, type Theme } from "@pagekitjs/core";
import type { AssetResult, AssetStore, DraftPatch, PreviewDocument, PreviewGrant, RevisionInfo, RevisionSnapshot, SiteTheme, Storage, Transport } from "./contracts";
import { errorFromStatus, NotFoundError, PersistenceError, UnauthorizedError, ValidationError } from "./errors";
import { DEFAULT_PREVIEW_TTL_MS, isPreviewToken, isPreviewTtl, MAX_PREVIEW_TTL_MS } from "./preview-token";
import { DraftInputSchema, NewPageSchema, parseOrThrow, PublishInputSchema } from "./schema";

/**
 * `view` = public reads (`GET /published/:slug`, `GET /theme`, `GET /schema`).
 * `preview` = mint or revoke a draft-preview token. `GET /preview/:token` does not call `authorize` — the token is the credential.
 * `theme` = saving the site theme. The rest are editor actions.
 */
export type Action = "read" | "write" | "publish" | "delete" | "upload" | "view" | "theme" | "media" | "preview";
export type AuthResult = boolean | { userId: string };

export interface PersistenceHooks {
  /** Runs before a draft is stored; throw (e.g. ValidationError) to reject. */
  beforeSave?(ctx: { id: string; patch: DraftPatch; req: Request }): void | Promise<void>;
  /** Runs before publishing the current draft; throw to reject (SEO checks, approvals…). */
  beforePublish?(page: PageEnvelope, ctx: { req: Request }): void | Promise<void>;
  afterPublish?(page: PageEnvelope, ctx: { req: Request }): void | Promise<void>;
}

export interface RequestHandlerOptions {
  storage: Storage;
  /** Called for every request. Return false (→ 401) or `{ userId }` (stored as `updatedBy`/`published.by`). */
  authorize?: (req: Request, action: Action, id?: string) => AuthResult | Promise<AuthResult>;
  /** Explicit opt-out of auth (demos/tests only). */
  allowAnonymous?: boolean;
  basePath?: string;
  /**
   * Enables the media library routes (`/media…`, see `httpMedia`). Pass a server-side MediaAdapter, plus
   * optional `presign`/`complete` for direct-to-storage uploads. Listing/editing authorize as `media`, uploads as `upload`.
   */
  media?: MediaRouteOptions;
  /** Enables `POST /assets` (multipart, field "file"). */
  assets?: AssetStore;
  hooks?: PersistenceHooks;
  /**
   * With a kit: pages are migrated on read (GET page, published, revisions; a "read repair" saved on the next draft
   * save) and draft/publish bodies are validated against the kit's field schemas (400 with `issues`).
   */
  kit?: Pagekit;
  /** With `kit`: reject data using component types the kit doesn't know. Default false (kept, reported by migrations). */
  rejectUnknownComponents?: boolean;
  /**
   * Draft preview tokens (`POST /pages/:id/preview`, `GET /preview/:token`, `DELETE /preview/:token`).
   * Default on when storage implements `createPreview` and `readPreview`. `false` hides the routes.
   * `GET /preview/:token` is authorized by the token, not by `authorize`.
   */
  preview?: boolean;
  /** Lifetime used when `POST /pages/:id/preview` omits `ttlMs`. Default 15 minutes. Max 24 hours. */
  previewTtlMs?: number;
  /** Reject JSON bodies larger than this (bytes, by Content-Length). Default 5 MB. */
  maxBodyBytes?: number;
  /** Unexpected errors (→ 500). Default: console.error. */
  onError?: (e: unknown, req: Request) => void;
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const etag = (rev: number) => ({ etag: `"${rev}"` });

/** `If-Match: "3"` / `3` → 3. */
function ifMatch(req: Request): number | undefined {
  const h = req.headers.get("if-match");
  if (!h) return undefined;
  const n = Number(h.replace(/^W\//, "").replace(/"/g, "").trim());
  if (!Number.isInteger(n)) throw new ValidationError("If-Match must be a revision number");
  return n;
}

/**
 * Framework-neutral handler for the reference REST protocol (roadmap §11.4). Web-standard Request/Response only:
 * mount it in Hono (`app.all("/api/*", (c) => handler(c.req.raw))`), a Next route handler, Bun.serve, Deno…
 */
export function createRequestHandler(o: RequestHandlerOptions): (req: Request) => Promise<Response> {
  if (!o.authorize && !o.allowAnonymous) {
    throw new Error("pagekit: createRequestHandler requires `authorize` unless `allowAnonymous: true` is set");
  }
  const previewTtl = o.previewTtlMs ?? DEFAULT_PREVIEW_TTL_MS;
  if (!isPreviewTtl(previewTtl)) throw new Error(`pagekit: previewTtlMs must be an integer from 1 to ${MAX_PREVIEW_TTL_MS}`);
  const previewOn = o.preview !== false && !!o.storage.createPreview && !!o.storage.readPreview;
  const base = (o.basePath ?? "").replace(/\/$/, "");
  const maxBody = o.maxBodyBytes ?? 5 * 1024 * 1024;
  const auth = async (req: Request, action: Action, id?: string): Promise<string | undefined> => {
    if (!o.authorize) return undefined;
    const r = await o.authorize(req, action, id);
    if (!r) throw new UnauthorizedError();
    return typeof r === "object" ? r.userId : undefined;
  };
  const body = async (req: Request, allowEmpty = false): Promise<unknown> => {
    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > maxBody) throw new PersistenceError(`Body larger than ${maxBody} bytes`, 413);
    const text = await req.text();
    if (text.length > maxBody) throw new PersistenceError(`Body larger than ${maxBody} bytes`, 413);
    if (!text.trim()) {
      if (allowEmpty) return {};
      throw new ValidationError("Body must be JSON");
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new ValidationError("Body must be JSON");
    }
  };
  const previewMiss = () => json({ error: "Not found" }, 404);

  const migrate = (p: PageEnvelope): PageEnvelope => (o.kit ? migratePage(p, o.kit) : p);
  const checkData = async (data: unknown) => {
    if (!o.kit) return;
    const issues = await validatePage(data as never, o.kit, { allowMissing: !o.rejectUnknownComponents });
    if (issues.length) throw new ValidationError(`Invalid page data: ${issues.slice(0, 5).map((i) => `${i.path}: ${i.message}`).join("; ")}${issues.length > 5 ? ` (+${issues.length - 5} more)` : ""}`, issues.map((i) => ({ path: i.path, message: i.message })));
  };

  const route = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    if (url.pathname !== base && !url.pathname.startsWith(`${base}/`)) return json({ error: "Not found" }, 404);
    const parts = url.pathname.slice(base.length).split("/").filter(Boolean).map(decodeURIComponent);
    const m = req.method.toUpperCase();

    if (parts[0] === "media") {
      if (!o.media) return json({ error: "Not found" }, 404);
      return await routeMedia(req, parts.slice(1), o.media, json, (a) => auth(req, a), () => body(req));
    }

    if (parts[0] === "assets" && parts.length === 1) {
      if (!o.assets) return json({ error: "Not found" }, 404);
      if (m !== "POST") return json({ error: "Method not allowed" }, 405, { allow: "POST" });
      await auth(req, "upload");
      const file = (await req.formData()).get("file");
      if (!file || typeof file === "string") throw new ValidationError('Expected multipart field "file"');
      return json(await o.assets.upload(file as File), 201);
    }

    if (parts[0] === "theme" && parts.length === 1) {
      if (!o.storage.getTheme || !o.storage.saveTheme) return json({ error: "Not found" }, 404);
      if (m === "GET") {
        await auth(req, "view");
        const t = await o.storage.getTheme();
        if (!t) return json({ error: "No site theme" }, 404);
        return json(t, 200, { "cache-control": "public, max-age=0, must-revalidate", ...etag(t.revision) });
      }
      if (m === "PUT") {
        const by = await auth(req, "theme");
        const b = (await body(req)) as { theme?: unknown; revision?: unknown };
        if (typeof b?.revision !== "number") throw new ValidationError("Expected { theme, revision }");
        let theme: Theme;
        try { theme = parseTheme(b.theme); } catch (e) { throw new ValidationError((e as Error).message); }
        const t = await o.storage.saveTheme(theme, revisionOf(req, b.revision), by);
        return json(t, 200, etag(t.revision));
      }
      return json({ error: "Method not allowed" }, 405, { allow: "GET, PUT" });
    }

    // Content model for editor and public hosts. `view` matches other public reads (published pages, theme).
    if (parts[0] === "schema" && parts.length === 1) {
      if (!o.kit) return json({ error: "Not found" }, 404);
      if (m !== "GET") return json({ error: "Method not allowed" }, 405, { allow: "GET" });
      await auth(req, "view");
      return json(o.kit.schemaDocument, 200, { "cache-control": "public, max-age=0, must-revalidate" });
    }

    // Draft preview. GET is authorized by the token alone: missing, expired and unknown tokens share one 404.
    if (parts[0] === "preview") {
      const token = parts.length === 2 ? parts[1]! : "";
      if (!previewOn || !token || !isPreviewToken(token)) return previewMiss();
      if (m === "GET") {
        const hit = await o.storage.readPreview!(token);
        if (!hit) return previewMiss();
        return json(toPreviewDocument(migrate(hit.page), hit.expiresAt));
      }
      if (m === "DELETE") {
        if (!o.storage.revokePreview) return previewMiss();
        await auth(req, "preview");
        await o.storage.revokePreview(token);
        return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
      }
      return json({ error: "Method not allowed" }, 405, { allow: o.storage.revokePreview ? "GET, DELETE" : "GET" });
    }

    if (parts[0] === "published" && parts.length >= 1) {
      if (m !== "GET") return json({ error: "Method not allowed" }, 405, { allow: "GET" });
      const slug = parts.slice(1).join("/");
      await auth(req, "view", slug);
      const raw = await o.storage.getBySlug(slug, { published: true });
      if (!raw?.published) throw new NotFoundError(`No published page at "/${slug}"`);
      const page = migrate(raw);
      const { data, meta, at, revision } = page.published!;
      return json({ id: page.id, data, meta, publishedAt: at, revision }, 200, { "cache-control": "public, max-age=0, must-revalidate", ...etag(revision) });
    }

    if (parts[0] !== "pages" || parts.length > 4) return json({ error: "Not found" }, 404);
    const [, id, sub, rev] = parts;
    if (rev !== undefined && sub !== "revisions") return json({ error: "Not found" }, 404);

    if (!id) {
      if (m === "GET") {
        await auth(req, "read");
        const search = url.searchParams.get("search");
        const cursor = url.searchParams.get("cursor");
        const limit = url.searchParams.get("limit");
        return json(await o.storage.list({ ...(search ? { search } : {}), ...(cursor ? { cursor } : {}), ...(limit ? { limit: Number(limit) } : {}) }));
      }
      if (m === "POST") {
        await auth(req, "write");
        const input = parseOrThrow(NewPageSchema, await body(req), "page");
        const page = await o.storage.create(input as never);
        return json(page, 201, { location: `${base}/pages/${encodeURIComponent(page.id)}`, ...etag(page.revision) });
      }
      return json({ error: "Method not allowed" }, 405, { allow: "GET, POST" });
    }

    if (!sub) {
      if (m === "GET") {
        await auth(req, "read", id);
        const page = await o.storage.get(id);
        if (!page) throw new NotFoundError(`Page "${id}" not found`);
        return json(migrate(page), 200, etag(page.revision));
      }
      if (m === "DELETE") {
        if (!o.storage.delete) return json({ error: "Method not allowed" }, 405, { allow: "GET" });
        await auth(req, "delete", id);
        await o.storage.delete(id);
        return new Response(null, { status: 204 });
      }
      return json({ error: "Method not allowed" }, 405, { allow: o.storage.delete ? "GET, DELETE" : "GET" });
    }

    if (sub === "draft") {
      if (m !== "PUT") return json({ error: "Method not allowed" }, 405, { allow: "PUT" });
      const by = await auth(req, "write", id);
      const input = parseOrThrow(DraftInputSchema, await body(req), "draft");
      const rev = revisionOf(req, input.revision);
      await checkData(input.data);
      const patch: DraftPatch = { data: input.data as never, ...(input.meta ? { meta: input.meta as never } : {}), ...(input.components ? { components: input.components } : {}), ...(by ? { by } : {}) };
      await o.hooks?.beforeSave?.({ id, patch, req });
      const page = await o.storage.saveDraft(id, patch, rev);
      return json({ revision: page.revision, updatedAt: page.updatedAt }, 200, etag(page.revision));
    }

    if (sub === "preview") {
      if (!previewOn || !o.storage.createPreview) return previewMiss();
      if (m !== "POST") return json({ error: "Method not allowed" }, 405, { allow: "POST" });
      await auth(req, "preview", id);
      const raw = await body(req, true);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ValidationError("Expected { ttlMs? }");
      const ttlRaw = (raw as { ttlMs?: unknown }).ttlMs;
      if (ttlRaw !== undefined && (typeof ttlRaw !== "number" || !isPreviewTtl(ttlRaw))) {
        throw new ValidationError(`ttlMs must be an integer from 1 to ${MAX_PREVIEW_TTL_MS}`);
      }
      const grant = await o.storage.createPreview(id, { ttlMs: typeof ttlRaw === "number" ? ttlRaw : previewTtl });
      return json(grant, 201);
    }

    if (sub === "revisions") {
      if (m !== "GET") return json({ error: "Method not allowed" }, 405, { allow: "GET" });
      if (!o.storage.history || !o.storage.getRevision) return json({ error: "History not supported" }, 404);
      await auth(req, "read", id);
      if (rev === undefined) {
        const cursor = url.searchParams.get("cursor");
        const limit = url.searchParams.get("limit");
        return json(await o.storage.history(id, { ...(cursor ? { cursor } : {}), ...(limit ? { limit: Number(limit) } : {}) }));
      }
      const n = Number(rev);
      if (!Number.isInteger(n)) throw new ValidationError("Revision must be a number");
      const snap = await o.storage.getRevision(id, n);
      if (!o.kit) return json(snap);
      const m2 = migrate({ id, schemaVersion: 1, puck: "", components: snap.components, meta: snap.meta, draft: snap.data, revision: snap.revision, updatedAt: snap.at });
      return json({ ...snap, data: m2.draft, components: m2.components });
    }

    if (sub === "publish") {
      if (m !== "POST") return json({ error: "Method not allowed" }, 405, { allow: "POST" });
      const by = await auth(req, "publish", id);
      const input = parseOrThrow(PublishInputSchema, await body(req), "publish request");
      let rev = revisionOf(req, input.revision);
      // Publishing may carry the latest draft (Transport.publish({ data, meta })): save it first, same revision check.
      if (input.data) {
        await checkData(input.data);
        const patch: DraftPatch = { data: input.data as never, ...(input.meta ? { meta: input.meta as never } : {}), ...(input.components ? { components: input.components } : {}), ...(by ? { by } : {}) };
        await o.hooks?.beforeSave?.({ id, patch, req });
        rev = (await o.storage.saveDraft(id, patch, rev)).revision;
      }
      if (o.hooks?.beforePublish) {
        const current = await o.storage.get(id);
        if (!current) throw new NotFoundError(`Page "${id}" not found`);
        await o.hooks.beforePublish(current, { req });
      }
      const page = await o.storage.publish(id, rev, by);
      await o.hooks?.afterPublish?.(page, { req });
      return json({ revision: page.revision, publishedAt: page.published?.at ?? page.updatedAt }, 200, etag(page.revision));
    }
    return json({ error: "Not found" }, 404);
  };

  return async (req) => {
    try {
      return await route(req);
    } catch (e) {
      if (e instanceof ValidationError) return json({ error: e.message, issues: e.issues }, 400);
      if (PersistenceError.is(e)) return json({ error: e.message }, e.status);
      (o.onError ?? ((err) => console.error("pagekit: request failed", err)))(e, req);
      return json({ error: "Internal error" }, 500);
    }
  };
}

function toPreviewDocument(page: PageEnvelope, expiresAt: string): PreviewDocument {
  return {
    id: page.id,
    schemaVersion: page.schemaVersion,
    puck: page.puck,
    components: page.components,
    meta: page.meta,
    draft: page.draft,
    revision: page.revision,
    updatedAt: page.updatedAt,
    expiresAt,
  };
}

function revisionOf(req: Request, bodyRev: number): number {
  const h = ifMatch(req);
  if (h !== undefined && h !== bodyRev) throw new ValidationError(`If-Match (${h}) and body revision (${bodyRev}) disagree`);
  return bodyRev;
}

export interface FetchTransportOptions {
  baseUrl: string;
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
  /** `false` omits `uploadAsset` (server without `POST /assets`), which hides upload UIs. */
  assets?: boolean;
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  /** `false` omits `history`/`getRevision` (server without revision routes), which hides the History panel. */
  history?: boolean;
  /** `false` omits `getTheme`/`saveTheme` (server without `/theme`): the Theme tab then only edits/exports locally. */
  theme?: boolean;
  /** Passed to fetch (e.g. "include" for cookie auth across origins). */
  credentials?: RequestCredentials;
  /** `true` (or options) adds `media`: an `httpMedia` client for the server's `/media` routes. Default off. */
  media?: boolean | Omit<HttpMediaOptions, "baseUrl" | "fetch" | "headers" | "credentials">;
  /** `false` omits `createPreview` / `revokePreview` (server without preview routes). Default on. */
  preview?: boolean;
}

/** Client for the reference REST protocol. Maps HTTP errors back to the pagekit error classes. */
export function fetchTransport(opts: FetchTransportOptions): Transport {
  const f = opts.fetch ?? ((i: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(i, init));
  const base = opts.baseUrl.replace(/\/$/, "");
  const call = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
    const extra = typeof opts.headers === "function" ? await opts.headers() : opts.headers;
    const res = await f(`${base}${path}`, {
      ...init,
      ...(opts.credentials ? { credentials: opts.credentials } : {}),
      // FormData sets its own multipart boundary header.
      headers: { accept: "application/json", ...(isForm || !init.body ? {} : { "content-type": "application/json" }), ...extra, ...(init.headers as Record<string, string> | undefined) },
    });
    if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
    return (await res.json()) as T;
  };
  const enc = encodeURIComponent;
  return {
    load: (id) => call(`/pages/${enc(id)}`),
    saveDraft: (id, input) => call(`/pages/${enc(id)}/draft`, { method: "PUT", body: JSON.stringify(input), headers: { "if-match": `"${input.revision}"` } }),
    publish: (id, input) => call(`/pages/${enc(id)}/publish`, { method: "POST", body: JSON.stringify(input), headers: { "if-match": `"${input.revision}"` } }),
    listPages: async (q) => (await call<{ items: Array<{ id: string; title: string; slug: string }> }>(`/pages${q?.search ? `?search=${enc(q.search)}` : ""}`)).items.map(({ id, title, slug }) => ({ id, title, slug })),
    create: (input) => call(`/pages`, { method: "POST", body: JSON.stringify(input) }),
    ...(opts.history === false ? {} : {
      history: (id: string, q?: { cursor?: string; limit?: number }) => {
        const qs = new URLSearchParams({ ...(q?.cursor ? { cursor: q.cursor } : {}), ...(q?.limit ? { limit: String(q.limit) } : {}) }).toString();
        return call<{ items: RevisionInfo[]; cursor?: string }>(`/pages/${enc(id)}/revisions${qs ? `?${qs}` : ""}`);
      },
      getRevision: (id: string, rev: number) => call<RevisionSnapshot>(`/pages/${enc(id)}/revisions/${rev}`),
    }),
    ...(opts.theme === false ? {} : {
      getTheme: async () => {
        try { return await call<SiteTheme>(`/theme`); } catch (e) { if (NotFoundError.is(e)) return null; throw e; }
      },
      saveTheme: (theme: Theme, revision: number) => call<SiteTheme>(`/theme`, { method: "PUT", body: JSON.stringify({ theme, revision }), headers: { "if-match": `"${revision}"` } }),
    }),
    ...(opts.media ? { media: httpMedia({ ...(typeof opts.media === "object" ? opts.media : {}), baseUrl: base, fetch: f, ...(opts.headers ? { headers: opts.headers } : {}), ...(opts.credentials ? { credentials: opts.credentials } : {}) }) } : {}),
    ...(opts.preview === false ? {} : {
      createPreview: (pageId: string, q?: { ttlMs?: number }) =>
        call<PreviewGrant>(`/pages/${enc(pageId)}/preview`, { method: "POST", body: JSON.stringify(q?.ttlMs !== undefined ? { ttlMs: q.ttlMs } : {}) }),
      revokePreview: async (token: string) => {
        if (!isPreviewToken(token)) return;
        const extra = typeof opts.headers === "function" ? await opts.headers() : opts.headers;
        const res = await f(`${base}/preview/${enc(token)}`, {
          method: "DELETE",
          ...(opts.credentials ? { credentials: opts.credentials } : {}),
          headers: { accept: "application/json", ...extra },
        });
        if (res.status === 204 || res.status === 404) return;
        if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
      },
    }),
    ...(opts.assets === false ? {} : { uploadAsset: (file: File) => {
      const body = new FormData();
      body.append("file", file, file.name);
      return call<AssetResult>(`/assets`, { method: "POST", body });
    } }),
  };
}

export interface PublishedPage { id: string; data: PageEnvelope["draft"]; meta: PageEnvelope["meta"]; publishedAt: string; revision: number }

/** Public read of a published page by slug (`GET {base}/published/:slug`). Resolves null when not published. */
export async function fetchPublished(opts: { baseUrl: string; slug: string; fetch?: FetchTransportOptions["fetch"]; headers?: Record<string, string> }): Promise<PublishedPage | null> {
  const f = opts.fetch ?? ((i: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(i, init));
  const slug = opts.slug.replace(/^\/+|\/+$/g, "").split("/").map(encodeURIComponent).join("/");
  const res = await f(`${opts.baseUrl.replace(/\/$/, "")}/published/${slug}`, { headers: { accept: "application/json", ...opts.headers } });
  if (res.status === 404) return null;
  if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
  return (await res.json()) as PublishedPage;
}

export interface FetchSchemaOptions {
  baseUrl: string;
  fetch?: FetchTransportOptions["fetch"];
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
}

/**
 * Load the content model (`GET {base}/schema`): component fields, defaults, versions and field value schemas.
 * Copying the document is fine — pages store type + version, and each host validates and migrates on read.
 */
export async function fetchSchema(opts: FetchSchemaOptions): Promise<SchemaDocument> {
  const f = opts.fetch ?? ((i: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(i, init));
  const res = await f(`${opts.baseUrl.replace(/\/$/, "")}/schema`, {
    ...(opts.credentials ? { credentials: opts.credentials } : {}),
    headers: { accept: "application/json", ...opts.headers },
  });
  if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
  try {
    return parseSchemaDocument(await res.json());
  } catch (e) {
    throw new ValidationError((e as Error).message);
  }
}

export interface PreviewClientOptions {
  baseUrl: string;
  fetch?: FetchTransportOptions["fetch"];
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
  credentials?: RequestCredentials;
}

async function previewRequest(opts: PreviewClientOptions, path: string, init: RequestInit = {}): Promise<Response> {
  const f = opts.fetch ?? ((i: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(i, init));
  const extra = typeof opts.headers === "function" ? await opts.headers() : opts.headers;
  return f(`${opts.baseUrl.replace(/\/$/, "")}${path}`, {
    ...init,
    ...(opts.credentials ? { credentials: opts.credentials } : {}),
    headers: {
      accept: "application/json",
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...extra,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

/** Mint a draft preview token (`POST {base}/pages/:id/preview`). Requires the `preview` permission. */
export async function createPreview(opts: PreviewClientOptions & { pageId: string; ttlMs?: number }): Promise<PreviewGrant> {
  const res = await previewRequest(opts, `/pages/${encodeURIComponent(opts.pageId)}/preview`, {
    method: "POST",
    body: JSON.stringify(opts.ttlMs !== undefined ? { ttlMs: opts.ttlMs } : {}),
  });
  if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
  return (await res.json()) as PreviewGrant;
}

/**
 * Read the current draft by token (`GET {base}/preview/:token`).
 * Returns null for a missing, expired, revoked or malformed token. Does not throw for those cases.
 */
export async function fetchPreview(opts: PreviewClientOptions & { token: string }): Promise<PreviewDocument | null> {
  if (!isPreviewToken(opts.token)) return null;
  const res = await previewRequest(opts, `/preview/${encodeURIComponent(opts.token)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
  return (await res.json()) as PreviewDocument;
}

/** Revoke a preview token (`DELETE {base}/preview/:token`). Unknown tokens succeed. */
export async function revokePreview(opts: PreviewClientOptions & { token: string }): Promise<void> {
  if (!isPreviewToken(opts.token)) return;
  const res = await previewRequest(opts, `/preview/${encodeURIComponent(opts.token)}`, { method: "DELETE" });
  if (res.status === 204 || res.status === 404) return;
  if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
}

/** Public read of the site theme (`GET {base}/theme`) for rendering. Resolves null when none is saved. */
export async function fetchSiteTheme(opts: { baseUrl: string; fetch?: FetchTransportOptions["fetch"]; headers?: Record<string, string> }): Promise<Theme | null> {
  const f = opts.fetch ?? ((i: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(i, init));
  const res = await f(`${opts.baseUrl.replace(/\/$/, "")}/theme`, { headers: { accept: "application/json", ...opts.headers } });
  if (res.status === 404) return null;
  if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
  return ((await res.json()) as SiteTheme).theme;
}
