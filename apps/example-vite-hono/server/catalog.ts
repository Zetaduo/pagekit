import { defineLinkProvider, type LinkItem, type LinkProvider } from "@pagekitjs/core";

/**
 * HOST CODE: a tiny product catalogue standing in for the host's CMS tables (#36). Products can be renamed,
 * which changes their slug; links stored with a `ref` follow the rename at render time via `resolve`.
 */
export interface Product { id: string; title: string; slug: string; category: string }

export function createCatalog(seed: Product[] = DEFAULT_PRODUCTS) {
  const products = seed.map((p) => ({ ...p }));
  return {
    products,
    rename(id: string, title: string, slug: string) {
      const p = products.find((x) => x.id === id);
      if (p) Object.assign(p, { title, slug });
    },
    search(query: string, cursor: string | undefined, limit = 6): { items: LinkItem[]; cursor?: string } {
      const q = query.trim().toLowerCase();
      const hits = products.filter((p) => !q || p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
      const start = Math.max(0, Number(cursor ?? 0) || 0);
      const items = hits.slice(start, start + limit).map(toItem);
      return { items, ...(start + limit < hits.length ? { cursor: String(start + limit) } : {}) };
    },
    get: (id: string) => products.find((p) => p.id === id),
  };
}
export type Catalog = ReturnType<typeof createCatalog>;

export const toItem = (p: Product): LinkItem => ({ ref: { provider: "products", id: p.id }, title: p.title, subtitle: `/products/${p.slug}`, href: `/products/${p.slug}`, group: p.category });

/** Server-side provider: search and resolve in-process (SSR re-resolves refs through this). */
export function catalogLinkProvider(catalog: Catalog): LinkProvider {
  return defineLinkProvider({
    id: "products",
    label: "Products",
    icon: "shopping-bag",
    async search({ query, cursor }) { return catalog.search(query, cursor); },
    async resolve(ref) {
      const p = catalog.get(ref.id);
      return p ? { href: `/products/${p.slug}`, title: p.title } : null;
    },
  });
}

export const DEFAULT_PRODUCTS: Product[] = [
  { id: "p_runner", title: "Trail Runner", slug: "trail-runner", category: "Shoes" },
  { id: "p_court", title: "Court Classic", slug: "court-classic", category: "Shoes" },
  { id: "p_wool", title: "Merino Crew", slug: "merino-crew", category: "Socks" },
  { id: "p_cap", title: "Field Cap", slug: "field-cap", category: "Accessories" },
];
