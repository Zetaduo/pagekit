import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/api.ts", "src/bin.ts"],
  format: ["esm"],
  dts: true,
  sourcemap: true,
  platform: "node",
  unbundle: true,
  fixedExtension: false,
  deps: { neverBundle: [/^@pagekitjs\//, "yaml", "fast-glob"] },
});
