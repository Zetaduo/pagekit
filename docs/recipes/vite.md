# Vite host recipe

Runs codegen inside Vite: once on `vite build`, watching on `vite` (dev). The generated module is an ordinary source
file, so Vite hot-reloads it. ~15 lines in the host's `vite.config.ts`; this is exactly what `apps/playground` uses
(its E2E test adds a block folder while the dev server runs and asserts it appears in the editor's Insert panel).

```ts
// vite.config.ts
import { generate, watch, type Watcher } from "@pagekitjs/cli/api";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

function pagekitCodegen(): Plugin {
  let watcher: Watcher | undefined;
  return {
    name: "host:pagekit-codegen",
    async buildStart() {
      if (!this.meta.watchMode) await generate(); // vite build
    },
    configureServer(server) {
      watcher = watch({ onError: (e) => server.config.logger.error(e instanceof Error ? e.message : String(e)) });
      server.httpServer?.once("close", () => watcher?.close());
      return () => watcher!.ready; // first generate finishes before the dev server serves
    },
  };
}

export default defineConfig({ plugins: [pagekitCodegen(), react()] });
```

`@pagekitjs/cli` is a devDependency. Pass `{ cwd }` / `{ config }` if the config file is not in Vite's working directory.

**Zero-tooling alternative:** Vite supports `import.meta.glob`, so [`registryFromGlob`](glob.md) works without the CLI
(no generated types, runtime validation).
