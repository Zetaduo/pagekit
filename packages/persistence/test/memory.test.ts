import { describe, expect, it, vi } from "vitest";
import {
  ConflictError, createRequestHandler, errorFromStatus, fetchPublished, fetchTransport, ForbiddenError, inlineAssetStore, localStorageTransport,
  memoryStorage, NotFoundError, PageEnvelopeSchema, transportFromStorage, UnauthorizedError, ValidationError, type Storage,
} from "../src";
import { runStorageContract, runTransportContract } from "../src/testing";

runStorageContract("memoryStorage", () => memoryStorage());

const viaHttp = (storage: Storage, extra: Partial<Parameters<typeof createRequestHandler>[0]> = {}) => {
  const handler = createRequestHandler({ storage, allowAnonymous: true, basePath: "/api", assets: inlineAssetStore(), ...extra });
  const fetch = (input: RequestInfo | URL, init?: RequestInit) => handler(new Request(input, init));
  return { handler, fetch, transport: fetchTransport({ baseUrl: "http://x/api", fetch }) };
};

runTransportContract("transportFromStorage(memoryStorage)", async () => {
  const storage = memoryStorage();
  const p = await storage.create({ title: "T", slug: "t" });
  return { transport: transportFromStorage(storage, { assets: inlineAssetStore() }), pageId: p.id, published: async () => (await storage.get(p.id))?.published?.data };
});
runTransportContract("fetchTransport ↔ createRequestHandler(memoryStorage)", async () => {
  const storage = memoryStorage();
  const p = await storage.create({ title: "T", slug: "t" });
  const { transport, fetch } = viaHttp(storage);
  return { transport, pageId: p.id, published: async () => (await fetchPublished({ baseUrl: "http://x/api", slug: "t", fetch }))?.data };
});
runTransportContract("localStorageTransport", async () => {
  const mem = new Map<string, string>();
  const transport = localStorageTransport({ key: "k", storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) } });
  const p = await transport.create!({ title: "T", slug: "t" });
  return { transport, pageId: p.id };
});

describe("errors", () => {
  it("is() works across copies (code/status duck typing) and errorFromStatus maps statuses", () => {
    const foreign = { name: "ConflictError", message: "x", code: "conflict", status: 409 };
    expect(ConflictError.is(foreign)).toBe(true);
    expect(NotFoundError.is(foreign)).toBe(false);
    expect(errorFromStatus(412)).toBeInstanceOf(ConflictError);
    expect(errorFromStatus(403)).toBeInstanceOf(ForbiddenError);
    expect(errorFromStatus(401)).toBeInstanceOf(UnauthorizedError);
    const v = errorFromStatus(400, { error: "bad", issues: [{ path: "a", message: "m" }] });
    expect(v).toBeInstanceOf(ValidationError);
    expect((v as ValidationError).issues).toHaveLength(1);
  });
});

describe("createRequestHandler", () => {
  const draft = { root: { props: {} }, content: [] };
  it("requires authorize unless allowAnonymous", () => {
    expect(() => createRequestHandler({ storage: memoryStorage() })).toThrow(/authorize/);
  });

  it("authorize: false → 401 on every action; { userId } is recorded as updatedBy / published.by; actions are passed through", async () => {
    const storage = memoryStorage();
    const p = await storage.create({ title: "A", slug: "a" });
    const seen: string[] = [];
    const handler = createRequestHandler({
      storage,
      authorize: (req, action, id) => {
        seen.push(`${action}:${id ?? ""}`);
        if (action === "view") return true;
        return req.headers.get("authorization") === "Bearer ok" ? { userId: "ada" } : false;
      },
    });
    const t = (auth: boolean) => fetchTransport({ baseUrl: "http://x", headers: auth ? { authorization: "Bearer ok" } : {}, fetch: (i, init) => handler(new Request(i, init)) });
    await expect(t(false).load(p.id)).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(t(false).saveDraft(p.id, { data: draft as never, revision: 1 })).rejects.toBeInstanceOf(UnauthorizedError);
    await t(true).saveDraft(p.id, { data: draft as never, revision: 1 });
    expect((await storage.get(p.id))?.updatedBy).toBe("ada");
    await t(true).publish(p.id, { revision: 2 });
    expect((await storage.get(p.id))?.published?.by).toBe("ada");
    expect(await fetchPublished({ baseUrl: "http://x", slug: "a", fetch: (i, init) => handler(new Request(i, init)) })).toMatchObject({ id: p.id, meta: { slug: "a" } });
    expect(seen).toEqual(expect.arrayContaining([`read:${p.id}`, `write:${p.id}`, `publish:${p.id}`, "view:a"]));
  });

  it("validates bodies (400 with issues), If-Match must agree with the body, malformed JSON → 400", async () => {
    const storage = memoryStorage();
    const p = await storage.create({ title: "A", slug: "a" });
    const { handler } = viaHttp(storage);
    const put = (body: string, headers: Record<string, string> = {}) => handler(new Request(`http://x/api/pages/${p.id}/draft`, { method: "PUT", body, headers }));
    const bad = await put(JSON.stringify({ data: { content: "nope" }, revision: 1 }));
    expect(bad.status).toBe(400);
    expect((await bad.json()).issues.length).toBeGreaterThan(0);
    expect((await put("{not json")).status).toBe(400);
    expect((await put(JSON.stringify({ data: draft, revision: 1 }), { "if-match": '"7"' })).status).toBe(400);
    const ok = await put(JSON.stringify({ data: draft, revision: 1 }), { "if-match": '"1"' });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("etag")).toBe('"2"');
    const create = await handler(new Request("http://x/api/pages", { method: "POST", body: JSON.stringify({ title: "B", slug: "Not A Slug" }) }));
    expect(create.status).toBe(400);
    const created = await handler(new Request("http://x/api/pages", { method: "POST", body: JSON.stringify({ title: "B", slug: "docs/intro" }) }));
    expect(created.status).toBe(201);
    expect(created.headers.get("location")).toMatch(/^\/api\/pages\//);
    const dup = await handler(new Request("http://x/api/pages", { method: "POST", body: JSON.stringify({ title: "C", slug: "docs/intro" }) }));
    expect(dup.status).toBe(409);
  });

  it("413 for oversized bodies, 405 with Allow, 404 outside basePath, 500 (no leak) on unexpected errors", async () => {
    const storage = memoryStorage();
    const p = await storage.create({ title: "A", slug: "a" });
    const { handler } = viaHttp(storage, { maxBodyBytes: 10 });
    expect((await handler(new Request(`http://x/api/pages/${p.id}/draft`, { method: "PUT", body: JSON.stringify({ data: draft, revision: 1 }) }))).status).toBe(413);
    const m = await handler(new Request(`http://x/api/pages/${p.id}/draft`, { method: "GET" }));
    expect(m.status).toBe(405);
    expect(m.headers.get("allow")).toBe("PUT");
    expect((await handler(new Request("http://x/other/pages"))).status).toBe(404);
    expect((await handler(new Request("http://x/apix/pages"))).status).toBe(404);
    const onError = vi.fn();
    const broken = createRequestHandler({ storage: { ...storage, get: async () => { throw new Error("db down: secret"); } }, allowAnonymous: true, onError });
    const r = await broken(new Request(`http://x/pages/${p.id}`));
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toContain("secret");
    expect(onError).toHaveBeenCalledOnce();
  });

  it("hooks: beforeSave/beforePublish can reject; afterPublish sees the published page", async () => {
    const storage = memoryStorage();
    const p = await storage.create({ title: "A", slug: "a" });
    const after = vi.fn();
    const { transport } = viaHttp(storage, {
      hooks: {
        beforeSave: ({ patch }) => { if (JSON.stringify(patch.data).includes("forbidden")) throw new ValidationError("no forbidden words"); },
        beforePublish: (page) => { if (!page.meta.seo) throw new ValidationError("SEO description required"); },
        afterPublish: after,
      },
    });
    await expect(transport.saveDraft(p.id, { data: { root: { props: { t: "forbidden" } }, content: [] } as never, revision: 1 })).rejects.toThrow(/forbidden/);
    await expect(transport.publish(p.id, { revision: 1 })).rejects.toThrow(/SEO/);
    await transport.saveDraft(p.id, { data: draft as never, meta: { seo: { description: "d" } }, revision: 1 });
    await transport.publish(p.id, { revision: 2 });
    expect(after).toHaveBeenCalledWith(expect.objectContaining({ published: expect.objectContaining({ revision: 3 }) }), expect.anything());
  });

  it("GET /published/:slug supports nested slugs and 404s unpublished pages; envelopes match PageEnvelopeSchema", async () => {
    const storage = memoryStorage();
    const p = await storage.create({ title: "Intro", slug: "docs/intro" });
    const { fetch, transport } = viaHttp(storage);
    expect(await fetchPublished({ baseUrl: "http://x/api", slug: "/docs/intro/", fetch })).toBeNull();
    await transport.publish(p.id, { revision: 1 });
    expect((await fetchPublished({ baseUrl: "http://x/api", slug: "docs/intro", fetch }))?.revision).toBe(2);
    expect(PageEnvelopeSchema.safeParse(await transport.load(p.id)).success).toBe(true);
    const del = await fetch(`http://x/api/pages/${p.id}`, { method: "DELETE" });
    expect(del.status).toBe(204);
    await expect(transport.load(p.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("HTTP /theme", () => {
  it("404 before a save; PUT validates with the theme schema and If-Match; GET is public (view)", async () => {
    const { createRequestHandler, fetchSiteTheme, fetchTransport, memoryStorage } = await import("../src");
    const { DEFAULT_THEME } = await import("@pagekitjs/core");
    const actions: string[] = [];
    const handler = createRequestHandler({ storage: memoryStorage(), authorize: (_r, a) => (actions.push(a), true) });
    const f = (i: RequestInfo | URL, init?: RequestInit) => handler(new Request(new URL(String(i), "http://x"), init));
    expect(await fetchSiteTheme({ baseUrl: "http://x", fetch: f })).toBeNull();
    const bad = await f("http://x/theme", { method: "PUT", body: JSON.stringify({ theme: { ...DEFAULT_THEME, schemaVersion: 2 }, revision: 0 }) });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toContain("schemaVersion");
    const t = fetchTransport({ baseUrl: "http://x", fetch: f });
    const saved = await t.saveTheme!(DEFAULT_THEME, 0);
    expect(saved.revision).toBe(1);
    expect(await fetchSiteTheme({ baseUrl: "http://x", fetch: f })).toEqual(DEFAULT_THEME);
    expect(actions).toContain("theme");
    expect(actions).toContain("view");
  });
});
