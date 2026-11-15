import { defineComponentSchema } from "@pagekitjs/core/schema";
import { alignOptions, opts, section, toggle } from "./schema-options";

export const headingSchema = defineComponentSchema({
  name: "Heading",
  category: "typography",
  icon: "heading",
  keywords: ["title", "h1", "h2"],
  fields: {
    text: { type: "text", contentEditable: true },
    level: { type: "select", options: (["h1", "h2", "h3", "h4", "h5", "h6"] as const).map((v) => ({ value: v, label: v.toUpperCase() })) },
    size: { type: "select", options: opts(["auto", "Auto"], ["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"], ["2xl", "2XL"], ["3xl", "3XL"], ["4xl", "4XL"]), ...section("Typography") },
    align: { type: "radio", options: alignOptions, ...section("Typography") },
  },
  defaultProps: { text: "Heading", level: "h2", size: "auto", align: "left" },
});

export const textSchema = defineComponentSchema({
  name: "Text",
  category: "typography",
  icon: "type",
  fields: {
    text: { type: "rich-text", headings: [2, 3, 4] },
    variant: { type: "select", options: opts(["body", "Body"], ["lead", "Lead"], ["small", "Small"], ["caption", "Caption"]) },
    align: { type: "radio", options: alignOptions },
  },
  defaultProps: { text: "Text", variant: "body", align: "left" },
});

export const paragraphSchema = defineComponentSchema({
  name: "Paragraph",
  category: "typography",
  icon: "pilcrow",
  keywords: ["rich text", "prose"],
  fields: { content: { type: "richtext", contentEditable: true }, align: { type: "radio", options: alignOptions } },
  defaultProps: { content: "<p>Write something…</p>", align: "left" },
});

export const quoteSchema = defineComponentSchema({
  name: "Quote",
  category: "typography",
  icon: "quote",
  keywords: ["blockquote", "testimonial"],
  fields: { quote: { type: "textarea", contentEditable: true }, cite: { type: "text", label: "Citation" } },
  defaultProps: { quote: "A quote worth sharing.", cite: "" },
});

export const listSchema = defineComponentSchema({
  name: "List",
  category: "typography",
  icon: "list",
  keywords: ["bullets", "ul", "ol"],
  fields: {
    items: { type: "array", arrayFields: { text: { type: "text" } }, defaultItemProps: { text: "Item" }, getItemSummary: (it: { text?: string } | undefined, i?: number) => it?.text || `Item ${(i ?? 0) + 1}` },
    ordered: toggle("Ordered"),
  },
  defaultProps: { items: [{ text: "First" }, { text: "Second" }, { text: "Third" }], ordered: false },
});

export const typographySchemas = [headingSchema, textSchema, paragraphSchema, quoteSchema, listSchema];
