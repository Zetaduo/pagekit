import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/testing/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  platform: "neutral",
  unbundle: true,
  deps: { neverBundle: ["@puckeditor/core", /^@pagekitjs\//, "vitest", "zod"] },
});
