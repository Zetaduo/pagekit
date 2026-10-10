import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = path.resolve(import.meta.dirname);
export default defineConfig({
  root,
  plugins: [react()],
  build: {
    outDir: path.join(root, "dist"),
    emptyOutDir: true,
    rolldownOptions: { input: { index: path.join(root, "index.html"), baseline: path.join(root, "baseline.html") } },
  },
  preview: { port: 4179, strictPort: true },
});
