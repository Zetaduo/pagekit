# Zero-tooling discovery: `registryFromGlob` / `registryFromContext`

The host writes the glob (bundlers only transform `import.meta.glob` / `require.context` in host source); pagekit pairs
the files by folder, validates manifests at runtime and returns a `PagekitRegistry`.

```ts
// src/pagekit/registry.ts — Vite, Vitest, Next ≥16.3 (Turbopack), Rsbuild…
import { registryFromGlob } from "@pagekitjs/core/glob";

export const registry = registryFromGlob({
  components: import.meta.glob("./blocks/*/index.tsx", { eager: true }),
  manifests: import.meta.glob("./blocks/*/component.{json,ts}", { eager: true }),
  hooks: import.meta.glob("./blocks/*/hooks.ts", { eager: true }),
  fields: import.meta.glob("./fields/*/index.tsx", { eager: true }),
});
```

YAML manifests need a parser (ships `yaml` to the browser):

```ts
import { parse } from "yaml";
registryFromGlob({
  components: import.meta.glob("./blocks/*/index.tsx", { eager: true }),
  manifests: import.meta.glob("./blocks/*/component.yaml", { eager: true, query: "?raw", import: "default" }),
  parse,
});
```

Webpack (incl. Next without Turbopack):

```ts
import { registryFromContext } from "@pagekitjs/core/glob";
export const registry = registryFromContext({
  components: require.context("./blocks", true, /^\.\/[^/]+\/index\.tsx$/),
  manifests: require.context("./blocks", true, /^\.\/[^/]+\/component\.json$/),
  hooks: require.context("./blocks", true, /^\.\/[^/]+\/hooks\.ts$/),
  fields: require.context("./fields", true, /^\.\/[^/]+\/index\.tsx$/),
});
```

Rules match the CLI: `_folders` and `*.stories.*` are ignored; a folder without a manifest must default-export a
`defineComponent()` config; all problems are collected into one `GlobRegistryError` (with file paths). There are no
generated prop types and validation happens at runtime, so prefer the CLI for production.
