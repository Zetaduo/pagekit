# @pagekitjs/render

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
