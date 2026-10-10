import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = path.resolve(import.meta.dirname);
// The SPA is served by the Hono server under /edit (base "/"); in dev, Vite proxies the server's routes.
export default defineConfig({
  root,
  plugins: [react()],
  build: { outDir: path.join(root, "dist"), emptyOutDir: true, target: "es2022" },
  server: {
    port: 4301,
    proxy: { "/api": "http://127.0.0.1:4300", "/uploads": "http://127.0.0.1:4300" },
  },
});
