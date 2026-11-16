# Adapters

Host adapters live in `@pagekitjs/core` and are passed as one object. They are framework-neutral: no Next.js, no TanStack, no app imports. The editor and the public site each pass the implementation they own.

```ts
import { createPagekit, type PagekitAdapters } from "@pagekitjs/core";

const adapters: PagekitAdapters = {
  link,   // render-time href + host Link component
  theme,  // theme document → CSS variables / class / canvas CSS
  media,  // optional media library (the existing MediaAdapter)
  data,   // block fetches, draft vs published, AbortSignal
  action, // list actions in the editor, run them on the site
};

const kit = createPagekit({ presets: [defaultFields, basicBlocks], adapters });
```

Omitted keys use the defaults below, so `createPagekit({ presets: [defaultFields, basicBlocks] })` does not change behaviour. `<PageEditor adapters>` and `resolvePage({ adapters })` override the kit per key (`mergeAdapters`).

`metadata.components` (`Image`, `Link`) still works. The first render that sees it logs a deprecation warning. Prefer `link` for navigation and `media.Image` for images. Both keep working until a later major removes the injection.

## LinkAdapter

Render-time. A stored link value becomes an href and, optionally, the host's link component (`next/link`, TanStack `<Link>`).

This is not a [link provider](../guides/link-providers.md). `LinkProvider` fills the link field picker in the editor (search pages, products, …) and can refresh a stored `href` when a slug changes (`resolvePage({ links })`). `LinkAdapter` chooses how that href is drawn in the app that owns the router.

```ts
import { defineLinkProvider, isSafeHref, type LinkAdapter } from "@pagekitjs/core";
import { Link as NextLink } from "next/link"; // app code, not a pagekit package

// editor only — picker
const products = defineLinkProvider({ id: "products", label: "Products", search: searchProducts });
<PageEditor linkProviders={[products]} />

// public site — how a link is rendered
const link: LinkAdapter = {
  resolve(value) {
    const href = value?.href && isSafeHref(value.href) ? value.href : "";
    return { href, target: value?.target, rel: value?.rel, Link: NextLink };
  },
};
```

**Default:** `defaultLinkAdapter` uses `linkProps` (safe http(s), mailto, tel, `/` or `#` only) and no host component, so blocks render an `<a>`. Reference blocks call `resolveHostLink`, which uses the adapter when `<PageRender>` or `<PageEditor>` put it on metadata, and still honours a deprecated `metadata.components.Link`.

`resolveHostLink` and `resolveLink` still replace an unsafe href with `#` after the adapter returns, the same rule as `linkProps`. A host render that calls `adapter.link.resolve` itself should check `isSafeHref` before following the URL.

## ThemeAdapter

Maps a pagekit `Theme` document onto whatever the host's CSS expects, and can add canvas CSS for the editor iframe.

```ts
const theme: ThemeAdapter = {
  tokens: (doc, mode = "light") => ({
    "--color-brand": doc.colors[mode].primary,
    "--font-body": doc.typography.sans,
  }),
  className: () => "theme-site",
  canvasStyles: (doc) => themeToCss(doc, ".canvas"),
};
```

**Default:** `defaultThemeAdapter` returns `themeVars` (the `--pagekit-*` variables reference blocks already use). It does not set `className` or `canvasStyles`. `<PageRender>` and `PagekitRoot` call `tokens` when a site theme is present; page-level token overrides still win.

## MediaAdapter

List, upload, search, update, remove. Only `list` is required. Included on the adapter object so a host passes one bag of integrations. `<PageEditor media>` and `transport.media` still win over `adapters.media` for the library UI. See [Media library](../guides/media.md).

**Image element.** `Image` on the same object is the component reference blocks use when they draw a stored image (`next/image`, a design-system image). It is not used by the media modal. Props are `src`, `alt`, and optional `width`, `height`, `className`, `style`.

```ts
import Image from "next/image";
import type { HostImageProps } from "@pagekitjs/core";

const media: MediaAdapter = {
  async list() { return { items: [] }; },
  Image: ({ src, alt, width, height, className, style }: HostImageProps) => (
    <Image src={src} alt={alt} width={width ?? 1200} height={height ?? 800} className={className} style={style} />
  ),
};
```

**Default:** no media library and no host image, so blocks render an `<img>`. Image fields hide upload until a library is provided.

## DataAdapter

Block-level fetches. `mode` is `"draft"` in the editor and `"published"` on the public site. `signal` aborts when `resolvePage({ signal })` is passed.

A component schema opts in with `data`:

```ts
defineComponentSchema({
  name: "ProductGrid",
  fields: { category: { type: "text" } },
  defaultProps: { category: "shoes" },
  data: { key: "products", args: ["category"], into: "products" },
});
```

`resolvePage` calls `data.load({ component, key, props, args }, { mode, signal, metadata })` and, when the result is not `undefined`, writes it onto `props[into]` (`"data"` if `into` is omitted) before the component's own `resolveData`.

```ts
const data: DataAdapter = {
  async load({ key, args }, { mode, signal }) {
    const res = await fetch(`/api/${key}?id=${args?.category}&draft=${mode === "draft"}`, { signal });
    return res.json();
  },
};
```

**Default:** `defaultDataAdapter` resolves `undefined` and leaves props alone. Existing `resolveData` hooks are unchanged when the schema has no `data` binding.

## ActionAdapter

A stored action is JSON, not a function:

```ts
type ActionValue = {
  type: "navigate" | "modal" | "checkout" | "custom";
  id?: string;
  href?: string;
  payload?: Record<string, unknown>;
};
```

`actionFieldSchema` in `@pagekitjs/core` is the value schema (zod). `@pagekitjs/fields` adds `actionField` to `defaultFields`: a select of `action.list()` plus a URL box for `navigate`. A render host does not load that input. It validates with the schema and runs the value:

```ts
const action: ActionAdapter = {
  async list() {
    return [
      { type: "navigate", id: "navigate", label: "Go to page" },
      { type: "checkout", id: "checkout", label: "Checkout" },
    ];
  },
  async run(value) {
    if (value.type === "navigate" && value.href && isSafeHref(value.href)) router.push(value.href);
    if (value.type === "checkout") openCheckout(value.id);
  },
};

// inside the host's button implementation
await runAction(props.onClick, kit.adapters, { mode: "published" });
```

**Default:** `defaultActionAdapter` lists Navigate, Open modal, Checkout and Custom, and `run` does nothing. The reference blocks do not call it; host renders do.

## Where they show up

| Surface | What it receives |
|---|---|
| `createPagekit({ adapters })` | Stored on `kit.adapters`. Defaults filled in. |
| `<PageEditor adapters>` | Merged over the kit. Metadata is `pagekitMode: "draft"`. Field inputs see `ctx.adapters` and `ctx.transport`. |
| `resolvePage({ adapters, mode, signal })` | `DataAdapter.load` during `resolveData`. Link providers (`links`) still refresh hrefs separately. |
| `<PageRender>` | Puts `kit.adapters` on render metadata and applies `theme.tokens` / `canvasStyles`. |

Preview is not an adapter. A draft token (`createPreview`, `GET /preview/:token`) and the editor's host iframe (`<PageEditor preview>`) are separate from `LinkAdapter` and from `LinkProvider`. See [Draft preview](../guides/preview.md).
