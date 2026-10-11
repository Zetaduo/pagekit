import type { LinkRef, LinkValue } from "./values";
import { isSafeHref } from "./values";

/**
 * Link providers (#36): a host CMS supplies categorised link sources (pages, posts, products…) to the link
 * field's picker, and optionally re-resolves stored refs to fresh hrefs at render/publish time.
 * Framework-free: plain async functions, `AbortSignal` for cancellation.
 */
export interface LinkSearchQuery {
  /** What the user typed ("" for the initial list). */
  query: string;
  /** Opaque cursor from the previous page's result. */
  cursor?: string;
  /** Aborted when the query changes or the picker closes. */
  signal?: AbortSignal;
}

export interface LinkItem {
  ref: LinkRef;
  title: string;
  subtitle?: string;
  /** The link target. Must pass `isSafeHref` (http(s), mailto, tel, / or #); unsafe items are not offered. */
  href: string;
  /** Thumbnail URL (http(s), / or data:image). */
  thumb?: string;
  /** Group heading inside the provider's results ("Shoes", "2026"…). */
  group?: string;
}

export interface LinkSearchResult {
  items: LinkItem[];
  /** Present when more results exist ("Load more"). */
  cursor?: string;
}

export interface LinkProvider {
  /** Stable id stored in `LinkRef.provider` ("pages", "products"). */
  id: string;
  /** Tab label ("Products"). */
  label: string;
  /** Lucide icon name for the tab. */
  icon?: string;
  search(q: LinkSearchQuery): Promise<LinkSearchResult>;
  /** Re-resolve a stored ref (e.g. after a slug rename). `null` = gone: the stored href is kept. */
  resolve?(ref: LinkRef, opts?: { signal?: AbortSignal }): Promise<{ href: string; title?: string } | null>;
}

/** Identity helper for typing a provider. */
export const defineLinkProvider = (p: LinkProvider): LinkProvider => p;

/** Page path for a slug: "home" → "/home"; "" or "/" → "/". */
export const pagePath = (slug: string): string => `/${slug.replace(/^\/+/, "")}`;

type ListPages = (q?: { search?: string }) => Promise<Array<{ id: string; title: string; slug: string }>>;

/** The built-in "pages" provider over `Transport.listPages` (search only; it has no cursor). */
export function pagesLinkProvider(listPages: ListPages, opts: { label?: string; resolve?: LinkProvider["resolve"] } = {}): LinkProvider {
  return {
    id: "pages",
    label: opts.label ?? "Pages",
    icon: "file-text",
    async search({ query }) {
      const pages = await listPages(query ? { search: query } : undefined);
      return { items: pages.map((p) => ({ ref: { provider: "pages", id: p.id }, title: p.title || p.slug, subtitle: pagePath(p.slug), href: pagePath(p.slug) })) };
    },
    ...(opts.resolve ? { resolve: opts.resolve } : {}),
  };
}

/** Drops unsafe items (whatever the provider returns, `href` must pass `isSafeHref`). */
export function safeLinkItems(items: readonly LinkItem[]): LinkItem[] {
  return items.filter((i) => typeof i.href === "string" && isSafeHref(i.href) && !!i.ref?.provider && !!i.ref?.id);
}

const isLinkWithRef = (v: unknown): v is LinkValue & { ref: LinkRef } => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const ref = o.ref as Record<string, unknown> | undefined;
  return typeof o.href === "string" && !!ref && typeof ref === "object" && typeof ref.provider === "string" && typeof ref.id === "string";
};

/**
 * Re-resolves every link value with a `ref` in a value tree (Puck `Data`, props, arrays, slots) through its
 * provider's `resolve`. Returns a new tree (input untouched); values without a ref, without a provider or whose
 * provider returns `null`, an unsafe href, or throws keep their stored href. Each ref is resolved once.
 */
export async function resolveLinks<T>(tree: T, providers: readonly LinkProvider[], opts: { signal?: AbortSignal; onError?: (err: unknown, ref: LinkRef) => void } = {}): Promise<T> {
  const byId = new Map(providers.filter((p) => p.resolve).map((p) => [p.id, p]));
  if (!byId.size) return tree;
  const refs = new Map<string, LinkRef>();
  const collect = (v: unknown, depth: number): void => {
    if (depth > 64 || !v || typeof v !== "object") return;
    if (isLinkWithRef(v) && byId.has(v.ref.provider)) refs.set(`${v.ref.provider}\u0000${v.ref.id}`, v.ref);
    for (const c of Array.isArray(v) ? v : Object.values(v)) collect(c, depth + 1);
  };
  collect(tree, 0);
  if (!refs.size) return tree;
  const fresh = new Map<string, { href: string; title?: string }>();
  await Promise.all([...refs].map(async ([key, ref]) => {
    try {
      const r = await byId.get(ref.provider)!.resolve!(ref, opts.signal ? { signal: opts.signal } : {});
      if (r && typeof r.href === "string" && isSafeHref(r.href)) fresh.set(key, r);
    } catch (err) {
      opts.onError?.(err, ref);
    }
  }));
  const map = (v: unknown, depth: number): unknown => {
    if (depth > 64 || !v || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map((c) => map(c, depth + 1));
    const out: Record<string, unknown> = {};
    for (const [k, c] of Object.entries(v)) out[k] = map(c, depth + 1);
    if (isLinkWithRef(v)) {
      const r = fresh.get(`${v.ref.provider}\u0000${v.ref.id}`);
      if (r) out.href = r.href;
    }
    return out;
  };
  return map(tree, 0) as T;
}
