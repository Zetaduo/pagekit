# Media library

The editor's media library talks to a `MediaAdapter` (from `@pagekitjs/persistence`). It is framework-free:
`File`, `Blob` and `fetch` only. Only `list` is required; `upload`, `addFromUrl`, `update` and `remove` turn
on the matching UI.

```ts
interface MediaAdapter {
  list(q?: { cursor?; limit?; search?; type?: "image" | "video" | "file"; folder? }): Promise<{ items: MediaItem[]; cursor? }>;
  get?(id): Promise<MediaItem>;
  upload?(file: File, opts?: { folder?; onProgress?(fraction: number): void; signal?: AbortSignal }): Promise<MediaItem>;
  addFromUrl?(url: string, meta?: { alt?; name? }): Promise<MediaItem>;
  update?(id, patch: { alt?; title?; name?; focal?: { x; y } | null }): Promise<MediaItem>;
  remove?(id): Promise<void>;
  capabilities?: { search?; folders?; maxBytes?; accept? };
}
```

## Reference adapters
- `memoryMedia()`: in memory (tests, demos, the playground).
- `localStorageMedia()`: persisted in `localStorage` as inline data URLs (zero backend; keep files small).
- `httpMedia({ baseUrl })`: a client for the HTTP protocol below, i.e. your own upload endpoint. Upload
  progress uses XHR when available. `fetchTransport({ baseUrl, media: true })` adds one as `transport.media`.
- `mediaFromTransport(transport)`: a shim for existing `uploadAsset` transports (session-only library).

Run `runMediaContract(name, factory)` from `@pagekitjs/persistence/testing` against your own adapter.

## HTTP protocol
`createRequestHandler({ storage, media: { media: yourServerAdapter } })` serves:

| Route | Body | Result | Authorize |
|---|---|---|---|
| `GET /media?cursor&limit&search&type&folder` | | `{ items, cursor? }` | `media` |
| `POST /media` | multipart `file` (+ `folder`) | `MediaItem` (201) | `upload` |
| `POST /media/url` | `{ url, alt?, name? }` | `MediaItem` (201) | `upload` |
| `POST /media/presign` | `{ name, type, size, folder? }` | `{ uploadUrl, method?, headers?, token }` | `upload` |
| `POST /media/complete` | `{ token }` | `MediaItem` (201) | `upload` |
| `GET/PATCH/DELETE /media/:id` | `MediaPatch` for PATCH | `MediaItem` / 204 | `media` |

Any other server can implement the same routes and use `httpMedia` unchanged.

## Security
- Validate the MIME type and size on the server (`validateAsset`, or `capabilities.accept`/`maxBytes` for presigned uploads).
- `POST /media/url` rejects non-http(s), credentialed and obviously internal URLs (`isPublicHttpUrl`: localhost,
  private, link-local and loopback ranges). The reference adapters only **store** the URL. If your adapter
  fetches it, also check the resolved IP (DNS rebinding) and cap the response size. Override with `allowUrl`.
- Serve user uploads from a separate origin (see [security](../security.md)).

## S3 / R2 presigned uploads
Large files go straight to the bucket; the app server only signs and registers them.

```ts
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({ region: "auto", endpoint: process.env.R2_ENDPOINT });
const handler = createRequestHandler({
  storage, authorize,
  media: {
    media: myDbMedia, // your MediaAdapter over a media table
    async presign({ name, type, size }) {
      const key = `uploads/${crypto.randomUUID()}-${name}`;
      const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({ Bucket: "media", Key: key, ContentType: type, ContentLength: size }), { expiresIn: 300 });
      return { uploadUrl, token: await signToken({ key, name, type, size }) };
    },
    async complete(token) {
      const { key, name, type, size } = await verifyToken(token);
      return myDbMedia.insert({ src: `https://media.example.com/${key}`, name, mime: type, bytes: size });
    },
  },
});

// Client
const media = httpMedia({ baseUrl: "/api", presigned: true });
```

## The media modal
When the editor has a media library, the image field's preview opens the media modal instead of a separate
button. An empty field shows **Choose image** (or **Choose video** / **Choose media**). Clicking the preview
replaces the file; the X on the preview clears it back to that empty state.

```tsx
<PageEditor kit={kit} transport={fetchTransport({ baseUrl: "/api", media: true })} pageId={id} />
// or pass one directly
<PageEditor kit={kit} transport={transport} media={httpMedia({ baseUrl: "/api" })} mediaSources={[stockPhotos]} />
```

- **Library:** search, a thumbnail grid (arrow keys move, Space toggles, Enter selects), *Load more* paging,
  and a details pane for alt text, the focal point and deletion. Dropped files upload from here too: while a
  drag is over the dialog an upload overlay is shown, and every dropped file is uploaded.
- **Upload:** a multi-file picker or drag and drop, with per-file progress, cancel and errors (announced in a live region).
  The field option `accept` (`"image"` default, `"video"`, or `"both"`) filters the library and the picker's accept list,
  on the field itself and on fields nested in a component (`{ type: "image", accept: "video" }`). Omitting it keeps images only.
- **From link:** URL, alt text and a preview, added through `addFromUrl`.
- **Custom tabs:** each `MediaSource` (`{ id, label, icon?, render({ select, add, close, options }) }`)
  becomes a tab, e.g. a stock-photo search or a DAM.

Tabs only appear when the adapter supports them. Your own fields can open the modal too:

```tsx
import { useMediaPicker } from "@pagekitjs/fields";

const { pick, modal } = useMediaPicker(ctx.transport?.media, ctx.portalContainer);
const items = await pick({ accept: ["image/"], multiple: true, requireAlt: true }); // null when cancelled
```
