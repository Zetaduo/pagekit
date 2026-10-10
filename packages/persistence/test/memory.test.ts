import { describe, expect, it } from "vitest";
import { createRequestHandler, fetchTransport, memoryStorage } from "../src";
import { runStorageContract } from "../src/testing";

runStorageContract("memoryStorage", () => memoryStorage());

describe("createRequestHandler + fetchTransport round trip", () => {
  it("loads and saves through the reference protocol", async () => {
    const storage = memoryStorage();
    const page = await storage.create({ title: "Home", slug: "home" });
    const handler = createRequestHandler({ storage, allowAnonymous: true, basePath: "/api" });
    const t = fetchTransport({ baseUrl: "http://x/api", fetch: (input, init) => handler(new Request(input, init)) });
    const loaded = await t.load(page.id);
    expect(loaded.meta.title).toBe("Home");
    const r = await t.saveDraft(page.id, { data: loaded.draft, revision: loaded.revision });
    expect(r.revision).toBe(2);
  });

  it("requires authorize unless allowAnonymous", () => {
    expect(() => createRequestHandler({ storage: memoryStorage() })).toThrow();
  });
});
