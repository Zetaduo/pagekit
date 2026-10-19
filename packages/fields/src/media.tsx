"use client";
import type { MediaAdapter, MediaItem } from "@pagekitjs/core";
import { createContext, lazy, Suspense, useCallback, useContext, useRef, useState, type ReactNode } from "react";

/**
 * Which media an image/media field accepts.
 * Omit or `"image"` for images only (the historical default). `"video"` is video only.
 * `"both"` is images and videos.
 */
export type MediaFieldAccept = "image" | "video" | "both";

/** MIME prefixes for {@link MediaFieldAccept}. Omitted and `"image"` stay images only. */
export function mediaMimeAccept(accept?: MediaFieldAccept): string[] {
  if (accept === "video") return ["video/"];
  if (accept === "both") return ["image/", "video/"];
  return ["image/"];
}

/** Options for one media pick. */
export interface MediaPickOptions {
  /** MIME types or prefixes. Default images only (`["image/"]`). */
  accept?: string[];
  multiple?: boolean;
  /** Require alt text on selected images before Select is enabled. */
  requireAlt?: boolean;
  /** Show the focal-point picker in the details pane (default true). */
  focal?: boolean;
  title?: string;
}

/** A custom tab in the media modal (stock photos, a DAM, AI generation…). */
export interface MediaSource {
  id: string;
  label: string;
  icon?: ReactNode;
  render(api: {
    /** Resolve the pick with these items (they don't have to be in the library). */
    select(items: MediaItem[]): void;
    /** Add an item to the Library list and select it (e.g. after importing it through your adapter). */
    add(item: MediaItem): void;
    close(): void;
    options: MediaPickOptions;
  }): ReactNode;
}

const SourcesCtx = createContext<MediaSource[]>([]);
/** Extra media modal tabs for every picker below (the editor passes `PageEditor mediaSources`). */
export function MediaSourcesProvider({ sources, children }: { sources: MediaSource[] | undefined; children: ReactNode }) {
  return <SourcesCtx.Provider value={sources ?? []}>{children}</SourcesCtx.Provider>;
}

const MediaModal = lazy(() => import("./media-modal"));

/**
 * Opens the media modal: `const { pick, modal } = useMediaPicker(media, container)`; render `modal`, then
 * `await pick({ accept, multiple })` resolves the chosen items, or null when cancelled.
 */
export function useMediaPicker(media: MediaAdapter | undefined, container: HTMLElement | null) {
  const sources = useContext(SourcesCtx);
  const [state, setState] = useState<{ options: MediaPickOptions } | null>(null);
  const resolver = useRef<((v: MediaItem[] | null) => void) | null>(null);
  const finish = useCallback((v: MediaItem[] | null) => {
    resolver.current?.(v);
    resolver.current = null;
    setState(null);
  }, []);
  const pick = useCallback((options: MediaPickOptions = {}) => {
    resolver.current?.(null);
    setState({ options });
    return new Promise<MediaItem[] | null>((res) => { resolver.current = res; });
  }, []);
  const modal = media && state ? (
    <Suspense fallback={null}>
      <MediaModal open media={media} container={container} options={state.options} sources={sources} onClose={() => finish(null)} onSelect={(items) => finish(items)} />
    </Suspense>
  ) : null;
  return { pick, modal, available: !!media };
}
