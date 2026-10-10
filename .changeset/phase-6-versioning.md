---
"@pagekitjs/core": minor
"@pagekitjs/render": minor
"@pagekitjs/persistence": minor
"@pagekitjs/editor": minor
"@pagekitjs/cli": minor
"@pagekitjs/blocks": minor
---

Versioning and migrations: `migratePage`/`migratePageWithReport` (envelope, Puck data model, per-component migrations for draft and published), `validatePage`, `importLegacyPage`, nested `serverTransform` paths, typed `Register`/`PagekitData`; `resolvePage` migrates on read and drops unknown components; persistence revision history (`Storage.history/getRevision`, revision routes), `published.components`, kit-aware `createRequestHandler` (migrate on read, validate on save); editor migrate-on-load, `MissingComponent`, Revision history panel; CLI `pagekit migrate` / `pagekit import` and Register augmentation; `BasicBlocksProps`.
