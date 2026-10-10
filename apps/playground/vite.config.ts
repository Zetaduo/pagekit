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
    rolldownOptions: { input: { index: path.join(root, "index.html"), view: path.join(root, "view.html") } },
  },
  server: { port: 4190 },
  preview: { port: 4190, strictPort: true },
});
