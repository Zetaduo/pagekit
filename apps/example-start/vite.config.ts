import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 4320, host: "127.0.0.1", strictPort: true },
  plugins: [tanstackStart({ srcDirectory: "src" }), viteReact(), nitro()],
});
