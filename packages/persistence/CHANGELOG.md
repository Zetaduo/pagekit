# @pagekitjs/persistence

## 0.3.0

### Minor Changes

- cf8dbdc: Draft preview for the headless runtime (#70 phases 2–3).

  `createPreview` mints a short-lived unguessable token for a page's current draft. `GET /preview/:token` returns that draft; expired, invalid and unknown tokens are the same 404 and do not include it. Published reads are unchanged. `fetchPreview` / `revokePreview` are the host helpers. The methods are optional on `Storage`, so existing adapters keep working.

  `<PageEditor preview>` renders the host's own page in the canvas and posts the live draft with `postMessage`, only to that origin and only after the frame is ready. Omit it and the in-editor preview stays. `LinkProvider` is unchanged.

- 688d470: Headless examples for #70 phases 4–5. Reference blocks prefer `MediaAdapter.Image` (for example `next/image`) and log one deprecation warning when a page still passes `metadata.components`. The injection keeps working. `mintPreviewToken` and `hashPreviewToken` are exported so a storage adapter can store a hash of a preview token.

  `basicBlocks` stays the neutral set. No commerce blocks were added.

- 0efae17: Headless schema and host adapters (0.3.0).

  A block's fields, defaults, version and migrations can be registered without a React render (`createPagekit({ schema, components: { Hero: MyHero } })`). Custom fields split the same way: `defineFieldSchema` is the zod value, `defineField` adds the editor input. Render hosts validate stored values without loading field UIs.

  Host integrations are one adapter object: `link` (render-time href and host link component, distinct from `LinkProvider`; unsafe hrefs are replaced with `#`), `theme`, `media`, `data` (draft/published fetches with `AbortSignal`, composed with `resolvePage`; an envelope with no published snapshot loads as draft) and `action` (a serializable value, an action field, list in the editor, run on the site). Defaults keep `createPagekit({ presets: [defaultFields, basicBlocks] })` working. `metadata.components` still works and is deprecated in favour of adapters.

  `GET /schema` and `fetchSchema` share the content model so an admin app and a public site do not have to publish a component package. Existing manifests and `pagekit generate` stay supported.

### Patch Changes

- Updated dependencies [cf8dbdc]
- Updated dependencies [688d470]
- Updated dependencies [0efae17]
  - @pagekitjs/core@0.3.0

## 0.2.0

### Minor Changes

- 59fb5d8: Media library contract: `MediaAdapter` and `MediaItem`, reference adapters `memoryMedia`, `localStorageMedia`, `httpMedia` (custom endpoints, upload progress, presigned S3/R2 uploads) and the `mediaFromTransport` shim, `/media` routes in `createRequestHandler` (new `media` authorize action, SSRF gate on add-from-URL), `fetchTransport({ media: true })`, and `runMediaContract` in `/testing`.
- 769e939: 0.2.0: second minor release of Pagekit. First release published through GitHub Actions with npm trusted publishing and provenance.

### Patch Changes

- 8217fc1: Media modal: image fields open a media library (Library with search, load more and a details pane for alt text and focal point; Upload with per-file progress and cancel; From link; custom tabs via `mediaSources`) when a `MediaAdapter` is available (`PageEditor media` or `transport.media`). `useMediaPicker()` and `MediaSourcesProvider` are exported; the media contract types now live in `@pagekitjs/core`. The modal is a lazy chunk. `Modal` no longer re-traps focus on every render when given an inline `onClose`.
- 817158c: Image fields always use the media modal. Transports with only `uploadAsset` (now deprecated) are wrapped with `mediaFromTransport`, so they keep working. Library picks store an optional `mediaId` on the image value; no migration is needed.
- Updated dependencies [8217fc1]
- Updated dependencies [91113d4]
- Updated dependencies [15cde4b]
- Updated dependencies [6812ff1]
- Updated dependencies [769e939]
- Updated dependencies [c3192b2]
- Updated dependencies [1154fd2]
- Updated dependencies [6a48ecb]
- Updated dependencies [817158c]
  - @pagekitjs/core@0.2.0

## 0.1.0

### Minor Changes

- 1b079e0: Phase 5 persistence: documented Storage semantics, zod envelope/input schemas, error codes with cross-copy `is()` checks, slug uniqueness and list ordering/search/cursor in `memoryStorage`, a hardened `createRequestHandler` (validation, If-Match/ETag, 405/413/500, hooks, `updatedBy`/`published.by`, `GET /published/:slug`), `fetchPublished`, and full `runStorageContract`/`runTransportContract` suites. Editor: editing after publishing returns the status to "Draft saved".
- b4b1419: Phase 3: the ported editor shell (`EditorLayout`: toolbar, Insert/Layers, canvas, Properties/Page), the framework-agnostic persistence controller (debounced serialised autosave, conflicts, publish), the Puck token bridge, Dictionary support, schema-driven Page tab, `AssetStore`/`inlineAssetStore` + `uploadAsset` in the reference transports and `POST /assets`, image uploads and the Transport-backed link page picker via `ctx.transport`, and `pageRoot` filling the editor canvas.
- c80fcc3: Versioning and migrations: `migratePage`/`migratePageWithReport` (envelope, Puck data model, per-component migrations for draft and published), `validatePage`, `importLegacyPage`, nested `serverTransform` paths, typed `Register`/`PagekitData`; `resolvePage` migrates on read and drops unknown components; persistence revision history (`Storage.history/getRevision`, revision routes), `published.components`, kit-aware `createRequestHandler` (migrate on read, validate on save); editor migrate-on-load, `MissingComponent`, Revision history panel; CLI `pagekit migrate` / `pagekit import` and Register augmentation; `BasicBlocksProps`.
- c842dae: Theme builder: `Theme` schema (+ JSON Schema), presets, `themeVars`/`themeToCss`/`themeToTailwind`, contrast helpers; `PageRender siteTheme`; optional `getTheme`/`saveTheme` on Storage/Transport with `/theme` routes and contract tests; the editor's Theme tab (live preview, export/import, autosave). Fixes the action bar overflowing the canvas and the dark switch track.

### Patch Changes

- a1895b6: Initial monorepo scaffold with placeholder implementations.
- 85bf358: Rename the npm scope from `@pagekit/*` to `@pagekitjs/*` (the `@pagekit` scope is taken). The umbrella package `pagekit` is now `@pagekitjs/kit` (`@pagekitjs/kit/editor`, `@pagekitjs/kit/styles.css`, …). `create-pagekit` stays unscoped and the CLI bin is still `pagekit`. CSS classes and variables (`.pagekit__root`, `--pagekit-*`) are unchanged.
- Updated dependencies [14fd812]
- Updated dependencies [a1895b6]
- Updated dependencies [f6e68bf]
- Updated dependencies [a5004d8]
- Updated dependencies [85bf358]
- Updated dependencies [b4b1419]
- Updated dependencies [ba24fec]
- Updated dependencies [0d96620]
- Updated dependencies [c80fcc3]
- Updated dependencies [c842dae]
- Updated dependencies [680b9ea]
- Updated dependencies [02b6a15]
  - @pagekitjs/core@0.1.0
