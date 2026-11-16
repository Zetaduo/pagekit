# Headless deployment

Two processes, one content model. The admin app edits pages and serves the API. The public site renders them with its own React. Neither imports the other's components.

| Process | App | Default URL | Owns |
|---|---|---|---|
| Admin | `apps/example-start` (TanStack Start) | `http://127.0.0.1:4320` | `<PageEditor>`, `Storage`, `createRequestHandler` |
| Public site | `apps/example-next` (Next.js) | `http://127.0.0.1:4310` | Page renders, `next/link`, `next/image`, the preview route |

`127.0.0.1` and `localhost` are different origins. Use one of them in every variable below.

## Run locally

Build the packages once (the apps import `dist/`):

```sh
bun install
bun run build
```

Admin, which also stores pages (JSON file `.data/pages.json`; preview tokens stay in memory until restart):

```sh
cd apps/example-start
PAGEKIT_SITE_URL=http://127.0.0.1:4310 \
PAGEKIT_CORS_ORIGIN=http://127.0.0.1:4310 \
EDITOR_TOKEN=dev-token \
bun run dev
```

Public site, pointed at that API:

```sh
cd apps/example-next
PAGEKIT_API_URL=http://127.0.0.1:4320/api/pagekit \
PAGEKIT_EDITOR_ORIGIN=http://127.0.0.1:4320 \
bun run dev
```

Open `http://127.0.0.1:4320` and type the editor bearer (`dev-token`, unless you set `EDITOR_TOKEN`). The server does not send that value to the browser. The page list and the editor keep what you typed in `sessionStorage` and send `Authorization: Bearer` on the API. Choose Home. The canvas is the Next page. The first paint is the saved draft (`fetchPreview`). Later keystrokes are `postMessage` to that iframe (`subscribePreview`). The live URL `http://127.0.0.1:4310/` stays on the published snapshot.

Leave `PAGEKIT_API_URL` unset and Next keeps its own editor, API and file storage. That is the single-server demo the existing end-to-end test runs.

The same variables deploy the two hosts. The admin `start` script is `node .output/server/index.mjs` after `bun run build` in that app. Next is `next build` / `next start`. Set `PAGEKIT_EDITOR_ORIGIN` before `next build` as well as `next start`: the preview route's `frame-ancestors` header is read from the Next config.

Listing, saving, and minting a preview all go through `createRequestHandler`, which rejects those actions without the bearer. Nothing in the admin returns `EDITOR_TOKEN` or reads storage from an open call. This shared bearer is a demo. Put the admin behind your real session before it is reachable beyond a trusted network.

## What crosses the wire

- `GET /schema` — fields, defaults, versions. The Next app builds its kit from this document and supplies `SiteCallout` for `Callout`. Built-in blocks keep the renders from `@pagekitjs/blocks`. A block the site does not implement is skipped.
- `GET /published/:slug` — the live page.
- `POST /pages/:id/preview` — mints a token (action `preview`, bearer `EDITOR_TOKEN`). `GET /preview/:token` is the draft. The Next route is `/preview/:token`.
- CORS: the admin reflects `PAGEKIT_CORS_ORIGIN` (comma-separated). Other origins get no `access-control-allow-origin`. Writes still need the bearer token. `GET /preview/:token` does not.

The custom field is `rating` (0–5). Its editor input lives only in the admin. The public site reads the stored number and does not load the input. See [Headless runtime](headless.md) and [Draft preview](preview.md).

## Other example storages

`apps/example-next`'s file storage and `apps/example-start`'s file storage implement `createPreview` / `readPreview` / `revokePreview` by delegating to `memoryStorage`. Tokens are not in the JSON file.

`apps/example-vite-hono` stores the SHA-256 of the token in SQLite (`preview_tokens`) and serves `GET /preview/:token` as the draft. Published routes are unchanged. `mintPreviewToken` and `hashPreviewToken` from `@pagekitjs/persistence` are what that adapter uses.

## Neutral blocks

`basicBlocks` is layout, typography, actions, media, and content sections. It does not include a cart, a product grid, or a checkout. Add those in the host, with a schema the other host can read from `GET /schema`. Callout in the example is that pattern. `metadata.components` still works and warns once; new hosts should use adapters ([Upgrading](upgrade.md)).
