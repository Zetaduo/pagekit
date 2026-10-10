---
"@pagekitjs/persistence": minor
"@pagekitjs/editor": patch
---

Phase 5 persistence: documented Storage semantics, zod envelope/input schemas, error codes with cross-copy `is()` checks, slug uniqueness and list ordering/search/cursor in `memoryStorage`, a hardened `createRequestHandler` (validation, If-Match/ETag, 405/413/500, hooks, `updatedBy`/`published.by`, `GET /published/:slug`), `fetchPublished`, and full `runStorageContract`/`runTransportContract` suites. Editor: editing after publishing returns the status to "Draft saved".
