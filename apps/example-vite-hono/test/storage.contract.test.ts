import { createClient } from "@libsql/client";
import { runStorageContract, runTransportContract } from "@pagekit/persistence/testing";
import { fetchPublished, fetchTransport } from "@pagekit/persistence";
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
