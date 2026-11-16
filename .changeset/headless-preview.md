---
"@pagekitjs/core": minor
"@pagekitjs/editor": minor
"@pagekitjs/persistence": minor
"@pagekitjs/kit": minor
---

Draft preview for the headless runtime (#70 phases 2–3).

`createPreview` mints a short-lived unguessable token for a page's current draft. `GET /preview/:token` returns that draft; expired, invalid and unknown tokens are the same 404 and do not include it. Published reads are unchanged. `fetchPreview` / `revokePreview` are the host helpers. The methods are optional on `Storage`, so existing adapters keep working.

`<PageEditor preview>` renders the host's own page in the canvas and posts the live draft with `postMessage`, only to that origin and only after the frame is ready. Omit it and the in-editor preview stays. `LinkProvider` is unchanged.
