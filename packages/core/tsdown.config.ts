import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/manifest.ts", "src/glob.ts", "src/schema.ts", "src/values.ts", "src/animation.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  platform: "neutral",
  unbundle: true,
  deps: { neverBundle: ["react", "react-dom", "react/jsx-runtime", /^@puckeditor\/core/, /^@pagekitjs\//, "zod"] },
});
