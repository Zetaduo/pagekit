import { pagekitLibrary } from "@pagekitjs/vite-config";
import { mergeConfig } from "vite";

export default mergeConfig(
  pagekitLibrary({ entry: { index: "src/index.ts" }, css: "src/styles.css", external: [/^lucide-react($|\/)/, /^zod($|\/)/, /^@floating-ui\//, /^@tiptap\//] }),
  { test: { environment: "jsdom", setupFiles: ["./test/setup.ts"] } },
);
