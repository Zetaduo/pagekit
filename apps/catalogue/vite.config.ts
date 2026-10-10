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
    target: "es2022",
    rolldownOptions: { input: { render: path.join(root, "render.html"), editor: path.join(root, "editor.html"), fields: path.join(root, "fields.html"), legacy: path.join(root, "legacy.html") } },
  },
  preview: { port: 4180, strictPort: true },
});
