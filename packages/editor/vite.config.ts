import { pagekitLibrary } from "@pagekitjs/vite-config";
import { mergeConfig } from "vite";

export default mergeConfig(pagekitLibrary({ entry: { index: "src/index.ts" }, css: "src/styles.css", external: [/^lucide-react($|\/)/, /^nanostores($|\/)/, /^@nanostores\//] }), {
  test: { environment: "jsdom", setupFiles: ["./test/setup.ts"], testTimeout: 20_000 }, // cold jsdom + Puck import is slow on loaded CI runners
});
