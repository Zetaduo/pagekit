import { createClient } from "@libsql/client";
import { runStorageContract, runTransportContract } from "@pagekitjs/persistence/testing";
import { fetchPublished, fetchTransport } from "@pagekitjs/persistence";
import { describe, expect, it } from "vitest";
import { createApp } from "../server/app";
import { drizzleStorage } from "../server/storage";

// The pagekit contract suites against this host's Drizzle/libSQL Storage (fresh in-memory DB per test).
runStorageContract("drizzle + libSQL (example-vite-hono)", () => drizzleStorage(createClient({ url: ":memory:" })));

runTransportContract("fetchTransport ↔ Hono app ↔ drizzleStorage", async () => {
  const storage = await drizzleStorage(createClient({ url: ":memory:" }));
  const p = await storage.create({ title: "T", slug: "t" });
  const app = createApp({ storage, token: "tok", uploadsDir: null });
  const fetch = async (i: RequestInfo | URL, init?: RequestInit) => app.fetch(new Request(i, init));
  return {
    transport: fetchTransport({ baseUrl: "http://x/api", headers: { authorization: "Bearer tok" }, fetch }),
    pageId: p.id,
    published: async () => (await fetchPublished({ baseUrl: "http://x/api", slug: "t", fetch }))?.data,
  };
});

describe("draft preview", () => {
  it("serves the current draft at /preview/:token and leaves the published page unchanged", async () => {
    const storage = await drizzleStorage(createClient({ url: ":memory:" }));
    const p = await storage.create({ title: "Hello", slug: "hello", data: { root: { props: { title: "Hello" } }, content: [{ type: "Heading", props: { id: "h1", text: "Published line", level: "h1" } }] } as never });
    await storage.publish(p.id, 1);
    await storage.saveDraft(p.id, { data: { root: { props: { title: "Hello" } }, content: [{ type: "Heading", props: { id: "h1", text: "Draft line", level: "h1" } }] } as never }, 2);
    const { THEME_PRESETS } = await import("@pagekitjs/core");
    await storage.saveTheme!(THEME_PRESETS.sunset!, 0);
    const grant = await storage.createPreview!(p.id);
    const app = createApp({ storage, token: "tok", uploadsDir: null });
    const preview = await app.fetch(new Request(`http://x/preview/${grant.token}`));
    expect(preview.status).toBe(200);
    expect(preview.headers.get("cache-control")).toBe("no-store");
    const html = await preview.text();
    expect(html).toContain("Draft line");
    expect(html).toContain(`--pagekit-color-primary:${THEME_PRESETS.sunset!.colors.light.primary}`);
    const live = await app.fetch(new Request("http://x/hello"));
    expect(await live.text()).toContain("Published line");
    expect((await app.fetch(new Request("http://x/preview/not-a-token"))).status).toBe(404);
  });
});

describe("Hono host", () => {
  it("rejects API writes without the editor token but serves published pages publicly (SSR)", async () => {
    const storage = await drizzleStorage(createClient({ url: ":memory:" }));
    const p = await storage.create({ title: "Hello", slug: "hello", data: { root: { props: { title: "Hello" } }, content: [{ type: "Heading", props: { id: "h1", text: "Server rendered", level: "h1" } }] } as never });
    const app = createApp({ storage, token: "tok", uploadsDir: null });
    expect((await app.fetch(new Request(`http://x/api/pages/${p.id}`))).status).toBe(401);
    expect((await app.fetch(new Request("http://x/hello"))).status).toBe(404);
    await storage.publish(p.id, 1);
    const html = await (await app.fetch(new Request("http://x/hello"))).text();
    expect(html).toContain("Server rendered");
    expect(html).toContain('class="pagekit__root"');
    expect(html).toContain("<title>Hello</title>");
  });
});

describe("site theme (Phase 6c)", () => {
  it("PUT /api/theme needs the editor token; published pages render with the saved theme (no editor code)", async () => {
    const { THEME_PRESETS } = await import("@pagekitjs/core");
    const storage = await drizzleStorage(createClient({ url: ":memory:" }));
    const p = await storage.create({ title: "Home", slug: "home", data: { root: { props: { title: "Home" } }, content: [] } as never });
    await storage.publish(p.id, 1);
    const app = createApp({ storage, token: "tok", uploadsDir: null });
    const put = (auth?: string) => app.fetch(new Request("http://x/api/theme", { method: "PUT", headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) }, body: JSON.stringify({ theme: THEME_PRESETS.sunset, revision: 0 }) }));
    expect((await put()).status).toBe(401);
    expect((await put("Bearer tok")).status).toBe(200);
    expect((await app.fetch(new Request("http://x/api/theme"))).status).toBe(200);
    const html = await (await app.fetch(new Request("http://x/"))).text();
    expect(html).toContain(`--pagekit-color-primary:${THEME_PRESETS.sunset!.colors.light.primary}`);
  });
});
