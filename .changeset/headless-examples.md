---
"@pagekitjs/core": minor
"@pagekitjs/blocks": minor
"@pagekitjs/persistence": minor
"@pagekitjs/kit": minor
---

Headless examples for #70 phases 4–5. Reference blocks prefer `MediaAdapter.Image` (for example `next/image`) and log one deprecation warning when a page still passes `metadata.components`. The injection keeps working. `mintPreviewToken` and `hashPreviewToken` are exported so a storage adapter can store a hash of a preview token.

`basicBlocks` stays the neutral set. No commerce blocks were added.
