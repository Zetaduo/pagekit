import { describe, expect, it } from "vitest";
import { createRequestHandler, fetchTransport, httpMedia, inlineAssetStore, isPublicHttpUrl, localStorageMedia, mediaFromTransport, memoryMedia, memoryStorage, type MediaItem } from "../src";
import { runMediaContract } from "../src/testing";

const memStore = () => {
  const d: Record<string, string> = {};
  return { d, getItem: (k: string) => d[k] ?? null, setItem: (k: string, v: string) => void (d[k] = v) };
};
const serve = (media = memoryMedia(), extra: Partial<Parameters<typeof createRequestHandler>[0]> = {}) => {
  const handler = createRequestHandler({ storage: memoryStorage(), allowAnonymous: true, basePath: "/api", media: { media }, ...extra });
  return { handler, fetch: (i: RequestInfo | URL, init?: RequestInit) => handler(new Request(new URL(String(i), "http://x.test"), init)) };
};

runMediaContract("memoryMedia", () => memoryMedia());
runMediaContract("localStorageMedia", () => localStorageMedia({ storage: memStore() }));
runMediaContract("mediaFromTransport(inline uploadAsset)", () => mediaFromTransport({ uploadAsset: (f) => inlineAssetStore().upload(f) }));
runMediaContract("httpMedia over createRequestHandler", () => httpMedia({ baseUrl: "/api", fetch: serve().fetch }));

// Presigned flow: the server hands out an upload URL on a fake object store, then registers the object.
runMediaContract("httpMedia presigned", () => {
  const lib = memoryMedia();
  const objects = new Map<string, { type: string; size: number; name: string }>();
  let n = 0;
  const { fetch: api } = serve(lib, {
    media: {
      media: lib,
      presign: async (f) => ({ uploadUrl: `https://bucket.test/o${++n}`, headers: { "x-amz-acl": "private" }, token: `o${n}|${f.name}` }),
      complete: async (token) => {
        const [key, name] = token.split("|") as [string, string];
        const o = objects.get(key);
        if (!o) throw new Error("not uploaded");
        return lib.addFromUrl!(`https://cdn.test/${key}.png`, { name });
      },
    },
  });
  const f = async (i: RequestInfo | URL, init?: RequestInit) => {
    const u = String(i);
    if (u.startsWith("https://bucket.test/")) {
      const b = init!.body as File;
      objects.set(u.split("/").pop()!, { type: b.type, size: b.size, name: b.name });
      return new Response(null, { status: 200 });
    }
    return api(i, init);
  };
  return httpMedia({ baseUrl: "/api", fetch: f, presigned: true });
}, { rejectedFile: () => new File(["x"], "x.sh", { type: "application/x-sh" }) });

describe("media helpers and routes", () => {
  it("isPublicHttpUrl rejects internal hosts and non-http schemes", () => {
    for (const u of ["https://example.com/a.png", "http://cdn.example.org/x"]) expect(isPublicHttpUrl(u)).toBe(true);
    for (const u of ["http://localhost/a", "http://127.0.0.1/", "http://10.0.0.5/", "http://192.168.1.1/", "http://172.20.0.1/", "http://169.254.169.254/latest", "http://[::1]/", "http://[fd00::1]/", "http://intranet/", "http://db.internal/", "ftp://example.com/", "javascript:alert(1)", "https://u:p@example.com/"])
      expect(isPublicHttpUrl(u), u).toBe(false);
  });

  it("POST /media/url refuses internal URLs (SSRF gate) and authorizes media/upload actions", async () => {
    const { fetch } = serve();
    const r = await fetch("/api/media/url", { method: "POST", body: JSON.stringify({ url: "http://169.254.169.254/latest/meta-data" }) });
    expect(r.status).toBe(400);
    const seen: string[] = [];
    const h = createRequestHandler({ storage: memoryStorage(), basePath: "/api", media: { media: memoryMedia() }, authorize: (_req, a) => (seen.push(a), a === "media") });
    expect((await h(new Request("http://x.test/api/media"))).status).toBe(200);
    expect((await h(new Request("http://x.test/api/media/url", { method: "POST", body: JSON.stringify({ url: "https://example.com/a.png" }) }))).status).toBe(401);
    expect(seen).toEqual(["media", "upload"]);
  });

  it("without `media` the routes 404; fetchTransport({ media: true }) exposes an httpMedia client", async () => {
    const h = createRequestHandler({ storage: memoryStorage(), allowAnonymous: true, basePath: "/api" });
    expect((await h(new Request("http://x.test/api/media"))).status).toBe(404);
    const { fetch } = serve();
    const t = fetchTransport({ baseUrl: "/api", fetch, media: true });
    const item = (await t.media!.addFromUrl!("https://example.com/p.jpg")) as MediaItem;
    expect((await t.media!.list()).items[0]!.id).toBe(item.id);
    expect(fetchTransport({ baseUrl: "/api", fetch }).media).toBeUndefined();
  });

  it("localStorageMedia persists across instances and survives corrupt storage", async () => {
    const s = memStore();
    await localStorageMedia({ storage: s }).addFromUrl!("https://example.com/k.png");
    expect((await localStorageMedia({ storage: s }).list()).items).toHaveLength(1);
    s.setItem("pagekit:media", "{broken");
    expect((await localStorageMedia({ storage: s }).list()).items).toEqual([]);
  });

  it("memoryMedia validates size", async () => {
    const m = memoryMedia({ maxBytes: 10 });
    await expect(m.upload!(new File([new Uint8Array(20)], "big.png", { type: "image/png" }))).rejects.toMatchObject({ status: 413 });
  });
});
