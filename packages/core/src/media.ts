/* Media library contract (#21). Implementations live in @pagekitjs/persistence; the media modal (#22) is in @pagekitjs/fields. */
import type { ComponentType, CSSProperties } from "react";

export type MediaType = "image" | "video" | "file";

/** Props reference blocks pass to a host image element (`next/image`, a design-system image, …). */
export interface HostImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  style?: CSSProperties;
}

export interface MediaFocal { x: number; y: number }

export interface MediaItem {
  id: string;
  src: string;
  type: MediaType;
  /** Display name (usually the file name). */
  name?: string;
  alt?: string;
  title?: string;
  width?: number;
  height?: number;
  bytes?: number;
  mime?: string;
  /** Smaller preview for grids (falls back to `src`). */
  thumb?: string;
  focal?: MediaFocal;
  folder?: string;
  /** ISO timestamp. Lists are newest first. */
  createdAt: string;
}

export interface MediaQuery {
  cursor?: string;
  /** Page size (adapters may cap it). Default 40. */
  limit?: number;
  /** Case-insensitive match on name, alt and title. */
  search?: string;
  type?: MediaType;
  folder?: string;
}

export interface MediaPage { items: MediaItem[]; cursor?: string }

export interface MediaUploadOptions {
  folder?: string;
  /** Progress from 0 to 1. Called at least once with 1 on success. */
  onProgress?(fraction: number): void;
  /** Aborting rejects with a DOMException named "AbortError". */
  signal?: AbortSignal;
}

export interface MediaPatch { alt?: string; title?: string; name?: string; focal?: MediaFocal | null }

export interface MediaCapabilities {
  folders?: boolean;
  search?: boolean;
  /** Largest accepted upload, in bytes. */
  maxBytes?: number;
  /** Accepted MIME types or prefixes ("image/", "application/pdf"). */
  accept?: string[];
}

/**
 * A media library. Only `list` is required: a read-only library (e.g. a DAM) is valid. Optional methods
 * enable the matching UI (Upload tab, From link tab, delete, alt/focal editing).
 */
export interface MediaAdapter {
  /**
   * Optional host image element. Reference blocks use it when drawing a stored image.
   * The media library UI does not. Prefer this over the deprecated `metadata.components.Image`.
   */
  Image?: ComponentType<HostImageProps>;
  list(q?: MediaQuery): Promise<MediaPage>;
  get?(id: string): Promise<MediaItem>;
  upload?(file: File, opts?: MediaUploadOptions): Promise<MediaItem>;
  /** Adds a remote URL. Reference adapters store a reference only; a server that fetches it must guard against SSRF. */
  addFromUrl?(url: string, meta?: { alt?: string; name?: string }): Promise<MediaItem>;
  update?(id: string, patch: MediaPatch): Promise<MediaItem>;
  remove?(id: string): Promise<void>;
  capabilities?: MediaCapabilities;
}

