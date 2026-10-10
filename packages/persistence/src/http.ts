import type { PageEnvelope } from "@pagekit/core";
import type { AssetResult, AssetStore, Storage, Transport } from "./contracts";
import { ConflictError, NotFoundError, PersistenceError, UnauthorizedError } from "./errors";

type Action = "read" | "write" | "publish" | "upload";

export interface RequestHandlerOptions {
  storage: Storage;
  authorize?: (req: Request, action: Action, id?: string) => Promise<boolean | { userId: string }>;
  allowAnonymous?: boolean;
  basePath?: string;
  /** Enables `POST /assets` (multipart, field "file"). */
  assets?: AssetStore;
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Framework-neutral handler for the reference REST protocol (roadmap §11.4). Web-standard Request/Response only. */
export function createRequestHandler(o: RequestHandlerOptions): (req: Request) => Promise<Response> {
  if (!o.authorize && !o.allowAnonymous) {
    throw new Error("pagekit: createRequestHandler requires `authorize` unless `allowAnonymous: true` is set");
  }
  const base = (o.basePath ?? "").replace(/\/$/, "");
  return async (req) => {
    const url = new URL(req.url);
    if (!url.pathname.startsWith(base)) return json({ error: "Not found" }, 404);
    const parts = url.pathname.slice(base.length).split("/").filter(Boolean);
    if (parts[0] === "assets" && !parts[1]) {
      if (!o.assets) return json({ error: "Not found" }, 404);
      if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
      try {
        if (o.authorize && !(await o.authorize(req, "upload"))) throw new UnauthorizedError();
        const file = (await req.formData()).get("file");
        if (!file || typeof file === "string") return json({ error: 'Expected multipart field "file"' }, 400);
        return json(await o.assets.upload(file as File), 201);
      } catch (e) {
        if (e instanceof PersistenceError) return json({ error: e.message }, e.status);
        throw e;
      }
    }
    if (parts[0] !== "pages") return json({ error: "Not found" }, 404);
    const id = parts[1];
    const action: Action = req.method === "GET" ? "read" : parts[2] === "publish" ? "publish" : "write";
    try {
      if (o.authorize) {
        const ok = await o.authorize(req, action, id);
        if (!ok) throw new UnauthorizedError();
      }
      if (!id && req.method === "GET") {
        const search = url.searchParams.get("search");
        const cursor = url.searchParams.get("cursor");
        return json(await o.storage.list({ ...(search ? { search } : {}), ...(cursor ? { cursor } : {}) }));
      }
      if (!id && req.method === "POST") return json(await o.storage.create(await req.json()), 201);
      if (id && req.method === "GET" && !parts[2]) {
        const page = await o.storage.get(id);
        if (!page) throw new NotFoundError();
        return json(page);
      }
      if (id && req.method === "PUT" && parts[2] === "draft") {
        const body = (await req.json()) as { data: PageEnvelope["draft"]; meta?: PageEnvelope["meta"]; revision: number };
        const page = await o.storage.saveDraft(id, body.meta ? { data: body.data, meta: body.meta } : { data: body.data }, body.revision);
        return json({ revision: page.revision, updatedAt: page.updatedAt });
      }
      if (id && req.method === "POST" && parts[2] === "publish") {
        // Publishing may carry the latest draft (Transport.publish({ data, meta })): save it first, same revision check.
        const body = (await req.json()) as { revision: number; data?: PageEnvelope["draft"]; meta?: PageEnvelope["meta"] };
        let rev = body.revision;
        if (body.data) rev = (await o.storage.saveDraft(id, body.meta ? { data: body.data, meta: body.meta } : { data: body.data }, rev)).revision;
        const page = await o.storage.publish(id, rev);
        return json({ revision: page.revision, publishedAt: page.published?.at ?? page.updatedAt });
      }
      if (id && req.method === "DELETE" && o.storage.delete) {
        await o.storage.delete(id);
        return new Response(null, { status: 204 });
      }
      return json({ error: "Method not allowed" }, 405);
    } catch (e) {
      if (e instanceof PersistenceError) return json({ error: e.message }, e.status);
      throw e;
    }
  };
}

/** Client for the reference REST protocol. */
/** `assets: false` omits `uploadAsset` (server without `POST /assets`), which hides upload UIs. */
export function fetchTransport(opts: { baseUrl: string; headers?: Record<string, string>; assets?: boolean; fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> }): Transport {
  const f = opts.fetch ?? globalThis.fetch;
  const base = opts.baseUrl.replace(/\/$/, "");
  const call = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
    const res = await f(`${base}${path}`, {
      ...init,
      // FormData sets its own multipart boundary header.
      headers: { ...(isForm ? {} : { "content-type": "application/json" }), ...opts.headers, ...(init.headers as Record<string, string> | undefined) },
    });
    if (res.status === 409 || res.status === 412) throw new ConflictError();
    if (res.status === 404) throw new NotFoundError();
    if (res.status === 401 || res.status === 403) throw new UnauthorizedError();
    if (!res.ok) {
      const msg = await res.json().then((b: { error?: string }) => b.error, () => undefined);
      throw new PersistenceError(msg ?? `Request failed: ${res.status}`, res.status);
    }
    return (await res.json()) as T;
  };
  return {
    load: (id) => call(`/pages/${encodeURIComponent(id)}`),
    saveDraft: (id, input) => call(`/pages/${encodeURIComponent(id)}/draft`, { method: "PUT", body: JSON.stringify(input), headers: { "if-match": String(input.revision) } }),
    publish: (id, input) => call(`/pages/${encodeURIComponent(id)}/publish`, { method: "POST", body: JSON.stringify(input), headers: { "if-match": String(input.revision) } }),
    listPages: async (q) => (await call<{ items: Array<{ id: string; title: string; slug: string }> }>(`/pages${q?.search ? `?search=${encodeURIComponent(q.search)}` : ""}`)).items,
    create: (input) => call(`/pages`, { method: "POST", body: JSON.stringify(input) }),
    ...(opts.assets === false ? {} : { uploadAsset: (file: File) => {
      const body = new FormData();
      body.append("file", file, file.name);
      return call<AssetResult>(`/assets`, { method: "POST", body });
    } }),
  };
}
