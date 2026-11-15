# Discovery recipes (host code, not package code)

pagekit ships **no bundler or framework plugins**. Discovery is either the CLI (`@pagekitjs/cli`, recommended) or a
plain function fed by the host's own glob (`@pagekitjs/core/glob`). These recipes are copy-paste host code.

| Recipe | Mechanism | Typed props | Build-time validation | Tested in this repo |
|---|---|---|---|---|
| [Any stack: npm scripts](#any-stack) | `pagekit generate [--watch]` | ✓ | ✓ | CLI tests |
| [Vite](vite.md) | inline plugin calling `@pagekitjs/cli/api` | ✓ | ✓ | `apps/playground` (E2E: new folder → editor) |
| [Next.js](next.md) | `next.config.ts` calling the API + `prebuild` | ✓ | ✓ | not yet (example-next lands in Phase 5) |
| [TanStack Start](tanstack-start.md) | admin app: `<PageEditor>` + adapters; schema from `GET /schema` | ✓ | host | recipe only (no extra example app) |
| [Bun](bun.md) | `bun --hot` + `watch()` | ✓ | ✓ | CLI runs under Bun in CI (`check:pack` canary, `generate --check`) |
| [Glob (no CLI)](glob.md) | `registryFromGlob(import.meta.glob(…))` / `registryFromContext(require.context(…))` | ✗ | runtime | `@pagekitjs/core` unit tests |

## Folder layout

```
src/pagekit/
  blocks/
    hero/
      index.tsx          # default export: the React component
      component.yaml     # or component.json / component.ts (default export defineManifest({...}))
      hooks.ts           # optional: resolveData, resolveFields, external fetchList… (referenced as hooks#name)
    note/
      index.tsx          # no manifest: code-first, default export defineComponent({...})
    _wip/                # ignored (leading underscore)
  fields/
    rating/
      index.tsx          # default export defineField({ type: "rating", … }); folder name = field type
  pagekit.generated.ts         # editor registry (imports field UIs) — commit it
  pagekit.generated.render.ts  # render-only registry (no field UIs) — commit it
```

```ts
// editor
import { registry } from "./pagekit/pagekit.generated";
export const kit = createPagekit({ presets: [defaultFields, basicBlocks], registry });

// render / RSC: no field UIs in the bundle
import { registry } from "./pagekit/pagekit.generated.render";
export const renderKit = createPagekit({ presets: [basicBlocks], registry, unknownFieldTypes: "ignore" });
```

## Config

`pagekit.config.{ts,mts,mjs,js,json}` next to `package.json` (every key optional):

```ts
import { defineConfig } from "@pagekitjs/cli/api";
export default defineConfig({
  dirs: { blocks: "src/pagekit/blocks", fields: "src/pagekit/fields" },
  out: "src/pagekit/pagekit.generated.ts",         // renderOut defaults to *.generated.render.ts; false to skip
  knownFieldTypes: ["color", "image", "link", "icon", "spacing"], // preset field types (default: @pagekitjs/fields)
  knownComponents: ["Heading", "Text"],             // preset blocks referenced by slot allow/disallow
  importExtension: "",                              // ".js" for runtimes that need explicit extensions
});
```

TypeScript configs (and `component.ts` manifests) are imported directly, so they need Bun or Node ≥ 22.18 (type
stripping). On older Node, use `pagekit.config.mjs`/`.json`; `component.ts` manifests are then validated at runtime by
`createPagekit` (the CLI prints a warning).

## Any stack

```jsonc
// package.json
{
  "scripts": {
    "dev": "pagekit generate --watch & vite",       // or turbo `with`, or concurrently
    "prebuild": "pagekit generate",
    "validate": "pagekit validate && pagekit generate --check" // CI: manifests valid AND committed output fresh
  }
}
```

- `pagekit validate` → exit 1 with `file:line:col: message` for schema errors, YAML parse errors, unknown field
  types, `hooks#name` references with no matching export, duplicate names, missing default exports, field
  folder/type mismatches and (when `knownComponents` is set) unknown `slot.allow` names.
- `pagekit generate --watch` keeps the last good output while a manifest is broken, and only rewrites files whose
  content changed (no HMR loops).
- `pagekit new block PricingTable [--format yaml|json|ts]`, `pagekit new field rating` scaffold folders.
