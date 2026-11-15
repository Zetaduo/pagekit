import { createPagekit, defineComponent, type PagekitAdapters } from "@pagekitjs/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageRender, resolvePage } from "../src";

const Product = defineComponent<{ id: string; product?: string }>({
  name: "Product",
  fields: { id: { type: "text" } },
  defaultProps: { id: "sku" },
  data: { key: "product", args: ["id"], into: "product" },
  render: ({ id, product }) => <p data-pk="Product">{id}:{product}</p>,
});

const data: PagekitAdapters["data"] = {
  async load(req, ctx) {
    return `${ctx.mode}:${req.args?.id}`;
  },
};

describe("resolvePage adapters", () => {
  const kit = createPagekit({ components: [Product], adapters: { data } });
  const page = { root: { props: {} }, content: [{ type: "Product", props: { id: "p1", product: "" } }] };

  it("loads block data in published mode and renders it", async () => {
    const resolved = await resolvePage(page as never, kit, { published: true });
    expect(resolved.content[0]!.props).toMatchObject({ product: "published:p1" });
    const html = renderToStaticMarkup(<PageRender kit={kit} data={resolved} />);
    expect(html).toContain("p1:published:p1");
    expect(html).toContain("pagekit__root");
  });

  it("uses draft mode when the page is resolved as a draft", async () => {
    const resolved = await resolvePage(page as never, kit, { published: false, mode: "draft" });
    expect(resolved.content[0]!.props).toMatchObject({ product: "draft:p1" });
  });

  it("treats an unpublished envelope as draft data", async () => {
    const envelope = { schemaVersion: 1, id: "home", draft: page };
    const resolved = await resolvePage(envelope as never, kit, { migrate: false });
    expect(resolved.content[0]!.props).toMatchObject({ product: "draft:p1" });
  });

  it("uses the published snapshot when one exists, and honours an explicit mode", async () => {
    const envelope = {
      schemaVersion: 1,
      id: "home",
      draft: page,
      published: { data: { root: { props: {} }, content: [{ type: "Product", props: { id: "pub", product: "" } }] } },
    };
    const resolved = await resolvePage(envelope as never, kit, { migrate: false });
    expect(resolved.content[0]!.props).toMatchObject({ product: "published:pub" });
    const forced = await resolvePage(envelope as never, kit, { migrate: false, published: false, mode: "published" });
    expect(forced.content[0]!.props).toMatchObject({ product: "published:p1" });
  });

  it("forwards an AbortSignal and lets resolvePage override the adapter", async () => {
    const signal = new AbortController().signal;
    let seen: AbortSignal | undefined;
    const resolved = await resolvePage(page as never, kit, {
      published: false,
      signal,
      adapters: { data: { async load(_req, ctx) { seen = ctx.signal; return "override"; } } },
    });
    expect(seen).toBe(signal);
    expect(resolved.content[0]!.props).toMatchObject({ product: "override" });
  });
});
