import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import type { StarlightPlugin } from "@astrojs/starlight/types";
import catppuccin from "@catppuccin/starlight";
import starlightTypeDoc, { typeDocSidebarGroup } from "starlight-typedoc";
import starlightLinksValidator from "starlight-links-validator";
import { REPO, starlightSidebar } from "./site";

// @catppuccin/starlight declares @astrojs/starlight ^0.41.1 while this site
// runs ^0.42 (required by starlight-links-validator), so bun installs a second
// copy for the theme's *type-only* import. The plugin is CSS-only at runtime
// (it appends theme stylesheets in config:setup), so the assertion below only
// bridges the 0.41/0.42 `social` icon-union skew in types. Re-check on every
// @catppuccin/starlight bump and drop it once its range covers our Starlight.
const theme = (flavors: Parameters<typeof catppuccin>[0]) => catppuccin(flavors) as StarlightPlugin;

// https://starlight.astro.build/reference/configuration/
export default defineConfig({
  integrations: [
    starlight({
      title: "pagekit",
      description: "npm-installable, backend-agnostic page builder on Puck.",
      social: [{ icon: "github" as const, label: "GitHub", href: REPO }],
      // Fallback only: sync-docs.ts injects a per-page `editUrl` pointing at
      // the canonical repo-root file, since generated content lives elsewhere.
      editLink: { baseUrl: `${REPO}/edit/main/` },
      sidebar: [...starlightSidebar(), typeDocSidebarGroup],
      plugins: [
        theme({
          dark: { flavor: "mocha", accent: "mauve" },
          light: { flavor: "latte", accent: "mauve" },
        }),
        // API reference as native Starlight pages (replaces the old dist/api HTML).
        // Entry points mirror typedoc.json; `out` must stay unset there so the
        // plugin writes into src/content/docs/api. /api/ itself is our own
        // landing page (site.ts "api" entry synced from api-overview.md).
        starlightTypeDoc({
          entryPoints: [
            "../../packages/core/src/index.ts",
            "../../packages/render/src/index.tsx",
            "../../packages/editor/src/index.ts",
            "../../packages/fields/src/index.ts",
            "../../packages/blocks/src/index.ts",
            "../../packages/persistence/src/index.ts",
            "../../packages/persistence/src/testing/index.ts",
            "../../packages/cli/src/index.ts",
          ],
          tsconfig: "./tsconfig.api.json",
          output: "api",
          sidebar: { label: "API reference" },
        }),
        // Fails the build on broken internal links/anchors (replaces the old dist scan test).
        // The plugin-generated api modules index links per-package readme pages
        // that starlight-typedoc deletes when no TypeDoc `readme` is configured
        // (file entry points); exclude only links authored in that generated file.
        starlightLinksValidator({
          exclude: ({ slug }) => /^api\/readme$/i.test(slug),
        }),
      ],
      customCss: ["./src/styles/custom.css"],
      lastUpdated: true,
    }),
  ],
});
