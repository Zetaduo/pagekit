import type { PagekitComponent, PagekitRegistry } from "@pagekit/core";
import { actionBlocks } from "./actions";
import { layoutBlocks } from "./layout";
import { mediaBlocks } from "./media";
import { typographyBlocks } from "./typography";

export * from "./layout";
export * from "./typography";
export * from "./actions";
export { ImageBlock, Video, Gallery, Icon, createEmbedBlock, mediaBlocks, type ImageProps, type VideoProps, type GalleryProps, type IconProps } from "./media";
export { parseVideoUrl, type VideoSource } from "./VideoEmbed";
export { pageRoot, PagekitRoot, tokenStyle, type PageRootProps, type PagekitRootProps, type FontPair, type TokenOverride } from "./pageRoot";
export { cn, type ImageValue, type LinkValue, type InjectedComponents } from "./util";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const reg = (components: PagekitComponent<any>[]): PagekitRegistry => ({ components });

/** Field types the default blocks use (provided by `@pagekit/fields` → `defaultFields`). */
export const BLOCK_FIELD_TYPES = ["image", "link", "icon"] as const;

/**
 * Default block preset: Layout, Typography, Actions, Media (Embed is opt-in via `createEmbedBlock`).
 * Editor kits: `createPagekit({ presets: [defaultFields, basicBlocks], root: pageRoot })`.
 * Render-only kits can skip the field UIs: `createPagekit({ presets: [basicBlocks], unknownFieldTypes: "ignore" })`.
 */
export const basicBlocks: PagekitRegistry = reg([...layoutBlocks, ...typographyBlocks, ...actionBlocks, ...mediaBlocks]);
export const layoutPreset = reg(layoutBlocks);
export const typographyPreset = reg(typographyBlocks);
export const actionsPreset = reg(actionBlocks);
export const mediaPreset = reg(mediaBlocks);

import type { ButtonGroupProps, ButtonProps } from "./actions";
import type { BoxProps, DividerProps, FlexProps, GridProps, MulticolumnProps, SectionProps, SpacerProps } from "./layout";
import type { GalleryProps, IconProps, ImageProps, VideoProps } from "./media";
import type { HeadingProps, ListProps, ParagraphProps, QuoteProps, TextProps } from "./typography";

/**
 * Props of every `basicBlocks` component, for the typed Register:
 * `pagekit.config` → `register: { extend: ["@pagekit/blocks#BasicBlocksProps"] }`.
 */
export interface BasicBlocksProps {
  Section: SectionProps; Box: BoxProps; Flex: FlexProps; Grid: GridProps; Multicolumn: MulticolumnProps; Spacer: SpacerProps; Divider: DividerProps;
  Heading: HeadingProps; Text: TextProps; Paragraph: ParagraphProps; Quote: QuoteProps; List: ListProps;
  Button: ButtonProps; ButtonGroup: ButtonGroupProps;
  Image: ImageProps; Video: VideoProps; Gallery: GalleryProps; Icon: IconProps;
}
