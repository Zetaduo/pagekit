// Shared Vite library-mode preset for pagekit UI packages (roadmap §13.2).
// Plain JS on purpose: Vite loads it from node_modules without a TS loader.
import { readFile } from "node:fs/promises";
import path from "node:path";
import postcss from "postcss";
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

const postcssPlugins = () => [
  tailwindPostcss(), // 1) generate Tailwind CSS
  PrefixWrap(PAGEKIT_SCOPE, {
    // 2) then wrap every selector under .pagekit__root
    blacklist: [/@puckeditor[\\/]/, /puck\.css$/, /\.global\.css$/],
  }),
];

/**
 * Extra CSS outputs built with the SAME pipeline (Tailwind → prefixwrap), e.g. `styles.no-preflight.css`,
 * plus verbatim copies (e.g. the raw `theme.css` map for host Tailwind builds).
 * @param {Record<string, string>} extra  output file → source path
 * @param {Record<string, string>} copy   output file → source path (copied unprocessed)
 * @returns {import("vite").Plugin}
 */
function extraCssOutputs(extra, copy) {
  return {
    name: "pagekit:extra-css",
    async generateBundle() {
      for (const [fileName, src] of Object.entries(extra)) {
        const from = path.resolve(src);
        const out = await postcss(postcssPlugins()).process(await readFile(from, "utf8"), { from });
        this.emitFile({ type: "asset", fileName, source: out.css });
      }
      for (const [fileName, src] of Object.entries(copy)) {
        this.emitFile({ type: "asset", fileName, source: await readFile(path.resolve(src), "utf8") });
      }
    },
  };
}

/** @param {{ entry: Record<string, string>; css?: string; extraCss?: Record<string, string>; copy?: Record<string, string>; external?: (string | RegExp)[] }} opts */
export function pagekitLibrary(opts) {
  const css = opts.css ? path.resolve(opts.css) : undefined;
  return defineConfig({
    plugins: [
      react(),
      preserveDirectives(),
      ...(css ? [stylesEntry(css)] : []),
      ...(opts.extraCss || opts.copy ? [extraCssOutputs(opts.extraCss ?? {}, opts.copy ?? {})] : []),
    ],
    css: { postcss: { plugins: postcssPlugins() } },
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
          /^@pagekitjs\//,
          ...(opts.external ?? []),
        ],
        output: { preserveModules: true, preserveModulesRoot: "src" },
      },
    },
  });
}
