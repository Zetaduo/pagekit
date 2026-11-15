import { pagekitLibrary } from "@pagekitjs/vite-config";
import { mergeConfig } from "vite";

export default mergeConfig(
  pagekitLibrary({
    entry: { index: "src/index.ts", schema: "src/schema.ts" },
    css: "src/styles.css",
    extraCss: { "styles.no-preflight.css": "src/styles.no-preflight.css", "styles.important.css": "src/styles.important.css" },
    copy: { "theme.css": "../../tooling/tokens/theme.css" },
    external: [/^lucide-react($|\/)/, /^tailwind-merge$/, /^motion($|\/)/],
  }),
  { test: { environment: "jsdom" } },
);
