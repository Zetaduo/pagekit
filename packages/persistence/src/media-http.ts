import { errorFromStatus, PersistenceError, ValidationError } from "./errors";
import { isPublicHttpUrl, type MediaAdapter, type MediaItem, type MediaPage, type MediaPatch, type MediaQuery, type MediaUploadOptions } from "./media";

/*
 * Reference HTTP protocol for media (#21), relative to `baseUrl`:
 *   GET    /media?cursor&limit&search&type&folder     -> MediaPage
 *   POST   /media            multipart "file" (+ "folder") -> MediaItem (201)
 *   POST   /media/url        { url, alt?, name? }     -> MediaItem (201)
 *   POST   /media/presign    { name, type, size, folder? } -> { uploadUrl, method?, headers?, token }
 *   POST   /media/complete   { token }                -> MediaItem (201)   (after the client PUTs to uploadUrl)
 *   GET    /media/:id        -> MediaItem
 *   PATCH  /media/:id        MediaPatch -> MediaItem
 *   DELETE /media/:id        -> 204
 * `createRequestHandler({ media })` serves it; any other server can implement the same routes.
 */

export interface PresignedUpload {
  /** Where the browser PUTs the file (S3/R2 presigned URL). */
  uploadUrl: string;
  method?: "PUT" | "POST";
  headers?: Record<string, string>;
  /** Opaque value the server uses in `/media/complete` to register the uploaded object. */
  token: string;
}

export interface HttpMediaOptions {
  baseUrl: string;
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  credentials?: RequestCredentials;
  /** Upload straight to object storage through `/media/presign` + `/media/complete` (large files skip the app server). */
  presigned?: boolean;
  /** Which optional routes the server has. Default: all. */
  features?: { upload?: boolean; url?: boolean; update?: boolean; remove?: boolean };
  capabilities?: MediaAdapter["capabilities"];
}

type Sender = (url: string, init: { method: string; headers: Record<string, string>; body: Blob | FormData; credentials?: RequestCredentials }, opts: MediaUploadOptions) => Promise<{ status: number; json: () => Promise<unknown> }>;

const abortError = () => new DOMException("Upload aborted", "AbortError");

/** XHR when available (real upload progress), fetch otherwise. */
const send = (f: NonNullable<HttpMediaOptions["fetch"]>): Sender => async (url, init, opts) => {
  if (opts.signal?.aborted) throw abortError();
  if (typeof XMLHttpRequest !== "undefined" && opts.onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open(init.method, url);
      if (init.credentials === "include") x.withCredentials = true;
      for (const [k, v] of Object.entries(init.headers)) x.setRequestHeader(k, v);
      x.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(Math.min(0.99, e.loaded / e.total));
      x.onload = () => resolve({ status: x.status, json: async () => (x.responseText ? JSON.parse(x.responseText) : undefined) });
      x.onerror = () => reject(new PersistenceError("Network error during upload", 0));
      x.onabort = () => reject(abortError());
      opts.signal?.addEventListener("abort", () => x.abort(), { once: true });
      x.send(init.body);
    });
  }
  const res = await f(url, { ...init, ...(opts.signal ? { signal: opts.signal } : {}) });
  return { status: res.status, json: () => res.json().catch(() => undefined) };
};

/** Client for the reference media protocol, or any server that implements it (custom upload endpoint). */
export function httpMedia(o: HttpMediaOptions): MediaAdapter {
  const f = o.fetch ?? ((i: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(i, init));
  const base = o.baseUrl.replace(/\/$/, "");
  const ft = { upload: true, url: true, update: true, remove: true, ...o.features };
  const hdrs = async () => (typeof o.headers === "function" ? await o.headers() : o.headers) ?? {};
  const call = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const res = await f(`${base}${path}`, {
      ...init,
      ...(o.credentials ? { credentials: o.credentials } : {}),
      headers: { accept: "application/json", ...(init.body && typeof init.body === "string" ? { "content-type": "application/json" } : {}), ...(await hdrs()) },
    });
    if (!res.ok) throw errorFromStatus(res.status, await res.json().catch(() => undefined));
    return (res.status === 204 ? undefined : await res.json()) as T;
  };
  const up = send(f);
  const checked = async <T>(r: { status: number; json: () => Promise<unknown> }): Promise<T> => {
    const body = await r.json();
    if (r.status < 200 || r.status >= 300) throw errorFromStatus(r.status, body as never);
    return body as T;
  };
  const enc = encodeURIComponent;

  const adapter: MediaAdapter = {
    ...(o.capabilities ? { capabilities: o.capabilities } : {}),
    list: (q: MediaQuery = {}) => {
      const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
      return call<MediaPage>(`/media${qs ? `?${qs}` : ""}`);
    },
    get: (id) => call<MediaItem>(`/media/${enc(id)}`),
  };
  if (ft.upload) {
    adapter.upload = async (file, opts = {}) => {
      const headers = { accept: "application/json", ...(await hdrs()) };
      let item: MediaItem;
      if (o.presigned) {
        const p = await call<PresignedUpload>(`/media/presign`, { method: "POST", body: JSON.stringify({ name: file.name, type: file.type, size: file.size, ...(opts.folder ? { folder: opts.folder } : {}) }) });
        const r = await up(p.uploadUrl, { method: p.method ?? "PUT", headers: { ...p.headers, ...(file.type ? { "content-type": file.type } : {}) }, body: file }, opts);
        if (r.status < 200 || r.status >= 300) throw new PersistenceError(`Upload to storage failed (${r.status})`, r.status || 502);
        item = await call<MediaItem>(`/media/complete`, { method: "POST", body: JSON.stringify({ token: p.token }) });
      } else {
        const body = new FormData();
        body.append("file", file, file.name);
        if (opts.folder) body.append("folder", opts.folder);
        item = await checked<MediaItem>(await up(`${base}/media`, { method: "POST", headers, body, ...(o.credentials ? { credentials: o.credentials } : {}) }, opts));
      }
      opts.onProgress?.(1);
      return item;
    };
  }
  if (ft.url) adapter.addFromUrl = (url, meta = {}) => call<MediaItem>(`/media/url`, { method: "POST", body: JSON.stringify({ url, ...meta }) });
  if (ft.update) adapter.update = (id, patch: MediaPatch) => call<MediaItem>(`/media/${enc(id)}`, { method: "PATCH", body: JSON.stringify(patch) });
  if (ft.remove) adapter.remove = (id) => call<void>(`/media/${enc(id)}`, { method: "DELETE" });
  return adapter;
}

export interface MediaRouteOptions {
  media: MediaAdapter;
  /** Presigned uploads (S3/R2): issue an upload URL, then register the object. Both or neither. */
  presign?(input: { name: string; type: string; size: number; folder?: string }, req: Request): Promise<PresignedUpload>;
  complete?(token: string, req: Request): Promise<MediaItem>;
  /**
   * Gate for `POST /media/url`. Default: `isPublicHttpUrl` (rejects localhost/private IPs). The reference
   * adapters only store the URL; if your adapter FETCHES it, also check the resolved IP.
   */
  allowUrl?(url: string): boolean | Promise<boolean>;
}

type Json = (body: unknown, status?: number, headers?: Record<string, string>) => Response;

/** Media routes for `createRequestHandler` (parts are the path segments after `media`). */
export async function routeMedia(
  req: Request, rest: string[], o: MediaRouteOptions, json: Json, auth: (action: "media" | "upload") => Promise<unknown>, body: () => Promise<unknown>,
): Promise<Response> {
  const m = req.method.toUpperCase();
  const media = o.media;
  const no = () => json({ error: "Not found" }, 404);
  if (rest.length === 0) {
    if (m === "GET") {
      await auth("media");
      const sp = new URL(req.url).searchParams;
      const q: MediaQuery = {};
      for (const k of ["cursor", "search", "folder"] as const) { const v = sp.get(k); if (v !== null) q[k] = v; }
      const type = sp.get("type");
      if (type) { if (!["image", "video", "file"].includes(type)) throw new ValidationError("type must be image, video or file"); q.type = type as MediaQuery["type"]; }
      const limit = sp.get("limit");
      if (limit) q.limit = Number.parseInt(limit, 10) || undefined;
      return json(await media.list(q));
    }
    if (m === "POST") {
      if (!media.upload) return json({ error: "Uploads not supported" }, 405, { allow: "GET" });
      await auth("upload");
      const form = await req.formData();
      const file = form.get("file");
      if (!file || typeof file === "string") throw new ValidationError('Expected multipart field "file"');
      const folder = form.get("folder");
      return json(await media.upload(file as File, typeof folder === "string" && folder ? { folder } : {}), 201);
    }
    return json({ error: "Method not allowed" }, 405, { allow: "GET, POST" });
  }
  const [head] = rest;
  if (rest.length === 1 && m === "POST" && head === "url") {
    if (!media.addFromUrl) return no();
    await auth("upload");
    const b = (await body()) as { url?: unknown; alt?: unknown; name?: unknown };
    if (typeof b?.url !== "string") throw new ValidationError("Expected { url }");
    if (!(await (o.allowUrl ?? isPublicHttpUrl)(b.url))) throw new ValidationError("That URL isn't allowed");
    return json(await media.addFromUrl(b.url, { ...(typeof b.alt === "string" ? { alt: b.alt } : {}), ...(typeof b.name === "string" ? { name: b.name } : {}) }), 201);
  }
  if (rest.length === 1 && m === "POST" && head === "presign") {
    if (!o.presign || !o.complete) return no();
    await auth("upload");
    const b = (await body()) as { name?: unknown; type?: unknown; size?: unknown; folder?: unknown };
    if (typeof b?.name !== "string" || typeof b.type !== "string" || typeof b.size !== "number") throw new ValidationError("Expected { name, type, size }");
    const caps = media.capabilities;
    if (caps?.maxBytes && b.size > caps.maxBytes) throw new PersistenceError(`File is larger than ${Math.round(caps.maxBytes / 1024)} KB`, 413);
    if (caps?.accept && !caps.accept.some((a) => (b.type as string).startsWith(a))) throw new PersistenceError(`Unsupported file type "${b.type}"`, 415);
    return json(await o.presign({ name: b.name, type: b.type, size: b.size, ...(typeof b.folder === "string" ? { folder: b.folder } : {}) }, req));
  }
  if (rest.length === 1 && m === "POST" && head === "complete") {
    if (!o.complete) return no();
    await auth("upload");
    const b = (await body()) as { token?: unknown };
    if (typeof b?.token !== "string") throw new ValidationError("Expected { token }");
    return json(await o.complete(b.token, req), 201);
  }
  if (rest.length === 1) {
    const id = head!;
    if (m === "GET") {
      await auth("media");
      if (media.get) return json(await media.get(id));
      return no();
    }
    if (m === "PATCH") {
      if (!media.update) return no();
      await auth("media");
      const b = (await body()) as MediaPatch;
      if (!b || typeof b !== "object") throw new ValidationError("Expected a JSON object");
      return json(await media.update(id, b));
    }
    if (m === "DELETE") {
      if (!media.remove) return no();
      await auth("media");
      await media.remove(id);
      return new Response(null, { status: 204 });
    }
    return json({ error: "Method not allowed" }, 405, { allow: "GET, PATCH, DELETE" });
  }
  return no();
}
