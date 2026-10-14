import { animationAttrs, animationItemAttrs, defineComponent, focalPosition, interactionAttrs, placeholderImageSrc, placeholderSize, type AnimationValue } from "@pagekitjs/core";
import { IconGlyph } from "./IconGlyph";
import { VideoEmbed } from "./VideoEmbed";
import { cn, injected, motionField, opts, toggle, type ImageValue } from "./util";

type Aspect = "auto" | "1/1" | "4/3" | "3/2" | "16/9" | "3/4" | "21/9";
const aspect: Record<Aspect, string> = {
  auto: "", "1/1": "aspect-square", "4/3": "aspect-[4/3]", "3/2": "aspect-[3/2]", "16/9": "aspect-video", "3/4": "aspect-[3/4]", "21/9": "aspect-[21/9]",
};
const aspectOptions = opts<Aspect>(["auto", "Original"], ["1/1", "1:1"], ["4/3", "4:3"], ["3/2", "3:2"], ["16/9", "16:9"], ["3/4", "3:4"], ["21/9", "21:9"]);
type Fit = "cover" | "contain";
const fit: Record<Fit, string> = { cover: "object-cover", contain: "object-contain" };
type Radius = "none" | "md" | "lg" | "xl";
const radius: Record<Radius, string> = { none: "rounded-none", md: "rounded-pk-md", lg: "rounded-pk-lg", xl: "rounded-pk-xl" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Img({ image, className, puck, ratio, width = 1200 }: { image: ImageValue | null | undefined; className: string; puck: any; ratio: Aspect; width?: number }) {
  if (!image?.src) {
    const src = placeholderImageSrc(puck?.metadata?.placeholderImage, { ...placeholderSize(ratio, width), text: "Image" }, !!puck?.isEditing);
    if (src) return <img src={src} alt={image?.alt || "Placeholder image"} data-pk-placeholder="" className={cn("bg-pk-muted", className)} loading="lazy" decoding="async" />;
    return <div className={cn("flex min-h-40 items-center justify-center bg-pk-muted text-sm text-pk-muted-fg", className)}>No image</div>;
  }
  const { Image } = injected(puck);
  const p = { src: image.src, alt: image.alt ?? "", className, style: { objectPosition: focalPosition(image.focal) }, ...(image.width ? { width: image.width } : {}), ...(image.height ? { height: image.height } : {}) };
  return Image ? <Image {...p} /> : <img {...p} loading="lazy" decoding="async" />;
}

export interface ImageProps { image: ImageValue | null; aspect: Aspect; fit: Fit; radius: Radius; caption?: string }
export const ImageBlock = defineComponent<ImageProps>({
  name: "Image",
  category: "media",
  icon: "image",
  keywords: ["picture", "photo"],
  fields: {
    image: { type: "image" } as never,
    aspect: { type: "select", options: aspectOptions },
    fit: { type: "radio", options: opts<Fit>(["cover", "Cover"], ["contain", "Contain"]) },
    radius: { type: "select", options: opts<Radius>(["none", "None"], ["md", "M"], ["lg", "L"], ["xl", "XL"]) },
    caption: { type: "text" },
  },
  defaultProps: { image: null, aspect: "16/9", fit: "cover", radius: "lg", caption: "" },
  render: ({ image, aspect: a, fit: f, radius: r, caption, puck }) => (
    <figure data-pk="Image" className="w-full">
      <Img puck={puck} image={image} ratio={a} className={cn("block h-auto w-full", aspect[a], a !== "auto" && "h-full", fit[f], radius[r])} />
      {caption ? <figcaption className="mt-2 text-sm text-pk-muted-fg">{caption}</figcaption> : null}
    </figure>
  ),
});

export interface VideoProps { url: string; poster?: string; autoplay: boolean; title: string }
export const Video = defineComponent<VideoProps>({
  name: "Video",
  category: "media",
  icon: "video",
  keywords: ["youtube", "vimeo", "mp4"],
  fields: {
    url: { type: "text", label: "URL (YouTube, Vimeo, mp4)" },
    poster: { type: "text", label: "Poster image URL" },
    autoplay: toggle("Autoplay (muted)"),
    title: { type: "text", label: "Accessible title" },
  },
  defaultProps: { url: "", poster: "", autoplay: false, title: "Video" },
  render: ({ url, poster, autoplay, title, puck }) => (
    <div data-pk="Video" className="aspect-video w-full overflow-hidden rounded-pk-lg bg-pk-muted">
      <VideoEmbed url={url} poster={poster} autoplay={autoplay} title={title} editing={puck.isEditing} />
    </div>
  ),
});

type GLayout = "2" | "3" | "4";
const cols: Record<GLayout, string> = { "2": "sm:grid-cols-2", "3": "sm:grid-cols-2 lg:grid-cols-3", "4": "sm:grid-cols-2 lg:grid-cols-4" };
export interface GalleryProps { images: { image: ImageValue | null }[]; layout: GLayout; aspect: Aspect; animation?: AnimationValue | null }
export const Gallery = defineComponent<GalleryProps>({
  name: "Gallery",
  category: "media",
  icon: "images",
  fields: {
    images: { type: "array", arrayFields: { image: { type: "image" } as never }, defaultItemProps: { image: null }, getItemSummary: (it, i) => it?.image?.alt || `Image ${(i ?? 0) + 1}` },
    layout: { type: "radio", label: "Columns", options: opts<GLayout>(["2", "2"], ["3", "3"], ["4", "4"]) },
    aspect: { type: "select", options: aspectOptions },
    animation: motionField({ stagger: true }),
  },
  defaultProps: { images: [{ image: null }, { image: null }, { image: null }], layout: "3", aspect: "1/1", animation: { preset: "fade-up", trigger: "in-view", stagger: 60 } },
  render: ({ images, layout, aspect: a, puck, animation }) => (
    <div data-pk="Gallery" {...animationAttrs(animation, { stagger: true, interactions: false })} className={cn("grid grid-cols-1 gap-4", cols[layout])}>
      {images.map((it, i) => (
        <div key={i} {...animationItemAttrs(i, animation)} {...interactionAttrs(animation)} className="min-w-0">
          <Img puck={puck} image={it.image} ratio={a} width={800} className={cn("h-full w-full rounded-pk-md object-cover", aspect[a])} />
        </div>
      ))}
    </div>
  ),
});

const iconSize = { sm: 16, md: 24, lg: 32, xl: 48 } as const;
const iconColor = { fg: "text-pk-fg", muted: "text-pk-muted-fg", primary: "text-pk-primary", accent: "text-pk-accent" } as const;
export interface IconProps { icon: string; size: keyof typeof iconSize; color: keyof typeof iconColor; label?: string }
export const Icon = defineComponent<IconProps>({
  name: "Icon",
  category: "media",
  icon: "smile",
  fields: {
    icon: { type: "icon" } as never,
    size: { type: "radio", options: opts(["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"]) },
    color: { type: "select", options: opts(["fg", "Text"], ["muted", "Muted"], ["primary", "Primary"], ["accent", "Accent"]) },
    label: { type: "text", label: "Accessible label (blank = decorative)" },
  },
  defaultProps: { icon: "star", size: "md", color: "primary", label: "" },
  render: ({ icon, size, color, label }) => (
    <span data-pk="Icon" role={label ? "img" : undefined} aria-label={label || undefined} className={cn("inline-flex", iconColor[color])}>
      <IconGlyph name={icon} size={iconSize[size]} />
    </span>
  ),
});

/**
 * Opt-in Embed block (not in `basicBlocks`). Raw HTML is dangerous, so the host MUST supply a sanitizer
 * (e.g. DOMPurify.sanitize); pagekit does not bundle one.
 */
export function createEmbedBlock(opts: { sanitize: (html: string) => string }) {
  return defineComponent<{ html: string; aspect: Aspect }>({
    name: "Embed",
    category: "media",
    icon: "code",
    fields: { html: { type: "textarea", label: "HTML" }, aspect: { type: "select", options: aspectOptions } },
    defaultProps: { html: "", aspect: "auto" },
    render: ({ html, aspect: a }) => (
      <div data-pk="Embed" className={cn("w-full overflow-hidden", aspect[a])} dangerouslySetInnerHTML={{ __html: opts.sanitize(html) }} />
    ),
  });
}

export const mediaBlocks = [ImageBlock, Video, Gallery, Icon];
