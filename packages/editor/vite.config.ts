import { pagekitLibrary } from "@pagekit/vite-config";
import { mergeConfig } from "vite";

export default mergeConfig(pagekitLibrary({ entry: { index: "src/index.ts" } }), {
  test: { environment: "jsdom", setupFiles: ["./test/setup.ts"] },
});
