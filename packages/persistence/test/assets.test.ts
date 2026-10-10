import { describe, expect, it } from "vitest";
import { createRequestHandler, fetchTransport, inlineAssetStore, localStorageTransport, memoryStorage, memoryTransport, PersistenceError } from "../src";

const png = (name = "hero-shot.png", bytes = 8) => new File([new Uint8Array(bytes)], name, { type: "image/png" });

describe("assets", () => {
  it("inlineAssetStore returns a data URL, derives alt from the filename, and validates type/size", async () => {
    const r = await inlineAssetStore().upload(png());
    expect(r.src).toMatch(/^data:image\/png;base64,/);
    expect(r.alt).toBe("hero shot");
    await expect(inlineAssetStore().upload(new File(["x"], "a.txt", { type: "text/plain" }))).rejects.toMatchObject({ status: 415 });
    await expect(inlineAssetStore({ maxBytes: 4 }).upload(png())).rejects.toBeInstanceOf(PersistenceError);
  });

  it("memoryTransport uploads inline by default; can be disabled", async () => {
    expect((await memoryTransport().uploadAsset!(png())).src).toMatch(/^data:/);
    expect(memoryTransport([], { assets: null }).uploadAsset).toBeUndefined();
  });

  it("POST /assets round-trips through createRequestHandler ↔ fetchTransport (multipart)", async () => {
    const handler = createRequestHandler({ storage: memoryStorage(), assets: { upload: async (f) => ({ src: `/u/${f.name}`, width: 1 }) }, allowAnonymous: true });
    const t = fetchTransport({ baseUrl: "http://x", fetch: (i, init) => handler(new Request(i, init)) });
    expect(await t.uploadAsset!(png("a.png"))).toEqual({ src: "/u/a.png", width: 1 });
    const none = createRequestHandler({ storage: memoryStorage(), allowAnonymous: true });
    const t2 = fetchTransport({ baseUrl: "http://x", fetch: (i, init) => none(new Request(i, init)) });
    await expect(t2.uploadAsset!(png())).rejects.toMatchObject({ status: 404 });
    expect(fetchTransport({ baseUrl: "http://x", assets: false }).uploadAsset).toBeUndefined();
  });

  it("publish over HTTP saves the carried draft first", async () => {
    const storage = memoryStorage();
    const page = await storage.create({ title: "T", slug: "t" });
    const handler = createRequestHandler({ storage, allowAnonymous: true });
    const t = fetchTransport({ baseUrl: "http://x", fetch: (i, init) => handler(new Request(i, init)) });
    const data = { root: { props: {} }, content: [{ type: "Heading", props: { id: "h", text: "Live" } }] };
    await t.publish(page.id, { data, revision: page.revision });
    expect((await storage.get(page.id))!.published!.data).toEqual(data);
  });
});

describe("localStorageTransport", () => {
  it("seeds on first visit, persists drafts and creates, and reloads from storage", async () => {
    const mem = new Map<string, string>();
    const ls = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const seedPage = await memoryStorage().create({ title: "Home", slug: "home" });
    const t = localStorageTransport({ storage: ls, seed: [seedPage] });
    const loaded = await t.load(seedPage.id);
    await t.saveDraft(seedPage.id, { data: { root: { props: {} }, content: [] }, meta: { title: "Home 2" }, revision: loaded.revision });
    await t.create!({ title: "About", slug: "about" });
    const again = localStorageTransport({ storage: ls, seed: [] });
    expect((await again.load(seedPage.id)).meta.title).toBe("Home 2");
    expect((await again.listPages!()).map((p) => p.slug).sort()).toEqual(["about", "home"]);
    expect(typeof again.uploadAsset).toBe("function");
  });
});
