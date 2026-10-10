# Error handling on public pages

`PageRender` runs inside React Server Components and SSR. React error boundaries **don't catch errors during
server rendering**, so pagekit can't wrap each block for you there. In the editor, every block already has its own
boundary (`BlockErrorBoundary`; it shows an inline alert and calls `onBlockError`). Public pages need a few
host-level guards instead. Use the guards below in order of how often they help.

## 1. Bad data: validate, migrate, drop
- **Saving:** pass your `kit` to `createRequestHandler`. Saves are then validated against your blocks' field schemas, and invalid props are rejected with a `422` before they reach storage.
- **Loading:** `PageRender` migrates old snapshots (`migratePage`) and **drops unknown components** (`dropMissingComponents`), so a block you removed from the kit doesn't crash old pages.
- **Batch:** `pagekit migrate` rewrites stored pages to the current schema ahead of time.

## 2. Next.js App Router
Add an `error.tsx` next to the public page route. Next renders it when `PageRender` throws, and you keep your layout and navigation:

```tsx
// app/(site)/[[...slug]]/error.tsx
"use client";
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return <main><h1>Something went wrong</h1><button onClick={reset}>Try again</button></main>;
}
```

Use `not-found.tsx` with `notFound()` when `getBySlug(slug, { published: true })` returns `null`. A missing page should return a 404, not an error.

## 3. Hono / Express / Bun (`renderToReadableStream` or `renderToString`)
Wrap the render in a `try`/`catch`, log the error, and serve a fallback that keeps your shell:

```tsx
app.get("/*", async (c) => {
  const page = await storage.getBySlug(slug(c.req.path), { published: true });
  if (!page?.published) return c.html(renderShell(<NotFound />), 404);
  try {
    return c.html(renderToString(<PageRender kit={kit} data={page.published.data} />));
  } catch (e) {
    log.error("pagekit render failed", { id: page.id, error: e });
    return c.html(renderShell(<ErrorPage />), 500);
  }
});
```

With streaming (`renderToReadableStream`), pass `onError` to log the error, and wait for `stream.allReady` before
committing the status if you need to switch to a 500.

## 4. Per-block isolation on the client
If a page renders on the client (SPA), or you hydrate interactive blocks, you can wrap blocks yourself. Pass
`withErrorBoundaries(kit.renderConfig)` from `@pagekitjs/editor` to Puck's `<Render>`, or put an error boundary around
`<PageRender>`. For server-rendered pages, the guards above are the supported path.

## 5. Monitor
Log `onBlockError` from the editor and send server render errors to your error tracker. Most failures turn out to be
custom blocks that assume a prop is always set. Give such blocks `defaultProps` and handle `null` fields.
