---
"@pagekitjs/persistence": minor
---

Media library contract: `MediaAdapter` and `MediaItem`, reference adapters `memoryMedia`, `localStorageMedia`, `httpMedia` (custom endpoints, upload progress, presigned S3/R2 uploads) and the `mediaFromTransport` shim, `/media` routes in `createRequestHandler` (new `media` authorize action, SSRF gate on add-from-URL), `fetchTransport({ media: true })`, and `runMediaContract` in `/testing`.
