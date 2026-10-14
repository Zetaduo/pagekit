import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createPagekit, parseStandard, placeholderSrc, type LinkProvider } from "@pagekitjs/core";
import { basicBlocks } from "@pagekitjs/blocks";
import { defaultFields, IconInput, ImageInput, imageField, LinkInput, linkField, linkValue, SpacingInput, spacingField, spacingStyle } from "../src";

const ctx = { portalContainer: null };

describe("defaultFields", () => {
  it("registers every type the default blocks need", () => {
    const kit = createPagekit({ presets: [defaultFields, basicBlocks] });
    expect(kit.fields.types().sort()).toEqual(["animation", "code", "color", "date", "gradient", "icon", "image", "link", "responsive", "rich-text", "shadow", "spacing", "typography"]);
  });
});

describe("image", () => {
  it("shows a placeholder preview when empty unless disabled", () => {
    const { rerender, container } = render(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={null} onChange={() => {}} ctx={{ portalContainer: null }} />);
    expect(container.querySelector("img[data-pk-placeholder]")?.getAttribute("src")).toBe(placeholderSrc({ width: 640, height: 360, text: "Image" }));
    rerender(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={null} onChange={() => {}} ctx={{ portalContainer: null, placeholderImage: false }} />);
    expect(container.querySelector("img[data-pk-placeholder]")).toBeNull();
    expect(screen.getByText("No image")).toBeTruthy();
  });

  it("edits src/alt/dimensions and clears to null", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={null} onChange={onChange} ctx={ctx} />);
    fireEvent.change(screen.getByLabelText("Hero URL"), { target: { value: " /a.png " } });
    expect(onChange).toHaveBeenLastCalledWith({ src: "/a.png" });
    rerender(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={{ src: "/a.png" }} onChange={onChange} ctx={ctx} />);
    fireEvent.change(screen.getByLabelText("W"), { target: { value: "640" } });
    expect(onChange).toHaveBeenLastCalledWith({ src: "/a.png", width: 640 });
    fireEvent.change(screen.getByLabelText("Hero URL"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(() => parseStandard(imageField.value!, { src: "" })).toThrow();
  });

  it("#23: with a media library, Choose image opens the modal and stores mediaId; editing the URL drops it", async () => {
    const onChange = vi.fn();
    const item = { id: "m1", src: "https://cdn.test/a.png", type: "image" as const, alt: "A", width: 800, height: 600, createdAt: "2026-01-01T00:00:00Z" };
    const media = { list: async () => ({ items: [item] }) };
    const withMedia = { ...ctx, transport: { media } };
    const { rerender } = render(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={null} onChange={onChange} ctx={withMedia} />);
    expect(screen.queryByLabelText("Hero file")).toBeNull(); // no bare upload button
    fireEvent.click(screen.getByRole("button", { name: "Choose image" }));
    fireEvent.click(await screen.findByRole("option", { name: "A" }, { timeout: 10_000 }));
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith({ src: item.src, alt: "A", width: 800, height: 600, mediaId: "m1" }));
    rerender(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={{ src: item.src, alt: "A", mediaId: "m1" }} onChange={onChange} ctx={withMedia} />);
    fireEvent.change(screen.getByLabelText("Hero URL"), { target: { value: "/other.png" } });
    expect(onChange).toHaveBeenLastCalledWith({ src: "/other.png", alt: "A" });
    expect(parseStandard(imageField.value!, { src: "/a", mediaId: "m1" })).toBeTruthy();
  });
});

describe("link", () => {
  it("flags unsafe schemes and toggles new tab", () => {
    const onChange = vi.fn();
    const { rerender } = render(<LinkInput field={{ type: "link", label: "Href" }} name="href" value={{ href: "javascript:alert(1)" }} onChange={onChange} ctx={ctx} />);
    expect(screen.getByLabelText("Href").getAttribute("aria-invalid")).toBe("true");
    rerender(<LinkInput field={{ type: "link", label: "Href" }} name="href" value={{ href: "/about" }} onChange={onChange} ctx={ctx} />);
    fireEvent.click(screen.getByRole("switch", { name: "Open in new tab" }));
    expect(onChange).toHaveBeenLastCalledWith({ href: "/about", target: "_blank" });
    expect(() => parseStandard(linkField.value!, { href: "javascript:x" })).toThrow(/unsafe/);
  });
});

describe("icon", () => {
  it("searches lucide names and selects one", async () => {
    const onChange = vi.fn();
    render(<IconInput field={{ type: "icon", label: "Glyph" }} name="icon" value="" onChange={onChange} ctx={ctx} />);
    fireEvent.click(screen.getByLabelText("Glyph: choose icon"));
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Search icons"), { target: { value: "arrow-right" } });
    });
    const options = screen.getAllByRole("option");
    expect(options.length).toBeGreaterThan(0);
    expect(options.every((o) => o.getAttribute("aria-label")!.includes("arrow-right"))).toBe(true);
    fireEvent.click(screen.getByRole("option", { name: "arrow-right" }));
    expect(onChange).toHaveBeenCalledWith("arrow-right");
  });
});

describe("spacing", () => {
  it("sets one side, or all sides when linked; converts to token CSS", () => {
    const onChange = vi.fn();
    const { rerender } = render(<SpacingInput field={{ type: "spacing", label: "Spacing" }} name="sp" value={null} onChange={onChange} ctx={ctx} />);
    fireEvent.change(screen.getByLabelText("padding top"), { target: { value: "4" } });
    expect(onChange).toHaveBeenLastCalledWith({ padding: { top: "4", right: "0", bottom: "0", left: "0" } });
    const linked = { padding: { top: "2", right: "2", bottom: "2", left: "2" } } as const;
    rerender(<SpacingInput field={{ type: "spacing", label: "Spacing" }} name="sp" value={linked} onChange={onChange} ctx={ctx} />);
    expect(screen.getByRole("button", { name: "Link margin and padding sides" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText("padding left"), { target: { value: "8" } });
    expect(onChange).toHaveBeenLastCalledWith({ padding: { top: "8", right: "8", bottom: "8", left: "8" } });
    expect(spacingStyle(linked)).toEqual({ paddingTop: "var(--pagekit-space-2)", paddingRight: "var(--pagekit-space-2)", paddingBottom: "var(--pagekit-space-2)", paddingLeft: "var(--pagekit-space-2)" });
    expect(() => parseStandard(spacingField.value!, { padding: { top: "5", right: "0", bottom: "0", left: "0" } })).toThrow();
  });
});

describe("transport-backed UIs", () => {
  it("image uploads through ctx.transport.uploadAsset and keeps typed alt text", async () => {
    const onChange = vi.fn();
    const uploadAsset = vi.fn(async () => ({ src: "/u/a.png", width: 10, height: 5, alt: "a" }));
    render(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={{ src: "", alt: "Typed" }} onChange={onChange} ctx={{ portalContainer: null, transport: { uploadAsset } }} />);
    const file = new File([new Uint8Array(4)], "a.png", { type: "image/png" });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Hero file"), { target: { files: [file] } });
    });
    expect(uploadAsset).toHaveBeenCalledWith(file);
    expect(onChange).toHaveBeenLastCalledWith({ src: "/u/a.png", width: 10, height: 5, alt: "Typed" });
  });

  it("image shows upload errors and hides the button without a transport", async () => {
    const uploadAsset = vi.fn(async () => { throw new Error("Too big"); });
    const { unmount } = render(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={null} onChange={() => {}} ctx={{ portalContainer: null, transport: { uploadAsset } }} />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Hero file"), { target: { files: [new File(["x"], "x.png", { type: "image/png" })] } });
    });
    expect(screen.getByRole("alert").textContent).toBe("Too big");
    unmount();
    render(<ImageInput field={{ type: "image", label: "Hero" }} name="img" value={null} onChange={() => {}} ctx={{ portalContainer: null }} />);
    expect(screen.queryByText("Upload image")).toBeNull();
  });

  it("link page picker lists pages from ctx.transport.listPages and sets the path", async () => {
    const onChange = vi.fn();
    const listPages = vi.fn(async (q?: { search?: string }) =>
      [{ id: "1", title: "Home", slug: "home" }, { id: "2", title: "Pricing", slug: "pricing" }].filter((p) => !q?.search || p.slug.includes(q.search)));
    render(<LinkInput field={{ type: "link", label: "Href" }} name="href" value={null} onChange={onChange} ctx={{ portalContainer: null, transport: { listPages } }} />);
    fireEvent.click(screen.getByLabelText("Href: choose link"));
    expect(await screen.findByRole("option", { name: /Pricing/ })).toBeTruthy();
    // A single provider: no source tabs.
    expect(screen.queryByRole("radiogroup", { name: "Link source" })).toBeNull();
    fireEvent.click(screen.getByRole("option", { name: /Pricing/ }));
    expect(onChange).toHaveBeenLastCalledWith({ href: "/pricing", ref: { provider: "pages", id: "2" } });
  });

  describe("link providers (#36)", () => {
    const products = (): LinkProvider & { calls: Array<{ query: string; cursor?: string; aborted: () => boolean }> } => {
      const calls: Array<{ query: string; cursor?: string; aborted: () => boolean }> = [];
      const all = Array.from({ length: 5 }, (_, i) => ({ ref: { provider: "products", id: `p${i}` }, title: `Shoe ${i}`, href: `/products/shoe-${i}`, group: i < 3 ? "Shoes" : "Socks" }));
      return {
        id: "products", label: "Products", calls,
        async search({ query, cursor, signal }) {
          calls.push({ query, ...(cursor ? { cursor } : {}), aborted: () => !!signal?.aborted });
          const hits = all.filter((p) => p.title.toLowerCase().includes(query.toLowerCase()));
          const start = cursor ? Number(cursor) : 0;
          return { items: [...hits.slice(start, start + 3), { ref: { provider: "products", id: "evil" }, title: "Evil", href: "javascript:alert(1)" }], ...(start + 3 < hits.length ? { cursor: String(start + 3) } : {}) };
        },
      };
    };
    const pages: LinkProvider = { id: "pages", label: "Pages", async search() { return { items: [{ ref: { provider: "pages", id: "1" }, title: "Home", href: "/home" }] }; } };

    it("shows a tab per provider, grouped results, drops unsafe hrefs, pages with Load more, stores the ref", async () => {
      const onChange = vi.fn();
      const p = products();
      render(<LinkInput field={{ type: "link", label: "Href" }} name="href" value={null} onChange={onChange} ctx={{ portalContainer: null, transport: { links: [pages, p] } }} />);
      fireEvent.click(screen.getByLabelText("Href: choose link"));
      expect(await screen.findByRole("option", { name: /Home/ })).toBeTruthy();
      fireEvent.click(screen.getByRole("radio", { name: "Products" }));
      expect(await screen.findByRole("group", { name: "Shoes" })).toBeTruthy();
      expect(screen.getAllByRole("option")).toHaveLength(3);
      expect(screen.queryByRole("option", { name: /Evil/ })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Load more" }));
      expect(await screen.findByRole("group", { name: "Socks" })).toBeTruthy();
      expect(screen.getAllByRole("option")).toHaveLength(5);
      expect(p.calls.at(-1)).toMatchObject({ query: "", cursor: "3" });
      fireEvent.click(screen.getByRole("option", { name: /Shoe 4/ }));
      expect(onChange).toHaveBeenLastCalledWith({ href: "/products/shoe-4", ref: { provider: "products", id: "p4" } });
    });

    it("searches asynchronously and aborts the superseded request", async () => {
      const p = products();
      render(<LinkInput field={{ type: "link", label: "Href", providers: ["products"] }} name="href" value={null} onChange={() => {}} ctx={{ portalContainer: null, transport: { links: [pages, p] } }} />);
      fireEvent.click(screen.getByLabelText("Href: choose link"));
      await screen.findAllByRole("option");
      expect(screen.queryByRole("radiogroup", { name: "Link source" })).toBeNull(); // per-field providers: only products
      const search = screen.getByLabelText("Search Products");
      fireEvent.change(search, { target: { value: "shoe 1" } });
      fireEvent.change(search, { target: { value: "shoe 2" } });
      await waitFor(() => expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([expect.stringContaining("Shoe 2")]));
      expect(p.calls.map((c) => c.query)).toEqual(["", "shoe 2"]); // debounced: "shoe 1" never fired
    });

    it("manual URL entry still works and drops the ref; Unlink keeps the href", () => {
      const onChange = vi.fn();
      const value = { href: "/products/shoe-1", ref: { provider: "products", id: "p1" } };
      const { rerender } = render(<LinkInput field={{ type: "link", label: "Href" }} name="href" value={value} onChange={onChange} ctx={{ portalContainer: null, transport: { links: [products()] } }} />);
      expect(screen.getByText("Linked to Products")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Href: unlink from products" }));
      expect(onChange).toHaveBeenLastCalledWith({ href: "/products/shoe-1" });
      rerender(<LinkInput field={{ type: "link", label: "Href" }} name="href" value={value} onChange={onChange} ctx={{ portalContainer: null }} />);
      fireEvent.change(screen.getByLabelText("Href"), { target: { value: "https://example.com" } });
      expect(onChange).toHaveBeenLastCalledWith({ href: "https://example.com" });
      expect(screen.queryByLabelText("Href: choose link")).toBeNull(); // no providers, no picker
    });

    it("value schema accepts an optional ref and keeps old values valid", () => {
      expect(linkValue.safeParse({ href: "/a" }).success).toBe(true);
      expect(linkValue.safeParse({ href: "/a", ref: { provider: "products", id: "p1" } }).success).toBe(true);
      expect(linkValue.safeParse({ href: "/a", ref: { provider: "", id: "p1" } }).success).toBe(false);
    });
  });
});
