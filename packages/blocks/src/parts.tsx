import { focalPosition, placeholderImageSrc, placeholderSize } from "@pagekitjs/core";
import type { CSSProperties, ReactNode } from "react";
import { IconGlyph } from "./IconGlyph";
import { cn, injected, resolveHostLink, type ImageValue, type LinkValue } from "./util";

/* Shared render parts for the extended block library. Server components (no hooks). */

export type CtaVariant = "primary" | "secondary" | "outline" | "ghost" | "link";
const ctaVariant: Record<CtaVariant, string> = {
  primary: "bg-pk-primary text-pk-primary-fg hover:opacity-90",
  secondary: "bg-pk-secondary text-pk-secondary-fg hover:opacity-90",
  outline: "border border-current/25 hover:bg-pk-fg/5",
  ghost: "hover:bg-pk-fg/5",
  link: "h-auto! px-0! underline-offset-4 hover:underline",
};
export interface CtaValue { label: string; link?: LinkValue | null }
export const ctaFields = (label: string) =>
  ({ type: "object", label, objectFields: { label: { type: "text" }, link: { type: "link" } } }) as never;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Cta({ cta, variant = "primary", size = "md", puck, icon, className }: { cta: CtaValue | null | undefined; variant?: CtaVariant; size?: "sm" | "md" | "lg"; puck: any; icon?: string; className?: string }) {
  if (!cta?.label) return null;
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-pk-md font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-primary",
    size === "sm" ? "h-8 px-3 text-sm" : size === "lg" ? "h-12 px-6 text-base" : "h-10 px-4 text-sm",
    ctaVariant[variant], className,
  );
  const body = <>{cta.label}{icon ? <IconGlyph name={icon} size={16} /> : null}</>;
  const lp = resolveHostLink(cta.link, puck);
  if (!lp.href || puck?.isEditing) return <span className={cls} data-pk-cta="">{body}</span>;
  const { Link } = lp;
  return Link ? <Link href={lp.href} target={lp.target} rel={lp.rel} title={lp.title} className={cls}>{body}</Link> : <a href={lp.href} target={lp.target} rel={lp.rel} title={lp.title} className={cls} data-pk-cta="">{body}</a>;
}

/** Plain text link (nav, footer). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function TextLink({ link, children, className, puck }: { link: LinkValue | null | undefined; children: ReactNode; className?: string; puck: any }) {
  const lp = resolveHostLink(link, puck);
  if (!lp.href || puck?.isEditing) return <span className={className}>{children}</span>;
  const { Link } = lp;
  return Link ? <Link href={lp.href} target={lp.target} rel={lp.rel} title={lp.title} className={className}>{children}</Link> : <a href={lp.href} target={lp.target} rel={lp.rel} title={lp.title} className={className}>{children}</a>;
}

/** Image honouring the focal point (object-position) and host-injected Image components. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Media({ image, className, style, puck, placeholder = true, placeholderAspect, eager }: { image: ImageValue | null | undefined; className?: string; style?: CSSProperties; puck: any; placeholder?: boolean; /** e.g. "4/3": show a placeholder image (metadata.placeholderImage) sized to it instead of the muted box. */ placeholderAspect?: string; eager?: boolean }) {
  if (!image?.src) {
    if (!placeholder) return null;
    const src = placeholderAspect ? placeholderImageSrc(puck?.metadata?.placeholderImage, { ...placeholderSize(placeholderAspect), text: "Image" }, !!puck?.isEditing) : null;
    return src ? <img src={src} alt={image?.alt || "Placeholder image"} data-pk-placeholder="" className={cn("bg-pk-muted", className)} style={style} loading={eager ? "eager" : "lazy"} decoding="async" /> : <div aria-hidden className={cn("bg-pk-muted", className)} style={style} />;
  }
  const { Image } = injected(puck);
  const st: CSSProperties = { objectPosition: focalPosition(image.focal), ...style };
  const p = { src: image.src, alt: image.alt ?? "", className, style: st, ...(image.width ? { width: image.width } : {}), ...(image.height ? { height: image.height } : {}) };
  return Image ? <Image {...p} /> : <img {...p} loading={eager ? "eager" : "lazy"} decoding="async" />;
}

/** Section heading group (eyebrow, title, intro) used by most marketing blocks. */
export function Intro({ eyebrow, title, intro, align = "center", as: H = "h2", item }: { eyebrow?: string | undefined; title?: string | undefined; intro?: string | undefined; align?: "left" | "center"; as?: "h1" | "h2"; item?: object }) {
  if (!eyebrow && !title && !intro) return null;
  return (
    <div {...item} className={cn("mb-10 flex max-w-pk-md flex-col gap-3", align === "center" ? "mx-auto items-center text-center" : "items-start text-left")}>
      {eyebrow ? <p className="text-sm font-semibold tracking-wide text-pk-primary uppercase">{eyebrow}</p> : null}
      {title ? <H className="font-pk-heading text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</H> : null}
      {intro ? <p className="text-lg leading-relaxed text-pk-muted-fg text-pretty">{intro}</p> : null}
    </div>
  );
}

/** Outer band shared by marketing blocks: tone, vertical padding, container width. */
/** `motion`: `animationAttrs()` output for the band's content (the background stays put). */
export function Band({ name, tone, pad = "md", width = "lg", children, style, id, className, motion }: { name: string; tone: string; pad?: "sm" | "md" | "lg"; width?: "md" | "lg" | "xl"; children: ReactNode; style?: CSSProperties; id?: string | undefined; className?: string; motion?: { style: object } }) {
  return (
    <section data-pk={name} id={id || undefined} style={style} className={cn("w-full px-4 sm:px-6", pad === "sm" ? "py-8 sm:py-10" : pad === "lg" ? "py-20 sm:py-28" : "py-14 sm:py-20", tone, className)}>
      <div {...motion} className={cn("mx-auto w-full", width === "md" ? "max-w-pk-md" : width === "xl" ? "max-w-pk-xl" : "max-w-pk-lg")}>{children}</div>
    </section>
  );
}
