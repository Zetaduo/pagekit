import { createPagekit, type Data } from "@pagekitjs/core";
import { basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { defaultFields } from "@pagekitjs/fields";

/** Editor + render kit with every default block and field. Deterministic fonts for screenshots. */
export const kit = createPagekit({
  presets: [defaultFields, basicBlocks],
  root: pageRoot as never,
});

// Local, deterministic images (no network in screenshots).
const svg = (fill: string, label: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450"><rect width="800" height="450" fill="${fill}"/><text x="400" y="240" font-family="sans-serif" font-size="40" text-anchor="middle" fill="#fff">${label}</text></svg>`)}`;
export const IMAGES = [svg("#6366f1", "One"), svg("#0ea5e9", "Two"), svg("#10b981", "Three"), svg("#f59e0b", "Four")];

/** Deterministic font for screenshots, applied through the root's token overrides. */
export const FONT_TOKENS = [{ token: "--pagekit-font-sans", value: "Inter, sans-serif" }];

let n = 0;
type Node = { type: string; props: Record<string, unknown> };
export const node = (type: string, props: Record<string, unknown> = {}): Node => ({
  type,
  props: { ...(kit.editorConfig.components[type]!.defaultProps as object), id: `${type}-${++n}`, ...props },
});

/** One page exercising every block (incl. nested slots). */
export function catalogueData(theme: "light" | "dark" = "light"): Data {
  n = 0;
  return {
    root: { props: { ...pageRoot.defaultProps, theme, title: "Catalogue", tokens: FONT_TOKENS } },
    content: [
      node("Section", {
        paddingY: "lg",
        background: "muted",
        content: [
          node("Heading", { text: "Every default block", level: "h1", align: "center" }),
          node("Text", { text: "Layout, typography, actions and media rendered from one page.", variant: "lead", align: "center" }),
          node("Spacer", { size: "4" }),
          node("Flex", { justify: "center", items: [node("Button", { label: "Primary", icon: "arrow-right" }), node("Button", { label: "Outline", variant: "outline" })] }),
        ],
      }),
      node("Section", {
        content: [
          node("Multicolumn", {
            columns: [
              { span: 7, content: [node("Heading", { text: "Multicolumn", level: "h2" }), node("Paragraph", { content: "<p>Rich text with <strong>bold</strong>, <em>italic</em> and a <a href=\"#\">link</a>.</p><ul><li>One</li><li>Two</li></ul>" })] },
              { span: 5, content: [node("Box", { background: "surface", content: [node("Quote", { quote: "Pages that stay in their box.", cite: "pagekit" })] })] },
            ],
          }),
          node("Divider", {}),
          node("Grid", { columns: 3, items: [1, 2, 3].map((i) => node("Box", { content: [node("Icon", { icon: ["star", "zap", "heart"][i - 1] }), node("Heading", { text: `Card ${i}`, level: "h3" }), node("List", { items: [{ text: "Alpha" }, { text: "Beta" }], ordered: i === 2 })] })) }),
          node("Spacer", { size: "8" }),
          node("Image", { image: { src: IMAGES[0], alt: "Sample", width: 800, height: 450 }, caption: "Image with caption" }),
          node("Image", { image: null, aspect: "4/3", caption: "Empty image (placeholder)" }),
          node("Spacer", { size: "8" }),
          node("Gallery", { images: IMAGES.slice(1).map((src, i) => ({ image: { src, alt: `G${i}` } })), aspect: "4/3" }),
          node("Spacer", { size: "8" }),
          node("Video", { url: "", title: "Empty video" }),
          node("Spacer", { size: "8" }),
          node("ButtonGroup", { align: "center" }),
        ],
      }),
    ],
  } as unknown as Data;
}

export const BLOCK_NAMES = Object.keys(kit.editorConfig.components);

/** Phase 6b: a full marketing page exercising every extended block (render.html?page=marketing). */
export function marketingData(theme: "light" | "dark" = "light"): Data {
  n = 0;
  const img = (i: number, alt: string, focal?: { x: number; y: number }) => ({ src: IMAGES[i]!, alt, width: 800, height: 450, ...(focal ? { focal } : {}) });
  return {
    root: { props: { ...pageRoot.defaultProps, theme, title: "Marketing", tokens: FONT_TOKENS } },
    content: [
      node("Banner", {}),
      node("NavHeader", {}),
      node("Hero", { layout: "split", image: img(0, "Product screenshot", { x: 0.3, y: 0.5 }), gradient: null }),
      node("LogoCloud", {}),
      node("FeatureGrid", {}),
      node("Hero", { layout: "background", eyebrow: "Showcase", title: "Image background hero", subtitle: "Token scrim keeps text readable in both themes.", image: img(1, ""), minHeight: "md", animation: { preset: "fade-up", trigger: "in-view", stagger: 90, parallax: 0.3 } }),
      node("Cards", { items: [0, 2, 3].map((i, k) => ({ image: img(i, `Card ${k + 1}`), title: `Card ${k + 1}`, body: "A short description of what this card is about.", link: { href: "#" }, linkLabel: "Read more" })) }),
      node("Steps", { background: "muted" }),
      node("Stats", {}),
      node("LogoCloud", { layout: "marquee", title: "Also in a marquee" }),
      node("Section", { content: [node("Tabs", {})] }),
      node("Testimonial", { background: "surface" }),
      node("Testimonial", { layout: "card", rating: 4, name: "Grace Hopper", role: "CTO, Compiler Co" }),
      node("Testimonials", { background: "muted" }),
      node("Pricing", {}),
      node("Section", { content: [node("Accordion", {})] }),
      node("FAQ", { background: "muted" }),
      node("Section", { maxWidth: "md", content: [node("Form", {})] }),
      node("CTA", {}),
      node("CTA", { style: "band", layout: "inline", background: "surface", gradient: { kind: "linear", angle: 90, stops: [{ color: "token:surface", at: 0 }, { color: "token:muted", at: 100 }] } }),
      node("Footer", {}),
    ],
  } as unknown as Data;
}
export const MARKETING_BLOCKS = ["Hero", "NavHeader", "Footer", "Banner", "Cards", "FeatureGrid", "Steps", "Stats", "LogoCloud", "Testimonial", "Testimonials", "Pricing", "CTA", "FAQ", "Accordion", "Tabs", "Form"];
export const pageData = (page: string | null, theme: "light" | "dark" = "light") => (page === "marketing" ? marketingData(theme) : catalogueData(theme));
