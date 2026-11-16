# Headless runtime

pagekit stores pages as data. Each app that draws those pages brings its own React, its own router and its own design tokens. The editor never imports the public site.

A typical setup is three deployments:

```mermaid
flowchart LR
  admin["Admin app\nTanStack Start\nPageEditor"]
  api["Content API\ncreateRequestHandler + Storage"]
  site["Public site\nNext.js\nown block renders"]
  admin -->|"Transport / fetch"| api
  site -->|"published pages + GET /schema"| api
  admin -.->|"does not import"| site
```

The same picture works with a Vite admin, a Bun server, or any other host. The packages stay framework-neutral. Recipes: [TanStack Start](../recipes/tanstack-start.md) for the admin, [Next.js](../recipes/next.md) for a public site that already uses the CLI. A running two-server example is [apps/example-start](../../apps/example-start) plus [apps/example-next](../../apps/example-next). How to run and deploy them: [Headless deployment](deployment.md).

## Four layers

1. **Schema.** Component fields, defaults, versions and migrations, plus field value schemas (zod). No React render and no editor input. This is what pages are validated against.
2. **Editor.** `<PageEditor>` and the field inputs. It loads the schema and the admin's block renders. It does not import the public site's router or components.
3. **Host adapters.** One object for the things that differ per app: links, theme tokens, media, block data and actions. See [Adapters](../reference/adapters.md).
4. **Persistence.** `Storage` and `createRequestHandler`. `GET /schema` lets the editor and the public site read the content model without publishing a shared npm package.

## Share the schema, not the runtime

A block's shared part is fields, defaults, version and migrations. The React render is registered by the host that draws the page:

```ts
// before — one module owns both the fields and the JSX
const kit = createPagekit({
  components: [defineComponent({ name: "Hero", fields, defaultProps, render: Hero })],
});

// after — the public site supplies its own Hero
const kit = createPagekit({
  schema: { components: [heroSchema], fields: [colorSchema] },
  components: { Hero: MyHero },
  fields: { color: ColorInput }, // omit on a render-only kit
});
```

`createPagekit({ presets: [defaultFields, basicBlocks] })` is unchanged: those presets are schemas and reference renders together.

Kit creation throws `PagekitMissingImplementationError` when a component schema has no render. An implementation with no schema is skipped, with a console warning. A field schema with no editor input still validates stored values. On an editor kit that is a warning; pass `unknownFieldTypes: "ignore"` on a render-only kit to silence it (the same switch as before).

`defineComponent()` and `defineField()` still mean "schema plus implementation". Custom blocks and custom fields keep working, including when you pass them as a map (`components: { Note }`).

`componentSchema()` / `fieldSchema()` strip the render off a full definition. `@pagekitjs/blocks/schema` exports `basicBlockSchemas` and `@pagekitjs/fields/schema` exports `defaultFieldSchemas`. Those entries import only schema modules and `@pagekitjs/core/schema` (plus `values` / `animation` for zod enums). They do not load React, Tiptap, lucide, motion, or the field/block UI. Reference renders stay on `@pagekitjs/blocks` (`basicBlockRenders`) and field inputs stay on `@pagekitjs/fields`.

`GET /schema` is still how two deployments share a content model without shipping a package. It is not a workaround for the schema entry pulling UI.

## GET /schema

With a kit, the content API serves the content model:

```ts
createRequestHandler({ storage, kit, authorize });
// GET {base}/schema  →  { schemaVersion: 1, components, fields }
```

`fetchSchema({ baseUrl })` parses it. The document is JSON: field config with functions removed, and JSON Schema for zod value/options schemas. Migrations and renders are not on the wire. That is deliberate. Pages already store component type and version, and each host runs `validatePage` / `migratePage` on read, so a copied schema that has drifted fails loudly instead of rendering the wrong shape.

Authorization for `GET /schema` is `view`, the same public read as `GET /published/:slug` and `GET /theme`. The content model is not page content.

YAML and TypeScript manifests and `pagekit generate` stay supported. Copying a schema between apps is fine.

## Custom blocks and fields

```ts
const heroSchema = defineComponentSchema<{ title: string }>({
  name: "Hero",
  version: 1,
  fields: { title: { type: "text" } },
  defaultProps: { title: "Hello" },
  // optional: resolvePage calls DataAdapter.load and writes the result onto props.product
  data: { key: "product", args: ["id"], into: "product" },
});

const colorSchema = defineFieldSchema<string>({
  type: "color",
  value: z.string(),
  serverTransform: (v) => v.toLowerCase(),
});

// admin: schema + renders + field inputs
const editorKit = createPagekit({
  schema: { components: [heroSchema], fields: [colorSchema] },
  components: { Hero: AdminHero },
  fields: { color: ColorInput },
});

// public site: same schema, its own Hero, no field input
const siteKit = createPagekit({
  schema: { components: [heroSchema], fields: [colorSchema] },
  components: { Hero: SiteHero },
  unknownFieldTypes: "ignore",
});
```

`serverTransform` stays on the field schema, so the public site still normalises values. The editor input (`render`) does not.

## Draft preview

The public site can render a draft without importing the editor, and the editor can show that render while you type. Two pieces:

- **A preview token** on the content API. `createPreview(pageId)` (`POST /pages/:id/preview`, action `preview`) returns a short-lived unguessable token. `GET /preview/:token` returns the current draft and does not call `authorize` — the token is the credential. Expired, invalid and unknown tokens are the same 404 and never include the draft. `GET /published/:slug` is unchanged.
- **A host iframe.** `<PageEditor preview={{ src }}>` points the canvas at the public site. The editor posts the live draft with `postMessage`, only to that origin, and only after the page says it is ready. Omit `preview` and the canvas stays the in-editor preview.

`LinkAdapter` is still the render-time link. `LinkProvider` is still the editor picker. Preview is not an adapter. Details: [Draft preview](preview.md).

## Adapters, not metadata.components

Blocks used to read `metadata.components.Image` and `metadata.components.Link`. That injection still works. The first render that sees it logs one deprecation warning. Navigation goes through `LinkAdapter`, which is separate from the link field's `LinkProvider` (see [Link providers](link-providers.md)). Images go through `MediaAdapter.Image` (for example `next/image`). Pass adapters on the kit or on `<PageEditor adapters>` / `resolvePage({ adapters })`. Defaults keep current pages rendering: safe hrefs, an `<img>`, pagekit theme variables, no data fetch, and actions that no-op until the host runs them. Reference blocks drop an unsafe href from a `LinkAdapter` (`javascript:` becomes `#`). `resolvePage` asks `DataAdapter.load` for draft data when the envelope has no published snapshot. Migration notes: [Upgrading](upgrade.md).
