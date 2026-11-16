# Next.js host recipe (App Router)

`apps/example-next` is the public site in the two-server setup: it renders published pages and `/preview/:token` from a separate admin API (`PAGEKIT_API_URL`), with `next/link` and `next/image`. See [Headless deployment](../guides/deployment.md). The rest of this page is the codegen recipe for a Next app that owns its own blocks.

Next has no stable plugin hook for this, so run the CLI from `next.config.ts` (dev: watch; build: generate once) and
keep `prebuild` for CI/other build paths. The generated modules use static imports, so `"use client"` boundaries in
your block/field files are respected and the render registry is safe to import from Server Components.

```ts
// next.config.ts
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { generate, watch } from "@pagekitjs/cli/api";

const g = globalThis as { __pagekitWatch?: ReturnType<typeof watch> };

export default async function config(phase: string): Promise<NextConfig> {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    // next.config is evaluated more than once in dev; keep a single watcher.
    g.__pagekitWatch ??= watch({ onError: (e) => console.error(e instanceof Error ? e.message : e) });
    await g.__pagekitWatch.ready;
  } else {
    await generate();
  }
  return {
    // Workspace/linked packages only; published @pagekitjs/* packages are prebuilt.
    // transpilePackages: ["@pagekitjs/core", "@pagekitjs/editor"],
  };
}
```

```jsonc
// package.json
{ "scripts": { "prebuild": "pagekit generate", "validate": "pagekit validate && pagekit generate --check" } }
```

Usage:

```tsx
// app/(editor)/edit/[id]/kit.ts — "use client" side
import { createPagekit } from "@pagekitjs/core";
import { registry } from "@/pagekit/pagekit.generated";

// app/[...slug]/page.tsx — Server Component
import { registry } from "@/pagekit/pagekit.generated.render";
const kit = createPagekit({ presets: [basicBlocks], registry, unknownFieldTypes: "ignore" });
```

Webpack-mode Next (no Turbopack) can also use [`registryFromContext`](glob.md) with `require.context`; Turbopack
supports `import.meta.glob` from Next 16.3. Codegen remains the recommended path (typed props, build-time errors).

*Status:* written against Next 16; exercised end-to-end when `example-next` lands (Phase 5).
