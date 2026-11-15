# Link providers

The link field (`type: "link"`) lets editors pick a target from categorised sources your app supplies (pages, posts, products, categories, files…), with async search, while typing any URL by hand still works. Providers are plain objects with async functions: no framework, no bundler plugin.

## Not the render-time link adapter

`LinkProvider` is an **editor** feature. It registers CMS pages and URLs for the link field picker (`<PageEditor linkProviders>`), and its optional `resolve` refreshes a stored `href` when a slug changes (`resolvePage({ links })`).

`LinkAdapter` is a **render** feature. It turns the stored link value into the href and the host link component (`next/link`, TanStack `<Link>`) in the app that draws the page. It does not search the CMS and it does not replace `LinkProvider`. Pass it on `createPagekit({ adapters: { link } })`. See [Adapters](../reference/adapters.md).

## The contract

```ts
import type { LinkProvider } from "@pagekitjs/core";

interface LinkProvider {
  id: string;            // stored in the value's ref: "products"
  label: string;         // picker tab: "Products"
  icon?: string;         // lucide icon name
  search(q: { query: string; cursor?: string; signal?: AbortSignal }): Promise<{ items: LinkItem[]; cursor?: string }>;
  resolve?(ref: LinkRef, opts?: { signal?: AbortSignal }): Promise<{ href: string; title?: string } | null>;
}
interface LinkItem { ref: LinkRef; title: string; subtitle?: string; href: string; thumb?: string; group?: string }
type LinkRef = { provider: string; id: string };
```

- `search` is called with `query: ""` when a tab opens, then debounced (200 ms) as the user types. A superseded request's `signal` is aborted, so pass it to `fetch`.
- Return a `cursor` when there are more results; the picker shows **Load more** and calls you again with it.
- `group` puts items under headings inside the tab ("Shoes", "Socks").
- Whatever a provider returns, items whose `href` fails `isSafeHref` (http(s), mailto, tel, `/` or `#`) are not offered, and `resolve` results that fail it are ignored.

## Registering providers

```tsx
import { defineLinkProvider } from "@pagekitjs/core";

const products = defineLinkProvider({
  id: "products",
  label: "Products",
  async search({ query, cursor, signal }) {
    const res = await fetch(`/api/products?q=${encodeURIComponent(query)}&cursor=${cursor ?? ""}`, { signal });
    return res.json(); // { items: LinkItem[], cursor?: string }
  },
});

<PageEditor kit={kit} transport={transport} linkProviders={[products]} />
```

The editor adds a built-in **pages** provider over `transport.listPages` first (`pagesLinkProvider`), unless you pass your own provider with `id: "pages"`. With a single provider the picker has no tabs.

Restrict a field to some providers, in order, with the `providers` option:

```yaml
fields:
  href: { type: link, providers: [products, pages] }
```

## The stored value

Picking an item stores `{ href, ref }`. Existing values without `ref` are unchanged and render as before. **`href` stays the source of truth** for rendering. Typing in the URL box drops the `ref`; **Unlink** drops it and keeps the href.

```json
{ "href": "/products/merino-crew", "ref": { "provider": "products", "id": "p_wool" }, "target": "_self" }
```

## Re-resolving at render time

If a product is renamed, its slug changes. Give the server-side provider a `resolve` and pass it to `resolvePage`. Every link with a `ref` gets a fresh `href`. A provider that returns `null`, throws, or returns an unsafe href leaves the stored href in place.

```ts
import { resolvePage, PageRender } from "@pagekitjs/render";

const products = defineLinkProvider({
  id: "products", label: "Products",
  search: async ({ query, cursor }) => db.searchProducts(query, cursor),
  resolve: async (ref) => {
    const p = await db.product(ref.id);
    return p ? { href: `/products/${p.slug}` } : null;
  },
});

const data = await resolvePage(page, kit, { published: true, links: [products] });
```

Outside `resolvePage` (at publish time, in a worker), `resolveLinks(tree, providers)` from `@pagekitjs/core` does the same on any value tree. It returns a new tree, resolves each ref once and never mutates its input.

`apps/example-vite-hono` shows both halves: the editor's provider searches a host route (`GET /catalog/products`), and SSR re-resolves refs in-process, so a renamed product's links follow it (see `test/links.test.ts`). `apps/playground` has an in-browser fake "products" catalogue next to pages.
