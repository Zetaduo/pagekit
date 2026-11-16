# @pagekitjs/cli

## 0.2.1

### Patch Changes

- Updated dependencies [cf8dbdc]
- Updated dependencies [688d470]
- Updated dependencies [0efae17]
  - @pagekitjs/core@0.3.0
  - @pagekitjs/persistence@0.3.0

## 0.2.0

### Minor Changes

- 769e939: 0.2.0: second minor release of Pagekit. First release published through GitHub Actions with npm trusted publishing and provenance.

### Patch Changes

- Updated dependencies [8217fc1]
- Updated dependencies [91113d4]
- Updated dependencies [15cde4b]
- Updated dependencies [6812ff1]
- Updated dependencies [59fb5d8]
- Updated dependencies [769e939]
- Updated dependencies [c3192b2]
- Updated dependencies [1154fd2]
- Updated dependencies [6a48ecb]
- Updated dependencies [817158c]
  - @pagekitjs/core@0.2.0
  - @pagekitjs/persistence@0.2.0

## 0.1.0

### Minor Changes

- c80fcc3: Versioning and migrations: `migratePage`/`migratePageWithReport` (envelope, Puck data model, per-component migrations for draft and published), `validatePage`, `importLegacyPage`, nested `serverTransform` paths, typed `Register`/`PagekitData`; `resolvePage` migrates on read and drops unknown components; persistence revision history (`Storage.history/getRevision`, revision routes), `published.components`, kit-aware `createRequestHandler` (migrate on read, validate on save); editor migrate-on-load, `MissingComponent`, Revision history panel; CLI `pagekit migrate` / `pagekit import` and Register augmentation; `BasicBlocksProps`.
- 02b6a15: Phase 4 discovery: `pagekit generate [--watch] [--check]`, `validate` (file:line errors and cross-checks), `new block|field`, `pagekit.config.*`, `component.ts` manifests, code-first folders and `fields/` discovery, editor + render registries with generated prop types, and the `@pagekitjs/cli/api` programmatic API. Core gains `PagekitRegistry.manifests` (compiled by `createPagekit`) and `@pagekitjs/core/glob` (`registryFromGlob`, `registryFromContext`).

### Patch Changes

- a1895b6: Initial monorepo scaffold with placeholder implementations.
- 85bf358: Rename the npm scope from `@pagekit/*` to `@pagekitjs/*` (the `@pagekit` scope is taken). The umbrella package `pagekit` is now `@pagekitjs/kit` (`@pagekitjs/kit/editor`, `@pagekitjs/kit/styles.css`, …). `create-pagekit` stays unscoped and the CLI bin is still `pagekit`. CSS classes and variables (`.pagekit__root`, `--pagekit-*`) are unchanged.
- Updated dependencies [1b079e0]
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
  - @pagekitjs/persistence@0.1.0
  - @pagekitjs/core@0.1.0
