# Bun host recipe

The CLI runs natively under Bun (`bunx pagekit generate`), including TypeScript configs and `component.ts`
manifests. Bun has no `import.meta.glob`, so codegen is the discovery path.

**Scripts:**

```jsonc
{
  "scripts": {
    "dev": "bunx pagekit generate --watch & bun --hot src/server.ts",
    "build": "bunx pagekit generate && bun build ./src/index.html --outdir dist",
    "validate": "bunx pagekit validate && bunx pagekit generate --check"
  }
}
```

**Or in-process** (one command, `bun --hot` reloads when the generated module changes):

```ts
// src/server.ts
import { watch } from "@pagekitjs/cli/api";
import editor from "./editor.html";

if (process.env.NODE_ENV !== "production") {
  const w = (globalThis.__pagekitWatch ??= watch({ onError: (e) => console.error(String(e)) }));
  await w.ready;
}

Bun.serve({ routes: { "/edit/*": editor }, development: process.env.NODE_ENV !== "production" });
```

Generated imports are extensionless, which Bun resolves; set `importExtension: ".tsx"` only for runtimes that need
explicit extensions.
