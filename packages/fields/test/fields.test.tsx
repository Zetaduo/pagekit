import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createPagekit, parseStandard } from "@pagekitjs/core";
import { basicBlocks } from "@pagekitjs/blocks";
import { defaultFields, IconInput, ImageInput, imageField, LinkInput, linkField, SpacingInput, spacingField, spacingStyle } from "../src";

const ctx = { portalContainer: null };

describe("defaultFields", () => {
  it("registers every type the default blocks need", () => {
    const kit = createPagekit({ presets: [defaultFields, basicBlocks] });
    expect(kit.fields.types().sort()).toEqual(["code", "color", "date", "gradient", "icon", "image", "link", "responsive", "shadow", "spacing", "typography"]);
  });
});

describe("image", () => {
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
    fireEvent.click(screen.getByLabelText("Href: choose page"));
    expect(await screen.findByRole("option", { name: /Pricing/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: /Pricing/ }));
    expect(onChange).toHaveBeenLastCalledWith({ href: "/pricing" });
  });
});
