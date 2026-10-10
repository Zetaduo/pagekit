import { Text } from "@astryxdesign/core";
import { createUsePuck } from "@puckeditor/core";
import {
    BoxIcon,
    Columns3Icon,
    GalleryHorizontalEndIcon,
    HashIcon,
    HeadingIcon,
    ImageIcon,
    LayoutGridIcon,
    MinusIcon,
    PanelsTopLeftIcon,
    Rows3Icon,
    SparklesIcon,
    SquareIcon,
    TextIcon,
    TypeIcon,
    VideoIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const usePuck = createUsePuck();

const ComponentIcons:
    Record<string, LucideIcon> = {
    WhatsNewCarousel: GalleryHorizontalEndIcon,
    HomeBento: LayoutGridIcon,
    StudioCards: PanelsTopLeftIcon,
    McpAstraBanner: SparklesIcon,
    PluginPanel: Rows3Icon,
    OmniEffects: SparklesIcon,
    McpOrangeBanner: SparklesIcon,
    FeatureSplit: Columns3Icon,
    FeatureGrid: LayoutGridIcon,
    StatStrip: Rows3Icon,
    LogoCloud: PanelsTopLeftIcon,
    QuoteBand: TextIcon,
    CtaBanner: SparklesIcon,
    Heading: HeadingIcon,
    Text: TextIcon,
    Image: ImageIcon,
    Button: SquareIcon,
    Video: VideoIcon,
    Gallery: GalleryHorizontalEndIcon,
    Section: PanelsTopLeftIcon,
    Flex: Rows3Icon,
    Grid: LayoutGridIcon,
    Columns: Columns3Icon,
    Box: BoxIcon,
    Spacer: SquareIcon,
    Divider: MinusIcon,
}

function DrawerItemOverride({ name }: { name: string }) {
    const config = usePuck((s) => s.config);
    const componentName = String(name);

    const label =
        (config.components as Record<string, { label?: string } | undefined>)[
            componentName
        ]?.label ?? componentName;

    // Choose corresponding icon from your DRAWER_ICONS map, fallback to TypeIcon
    const Icon = ComponentIcons[componentName] ?? TypeIcon;

    return (
        <div className="flex aspect-square cursor-grab flex-col items-center justify-center gap-2 rounded-md bg-surface p-1.5 text-center ring-1 ring-inset ring-border transition-all hover:bg-muted hover:ring-accent active:cursor-grabbing select-none">
            <Icon
                className="size-5 text-muted-foreground transition-colors group-hover:text-accent"
                aria-hidden
                strokeWidth={1.5}
            />
            <Text
                type="supporting"
                color="secondary"
                className="w-full truncate text-[11px] font-medium leading-tight text-foreground/80 px-1"
            >
                {label}
            </Text>
        </div>
    );
}

export { ComponentIcons, DrawerItemOverride };