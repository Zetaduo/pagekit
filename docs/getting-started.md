# Getting started

## 1. Scaffold or install
The quickest start is a ready-made Vite + React app:

```sh
npm create pagekit@latest my-site    # or: bun create pagekit my-site
cd my-site && npm install && npm run dev
```

To add pagekit to an existing app, install the umbrella package and Puck:

```sh
npm install @pagekitjs/kit @puckeditor/core
```

(The scoped packages, such as `@pagekitjs/editor` and `@pagekitjs/render`, work the same way. `@pagekitjs/kit/<name>` simply re-exports `@pagekitjs/<name>`.)

## 2. Define your kit
A kit is your set of blocks and fields. You create it once and share it between the editor and the renderer.

```ts
// kit.ts
import { createPagekit } from "@pagekitjs/kit/core";
import { basicBlocks, pageRoot } from "@pagekitjs/kit/blocks";
import { defaultFields } from "@pagekitjs/kit/fields";

export const kit = createPagekit({ presets: [defaultFields, basicBlocks], root: pageRoot as never });
```

Add your own blocks with `defineComponent`, or with `component.ts` manifests that `pagekit generate` discovers. See [Recipes](recipes/README.md).

## 3. Mount the editor (client)
```tsx
import "@puckeditor/core/puck.css";
import "@pagekitjs/kit/editor.css";
import "@pagekitjs/kit/fields.css";
import "@pagekitjs/kit/styles.css";
import { PageEditor } from "@pagekitjs/kit/editor";
import { fetchTransport } from "@pagekitjs/kit/persistence";
import { kit } from "./kit";

const transport = fetchTransport({ baseUrl: "/api/pagekit" });
export const Editor = ({ id }: { id: string }) => <PageEditor kit={kit} transport={transport} pageId={id} />;
```

## 4. Serve the API (server)
`createRequestHandler` takes a `Request` and returns a `Response`, so it works with Hono, Next route handlers, Bun.serve and anything else built on Fetch.

```ts
import { createRequestHandler } from "@pagekitjs/kit/persistence";
const handler = createRequestHandler({ storage: myStorage, kit, basePath: "/api/pagekit", authorize: myAuthorize });
// Hono:  app.all("/api/pagekit/*", (c) => handler(c.req.raw))
// Next:  export const GET = handler; export const POST = handler; export const PUT = handler; export const DELETE = handler;
```

`myStorage` implements the `Storage` contract against your database. Run `runStorageContract` from `@pagekitjs/kit/persistence/testing` in your tests to check it. To get started without a database, use `memoryStorage()`. Authorization recipes are in [Permissions](guides/permissions.md).

## 5. Render public pages (server or client)
```tsx
import { PageRender } from "@pagekitjs/kit/render";
const page = await storage.getBySlug(slug, { published: true });
if (!page?.published) notFound();
const siteTheme = (await storage.getTheme?.())?.theme;
return <PageRender kit={kit} data={page.published.data} siteTheme={siteTheme} />;
```

Load `@pagekitjs/kit/styles.css` on public pages. If your site uses Bootstrap, Tailwind v3 or other unlayered global CSS, load `@pagekitjs/kit/styles.important.css` instead (see [Hosting CSS](guides/css-hosts.md)). To keep a single broken page from taking down the whole route, see [Error handling](guides/error-handling.md).

## Working examples
The repository has two complete apps: `apps/example-vite-hono` (Vite + Hono + Drizzle/SQLite) and `apps/example-next` (Next.js App Router with RSC rendering). Both run end to end in CI.
