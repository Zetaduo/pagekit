import { describe, expect, it, vi } from "vitest";
import { pagesLinkProvider, resolveLinks, safeLinkItems, type LinkProvider } from "../src";

const products: LinkProvider = {
  id: "products",
  label: "Products",
  async search() { return { items: [] }; },
  resolve: vi.fn(async (ref) => (ref.id === "p1" ? { href: "/products/new-slug" } : ref.id === "bad" ? { href: "javascript:alert(1)" } : ref.id === "boom" ? Promise.reject(new Error("down")) : null)),
};

describe("link providers", () => {
  it("pagesLinkProvider wraps listPages", async () => {
    const list = vi.fn(async (q?: { search?: string }) => [{ id: "1", title: "About", slug: "about" }].filter((p) => !q?.search || p.slug.includes(q.search)));
    const p = pagesLinkProvider(list);
    expect(p.id).toBe("pages");
    expect((await p.search({ query: "ab" })).items).toEqual([{ ref: { provider: "pages", id: "1" }, title: "About", subtitle: "/about", href: "/about" }]);
    expect(list).toHaveBeenLastCalledWith({ search: "ab" });
    await p.search({ query: "" });
    expect(list).toHaveBeenLastCalledWith(undefined);
  });

  it("safeLinkItems drops unsafe hrefs and items without a ref", () => {
    const ok = { ref: { provider: "p", id: "1" }, title: "a", href: "/a" };
    expect(safeLinkItems([ok, { ...ok, href: "javascript:x" }, { ...ok, ref: { provider: "", id: "1" } }])).toEqual([ok]);
  });

  it("resolveLinks refreshes hrefs by ref anywhere in the tree, once per ref, and keeps everything else", async () => {
    const data = {
      root: { props: { cta: { href: "/products/old", ref: { provider: "products", id: "p1" } } } },
      content: [
        { type: "Button", props: { id: "b1", href: { href: "/products/old", ref: { provider: "products", id: "p1" }, target: "_blank" } } },
        { type: "Button", props: { id: "b2", href: { href: "/keep" } } },
        { type: "Section", props: { id: "s", content: [{ type: "Button", props: { id: "b3", href: { href: "/gone", ref: { provider: "products", id: "missing" } } } }] } },
        { type: "Button", props: { id: "b4", href: { href: "/x", ref: { provider: "products", id: "bad" } } } },
        { type: "Button", props: { id: "b5", href: { href: "/y", ref: { provider: "products", id: "boom" } } } },
        { type: "Button", props: { id: "b6", href: { href: "/z", ref: { provider: "unknown", id: "1" } } } },
      ],
    };
    const before = JSON.stringify(data);
    const onError = vi.fn();
    const out = await resolveLinks(data, [products], { onError });
    expect(JSON.stringify(data)).toBe(before); // input untouched
    expect(out.root.props.cta.href).toBe("/products/new-slug");
    expect(out.content[0]!.props.href).toEqual({ href: "/products/new-slug", ref: { provider: "products", id: "p1" }, target: "_blank" });
    expect(out.content[1]!.props.href).toEqual({ href: "/keep" });
    expect((out.content[2]!.props as { content: Array<{ props: { href: { href: string } } }> }).content[0]!.props.href.href).toBe("/gone");
    expect(out.content[3]!.props.href!.href).toBe("/x"); // unsafe resolve result ignored
    expect(out.content[4]!.props.href!.href).toBe("/y"); // provider error: stored href kept
    expect(out.content[5]!.props.href!.href).toBe("/z");
    expect(onError).toHaveBeenCalledOnce();
    expect(products.resolve).toHaveBeenCalledTimes(4); // p1 deduplicated
  });

  it("resolveLinks returns the same tree when there is nothing to resolve", async () => {
    const data = { content: [{ props: { href: { href: "/a" } } }] };
    expect(await resolveLinks(data, [products])).toBe(data);
    expect(await resolveLinks(data, [])).toBe(data);
  });
});
