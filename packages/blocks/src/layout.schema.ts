import { defineComponentSchema } from "@pagekitjs/core/schema";
import { motionField, opts, section, sizeOptions, toggle, toneOptions } from "./schema-options";

const radiusOptions = opts(["none", "None"], ["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"]);
const widthOptions = opts(["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"], ["full", "Full"]);

export const sectionSchema = defineComponentSchema({
  name: "Section",
  category: "layout",
  icon: "rows-3",
  keywords: ["band", "container", "wrapper"],
  fields: {
    content: { type: "slot" },
    background: { type: "select", options: toneOptions, ...section("Background") },
    paddingY: { type: "select", label: "Vertical padding", options: sizeOptions, ...section("Spacing") },
    maxWidth: { type: "select", label: "Max width", options: widthOptions, ...section("Size") },
    anchorId: { type: "text", label: "Anchor ID", ...section("Content") },
    animation: motionField({ interactions: false }),
  },
  defaultProps: { content: [], background: "none", paddingY: "md", maxWidth: "lg", animation: null },
});

export const boxSchema = defineComponentSchema({
  name: "Box",
  category: "layout",
  icon: "square",
  keywords: ["container", "card", "wrapper"],
  fields: {
    content: { type: "slot" },
    padding: { type: "select", options: sizeOptions },
    radius: { type: "select", options: radiusOptions },
    border: toggle("Border"),
    background: { type: "select", options: toneOptions },
    shadow: { type: "select", options: opts(["none", "None"], ["sm", "S"], ["md", "M"], ["lg", "L"]) },
    animation: motionField(),
  },
  defaultProps: { content: [], padding: "md", radius: "lg", border: true, background: "none", shadow: "none", animation: null },
});

export const flexSchema = defineComponentSchema({
  name: "Flex",
  category: "layout",
  icon: "columns-3",
  keywords: ["row", "stack"],
  fields: {
    items: { type: "slot" },
    direction: { type: "radio", options: opts(["row", "Row"], ["column", "Column"]) },
    wrap: toggle("Wrap"),
    gap: { type: "select", options: sizeOptions },
    justify: { type: "select", options: opts(["start", "Start"], ["center", "Center"], ["end", "End"], ["between", "Space between"]) },
    align: { type: "select", options: opts(["start", "Start"], ["center", "Center"], ["end", "End"], ["stretch", "Stretch"]) },
  },
  defaultProps: { items: [], direction: "row", wrap: true, gap: "md", justify: "start", align: "stretch" },
});

export const gridSchema = defineComponentSchema({
  name: "Grid",
  category: "layout",
  icon: "layout-grid",
  fields: {
    items: { type: "slot" },
    columns: { type: "number", min: 1, max: 12 },
    gap: { type: "select", options: sizeOptions },
    minItemWidth: { type: "text", label: "Min item width (e.g. 16rem, auto-fills)" },
  },
  defaultProps: { items: [], columns: 3, gap: "md" },
});

export const multicolumnSchema = defineComponentSchema({
  name: "Multicolumn",
  category: "layout",
  icon: "columns-2",
  keywords: ["columns", "split"],
  fields: {
    columns: {
      type: "array",
      min: 1,
      max: 6,
      arrayFields: { span: { type: "number", label: "Span (of 12)", min: 1, max: 12 }, content: { type: "slot" } },
      defaultItemProps: { span: 6, content: [] },
      getItemSummary: (item: { span?: number } | undefined, i?: number) => `Column ${(i ?? 0) + 1} (${item?.span ?? 6}/12)`,
    },
    gap: { type: "select", options: sizeOptions },
    stackBelow: { type: "select", label: "Stack below", options: opts(["sm", "Small"], ["md", "Medium"], ["lg", "Large"], ["never", "Never"]) },
  },
  defaultProps: { columns: [{ span: 6, content: [] }, { span: 6, content: [] }], gap: "md", stackBelow: "md" },
});

const spacerSizes = ["1", "2", "4", "8", "12", "16", "24"] as const;
export const spacerSchema = defineComponentSchema({
  name: "Spacer",
  category: "layout",
  icon: "move-vertical",
  fields: { size: { type: "select", options: spacerSizes.map((k) => ({ value: k, label: `${Number(k) * 4}px` })) } },
  defaultProps: { size: "8" },
});

export const dividerSchema = defineComponentSchema({
  name: "Divider",
  category: "layout",
  icon: "minus",
  keywords: ["hr", "rule", "separator"],
  fields: {
    style: { type: "radio", options: opts(["solid", "Solid"], ["dashed", "Dashed"], ["dotted", "Dotted"]) },
    thickness: { type: "radio", options: opts(["1", "1px"], ["2", "2px"], ["4", "4px"]) },
    color: { type: "select", options: opts(["border", "Border"], ["fg", "Text"], ["primary", "Primary"]) },
  },
  defaultProps: { style: "solid", thickness: "1", color: "border" },
});

export const layoutSchemas = [sectionSchema, boxSchema, flexSchema, gridSchema, multicolumnSchema, spacerSchema, dividerSchema];
