# Upgrading

pagekit follows semver. Until 1.0, minor versions may contain breaking changes, and the changelog of each package
calls them out. Data compatibility is designed in, so most upgrades need **no data migration**:

- **Page envelopes** carry `schemaVersion` and the Puck version. `migratePage` upgrades old envelopes and Puck data on read (`PageRender` and the editor both do this).
- **Per-component migrations:** when you change a block's props, bump its `version` and add a step to its `migrations` (`{ 2: (props) => … }`). Old pages are upgraded when loaded, and `pagekit migrate` rewrites them in bulk (`--dry-run` first).
- **Legacy data:** `pagekit import` converts pages from the previous app shell.
- **Theme JSON** carries `schemaVersion`. `parseTheme` validates it and explains what is wrong.

## Checklist for a release upgrade
1. Read the changesets in each package's `CHANGELOG.md`.
2. Update every `@pagekitjs/*` package together (they are versioned as a linked group), or just update `@pagekitjs/kit`.
3. Run `pagekit generate` if you use codegen, then typecheck.
4. Run your `runStorageContract` / `runTransportContract` tests. New optional contract methods (for example `getTheme`) are feature-detected, so existing adapters keep working.
5. Run `pagekit migrate --dry-run` against a copy of production data.

## Notable changes
- **0.1 (Phase 7):** `PageRender` wraps only when the root doesn't render `.pagekit__root` itself (`wrap` is automatic). The new `styles.important.css` is for unlayered host CSS. Light `muted-fg` is darker, for AA contrast.

## 0.2 → 0.3: schema and renders can be split

0.3 is additive. `createPagekit({ presets: [defaultFields, basicBlocks] })` behaves as before, including reference block renders and field inputs.

You can now register the shared part of a block (fields, defaults, version, migrations) without its React render, and pass renders as a map. The same split exists for custom fields: a zod value schema validates stored data with no editor input. Host-specific navigation, theme tokens, media, block fetches and actions go through one adapter object. `GET /schema` (`fetchSchema`) shares that content model between an admin app and a public site without a shared component package.

`metadata.components` (`Image` / `Link` injected into blocks) still works. Reference blocks log one console warning the first time they see it, then keep rendering. It will be removed in a later major.

Move navigation to `LinkAdapter` and images to `MediaAdapter.Image`:

```tsx
import Image from "next/image";
import Link from "next/link";
import { isSafeHref, type HostImageProps } from "@pagekitjs/core";

const kit = createPagekit({
  presets: [defaultFields, basicBlocks],
  adapters: {
    link: {
      resolve(value) {
        const href = value?.href && isSafeHref(value.href) ? value.href : "";
        return { href, Link };
      },
    },
    media: {
      async list() { return { items: [] }; },
      Image: ({ src, alt, width, height, className, style }: HostImageProps) => (
        <Image src={src} alt={alt} width={width ?? 1200} height={height ?? 800} className={className} style={style} />
      ),
    },
  },
});

// before
<PageRender data={data} metadata={{ components: { Link, Image } }} />
```

`LinkAdapter` is not the link field's `LinkProvider` — that picker is unchanged. Drop `metadata.components` once every block you render goes through the adapters. `@pagekitjs/blocks/schema` and `@pagekitjs/fields/schema` load the shared contracts without React or the editor UI.

`basicBlocks` stays the neutral set (layout, type, actions, media, content sections). It does not gain product, cart, or checkout blocks. Those stay in the host. A two-server setup that shares a custom block and a custom field over `GET /schema` is written up in [Headless deployment](deployment.md). See also [Headless runtime](headless.md) and [Adapters](../reference/adapters.md).

### Draft preview

Still additive. Storage may implement `createPreview` / `readPreview` / `revokePreview`; adapters that don't keep working, and the new routes 404 until they do. `memoryStorage` implements them (tokens stay in memory).

`authorize` gains an action, `preview`, for minting and revoking a token. `GET /preview/:token` does not call `authorize`. A role check that rejects unknown actions will refuse `POST /pages/:id/preview` until it allows `preview`. Published reads are unchanged.

`<PageEditor preview>` is optional. Without it the canvas is the in-editor preview, as before. See [Draft preview](preview.md).

## 0.1 → 0.2: image uploads go through the media library
Image fields now always open the **media modal** (Library, Upload, From link). `Transport.uploadAsset` is
**deprecated** but keeps working: when a transport has only `uploadAsset`, the editor wraps it with
`mediaFromTransport`, so uploads appear in a session library and nothing breaks.

To get a real library, give the editor a `MediaAdapter`:

```ts
// Reference server: add media routes, then turn the client on.
createRequestHandler({ storage, authorize, media: { media: myMediaAdapter } });
fetchTransport({ baseUrl: "/api", media: true });

// Or pass any adapter directly.
<PageEditor kit={kit} transport={transport} media={httpMedia({ baseUrl: "/api" })} />
```

Stored pages don't need a migration: the image value is unchanged (`{ src, alt, width, height, focal }`). Picks
from the library also store an optional `mediaId`, which is dropped if the URL is edited by hand. See
[Media library](media.md). `uploadAsset` will be removed in a later major release.
