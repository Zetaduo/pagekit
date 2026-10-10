import { createPagekit, type Data } from "@pagekit/core";
import { basicBlocks, pageRoot } from "@pagekit/blocks";
import { defaultFields } from "@pagekit/fields";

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
