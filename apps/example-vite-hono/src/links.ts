import { defineLinkProvider, type LinkProvider, type LinkSearchResult } from "@pagekitjs/core";

/**
 * Browser-side provider over the host's own HTTP endpoint (`GET /catalog/products?q=&cursor=`). Framework-free:
 * `fetch` + `AbortSignal`. Resolution happens on the server (SSR), so this one has no `resolve`.
 */
export function httpLinkProvider(o: { id: string; label: string; url: string; icon?: string }): LinkProvider {
  return defineLinkProvider({
    id: o.id,
    label: o.label,
    ...(o.icon ? { icon: o.icon } : {}),
    async search({ query, cursor, signal }) {
      const u = new URL(o.url, location.origin);
      if (query) u.searchParams.set("q", query);
      if (cursor) u.searchParams.set("cursor", cursor);
      const res = await fetch(u, signal ? { signal } : {});
      if (!res.ok) throw new Error(`${o.label}: HTTP ${res.status}`);
      return (await res.json()) as LinkSearchResult;
    },
  });
}

export const productLinks = httpLinkProvider({ id: "products", label: "Products", url: "/catalog/products", icon: "shopping-bag" });
