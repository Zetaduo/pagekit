import { defineConfig } from "tsdown";

// Type declarations only (Vite builds the JS + CSS). tsdown rewrites relative specifiers with extensions,
// so the .d.ts files resolve under node16/nodenext as well as bundler resolution (Phase 1 finding).
export default defineConfig({
  entry: ["src/index.ts", "src/schema.ts"],
  format: ["esm"],
  platform: "neutral",
  unbundle: true,
  fixedExtension: false,
  dts: { emitDtsOnly: true },
  clean: false,
  deps: { neverBundle: ["react", "react-dom", "react/jsx-runtime", /^@puckeditor\//, /^@pagekitjs\//, /\.css$/, /^lucide-react/, "tailwind-merge"] },
});
