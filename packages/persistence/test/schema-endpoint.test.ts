import { createPagekit, defineComponent } from "@pagekitjs/core";
import { describe, expect, it } from "vitest";
import { createRequestHandler, fetchSchema, memoryStorage } from "../src";

const Hero = defineComponent({
  name: "Hero",
  version: 3,
  fields: { title: { type: "text" } },
  defaultProps: { title: "Hi" },
  render: () => null as never,
});
const kit = createPagekit({ components: [Hero] });

describe("GET /schema", () => {
  it("serves the kit schema document and fetchSchema parses it", async () => {
    const handler = createRequestHandler({ storage: memoryStorage(), allowAnonymous: true, kit, basePath: "/api" });
    const res = await handler(new Request("http://x/api/schema"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("public");
    const doc = await fetchSchema({ baseUrl: "http://x/api", fetch: async (input, init) => handler(new Request(input, init)) });
    expect(doc.schemaVersion).toBe(1);
    expect(doc.components).toEqual([expect.objectContaining({ name: "Hero", version: 3, label: "Hero", defaultProps: { title: "Hi" } })]);
  });

  it("404s without a kit and 401s when view is denied", async () => {
    const open = createRequestHandler({ storage: memoryStorage(), allowAnonymous: true });
    expect((await open(new Request("http://x/schema"))).status).toBe(404);
    const locked = createRequestHandler({ storage: memoryStorage(), kit, authorize: (_req, action) => action !== "view" });
    expect((await locked(new Request("http://x/schema"))).status).toBe(401);
    expect((await locked(new Request("http://x/schema", { method: "POST" }))).status).toBe(405);
  });
});
