// Shared Vite library-mode preset for pagekit UI packages (roadmap §13.2).
// Plain JS on purpose: Vite loads it from node_modules without a TS loader.
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindPostcss from "@tailwindcss/postcss";
import PrefixWrap from "postcss-prefixwrap";
import preserveDirectives from "rollup-preserve-directives";

export const PAGEKIT_SCOPE = ".pagekit__root";

const STYLES_ID = "virtual:pagekit-styles-entry";
const STYLES_RESOLVED = "\0pagekit-styles-entry";
const STYLES_ENTRY = "__pagekit_styles";

/**
 * Adds the package CSS as a hidden entry, so JS modules never `import "./styles.css"` (that import would leak into
 * the emitted .d.ts and into consumers' module graphs). The empty JS chunk is dropped; dist/styles.css stays.
 * @param {string} css absolute or root-relative path to the CSS entry
 * @returns {import("vite").Plugin}
 */
function stylesEntry(css) {
  return {
    name: "pagekit:styles-entry",
    enforce: "post",
    // Vite may prefix lib entries with the root path, so match by suffix.
    resolveId: (id) => (id.endsWith(STYLES_ID) ? STYLES_RESOLVED : null),
    load: (id) => (id === STYLES_RESOLVED ? `import ${JSON.stringify(css)};` : null),
    generateBundle(_o, bundle) {
      for (const [file, chunk] of Object.entries(bundle)) {
        if (chunk.type === "chunk" && chunk.name === STYLES_ENTRY) delete bundle[file];
      }
    },
  };
}

/** @param {{ entry: Record<string, string>; css?: string; external?: (string | RegExp)[] }} opts */
export function pagekitLibrary(opts) {
  const css = opts.css ? path.resolve(opts.css) : undefined;
  return defineConfig({
    plugins: [react(), preserveDirectives(), ...(css ? [stylesEntry(css)] : [])],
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
      lib: { entry: css ? { ...opts.entry, [STYLES_ENTRY]: STYLES_ID } : opts.entry, formats: ["es"], cssFileName: "styles" },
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
