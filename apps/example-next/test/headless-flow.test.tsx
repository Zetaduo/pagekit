import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { PagekitAdapters } from "@pagekitjs/core";
import { fetchSchema } from "@pagekitjs/persistence";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createAdminHandler } from "../../example-start/src/server/handler";
import { fileStorage } from "../../example-start/src/server/file-storage";
import { DRAFT_CALLOUT, DRAFT_HEADING, PUBLISHED_CALLOUT, PUBLISHED_HEADING, seedDemo } from "../../example-start/src/server/seed";
import { nextLink } from "../lib/next-adapters";
import { buildSiteKit } from "../lib/site-kit";

function hostAdapters(): Partial<PagekitAdapters> {
  const Link = ({ href, children }: { href: string; children?: React.ReactNode }) => <a data-next-link href={href}>{children}</a>;
  const Image = ({ src, alt }: { src: string; alt: string }) => <img data-next-image src={src} alt={alt} />;
  return {
    link: { resolve: (value) => ({ href: value?.href && value.href.startsWith("/") ? value.href : "", Link }) },
    media: { list: async () => ({ items: [] }), Image },
  };
}

describe("cross-app render", () => {
  it("renders the admin schema with this site's link, image and callout", async () => {
    const storage = fileStorage(path.join(mkdtempSync(path.join(tmpdir(), "pk-headless-")), "pages.json"));
    await seedDemo(storage);
    const handler = createAdminHandler({ storage, token: "dev-token" });
    const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit) => handler(new Request(input, init));
    const doc = await fetchSchema({ baseUrl: "http://admin.test/api/pagekit", fetch: fetchImpl });
    const kit = buildSiteKit(doc, hostAdapters());
    const published = await (await handler(new Request("http://admin.test/api/pagekit/published/home"))).json();
    const html = renderToStaticMarkup(<PageRender kit={kit} data={await resolvePage(published.data, kit, { published: true })} />);
    expect(html).toContain(PUBLISHED_HEADING);
    expect(html).toContain(PUBLISHED_CALLOUT);
    expect(html).toContain('data-host="next"');
    expect(html).toContain('data-rating="4"');
    expect(html).toContain('data-next-link');
    expect(html).toContain('href="/docs"');
    expect(html).toContain("data-next-image");
    expect(html).toContain('alt="Coast"');
    expect(html).not.toContain('data-host="admin"');
    expect(html).not.toContain(DRAFT_HEADING);

    const id = (await (await handler(new Request("http://admin.test/api/pagekit/pages", { headers: { authorization: "Bearer dev-token" } }))).json() as { items: { id: string }[] }).items[0]!.id;
    const minted = await handler(new Request(`http://admin.test/api/pagekit/pages/${id}/preview`, {
      method: "POST",
      headers: { authorization: "Bearer dev-token", "content-type": "application/json" },
      body: "{}",
    }));
    const { token } = (await minted.json()) as { token: string };
    const preview = await (await handler(new Request(`http://admin.test/api/pagekit/preview/${token}`))).json();
    const draftHtml = renderToStaticMarkup(<PageRender kit={kit} data={await resolvePage(preview, kit)} />);
    expect(draftHtml).toContain(DRAFT_HEADING);
    expect(draftHtml).toContain(DRAFT_CALLOUT);
    expect(draftHtml).not.toContain(PUBLISHED_HEADING);
  });

  it("next/link adapter drops an unsafe href", () => {
    expect(nextLink.resolve({ href: "/docs" }, { mode: "published" }).href).toBe("/docs");
    expect(nextLink.resolve({ href: "javascript:alert(1)" }, { mode: "published" }).href).toBe("");
    expect(nextLink.resolve({ href: "/docs" }, { mode: "published" }).Link).toBeTruthy();
  });
});
