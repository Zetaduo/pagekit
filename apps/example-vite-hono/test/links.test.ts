import { memoryStorage } from "@pagekitjs/persistence";
import { describe, expect, it } from "vitest";
import { createApp } from "../server/app";
import { createCatalog } from "../server/catalog";

// #36: links stored with a provider ref follow a renamed slug at render time (SSR of the published page).
describe("link providers in the Hono example", () => {
  it("search endpoint pages by cursor; resolve updates hrefs at render time; ref-less links render unchanged", async () => {
    const storage = memoryStorage();
    const catalog = createCatalog();
    const app = createApp({ storage, token: "t", uploadsDir: null, catalog });

    const first = await (await app.request("/catalog/products?q=")).json() as { items: Array<{ title: string; group: string }>; cursor?: string };
    expect(first.items.map((i) => i.title)).toContain("Merino Crew");
    expect((await (await app.request("/catalog/products?q=merino")).json() as { items: unknown[] }).items).toHaveLength(1);

    const page = await storage.create({
      title: "Home",
      slug: "home",
      data: {
        root: { props: { title: "Home" } },
        content: [
          { type: "Button", props: { id: "b1", label: "Socks", href: { href: "/products/merino-crew", ref: { provider: "products", id: "p_wool" } } } },
          { type: "Button", props: { id: "b2", label: "Old", href: { href: "/pricing" } } },
        ],
      } as never,
    });
    await storage.publish(page.id, page.revision);

    const before = await (await app.request("/")).text();
    expect(before).toContain('href="/products/merino-crew"');
    expect(before).toContain('href="/pricing"');

    catalog.rename("p_wool", "Merino Crew Sock", "merino-crew-sock");
    const after = await (await app.request("/")).text();
    expect(after).toContain('href="/products/merino-crew-sock"');
    expect(after).not.toContain('href="/products/merino-crew"');
    expect(after).toContain('href="/pricing"'); // backward compatible: no ref, unchanged
  });
});
