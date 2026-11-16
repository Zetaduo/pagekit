# @pagekitjs/render

## 0.3.0

### Minor Changes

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

- 6812ff1: Link providers (#36): a framework-free `LinkProvider` API (`search` with query, cursor and `AbortSignal`; optional `resolve`) so a host CMS can offer categorised link sources (pages, posts, products…). The link field's picker shows a tab per provider, debounced async search, grouped results and Load more, and manual URL entry still works. `PageEditor linkProviders` registers providers; a built-in `pagesLinkProvider` wraps `transport.listPages`; the field option `providers` restricts and orders them. Link values gain an optional `ref` (`{ provider, id }`); `href` stays the rendered source of truth, and existing values are unchanged. `resolveLinks(tree, providers)` and `resolvePage(..., { links })` refresh hrefs from `resolve` at render or publish time (renamed slugs). Unsafe hrefs from providers are never offered or applied.
- 769e939: 0.2.0: second minor release of Pagekit. First release published through GitHub Actions with npm trusted publishing and provenance.

### Patch Changes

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

- ba24fec: Phase 1 core foundations: manifest compiler (`compileManifest`), `createPagekit` with presets, categories, exclude/override, pageMeta and theme tokens, editor/render config split, Standard Schema field contract, `resolvePage` with server transforms. `basicBlocks` and `defaultFields` are now `PagekitRegistry` presets.
- 0d96620: Phase 7 hardening: `@pagekitjs/blocks/styles.important.css` for unlayered host CSS (validated by a Tailwind v3/v4, Bootstrap and global-CSS host matrix); `PageEditor canvasStyles` (`syncHostStyles: false`); one `.pagekit__root` on public pages (`RENDERS_SCOPE`); readable union errors (`flattenIssues`); per-block error boundaries in the canvas; axe-clean pages and editor (contrast/ARIA fixes, new `ui-accent-text`/`ui-accent-strong` tokens); safe-href for Button links and Form actions; lazy Theme panel and extended size budgets.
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
