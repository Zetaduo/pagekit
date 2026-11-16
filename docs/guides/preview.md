# Draft preview

A public site can render a draft without importing the editor. The editor can show that same render, and update it as you type. Published reads are unchanged: `GET /published/:slug` never returns a draft.

## Tokens

`memoryStorage` implements the methods. `localStorageTransport` uses that store in the browser, so tokens last for the page session and are not written to `localStorage`. A database adapter adds the same three methods. Store a hash of the token (the reference adapter uses SHA-256), not the token itself.

```ts
import { resolvePage } from "@pagekitjs/render";
import { createPreview, fetchPreview, revokePreview } from "@pagekitjs/persistence";

const { token, expiresAt } = await createPreview({
  baseUrl: "https://cms.example/api",
  pageId,
  headers: { authorization: `Bearer ${session}` },
  ttlMs: 15 * 60 * 1000, // optional; default 15 minutes, max 24 hours
});

// On the public site. Null when the token is missing, expired, revoked or unknown — one result.
const preview = await fetchPreview({ baseUrl: "https://cms.example/api", token });
if (preview) {
  const data = await resolvePage(preview, kit); // no published snapshot, so this is the draft
}
await revokePreview({ baseUrl: "https://cms.example/api", token, headers: { authorization: `Bearer ${session}` } });
```

`fetchTransport` exposes `createPreview` and `revokePreview` too. Pass `preview: false` to omit them.

Routes, when storage implements the methods (`preview: false` turns them off):

| Method | Path | Auth |
|---|---|---|
| `POST` | `/pages/:id/preview` | `authorize(req, "preview", id)`. Body `{ ttlMs? }`. `201` `{ token, pageId, expiresAt }`. |
| `GET` | `/preview/:token` | The token. No `authorize` call. |
| `DELETE` | `/preview/:token` | `authorize(req, "preview")`. `204` even when the token is already gone. |

`GET` returns the current draft envelope (`id`, `schemaVersion`, `puck`, `components`, `meta`, `draft`, `revision`, `updatedAt`, `expiresAt`) and not `published`. A later `saveDraft` is visible to the same token until it expires. That is what you want for a preview link, and it is why the TTL is short: the link keeps seeing new edits.

Expired, malformed and unknown tokens respond with `404` and `{"error":"Not found"}`. The body does not contain the draft, and the three cases are not distinguished. `Cache-Control` is `no-store`.

Tokens are 32 random bytes, base64url (43 characters). Access logs will see them in the URL. Keep the TTL short, and revoke when a link should stop working.

## Live iframe

Point the editor at a page on the public site. The canvas becomes that page. The blocks panel and inspector still edit the draft, and each change is posted to the iframe. Omit `preview` and the canvas stays the in-editor preview, including drag-and-drop on the canvas. `layout="puck"` ignores `preview`.

```tsx
<PageEditor
  kit={editorKit}
  transport={transport}
  pageId={id}
  preview={{ src: `https://site.example/preview?token=${token}` }}
/>
```

`src` must be an absolute `http:` or `https:` URL. `origin` defaults to the origin of `src` and must match it. `*`, `javascript:` and a relative URL are rejected and the iframe is not loaded.

Messages use `postMessage` with an exact `targetOrigin` (never `*`). The editor sends the draft only after the iframe says `ready`, and only if `event.source` is that iframe and `event.origin` is the configured origin. Each load of the iframe, including a new `src` or a link followed inside the frame, starts that handshake again. A page that does not answer `hello` with `ready` does not receive the draft. The host ignores messages that are not from `window.parent` at the editor's origin. A preview URL opened as a top-level tab does not accept messages.

On the public site:

```tsx
"use client";
import { useEffect, useState } from "react";
import { subscribePreview } from "@pagekitjs/core";
import { PageRender } from "@pagekitjs/render";

export function LivePreview({ kit, origin, initial }) {
  const [data, setData] = useState(initial);
  useEffect(() => subscribePreview({ origin, onPage: (page) => setData(page.data) }), [origin]);
  return <PageRender kit={kit} data={data} />;
}
```

`origin` here is the **editor** origin (`https://admin.example`), not the site. `subscribePreview` posts `ready` to it. Validate `page.data` with the kit before you trust it; the channel only proves the message came from that origin.

The iframe URL can include the preview token so the first paint is the saved draft (server-render `fetchPreview`). Later `postMessage` updates replace it with unsaved editor state, without another request.

The token and the iframe solve different problems. The token lets a server on another origin read the saved draft. The iframe lets the editor push unsaved state without saving on every keystroke. `LinkAdapter` and `LinkProvider` are not involved.
