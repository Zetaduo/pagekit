import type { Data } from "@puckeditor/core";
import type { PageMeta } from "./envelope";

/** postMessage channel for the editor ↔ host preview iframe. Not a secret. */
export const PREVIEW_CHANNEL = "pagekit.preview";
/** Bump when the message shape changes. Receivers ignore other versions. */
export const PREVIEW_PROTOCOL = 1;

/**
 * Page snapshot pushed into the host iframe. `data` is Puck data (the draft the editor is showing),
 * not a storage envelope. Treat it as untrusted until the host validates it.
 */
export interface PreviewFramePage {
  id?: string;
  data: Data;
  meta?: PageMeta;
}

export type PreviewFrameMessage =
  | { channel: typeof PREVIEW_CHANNEL; protocol: typeof PREVIEW_PROTOCOL; type: "hello" }
  | { channel: typeof PREVIEW_CHANNEL; protocol: typeof PREVIEW_PROTOCOL; type: "ready" }
  | { channel: typeof PREVIEW_CHANNEL; protocol: typeof PREVIEW_PROTOCOL; type: "update"; page: PreviewFramePage };

export interface PreviewMessageTarget {
  postMessage(message: unknown, targetOrigin: string): void;
}

/**
 * Absolute http(s) URL or origin → serialized origin (`https://host:port`).
 * Rejects `*`, `null`, credentials, and non-http(s) schemes. `javascript:` is not an origin.
 */
export function previewOriginOf(value: string): string | null {
  if (value !== value.trim() || value === "*" || value === "null") return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!url.origin || url.origin === "null") return null;
  return url.origin;
}

/** Exact origin match after URL parsing. `https://evil.example` does not match `https://evil.example.attacker`. */
export function samePreviewOrigin(a: string, b: string): boolean {
  const left = previewOriginOf(a);
  const right = previewOriginOf(b);
  return left !== null && left === right;
}

/**
 * The iframe URL and the origin messages may use. `origin` defaults to the origin of `src` and must equal it.
 * Returns null when `src` is not an absolute http(s) URL (relative, `javascript:`, `*`).
 */
export function resolvePreviewTarget(src: string, origin?: string): { src: string; origin: string } | null {
  const fromSrc = previewOriginOf(src);
  if (!fromSrc) return null;
  if (origin !== undefined && !samePreviewOrigin(origin, fromSrc)) return null;
  return { src, origin: fromSrc };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function readPage(v: unknown): PreviewFramePage | null {
  if (!isRecord(v) || !isRecord(v.data)) return null;
  const data = v.data;
  if (!Array.isArray(data.content) || !isRecord(data.root)) return null;
  const page: PreviewFramePage = { data: data as Data };
  if (typeof v.id === "string" && v.id.length > 0 && v.id.length <= 200) page.id = v.id;
  if (isRecord(v.meta)) page.meta = v.meta as PageMeta;
  return page;
}

/** Parse one message. Unknown channels, versions and shapes are null — callers ignore them. */
export function parsePreviewMessage(data: unknown): PreviewFrameMessage | null {
  if (!isRecord(data)) return null;
  if (data.channel !== PREVIEW_CHANNEL || data.protocol !== PREVIEW_PROTOCOL) return null;
  if (data.type === "hello") return { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "hello" };
  if (data.type === "ready") return { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "ready" };
  if (data.type === "update") {
    const page = readPage(data.page);
    if (!page) return null;
    return { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "update", page };
  }
  return null;
}

const helloMessage = { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "hello" } as const;
const readyMessage = { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "ready" } as const;

/**
 * Post a preview message. Returns false (and does not post) unless `origin` is a concrete http(s) origin.
 * `targetOrigin` is that origin, never `*`.
 */
export function postPreviewMessage(target: PreviewMessageTarget, origin: string, message: PreviewFrameMessage): boolean {
  const allowed = previewOriginOf(origin);
  if (!allowed) return false;
  try {
    target.postMessage(message, allowed);
  } catch {
    // The frame is still about:blank, or the payload cannot be cloned. The listener stays up.
    return false;
  }
  return true;
}

export interface PreviewBridge {
  /** Editor window `message` listener. Ignores events that are not from `frame()` at `origin`. */
  onMessage(event: { data: unknown; origin: string; source: unknown }): void;
  /** Ask the frame to announce ready. Safe to call more than once; carries no page data. */
  hello(): void;
  /**
   * Forget the last `ready`. Call when the iframe navigates (`load`, or `src` changes) so the next
   * document must announce itself before it receives the draft.
   */
  reset(): void;
  /** Push the latest page if the frame has announced ready. */
  push(): void;
  dispose(): void;
}

/**
 * Editor side of the preview channel. Page data is sent only after a `ready` from the iframe window
 * itself, and only to the configured origin. `reset()` clears that handshake; a later navigation must
 * send `ready` again.
 */
export function createPreviewBridge(opts: {
  origin: string;
  frame: () => PreviewMessageTarget | null;
  getPage: () => PreviewFramePage;
}): PreviewBridge {
  const origin = previewOriginOf(opts.origin);
  let ready = false;
  let disposed = false;
  const sendUpdate = () => {
    if (disposed || !ready || !origin) return;
    const frame = opts.frame();
    if (!frame) return;
    postPreviewMessage(frame, origin, { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "update", page: opts.getPage() });
  };
  return {
    onMessage(event) {
      if (disposed || !origin || event.origin !== origin) return;
      const frame = opts.frame();
      if (!frame || event.source !== frame) return;
      if (parsePreviewMessage(event.data)?.type !== "ready") return;
      ready = true;
      sendUpdate();
    },
    hello() {
      if (disposed || !origin) return;
      const frame = opts.frame();
      if (!frame) return;
      postPreviewMessage(frame, origin, helloMessage);
    },
    reset() {
      ready = false;
    },
    push: sendUpdate,
    dispose() {
      disposed = true;
      ready = false;
    },
  };
}

export interface PreviewHostWindow {
  readonly parent: PreviewMessageTarget | null;
  readonly self: unknown;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
  removeEventListener(type: "message", listener: (event: MessageEvent) => void): void;
}

function defaultHostWindow(): PreviewHostWindow | null {
  const g = globalThis as Partial<PreviewHostWindow>;
  if (typeof g.addEventListener !== "function" || typeof g.removeEventListener !== "function") return null;
  if (!g.parent || !("self" in g)) return null;
  return g as PreviewHostWindow;
}

/**
 * Host page (inside the iframe). Calls `onPage` for `update` messages whose `origin` and `source` are the
 * editor window (`parent`). Posts `ready` to that origin, including again when the editor says `hello`.
 * Does nothing when the page is not framed, so a preview URL opened as a top-level tab does not accept messages.
 * Returns an unsubscribe function.
 */
export function subscribePreview(opts: {
  /** Editor origin. `*` is rejected. */
  origin: string;
  onPage: (page: PreviewFramePage) => void;
  /** Defaults to the global window. */
  target?: PreviewHostWindow;
}): () => void {
  const origin = previewOriginOf(opts.origin);
  const target = opts.target ?? defaultHostWindow();
  if (!origin || !target?.parent || target.parent === target.self) return () => {};
  const parent = target.parent;
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== origin || event.source !== parent) return;
    const msg = parsePreviewMessage(event.data);
    if (msg?.type === "hello") {
      postPreviewMessage(parent, origin, readyMessage);
      return;
    }
    if (msg?.type === "update") opts.onPage(msg.page);
  };
  target.addEventListener("message", onMessage);
  postPreviewMessage(parent, origin, readyMessage);
  return () => target.removeEventListener("message", onMessage);
}
