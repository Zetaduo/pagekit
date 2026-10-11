import { defineLinkProvider, type LinkItem } from "@pagekitjs/core";

/**
 * A fake "products" catalogue (#36): what a host CMS would back with its own API. Async search with a small
 * latency, categories as groups, cursor paging (6 per page) and `resolve` for renamed slugs.
 */
const CATALOGUE = [
  ["p_runner", "Trail Runner", "trail-runner", "Shoes"],
  ["p_court", "Court Classic", "court-classic", "Shoes"],
  ["p_hiker", "Ridge Hiker", "ridge-hiker", "Shoes"],
  ["p_sneak", "City Sneaker", "city-sneaker", "Shoes"],
  ["p_wool", "Merino Crew", "merino-crew", "Socks"],
  ["p_ankle", "Ankle Pack (3)", "ankle-pack", "Socks"],
  ["p_cap", "Field Cap", "field-cap", "Accessories"],
  ["p_bag", "Day Pack 18L", "day-pack", "Accessories"],
] as const;
const PAGE = 6;
const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((res, rej) => {
  const t = setTimeout(res, ms);
  signal?.addEventListener("abort", () => { clearTimeout(t); rej(new DOMException("Aborted", "AbortError")); });
});

export const productLinks = defineLinkProvider({
  id: "products",
  label: "Products",
  icon: "shopping-bag",
  async search({ query, cursor, signal }) {
    await wait(120, signal);
    const q = query.trim().toLowerCase();
    const hits = CATALOGUE.filter(([, title, , group]) => !q || title.toLowerCase().includes(q) || group.toLowerCase().includes(q));
    const start = cursor ? Number(cursor) : 0;
    const items: LinkItem[] = hits.slice(start, start + PAGE).map(([id, title, slug, group]) => ({ ref: { provider: "products", id }, title, subtitle: `/products/${slug}`, href: `/products/${slug}`, group }));
    return { items, ...(start + PAGE < hits.length ? { cursor: String(start + PAGE) } : {}) };
  },
  async resolve(ref) {
    const hit = CATALOGUE.find(([id]) => id === ref.id);
    return hit ? { href: `/products/${hit[2]}`, title: hit[1] } : null;
  },
});
