// Shared Vite library-mode preset for pagekit UI packages (roadmap §13.2).
// Plain JS on purpose: Vite loads it from node_modules without a TS loader.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindPostcss from "@tailwindcss/postcss";
import PrefixWrap from "postcss-prefixwrap";
import preserveDirectives from "rollup-preserve-directives";

export const PAGEKIT_SCOPE = ".pagekit__root";

/** @param {{ entry: Record<string, string>; external?: (string | RegExp)[] }} opts */
export function pagekitLibrary(opts) {
  return defineConfig({
    plugins: [react(), preserveDirectives()],
    css: {
      postcss: {
        plugins: [
          tailwindPostcss(), // 1) generate Tailwind CSS
          PrefixWrap(PAGEKIT_SCOPE, {
            // 2) then wrap every selector under .pagekit__root
            blacklist: [/@puckeditor[\\/]/, /puck\.css$/, /\.global\.css$/],
          }),
        ],
      },
    },
    build: {
      lib: { entry: opts.entry, formats: ["es"], cssFileName: "styles" },
      cssCodeSplit: false,
      sourcemap: true,
      emptyOutDir: true,
      rolldownOptions: {
        external: [
          /^react($|\/)/,
          /^react-dom($|\/)/,
          /^@puckeditor\//,
          /^@pagekit\//,
          ...(opts.external ?? []),
        ],
        output: { preserveModules: true, preserveModulesRoot: "src" },
      },
    },
  });
}
