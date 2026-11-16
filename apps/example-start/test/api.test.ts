import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fetchPreview, fetchPublished, fetchSchema } from "@pagekitjs/persistence";
import { describe, expect, it } from "vitest";
import { createAdminHandler } from "../src/server/handler";
import { fileStorage } from "../src/server/file-storage";
import { DRAFT_CALLOUT, DRAFT_HEADING, PUBLISHED_CALLOUT, PUBLISHED_HEADING, seedDemo } from "../src/server/seed";

const origin = "http://127.0.0.1:4310";

async function subject() {
  const storage = fileStorage(path.join(mkdtempSync(path.join(tmpdir(), "pk-admin-")), "pages.json"));
  const seeded = await seedDemo(storage);
  const handler = createAdminHandler({ storage, corsOrigin: origin, token: "dev-token" });
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit) => handler(new Request(input, init));
  return { storage, handler, fetchImpl, id: seeded.id };
}

describe("admin API", () => {
  it("serves the shared schema, published page and current draft, and answers CORS", async () => {
    const { handler, fetchImpl, id } = await subject();
    const schema = await fetchSchema({ baseUrl: "http://admin.test/api/pagekit", fetch: fetchImpl });
    expect(schema.components.map((c) => c.name)).toContain("Callout");
    const callout = schema.components.find((c) => c.name === "Callout");
    expect(callout?.fields).toMatchObject({ rating: { type: "rating" } });
    expect(schema.fields.map((f) => f.type)).toContain("rating");

    const published = await fetchPublished({ baseUrl: "http://admin.test/api/pagekit", slug: "home", fetch: fetchImpl });
    expect(JSON.stringify(published?.data)).toContain(PUBLISHED_HEADING);
    expect(JSON.stringify(published?.data)).toContain(PUBLISHED_CALLOUT);
    expect(JSON.stringify(published?.data)).not.toContain(DRAFT_HEADING);

    const open = await handler(new Request("http://admin.test/api/pagekit/pages/" + id + "/preview", { method: "POST", headers: { origin } }));
    expect(open.status).toBe(401);
    const minted = await handler(new Request("http://admin.test/api/pagekit/pages/" + id + "/preview", {
      method: "POST",
      headers: { authorization: "Bearer dev-token", origin, "content-type": "application/json" },
      body: "{}",
    }));
    expect(minted.status).toBe(201);
    expect(minted.headers.get("access-control-allow-origin")).toBe(origin);
    const grant = (await minted.json()) as { token: string };
    const preview = await fetchPreview({ baseUrl: "http://admin.test/api/pagekit", token: grant.token, fetch: fetchImpl });
    expect(JSON.stringify(preview)).toContain(DRAFT_HEADING);
    expect(JSON.stringify(preview)).toContain(DRAFT_CALLOUT);
    expect(preview).not.toHaveProperty("published");

    const preflight = await handler(new Request("http://admin.test/api/pagekit/schema", { method: "OPTIONS", headers: { origin } }));
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(origin);
    const foreign = await handler(new Request("http://admin.test/api/pagekit/schema", { headers: { origin: "https://evil.example" } }));
    expect(foreign.headers.get("access-control-allow-origin")).toBeNull();
  });
});
