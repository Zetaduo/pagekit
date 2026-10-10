import { imageSize, validateAsset } from "./assets";
import { NotFoundError, PersistenceError, ValidationError } from "./errors";

/* Media library contract (#21). Framework-free: File/Blob/fetch only. The editor's media modal (#22) talks to
 * any MediaAdapter; reference adapters cover tests, demos and a custom HTTP endpoint. */

export type MediaType = "image" | "video" | "file";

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
  list(q?: MediaQuery): Promise<MediaPage>;
  get?(id: string): Promise<MediaItem>;
  upload?(file: File, opts?: MediaUploadOptions): Promise<MediaItem>;
  /** Adds a remote URL. Reference adapters store a reference only; a server that fetches it must guard against SSRF. */
  addFromUrl?(url: string, meta?: { alt?: string; name?: string }): Promise<MediaItem>;
  update?(id: string, patch: MediaPatch): Promise<MediaItem>;
  remove?(id: string): Promise<void>;
  capabilities?: MediaCapabilities;
}

export const DEFAULT_MEDIA_ACCEPT = ["image/"];
export const DEFAULT_MEDIA_MAX_BYTES = 2 * 1024 * 1024;

export function mediaTypeOf(mime: string | undefined): MediaType {
  if (mime?.startsWith("image/")) return "image";
  if (mime?.startsWith("video/")) return "video";
  return "file";
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i;
const VIDEO_EXT = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;

/** http(s) only, parsed, no credentials in the URL. Throws ValidationError otherwise. */
export function parseMediaUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new ValidationError("Enter a full URL (https://…)");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new ValidationError("Only http(s) URLs can be added");
  if (u.username || u.password) throw new ValidationError("URLs with credentials aren't allowed");
  return u;
}

/**
 * True when the URL's host is not obviously internal (localhost, private/link-local/loopback IPv4 and IPv6
 * literals, `.local`/`.internal`). Servers that FETCH a user URL must also re-check the resolved IP
 * (DNS rebinding); this is the cheap first gate.
 */
export function isPublicHttpUrl(raw: string): boolean {
  let u: URL;
  try { u = parseMediaUrl(raw); } catch { return false; }
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || !h.includes(".") && !h.includes(":")) return false;
  const v4 = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
  }
  if (h.includes(":")) {
    if (h === "::" || h === "::1" || /^f[cd]/.test(h) || /^fe[89ab]/.test(h) || h.startsWith("::ffff:")) return false;
  }
  return true;
}

const abortError = () => new DOMException("Upload aborted", "AbortError");

function matches(i: MediaItem, q: MediaQuery): boolean {
  if (q.type && i.type !== q.type) return false;
  if (q.folder !== undefined && (i.folder ?? "") !== q.folder) return false;
  if (q.search) {
    const s = q.search.toLowerCase();
    if (![i.name, i.alt, i.title].some((v) => v?.toLowerCase().includes(s))) return false;
  }
  return true;
}

/** Offset-cursor pagination over an in-memory, newest-first list. */
export function pageOf(all: MediaItem[], q: MediaQuery = {}): MediaPage {
  const limit = Math.max(1, Math.min(q.limit ?? 40, 200));
  const start = q.cursor ? Number.parseInt(q.cursor, 10) || 0 : 0;
  const list = all.filter((i) => matches(i, q));
  const items = list.slice(start, start + limit).map((i) => ({ ...i }));
  return start + limit < list.length ? { items, cursor: String(start + limit) } : { items };
}

const toDataUrl = async (file: Blob): Promise<string> => {
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:${file.type || "application/octet-stream"};base64,${btoa(bin)}`;
};

export interface MemoryMediaOptions {
  /** Seed items (any order; they are sorted newest first). */
  items?: MediaItem[];
  maxBytes?: number;
  accept?: string[];
  /** Turns a file into a URL. Default: an inline data URL (survives JSON storage). */
  store?(file: File): Promise<string>;
  /** Called after every change (localStorageMedia persists through this). */
  onChange?(items: MediaItem[]): void;
  /** Ids. Default random. */
  id?(): string;
  now?(): string;
}

let seq = 0;
const randomId = () => `m_${Date.now().toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** In-memory media library: tests, the playground and demos. */
export function memoryMedia(o: MemoryMediaOptions = {}): MediaAdapter {
  const accept = o.accept ?? DEFAULT_MEDIA_ACCEPT;
  const maxBytes = o.maxBytes ?? DEFAULT_MEDIA_MAX_BYTES;
  const now = o.now ?? (() => new Date().toISOString());
  const newId = o.id ?? randomId;
  let items = [...(o.items ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const changed = () => o.onChange?.(items.map((i) => ({ ...i })));
  const find = (id: string) => {
    const i = items.find((x) => x.id === id);
    if (!i) throw new NotFoundError(`Media "${id}" not found`);
    return i;
  };
  const add = (item: MediaItem) => {
    items = [item, ...items];
    changed();
    return { ...item };
  };
  return {
    capabilities: { search: true, folders: true, maxBytes, accept },
    list: async (q) => pageOf(items, q),
    get: async (id) => ({ ...find(id) }),
    async upload(file, opts = {}) {
      if (opts.signal?.aborted) throw abortError();
      validateAsset(file, { accept, maxBytes });
      opts.onProgress?.(0);
      const [src, size] = await Promise.all([(o.store ?? toDataUrl)(file), imageSize(file)]);
      if (opts.signal?.aborted) throw abortError();
      opts.onProgress?.(1);
      const alt = file.name?.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      return add({
        id: newId(), src, type: mediaTypeOf(file.type), name: file.name || undefined, mime: file.type || undefined, bytes: file.size,
        ...(size ?? {}), ...(alt ? { alt } : {}), ...(opts.folder ? { folder: opts.folder } : {}), createdAt: now(),
      });
    },
    async addFromUrl(raw, meta = {}) {
      const u = parseMediaUrl(raw);
      const name = meta.name ?? decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() ?? u.hostname);
      const type: MediaType = IMAGE_EXT.test(u.pathname) ? "image" : VIDEO_EXT.test(u.pathname) ? "video" : "image";
      return add({ id: newId(), src: u.href, type, name, ...(meta.alt ? { alt: meta.alt } : {}), createdAt: now() });
    },
    async update(id, patch) {
      const cur = find(id);
      const next: MediaItem = { ...cur };
      for (const k of ["alt", "title", "name"] as const) if (patch[k] !== undefined) next[k] = patch[k];
      if (patch.focal === null) delete next.focal;
      else if (patch.focal) {
        const { x, y } = patch.focal;
        if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw new ValidationError("focal must be within 0..1");
        next.focal = { x, y };
      }
      items = items.map((i) => (i.id === id ? next : i));
      changed();
      return { ...next };
    },
    async remove(id) {
      find(id);
      items = items.filter((i) => i.id !== id);
      changed();
    },
  };
}

export interface LocalStorageMediaOptions extends Omit<MemoryMediaOptions, "items" | "onChange"> {
  /** Storage key. Default "pagekit:media". */
  key?: string;
  storage?: Pick<Storage, "getItem" | "setItem">;
}

/** Media library persisted in localStorage (inline data URLs, so keep files small). Zero backend. */
export function localStorageMedia(o: LocalStorageMediaOptions = {}): MediaAdapter {
  const key = o.key ?? "pagekit:media";
  const storage = o.storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
  let items: MediaItem[] = [];
  try {
    const raw = storage?.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (Array.isArray(parsed)) items = parsed.filter((i): i is MediaItem => !!i && typeof i === "object" && typeof (i as MediaItem).id === "string" && typeof (i as MediaItem).src === "string");
  } catch {
    items = [];
  }
  return memoryMedia({
    ...o,
    items,
    onChange: (next) => {
      try {
        storage?.setItem(key, JSON.stringify(next));
      } catch {
        throw new PersistenceError("Browser storage is full: remove some media or use a server adapter", 507);
      }
    },
  });
}

/**
 * Shim for existing `uploadAsset` transports: a library of what was uploaded in this session (newest first),
 * uploading through `transport.uploadAsset`. Lets the media modal work before a host adds a real library.
 */
export function mediaFromTransport(
  t: { uploadAsset?(file: File): Promise<{ src: string }> },
  o: Pick<MemoryMediaOptions, "accept" | "maxBytes"> = {},
): MediaAdapter {
  const upload = t.uploadAsset?.bind(t);
  const lib = memoryMedia({ accept: o.accept ?? ["image/"], maxBytes: o.maxBytes ?? Number.MAX_SAFE_INTEGER, ...(upload ? { store: async (f: File) => (await upload(f)).src } : {}) });
  if (!upload) delete lib.upload;
  return lib;
}
