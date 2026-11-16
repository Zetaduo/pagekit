# TanStack Start (admin)

The admin app is a host. It mounts `<PageEditor>`, talks to the content API, and registers its own block renders and adapters. It does not import the public site.

A working copy of this recipe, including the API, CORS, and a preview iframe pointed at the Next site, is `apps/example-start`. Run both servers with [Headless deployment](../guides/deployment.md).

pagekit packages do not import `@tanstack/*`. The router, the link component and the server handler stay in the app. This recipe is host code, same as the [Next.js](next.md) recipe.

## Admin kit

```tsx
// src/editor/kit.ts
import { createPagekit, isSafeHref } from "@pagekitjs/core";
import { basicBlockRenders } from "@pagekitjs/blocks";
import { basicBlockSchemas } from "@pagekitjs/blocks/schema";
import { defaultFields } from "@pagekitjs/fields";
import { Link } from "@tanstack/react-router";
import { AdminHero } from "./blocks/hero";

export const editorKit = createPagekit({
  presets: [defaultFields],
  schema: { components: basicBlockSchemas },
  components: { ...basicBlockRenders, Hero: AdminHero },
  adapters: {
    link: {
      resolve(value) {
        const href = value?.href && isSafeHref(value.href) ? value.href : "";
        return { href, Link };
      },
    },
  },
});
```

`basicBlockRenders` is the reference map. Replace the blocks that must use the admin's design system. The public site does not use this module. Reference blocks also drop an unsafe href if this adapter returns one; keep the `isSafeHref` check so other host renders do too.

## Editor route

```tsx
// src/routes/pages/$id.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageEditor } from "@pagekitjs/editor";
import { fetchTransport } from "@pagekitjs/persistence";
import { editorKit } from "../../editor/kit";

export const Route = createFileRoute("/pages/$id")({
  component: EditorRoute,
});

function EditorRoute() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const transport = fetchTransport({ baseUrl: "/api/pagekit" });
  return <PageEditor kit={editorKit} transport={transport} pageId={id} onExit={() => navigate({ to: "/" })} />;
}
```

`onExit` is how the editor navigates. It never imports the router itself.

## Content API

The API can live in the same Start server or in its own process. It is the same `createRequestHandler` as everywhere else. `GET /schema` is how the public site reads the content model without an npm package of your blocks.

```ts
import { createRequestHandler } from "@pagekitjs/persistence";
import { editorKit } from "./kit";

export const handler = createRequestHandler({
  storage,
  kit: editorKit,
  basePath: "/api/pagekit",
  authorize: (req, action) => (action === "view" ? true : sessionUser(req)),
});
```

`view` covers `GET /schema`, `GET /published/:slug` and `GET /theme`. Editor writes stay behind the session.

## Public site

The public site is a different deployment (the [Next.js recipe](next.md) is the one in this repo). It fetches published pages and the schema, and renders with its own components:

```ts
import { createPagekit, defineComponentSchema } from "@pagekitjs/core";
import { fetchPublished, fetchSchema } from "@pagekitjs/persistence";
import { SiteHero } from "@/components/hero";

const doc = await fetchSchema({ baseUrl: process.env.PAGEKIT_API! });
// doc.components is the content model (fields, defaults, versions). Copying it is fine:
// pages store type + version, and validatePage / migratePage catch drift.
const siteKit = createPagekit({
  schema: {
    components: [defineComponentSchema({ name: "Hero", version: doc.components.find((c) => c.name === "Hero")?.version ?? 1, fields: { title: { type: "text" } }, defaultProps: { title: "" } })],
  },
  components: { Hero: SiteHero },
  unknownFieldTypes: "ignore",
  adapters: { link: { resolve: (value) => ({ href: value?.href ?? "", Link: SiteLink }) } },
});

const page = await fetchPublished({ baseUrl: process.env.PAGEKIT_API!, slug });
```

The schema document has no React and no migrations. Keep migrations next to the schema you edit, or accept that a drifted copy fails validation on read. The editor app and the public site do not import each other.
