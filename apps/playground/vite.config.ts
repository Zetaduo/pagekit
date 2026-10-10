import path from "node:path";
import { generate, watch, type Watcher } from "@pagekitjs/cli/api";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const root = path.resolve(import.meta.dirname);

/**
 * Host recipe (docs/recipes/vite.md): run pagekit codegen inside Vite. Not a published plugin, ~15 lines of host
 * code. `vite build` generates once; `vite` (dev) watches blocks/ and fields/ and rewrites
 * src/pagekit/pagekit.generated.ts, which Vite then hot-reloads like any other module.
 */
function pagekitCodegen(): Plugin {
  let watcher: Watcher | undefined;
  return {
    name: "host:pagekit-codegen",
    async buildStart() {
      if (!this.meta.watchMode) await generate({ cwd: root });
    },
    configureServer(server) {
      watcher = watch({ cwd: root, onError: (e) => server.config.logger.error(e instanceof Error ? e.message : String(e)) });
      server.httpServer?.once("close", () => watcher?.close());
      return () => watcher!.ready;
    },
  };
}

export default defineConfig({
  root,
  plugins: [pagekitCodegen(), react()],
  build: {
    outDir: path.join(root, "dist"),
    emptyOutDir: true,
    target: "es2022",
    rolldownOptions: { input: { index: path.join(root, "index.html"), view: path.join(root, "view.html") } },
  },
  server: { port: 4190 },
  preview: { port: 4190, strictPort: true },
});
