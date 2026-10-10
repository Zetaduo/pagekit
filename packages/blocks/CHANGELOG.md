# @pagekitjs/blocks

## 0.1.0

### Minor Changes

- f6e68bf: Phase 2: default block library (Layout, Typography, Actions, Media), `PagekitRoot`/`pageRoot` with theme, font pair, width, background and token overrides, block presets, `styles.no-preflight.css` and `theme.css`; default fields `color`, `image`, `link`, `icon`, `spacing` with portal-aware popovers; `createPagekit({ unknownFieldTypes })`.
- a5004d8: Phase 6b: advanced fields (typography, responsive, code, date, gradient, shadow; colour tokens + alpha, spacing unlink/auto, image focal point, link anchor/rel/title, icon keyboard grid), reset-to-default in the editor, and 16 marketing blocks (Hero, NavHeader, Footer, Banner, Cards, FeatureGrid, Steps, Stats, LogoCloud, Testimonial, Pricing, CTA, FAQ, Accordion, Tabs, Form). Value helpers (`colorCss`, `spacingStyle`, `typographyStyle`, `gradientCss`, `shadowCss`, `linkProps`, `focalPosition`, `responsiveVars`, `formatDate`) are exported from `@pagekitjs/core`.
- ba24fec: Phase 1 core foundations: manifest compiler (`compileManifest`), `createPagekit` with presets, categories, exclude/override, pageMeta and theme tokens, editor/render config split, Standard Schema field contract, `resolvePage` with server transforms. `basicBlocks` and `defaultFields` are now `PagekitRegistry` presets.
- 0d96620: Phase 7 hardening: `@pagekitjs/blocks/styles.important.css` for unlayered host CSS (validated by a Tailwind v3/v4, Bootstrap and global-CSS host matrix); `PageEditor canvasStyles` (`syncHostStyles: false`); one `.pagekit__root` on public pages (`RENDERS_SCOPE`); readable union errors (`flattenIssues`); per-block error boundaries in the canvas; axe-clean pages and editor (contrast/ARIA fixes, new `ui-accent-text`/`ui-accent-strong` tokens); safe-href for Button links and Form actions; lazy Theme panel and extended size budgets.
- c80fcc3: Versioning and migrations: `migratePage`/`migratePageWithReport` (envelope, Puck data model, per-component migrations for draft and published), `validatePage`, `importLegacyPage`, nested `serverTransform` paths, typed `Register`/`PagekitData`; `resolvePage` migrates on read and drops unknown components; persistence revision history (`Storage.history/getRevision`, revision routes), `published.components`, kit-aware `createRequestHandler` (migrate on read, validate on save); editor migrate-on-load, `MissingComponent`, Revision history panel; CLI `pagekit migrate` / `pagekit import` and Register augmentation; `BasicBlocksProps`.
- c842dae: Theme builder: `Theme` schema (+ JSON Schema), presets, `themeVars`/`themeToCss`/`themeToTailwind`, contrast helpers; `PageRender siteTheme`; optional `getTheme`/`saveTheme` on Storage/Transport with `/theme` routes and contract tests; the editor's Theme tab (live preview, export/import, autosave). Fixes the action bar overflowing the canvas and the dark switch track.
- 680b9ea: Native custom field types: `defineField` now takes `render` (receiving `ctx.portalContainer`), plus `createFieldRegistry` (native/fallback modes) in core and `createFieldTypesPlugin` in the editor. Adds the `pageRoot` preset to blocks, and fixes missing `--pagekit-*` token defaults in the compiled CSS.

### Patch Changes

- a1895b6: Initial monorepo scaffold with placeholder implementations.
- 85bf358: Rename the npm scope from `@pagekit/*` to `@pagekitjs/*` (the `@pagekit` scope is taken). The umbrella package `pagekit` is now `@pagekitjs/kit` (`@pagekitjs/kit/editor`, `@pagekitjs/kit/styles.css`, …). `create-pagekit` stays unscoped and the CLI bin is still `pagekit`. CSS classes and variables (`.pagekit__root`, `--pagekit-*`) are unchanged.
- b4b1419: Phase 3: the ported editor shell (`EditorLayout`: toolbar, Insert/Layers, canvas, Properties/Page), the framework-agnostic persistence controller (debounced serialised autosave, conflicts, publish), the Puck token bridge, Dictionary support, schema-driven Page tab, `AssetStore`/`inlineAssetStore` + `uploadAsset` in the reference transports and `POST /assets`, image uploads and the Transport-backed link page picker via `ctx.transport`, and `pageRoot` filling the editor canvas.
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
