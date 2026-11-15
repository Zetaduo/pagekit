import { animationAttrs, defineComponent, type AnimationValue, type Slot } from "@pagekitjs/core";
import type { CSSProperties } from "react";
import { boxSchema, dividerSchema, flexSchema, gridSchema, multicolumnSchema, sectionSchema, spacerSchema } from "./layout.schema";
import { cn, gapClass, toneClass, withStyle, type Size, type Tone } from "./util";

const padY: Record<Size, string> = { none: "py-0", sm: "py-6", md: "py-12", lg: "py-20", xl: "py-32" };
const pad: Record<Size, string> = { none: "p-0", sm: "p-3", md: "p-6", lg: "p-10", xl: "p-16" };
type Width = "sm" | "md" | "lg" | "xl" | "full";
const maxW: Record<Width, string> = { sm: "max-w-pk-sm", md: "max-w-pk-md", lg: "max-w-pk-lg", xl: "max-w-pk-xl", full: "max-w-none" };
type Radius = "none" | "sm" | "md" | "lg" | "xl";
const radius: Record<Radius, string> = { none: "rounded-none", sm: "rounded-pk-sm", md: "rounded-pk-md", lg: "rounded-pk-lg", xl: "rounded-pk-xl" };

export interface SectionProps { content: Slot; background: Tone; paddingY: Size; maxWidth: Width; anchorId?: string; animation?: AnimationValue | null }
export const Section = defineComponent<SectionProps>({
  ...sectionSchema as any,
  render: ({ content: Content, background, paddingY, maxWidth, anchorId, animation }) => (
    <section data-pk="Section" id={anchorId || undefined} {...withStyle(animationAttrs(animation))} className={cn("w-full px-4 sm:px-6", padY[paddingY], toneClass[background])}>
      <Content className={cn("mx-auto w-full space-y-4", maxW[maxWidth])} />
    </section>
  ),
});

export interface BoxProps { content: Slot; padding: Size; radius: Radius; border: boolean; background: Tone; shadow: "none" | "sm" | "md" | "lg"; animation?: AnimationValue | null }
const shadow = { none: "", sm: "shadow-pk-sm", md: "shadow-pk-md", lg: "shadow-pk-lg" } as const;
export const Box = defineComponent<BoxProps>({
  ...boxSchema as any,
  render: ({ content: Content, padding, radius: r, border, background, shadow: s, animation }) => (
    // Slot components only accept className/style/etc., so data-pk goes on a wrapper.
    <div data-pk="Box" {...withStyle(animationAttrs(animation))} className={cn(pad[padding], radius[r], border && "border border-pk-border", toneClass[background], shadow[s])}>
      <Content className="min-h-8" />
    </div>
  ),
});

type Dir = "row" | "column";
type Justify = "start" | "center" | "end" | "between";
type Items = "start" | "center" | "end" | "stretch";
const justify: Record<Justify, string> = { start: "justify-start", center: "justify-center", end: "justify-end", between: "justify-between" };
const items: Record<Items, string> = { start: "items-start", center: "items-center", end: "items-end", stretch: "items-stretch" };
export interface FlexProps { items: Slot; direction: Dir; wrap: boolean; gap: Size; justify: Justify; align: Items }
export const Flex = defineComponent<FlexProps>({
  ...flexSchema as any,
  render: ({ items: Items, direction, wrap, gap, justify: j, align }) => (
    // Slot collision axis follows the direction (roadmap §9).
    <div data-pk="Flex"><Items collisionAxis={direction === "row" ? "x" : "y"} className={cn("flex", direction === "row" ? "flex-row" : "flex-col", wrap && "flex-wrap", gapClass[gap], justify[j], items[align])} /></div>
  ),
});

export interface GridProps { items: Slot; columns: number; gap: Size; minItemWidth?: string }
export const Grid = defineComponent<GridProps>({
  ...gridSchema as any,
  render: ({ items: Items, columns, gap, minItemWidth }) => {
    const n = Math.min(12, Math.max(1, Math.round(columns || 1)));
    // Runtime values go through CSS variables + arbitrary-property utilities (roadmap §9 rules).
    const style = { "--pk-cols": n, "--pk-min": minItemWidth || "0px" } as CSSProperties;
    return (
      <div data-pk="Grid"><Items
        collisionAxis="dynamic"
        style={style}
        className={cn(
          "grid grid-cols-1",
          minItemWidth ? "grid-cols-[repeat(auto-fill,minmax(min(var(--pk-min),100%),1fr))]" : "sm:grid-cols-[repeat(var(--pk-cols),minmax(0,1fr))]",
          gapClass[gap],
        )}
      /></div>
    );
  },
});

type Bp = "sm" | "md" | "lg" | "never";
const stackRow: Record<Bp, string> = { sm: "sm:grid-cols-12", md: "md:grid-cols-12", lg: "lg:grid-cols-12", never: "grid-cols-12" };
const stackSpan: Record<Bp, string> = { sm: "sm:col-span-(--pk-span)", md: "md:col-span-(--pk-span)", lg: "lg:col-span-(--pk-span)", never: "col-span-(--pk-span)" };
export interface MulticolumnProps { columns: { span: number; content: Slot }[]; gap: Size; stackBelow: Bp }
export const Multicolumn = defineComponent<MulticolumnProps>({
  ...multicolumnSchema as any,
  render: ({ columns, gap, stackBelow }) => (
    <div data-pk="Multicolumn" className={cn("grid grid-cols-1", stackRow[stackBelow], gapClass[gap])}>
      {columns.map(({ span, content: Content }, i) => (
        <Content key={i} className={stackSpan[stackBelow]} style={{ "--pk-span": Math.min(12, Math.max(1, span || 6)) } as CSSProperties} />
      ))}
    </div>
  ),
});

type SpaceKey = "1" | "2" | "4" | "8" | "12" | "16" | "24";
const space: Record<SpaceKey, string> = { "1": "h-1", "2": "h-2", "4": "h-4", "8": "h-8", "12": "h-12", "16": "h-16", "24": "h-24" };
export interface SpacerProps { size: SpaceKey }
export const Spacer = defineComponent<SpacerProps>({
  ...spacerSchema as any,
  render: ({ size }) => <div data-pk="Spacer" aria-hidden className={cn("w-full", space[size])} />,
});

type Line = "solid" | "dashed" | "dotted";
const lineStyle: Record<Line, string> = { solid: "border-solid", dashed: "border-dashed", dotted: "border-dotted" };
const thickness = { "1": "border-t", "2": "border-t-2", "4": "border-t-4" } as const;
const lineColor = { border: "border-pk-border", fg: "border-pk-fg", primary: "border-pk-primary" } as const;
export interface DividerProps { style: Line; thickness: keyof typeof thickness; color: keyof typeof lineColor }
export const Divider = defineComponent<DividerProps>({
  ...dividerSchema as any,
  render: ({ style, thickness: t, color }) => <hr data-pk="Divider" className={cn("my-4 w-full border-0", thickness[t], lineStyle[style], lineColor[color])} />,
});

export const layoutBlocks = [Section, Box, Flex, Grid, Multicolumn, Spacer, Divider];
