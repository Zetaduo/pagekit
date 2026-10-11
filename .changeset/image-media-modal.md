---
"@pagekitjs/fields": minor
"@pagekitjs/editor": minor
"@pagekitjs/core": minor
"@pagekitjs/persistence": patch
---

Image fields always use the media modal. Transports with only `uploadAsset` (now deprecated) are wrapped with `mediaFromTransport`, so they keep working. Library picks store an optional `mediaId` on the image value; no migration is needed.
