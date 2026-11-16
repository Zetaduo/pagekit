import { isSafeHref, type HostImageProps, type LinkAdapter, type MediaAdapter, type PagekitAdapters } from "@pagekitjs/core";
import NextImage from "next/image";
import NextLink from "next/link";

/** Render-time links go through `next/link`. Unsafe hrefs are dropped before the component sees them. */
export const nextLink: LinkAdapter = {
  resolve(value) {
    const href = value?.href && isSafeHref(value.href) ? value.href : "";
    return {
      href,
      ...(value?.target ? { target: value.target } : {}),
      ...(value?.rel ? { rel: value.rel } : {}),
      Link: NextLink,
    };
  },
};

/** Stored images render with `next/image`. `unoptimized` so a remote content API can use any src. */
export function NextMediaImage({ src, alt, width, height, className, style }: HostImageProps) {
  return <NextImage src={src} alt={alt} width={width ?? 1200} height={height ?? 800} className={className} style={style} unoptimized />;
}

export const nextMedia: MediaAdapter = {
  async list() {
    return { items: [] };
  },
  Image: NextMediaImage,
};

export const nextAdapters: Partial<PagekitAdapters> = { link: nextLink, media: nextMedia };
