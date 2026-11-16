# @pagekitjs/kit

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
  - @pagekitjs/editor@0.3.0
  - @pagekitjs/persistence@0.3.0
  - @pagekitjs/blocks@0.3.0
  - @pagekitjs/render@0.3.0
  - @pagekitjs/fields@0.3.0

## 0.2.0

### Minor Changes

- 769e939: 0.2.0: second minor release of Pagekit. First release published through GitHub Actions with npm trusted publishing and provenance.

### Patch Changes

- Updated dependencies [8217fc1]
- Updated dependencies [ceda573]
- Updated dependencies [91113d4]
- Updated dependencies [8b776bb]
- Updated dependencies [15cde4b]
- Updated dependencies [6812ff1]
- Updated dependencies [59fb5d8]
- Updated dependencies [769e939]
- Updated dependencies [c3192b2]
- Updated dependencies [bb705d9]
- Updated dependencies [06d0efa]
- Updated dependencies [428d9be]
- Updated dependencies [1154fd2]
- Updated dependencies [6a48ecb]
- Updated dependencies [81a50ca]
- Updated dependencies [03c8c8c]
- Updated dependencies [817158c]
  - @pagekitjs/fields@0.2.0
  - @pagekitjs/editor@0.2.0
  - @pagekitjs/core@0.2.0
  - @pagekitjs/persistence@0.2.0
  - @pagekitjs/blocks@0.2.0
  - @pagekitjs/render@0.2.0

## 0.1.0

### Minor Changes

- 14fd812: Phase 8: `@pagekitjs/kit` umbrella package (subpath re-exports + CSS entries), `create-pagekit` scaffolder, `diffPages` and revision Compare (diff summary + read-only preview) in the History panel, `@module` docs for the API reference.

### Patch Changes

- 85bf358: Rename the npm scope from `@pagekit/*` to `@pagekitjs/*` (the `@pagekit` scope is taken). The umbrella package `pagekit` is now `@pagekitjs/kit` (`@pagekitjs/kit/editor`, `@pagekitjs/kit/styles.css`, …). `create-pagekit` stays unscoped and the CLI bin is still `pagekit`. CSS classes and variables (`.pagekit__root`, `--pagekit-*`) are unchanged.
- Updated dependencies [1b079e0]
- Updated dependencies [14fd812]
- Updated dependencies [0838388]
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
  - @pagekitjs/persistence@0.1.0
  - @pagekitjs/editor@0.1.0
  - @pagekitjs/core@0.1.0
  - @pagekitjs/fields@0.1.0
  - @pagekitjs/render@0.1.0
  - @pagekitjs/blocks@0.1.0
