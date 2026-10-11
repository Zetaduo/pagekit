import { defineComponent, isRichTextDoc, renderRichText, type RichTextValue } from "@pagekitjs/core";
import { alignOptions, cn, opts, textAlign, toggle, type Align, section } from "./util";

type Level = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
type HSize = "auto" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
// Scoped Preflight unstyles headings, so sizes come from this map (literal classes only).
const hSize: Record<Exclude<HSize, "auto">, string> = {
  sm: "text-lg", md: "text-xl", lg: "text-2xl", xl: "text-3xl", "2xl": "text-4xl", "3xl": "text-5xl", "4xl": "text-6xl",
};
const autoSize: Record<Level, Exclude<HSize, "auto">> = { h1: "3xl", h2: "xl", h3: "lg", h4: "md", h5: "sm", h6: "sm" };

export interface HeadingProps { text: string; level: Level; size: HSize; align: Align }
export const Heading = defineComponent<HeadingProps>({
  name: "Heading",
  category: "typography",
  icon: "heading",
  keywords: ["title", "h1", "h2"],
  fields: {
    text: { type: "text", contentEditable: true },
    level: { type: "select", options: (["h1", "h2", "h3", "h4", "h5", "h6"] as const).map((v) => ({ value: v, label: v.toUpperCase() })) },
    size: { type: "select", options: opts<HSize>(["auto", "Auto"], ["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"], ["2xl", "2XL"], ["3xl", "3XL"], ["4xl", "4XL"]), ...section("Typography") },
    align: { type: "radio", options: alignOptions, ...section("Typography") },
  },
  defaultProps: { text: "Heading", level: "h2", size: "auto", align: "left" },
  render: ({ text, level, size, align }) => {
    const Tag = level;
    return (
      <Tag data-pk="Heading" className={cn("font-pk-heading font-[number:var(--pagekit-heading-weight,600)] leading-tight tracking-tight text-balance", hSize[size === "auto" ? autoSize[level] : size], textAlign[align])}>
        {text}
      </Tag>
    );
  },
});

type Variant = "body" | "lead" | "small" | "caption";
const variant: Record<Variant, string> = {
  body: "text-base",
  lead: "text-xl text-pk-muted-fg",
  small: "text-sm",
  caption: "text-xs uppercase tracking-wide text-pk-muted-fg",
};
export interface TextProps { text: RichTextValue; variant: Variant; align: Align }
/**
 * Text (#29): a `rich-text` field. Plain strings saved by the former `textarea` field render exactly as before
 * (one `<p>`, line breaks kept); documents render through the sanitising server-safe `renderRichText`.
 */
export const Text = defineComponent<TextProps>({
  name: "Text",
  category: "typography",
  icon: "type",
  fields: {
    text: { type: "rich-text", headings: [2, 3, 4] } as never,
    variant: { type: "select", options: opts<Variant>(["body", "Body"], ["lead", "Lead"], ["small", "Small"], ["caption", "Caption"]) },
    align: { type: "radio", options: alignOptions },
  },
  defaultProps: { text: "Text", variant: "body", align: "left" },
  render: ({ text, variant: v, align }) => isRichTextDoc(text) ? (
    <div data-pk="Text" className={cn("pk-prose leading-relaxed", variant[v], textAlign[align])}>{renderRichText(text, { headings: [2, 3, 4] })}</div>
  ) : (
    <p data-pk="Text" className={cn("leading-relaxed whitespace-pre-line", variant[v], textAlign[align])}>{text}</p>
  ),
});

export interface ParagraphProps { content: React.ReactNode; align: Align }
export const Paragraph = defineComponent<ParagraphProps>({
  name: "Paragraph",
  category: "typography",
  icon: "pilcrow",
  keywords: ["rich text", "prose"],
  fields: { content: { type: "richtext", contentEditable: true }, align: { type: "radio", options: alignOptions } },
  defaultProps: { content: "<p>Write something…</p>", align: "left" },
  render: ({ content, align }) => <div data-pk="Paragraph" className={cn("pk-prose", textAlign[align])}>{content}</div>,
});

export interface QuoteProps { quote: string; cite?: string }
export const Quote = defineComponent<QuoteProps>({
  name: "Quote",
  category: "typography",
  icon: "quote",
  keywords: ["blockquote", "testimonial"],
  fields: { quote: { type: "textarea", contentEditable: true }, cite: { type: "text", label: "Citation" } },
  defaultProps: { quote: "A quote worth sharing.", cite: "" },
  render: ({ quote, cite }) => (
    <figure data-pk="Quote" className="border-l-4 border-pk-primary pl-6">
      <blockquote className="text-xl leading-relaxed italic">{quote}</blockquote>
      {cite ? <figcaption className="mt-3 text-sm text-pk-muted-fg">— {cite}</figcaption> : null}
    </figure>
  ),
});

export interface ListProps { items: { text: string }[]; ordered: boolean }
export const List = defineComponent<ListProps>({
  name: "List",
  category: "typography",
  icon: "list",
  keywords: ["bullets", "ul", "ol"],
  fields: {
    items: { type: "array", arrayFields: { text: { type: "text" } }, defaultItemProps: { text: "Item" }, getItemSummary: (it, i) => it?.text || `Item ${(i ?? 0) + 1}` },
    ordered: toggle("Ordered"),
  },
  defaultProps: { items: [{ text: "First" }, { text: "Second" }, { text: "Third" }], ordered: false },
  render: ({ items, ordered }) => {
    const Tag = ordered ? "ol" : "ul";
    // Preflight removes list markers; restore them and keep list semantics (Safari drops them with list-style: none).
    return (
      <Tag data-pk="List" role="list" className={cn("space-y-1 pl-6", ordered ? "list-decimal" : "list-disc")}>
        {items.map((it, i) => <li key={i}>{it.text}</li>)}
      </Tag>
    );
  },
});

export const typographyBlocks = [Heading, Text, Paragraph, Quote, List];
