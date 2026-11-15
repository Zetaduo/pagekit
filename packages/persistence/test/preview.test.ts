import { describe, expect, it, vi } from "vitest";
import type { Data } from "@pagekitjs/core";
import {
  createPreview,
  createRequestHandler,
  fetchPreview,
  fetchPublished,
  fetchTransport,
  memoryStorage,
  NotFoundError,
  revokePreview,
  UnauthorizedError,
  ValidationError,
} from "../src";

const SECRET = "draft-secret-xyz";
const draft = (text: string): Data => ({ root: { props: { title: text } }, content: [{ type: "Heading", props: { id: "h", text } }] }) as Data;
const MISS = JSON.stringify({ error: "Not found" });

describe("draft preview tokens", () => {
  it("mints, reads the current draft, and treats expired, invalid and missing tokens the same", async () => {
    let now = Date.parse("2026-06-01T00:00:00.000Z");
    const storage = memoryStorage([], { now: () => now });
    const seen: string[] = [];
    const handler = createRequestHandler({
      storage,
      authorize: (_req, action, id) => {
        seen.push(`${action}:${id ?? ""}`);
        return action === "preview" || action === "view" || action === "read" || action === "write" || action === "publish";
      },
    });
    const call = (path: string, init?: RequestInit) => handler(new Request(`http://x${path}`, init));
    const page = await storage.create({ title: "Home", slug: "home", data: draft(SECRET) });

    const created = await call(`/pages/${page.id}/preview`, { method: "POST", body: JSON.stringify({ ttlMs: 5_000 }) });
    expect(created.status).toBe(201);
    expect(created.headers.get("cache-control")).toBe("no-store");
    const grant = await created.json() as { token: string; pageId: string; expiresAt: string };
    expect(grant.pageId).toBe(page.id);
    expect(grant.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(grant.token).not.toContain(page.id);
    expect(seen).toContain(`preview:${page.id}`);

    const before = seen.length;
    const ok = await call(`/preview/${grant.token}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    const body = await ok.json() as { draft: Data; published?: unknown; expiresAt: string; id: string };
    expect(body.id).toBe(page.id);
    expect(body.draft).toEqual(draft(SECRET));
    expect(body.published).toBeUndefined();
    expect(body.expiresAt).toBe(grant.expiresAt);
    expect(JSON.stringify(body)).not.toContain(grant.token);
    expect(seen).toHaveLength(before);

    const published = await call("/published/home");
    expect(published.status).toBe(404);
    expect(await published.text()).not.toContain(SECRET);

    const client = { baseUrl: "http://x", fetch: (input: RequestInfo | URL, init?: RequestInit) => handler(new Request(input, init)) };
    expect((await fetchPreview({ ...client, token: grant.token }))?.draft).toEqual(draft(SECRET));
    expect(await fetchPreview({ ...client, token: "short" })).toBeNull();
    const fetchSpy = vi.fn();
    expect(await fetchPreview({ baseUrl: "http://x", token: "nope", fetch: fetchSpy })).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    await storage.saveDraft(page.id, { data: draft("newer-secret") }, page.revision);
    expect((await fetchPreview({ ...client, token: grant.token }))?.draft).toEqual(draft("newer-secret"));

    now += 4_999;
    expect((await fetchPreview({ ...client, token: grant.token }))?.id).toBe(page.id);
    now += 1;

    const expired = await call(`/preview/${grant.token}`);
    const invalid = await call(`/preview/${"a".repeat(43)}`);
    const malformed = await call(`/preview/${page.id}`);
    const missing = await call("/preview");
    const texts = [await expired.text(), await invalid.text(), await malformed.text(), await missing.text()];
    for (const text of texts) {
      expect(text).toBe(MISS);
      expect(text).not.toContain("newer-secret");
      expect(text).not.toContain(grant.token);
    }
    expect(expired.status).toBe(404);
    expect(invalid.headers.get("cache-control")).toBe("no-store");

    const other = await storage.create({ title: "Other", slug: "other", data: draft("other-secret") });
    const otherGrant = await createPreview({ ...client, pageId: other.id, ttlMs: 5_000 });
    expect(otherGrant.token).not.toBe(grant.token);
    expect((await fetchPreview({ ...client, token: otherGrant.token }))?.id).toBe(other.id);
    expect((await fetchPreview({ ...client, token: otherGrant.token }))?.draft).toEqual(draft("other-secret"));

    await storage.publish(page.id, (await storage.get(page.id))!.revision);
    await storage.saveDraft(page.id, { data: draft("unpublished-secret") }, (await storage.get(page.id))!.revision);
    const pub = await fetchPublished({ baseUrl: "http://x", slug: "home", fetch: client.fetch });
    expect(JSON.stringify(pub)).not.toContain("unpublished-secret");
    expect(JSON.stringify(pub)).toContain("newer-secret");

    const fresh = await createPreview({ ...client, pageId: page.id });
    const freshDoc = await fetchPreview({ ...client, token: fresh.token });
    expect(freshDoc?.draft).toEqual(draft("unpublished-secret"));
    expect(freshDoc && "published" in freshDoc).toBe(false);

    await revokePreview({ ...client, token: fresh.token });
    expect(await fetchPreview({ ...client, token: fresh.token })).toBeNull();
    await revokePreview({ ...client, token: fresh.token });

    await storage.delete!(other.id);
    expect(await fetchPreview({ ...client, token: otherGrant.token })).toBeNull();
  });

  it("does not mint without the preview permission, and a bad ttl does not create a token", async () => {
    const storage = memoryStorage();
    const page = await storage.create({ title: "A", slug: "a", data: draft(SECRET) });
    const handler = createRequestHandler({
      storage,
      authorize: (_req, action) => action !== "preview",
    });
    const denied = await handler(new Request(`http://x/pages/${page.id}/preview`, { method: "POST", body: "{}" }));
    expect(denied.status).toBe(401);
    expect(await denied.text()).not.toContain(SECRET);
    await expect(fetchTransport({
      baseUrl: "http://x",
      fetch: (input, init) => handler(new Request(input, init)),
    }).createPreview!(page.id)).rejects.toBeInstanceOf(UnauthorizedError);

    const open = createRequestHandler({ storage, allowAnonymous: true });
    const bad = await open(new Request(`http://x/pages/${page.id}/preview`, { method: "POST", body: JSON.stringify({ ttlMs: 0 }) }));
    expect(bad.status).toBe(400);
    expect(await bad.text()).not.toContain(SECRET);
    const huge = await open(new Request(`http://x/pages/${page.id}/preview`, { method: "POST", body: JSON.stringify({ ttlMs: 24 * 60 * 60 * 1000 + 1 }) }));
    expect(huge.status).toBe(400);
    await expect(createPreview({
      baseUrl: "http://x",
      pageId: "missing",
      fetch: (input, init) => open(new Request(input, init)),
    })).rejects.toBeInstanceOf(NotFoundError);
    expect(await storage.readPreview!("a".repeat(43))).toBeNull();
  });

  it("hides preview routes when preview is disabled", async () => {
    const storage = memoryStorage();
    const page = await storage.create({ title: "A", slug: "a", data: draft(SECRET) });
    const grant = await storage.createPreview!(page.id);
    const handler = createRequestHandler({ storage, allowAnonymous: true, preview: false });
    const post = await handler(new Request(`http://x/pages/${page.id}/preview`, { method: "POST", body: "{}" }));
    const get = await handler(new Request(`http://x/preview/${grant.token}`));
    expect(post.status).toBe(404);
    expect(await get.text()).toBe(MISS);
    expect(() => createRequestHandler({ storage, allowAnonymous: true, previewTtlMs: 0 })).toThrow(/previewTtlMs/);
  });

  it("rejects a non-integer ttl on the storage", async () => {
    const storage = memoryStorage();
    const page = await storage.create({ title: "A", slug: "a" });
    await expect(storage.createPreview!(page.id, { ttlMs: 1.5 })).rejects.toBeInstanceOf(ValidationError);
  });
});
