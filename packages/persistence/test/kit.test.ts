import { createPagekit, defineComponent } from "@pagekitjs/core";
import { describe, expect, it } from "vitest";
import { createRequestHandler, fetchPublished, fetchTransport, memoryStorage, ValidationError } from "../src";

const Hero = defineComponent({
  name: "Hero",
  version: 2,
  migrations: { 2: (p) => ({ ...p, heading: p.title }) },
  fields: { heading: { type: "text", metadata: { pagekit: { required: true, maxLength: 10 } } } },
  render: () => null as never,
});
const kit = createPagekit({ components: [Hero] });
const v1 = { root: { props: {} }, content: [{ type: "Hero", props: { id: "h", title: "Old" } }] };

async function setup() {
  const storage = memoryStorage();
  const p = await storage.create({ title: "A", slug: "a", data: v1 as never });
  const handler = createRequestHandler({ storage, allowAnonymous: true, kit });
  const fetch = async (i: RequestInfo | URL, init?: RequestInit) => handler(new Request(i, init));
  return { storage, p, fetch, t: fetchTransport({ baseUrl: "http://x", fetch }) };
}

describe("createRequestHandler({ kit })", () => {
  it("migrates on read (draft, published, revisions) without writing; the next save stores the new versions", async () => {
    const { storage, p, t, fetch } = await setup();
    const loaded = await t.load(p.id);
    expect(loaded.draft.content[0]!.props).toMatchObject({ heading: "Old" });
    expect(loaded.components).toEqual({ Hero: 2 });
    expect((await storage.get(p.id))!.components).toEqual({}); // read repair only
    expect((await t.getRevision!(p.id, 1)).data.content[0]!.props).toMatchObject({ heading: "Old" });
    await t.publish(p.id, { revision: 1 });
    expect((await fetchPublished({ baseUrl: "http://x", slug: "a", fetch }))!.data.content[0]!.props).toMatchObject({ heading: "Old" });
    const r = await t.saveDraft(p.id, { data: loaded.draft, revision: 2, components: loaded.components });
    expect((await storage.get(p.id))!.components).toEqual({ Hero: 2 });
    // Loading again does not migrate twice.
    const again = await t.load(p.id);
    expect(again.revision).toBe(r.revision);
    expect(again.draft).toEqual(loaded.draft);
  });

  it("validates draft and publish data against the kit's field rules (400 + issues)", async () => {
    const { p, t } = await setup();
    const bad = { root: { props: {} }, content: [{ type: "Hero", props: { id: "h", heading: "far too long here" } }] };
    const e = await t.saveDraft(p.id, { data: bad as never, revision: 1 }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ValidationError);
    expect((e as ValidationError).issues).toEqual([{ path: "content[0].props.heading", message: "Max 10 characters" }]);
    await expect(t.publish(p.id, { data: { root: { props: {} }, content: [{ type: "Hero", props: { id: "h", heading: "" } }] } as never, revision: 1 })).rejects.toThrow(/Required/);
    await expect(t.saveDraft(p.id, { data: { root: { props: {} }, content: [{ type: "Hero", props: { id: "h", heading: "ok" } }] } as never, revision: 1 })).resolves.toMatchObject({ revision: 2 });
  });

  it("rejectUnknownComponents turns unknown types into a 400", async () => {
    const storage = memoryStorage();
    const p = await storage.create({ title: "A", slug: "a" });
    const strict = createRequestHandler({ storage, allowAnonymous: true, kit, rejectUnknownComponents: true });
    const t = fetchTransport({ baseUrl: "http://x", fetch: async (i, init) => strict(new Request(i, init)) });
    await expect(t.saveDraft(p.id, { data: { root: { props: {} }, content: [{ type: "Nope", props: { id: "n" } }] } as never, revision: 1 })).rejects.toThrow(/Unknown component "Nope"/);
  });

  it("revision routes 404 when the storage has no history; reject bad revision numbers", async () => {
    const storage = memoryStorage([], { historyLimit: 0 });
    const p = await storage.create({ title: "A", slug: "a" });
    expect(storage.history).toBeUndefined();
    const h = createRequestHandler({ storage, allowAnonymous: true });
    expect((await h(new Request(`http://x/pages/${p.id}/revisions`))).status).toBe(404);
    const h2 = createRequestHandler({ storage: memoryStorage(), allowAnonymous: true });
    expect((await h2(new Request(`http://x/pages/x/revisions/abc`))).status).toBe(400);
    expect((await h2(new Request(`http://x/pages/x/draft/extra`))).status).toBe(404);
  });
});
