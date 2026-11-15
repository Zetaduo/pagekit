/**
 * `@pagekitjs/blocks` public API.
 * @packageDocumentation
 * @module @pagekitjs/blocks
 */
import { componentSchema, type ComponentSchema, type PagekitComponent, type PagekitRegistry } from "@pagekitjs/core";
import { actionBlocks } from "./actions";
import { layoutBlocks } from "./layout";
import { mediaBlocks } from "./media";
import { marketingBlocks } from "./marketing";
import { typographyBlocks } from "./typography";

export * from "./layout";
export * from "./typography";
export * from "./actions";
export * from "./marketing";
export { Cta, TextLink, Media, type CtaValue, type CtaVariant } from "./parts";
export { ImageBlock, Video, Gallery, Icon, createEmbedBlock, mediaBlocks, type ImageProps, type VideoProps, type GalleryProps, type IconProps } from "./media";
export { parseVideoUrl, type VideoSource } from "./VideoEmbed";
export { pageRoot, PagekitRoot, tokenStyle, type PageRootProps, type PagekitRootProps, type FontPair, type TokenOverride } from "./pageRoot";
export { MotionRuntime } from "./MotionRuntime";
export { CountUp } from "./CountUp";
export { cn, rvars, rcols, resolveHostLink, type ImageValue, type LinkValue, type InjectedComponents } from "./util";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const reg = (components: PagekitComponent<any>[]): PagekitRegistry => ({ components });

/** Field types the default blocks use (provided by `@pagekitjs/fields` → `defaultFields`). */
export const BLOCK_FIELD_TYPES = ["image", "link", "icon", "responsive", "gradient", "animation", "rich-text"] as const;

/**
 * Default block preset: Layout, Typography, Actions, Media, Marketing (Embed is opt-in via `createEmbedBlock`).
 * Editor kits: `createPagekit({ presets: [defaultFields, basicBlocks], root: pageRoot })`.
 * Render-only kits can skip the field UIs: `createPagekit({ presets: [basicBlocks], unknownFieldTypes: "ignore" })`.
 */
export const basicBlocks: PagekitRegistry = reg([...layoutBlocks, ...typographyBlocks, ...actionBlocks, ...mediaBlocks, ...marketingBlocks]);

/** Shared block contracts (fields, defaults, version) without the reference renders. */
export const basicBlockSchemas: readonly ComponentSchema[] = (basicBlocks.components ?? []).map((c) => componentSchema(c));
/** Reference renders keyed by component name. Pair with {@link basicBlockSchemas} or replace individual entries. */
export const basicBlockRenders: Record<string, PagekitComponent["render"]> = Object.fromEntries((basicBlocks.components ?? []).map((c) => [c.name, c.render]));
export const marketingPreset = reg(marketingBlocks);
export const layoutPreset = reg(layoutBlocks);
export const typographyPreset = reg(typographyBlocks);
export const actionsPreset = reg(actionBlocks);
export const mediaPreset = reg(mediaBlocks);

import type { ButtonGroupProps, ButtonProps } from "./actions";
import type { BoxProps, DividerProps, FlexProps, GridProps, MulticolumnProps, SectionProps, SpacerProps } from "./layout";
import type { GalleryProps, IconProps, ImageProps, VideoProps } from "./media";
import type { HeadingProps, ListProps, ParagraphProps, QuoteProps, TextProps } from "./typography";
import type { AccordionProps, BannerProps, CardsProps, CTAProps, FAQProps, FeatureGridProps, FooterProps, FormProps, HeroProps, LogoCloudProps, NavHeaderProps, PricingProps, StatsProps, StepsProps, TabsProps, TestimonialProps, TestimonialsProps } from "./marketing";

/**
 * Props of every `basicBlocks` component, for the typed Register:
 * `pagekit.config` → `register: { extend: ["@pagekitjs/blocks#BasicBlocksProps"] }`.
 */
export interface BasicBlocksProps {
  Section: SectionProps; Box: BoxProps; Flex: FlexProps; Grid: GridProps; Multicolumn: MulticolumnProps; Spacer: SpacerProps; Divider: DividerProps;
  Heading: HeadingProps; Text: TextProps; Paragraph: ParagraphProps; Quote: QuoteProps; List: ListProps;
  Button: ButtonProps; ButtonGroup: ButtonGroupProps;
  Image: ImageProps; Video: VideoProps; Gallery: GalleryProps; Icon: IconProps;
  Hero: HeroProps; NavHeader: NavHeaderProps; Footer: FooterProps; Banner: BannerProps; Cards: CardsProps; FeatureGrid: FeatureGridProps; Steps: StepsProps;
  Stats: StatsProps; LogoCloud: LogoCloudProps; Testimonial: TestimonialProps; Testimonials: TestimonialsProps; Pricing: PricingProps; CTA: CTAProps; FAQ: FAQProps; Accordion: AccordionProps;
  Tabs: TabsProps; Form: FormProps;
}
