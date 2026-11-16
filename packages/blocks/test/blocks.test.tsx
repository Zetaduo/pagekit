// @vitest-environment node
import { iconNames } from "lucide-react/dynamic.mjs";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createPagekit, placeholderSrc, type Data } from "@pagekitjs/core";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { basicBlocks, BLOCK_FIELD_TYPES, createEmbedBlock, LEGACY_COMPONENTS_WARNING, pageRoot, parseVideoUrl } from "../src";

// Render-only kit: no field UIs imported (blocks reference image/link/icon by type name only).
const kit = createPagekit({ presets: [basicBlocks], root: pageRoot as never, unknownFieldTypes: "ignore" });
const names = Object.keys(kit.editorConfig.components);

let n = 0;
const node = (type: string, props: Record<string, unknown> = {}) => ({
  type,
  props: { ...(kit.editorConfig.components[type]!.defaultProps as object), id: `${type}-${n++}`, ...props },
});
const html = async (content: unknown[], metadata?: Record<string, unknown>) => {
  const data = await resolvePage({ root: { props: {} }, content } as unknown as Data, kit);
  return renderToStaticMarkup(<PageRender kit={kit} data={data} wrap={false} {...(metadata ? { metadata } : {})} />);
};

describe("basicBlocks", () => {
  it("contains the Phase 2 block set with categories and icons", () => {
    expect(names).toEqual(["Section", "Box", "Flex", "Grid", "Multicolumn", "Spacer", "Divider", "Heading", "Text", "Paragraph", "Quote", "List", "Button", "ButtonGroup", "Image", "Video", "Gallery", "Icon",
      "Hero", "NavHeader", "Footer", "Banner", "Cards", "FeatureGrid", "Steps", "Stats", "LogoCloud", "Testimonial", "Testimonials", "Pricing", "CTA", "FAQ", "Accordion", "Tabs", "Form"]);
    for (const name of names) {
      const meta = kit.meta(name)!;
      expect(meta.icon, name).toBeTruthy();
      expect((iconNames as readonly string[]).includes(meta.icon!), `${name} icon ${meta.icon}`).toBe(true);
      expect(["layout", "typography", "actions", "media", "marketing"]).toContain(meta.category);
    }
    expect(Object.keys(kit.categories)).toEqual(["layout", "typography", "actions", "media", "marketing"]);
    expect(BLOCK_FIELD_TYPES).toEqual(["image", "link", "icon", "responsive", "gradient", "animation", "rich-text"]);
  });

  it.each(names)("%s renders on the server with its default props and tags data-pk", async (name) => {
    const out = await html([node(name)]);
    expect(out).toContain(`data-pk="${name}"`);
  });

  it("renders slot children (Section > Flex > Heading, ButtonGroup defaults, Multicolumn columns)", async () => {
    const out = await html([
      node("Section", { content: [node("Flex", { items: [node("Heading", { text: "Nested", level: "h3" })] })] }),
      node("ButtonGroup"),
      node("Multicolumn", { columns: [{ span: 4, content: [node("Text", { text: "Left" })] }, { span: 8, content: [] }] }),
    ]);
    expect(out).toMatch(/<h3[^>]*>Nested<\/h3>/);
    expect(out.match(/data-pk="Button"/g)).toHaveLength(2);
    expect(out).toContain("--pk-span:4");
    expect(out).toContain("--pk-span:8");
    expect(out).toContain(">Left</p>");
  });

  it("Button renders an <a> with safe rel when href is set, and the host can inject Link/Image", async () => {
    expect(await html([node("Button", { href: { href: "/pricing", target: "_blank" } })])).toMatch(/<a[^>]*href="\/pricing"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Link = ({ href, children }: { href: string; children?: React.ReactNode }) => <a data-host-link href={href}>{children}</a>;
    const Image = (p: { src: string; alt: string }) => <img data-host-image src={p.src} alt={p.alt} />;
    const out = await html([node("Button", { href: { href: "/x" } }), node("Image", { image: { src: "/a.png", alt: "A" } })], { components: { Link, Image } });
    expect(out).toContain("data-host-link");
    expect(out).toContain("data-host-image");
    expect(warn).toHaveBeenCalledWith(LEGACY_COMPONENTS_WARNING);
    warn.mockRestore();
  });

  it("MediaAdapter.Image wins over metadata.components.Image", async () => {
    const Legacy = (p: { src: string; alt: string }) => <img data-legacy-image src={p.src} alt={p.alt} />;
    const AdapterImage = (p: { src: string; alt: string }) => <img data-adapter-image src={p.src} alt={p.alt} />;
    const withMedia = createPagekit({
      presets: [basicBlocks],
      root: pageRoot as never,
      unknownFieldTypes: "ignore",
      adapters: { media: { list: async () => ({ items: [] }), Image: AdapterImage } },
    });
    const data = await resolvePage({ root: { props: {} }, content: [node("Image", { image: { src: "/a.png", alt: "A" } })] } as unknown as Data, withMedia);
    const out = renderToStaticMarkup(<PageRender kit={withMedia} data={data} wrap={false} metadata={{ components: { Image: Legacy } }} />);
    expect(out).toContain("data-adapter-image");
    expect(out).not.toContain("data-legacy-image");
  });

  it("Grid passes columns through a CSS variable (no dynamic classes) and clamps them", async () => {
    expect(await html([node("Grid", { columns: 40 })])).toContain("--pk-cols:12");
    expect(await html([node("Grid", { minItemWidth: "16rem" })])).toContain("--pk-min:16rem");
  });

  it("List restores markers and keeps list semantics", async () => {
    const out = await html([node("List", { ordered: true })]);
    expect(out).toMatch(/<ol[^>]*role="list"[^>]*class="[^"]*list-decimal/);
  });

  it("Paragraph wraps rich text in .pk-prose", async () => {
    expect(await html([node("Paragraph", { content: "<p>Hi <strong>there</strong></p>" })])).toContain("pk-prose");
  });

  it("parses video URLs", () => {
    expect(parseVideoUrl("https://youtu.be/dQw4w9WgXcQ")).toEqual({ kind: "youtube", id: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1")).toEqual({ kind: "youtube", id: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://vimeo.com/76979871")).toEqual({ kind: "vimeo", id: "76979871" });
    expect(parseVideoUrl("/media/clip.mp4")).toEqual({ kind: "file", src: "/media/clip.mp4" });
    expect(parseVideoUrl("javascript:alert(1)")).toBeNull();
  });

  it("Embed is opt-in and always sanitizes", () => {
    const Embed = createEmbedBlock({ sanitize: (s) => s.replace(/<script[\s\S]*?<\/script>/g, "") });
    const k = createPagekit({ components: [Embed] });
    const out = renderToStaticMarkup(<PageRender kit={k} data={{ root: { props: {} }, content: [{ type: "Embed", props: { id: "e", html: "<b>ok</b><script>x()</script>", aspect: "auto" } }] }} />);
    expect(out).toContain("<b>ok</b>");
    expect(out).not.toContain("<script");
    expect(names).not.toContain("Embed");
  });

  it("an editor kit without defaultFields fails loudly (fields are required in editor kits)", () => {
    expect(() => createPagekit({ presets: [basicBlocks] })).toThrow(/unknown field type "(animation" in Section\.animation|rich-text" in Text\.text)/);
  });

describe("Text (#29 rich text)", () => {
  it("renders legacy plain strings exactly as before", async () => {
    const out = await html([node("Text", { text: "Line 1\nLine <b>2</b>" })]);
    expect(out).toContain("whitespace-pre-line");
    expect(out).toContain("Line 1\nLine &lt;b&gt;2&lt;/b&gt;");
  });
  it("renders documents on the server, sanitised, with no editor code", async () => {
    const text = { type: "doc", content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Hi" }] },
      { type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }, { type: "bold" }] }] },
      { type: "image", attrs: { src: "/a.png", alt: "A" } },
    ] };
    const out = await html([node("Text", { text })]);
    expect(out).toContain('<div data-pk="Text" class="pk-prose');
    expect(out).toContain("<h2>Hi</h2><p><strong>x</strong></p>");
    expect(out).toContain('<img src="/a.png" alt="A"');
    expect(out).not.toContain("javascript:");
    expect(out).not.toContain("ProseMirror");
  });
});
});

describe("placeholder images (empty src)", () => {
  const svg = (w: number, h: number) => placeholderSrc({ width: w, height: h, text: "Image" }).replace(/&/g, "&amp;");
  it("Image/Gallery/Hero split use the built-in SVG sized to the aspect ratio by default", async () => {
    const out = await html([node("Image"), node("Gallery"), node("Hero", { layout: "split" })]);
    expect(out).not.toContain("No image");
    expect(out).not.toContain("placehold.co");
    expect(out).toContain(`src="${svg(1200, 675)}"`);
    expect(out).toContain(`src="${svg(800, 800)}"`);
    expect(out).toContain(`src="${svg(1200, 900)}"`);
    expect(out).toContain('alt="Placeholder image"');
  });
  it("can be disabled, customised (e.g. placehold.co) or limited to the editor", async () => {
    expect(await html([node("Image")], { placeholderImage: false })).toContain("No image");
    const placehold = ({ width, height }: { width: number; height: number }) => `https://placehold.co/${width}x${height}/png?text=Image`;
    expect(await html([node("Image")], { placeholderImage: placehold })).toContain('src="https://placehold.co/1200x675/png?text=Image"');
    expect(await html([node("Image")], { placeholderImage: { scope: "editor" } })).toContain("No image");
  });
  it("placeholderSrc is a deterministic, escaped SVG data URI", () => {
    const a = placeholderSrc({ width: 300, height: 200 });
    expect(a).toBe(placeholderSrc({ width: 300, height: 200 }));
    expect(decodeURIComponent(a)).toMatch(/^data:image\/svg\+xml,<svg .*width="300" height="200".*300 × 200<\/text><\/svg>$/);
    expect(decodeURIComponent(placeholderSrc({ width: 10, height: 10, text: "<b>" }))).toContain("&#60;b&#62;");
  });
});
