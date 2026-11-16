// Docs manifest: single source of truth for the Starlight site.
//
// `src` is the canonical file relative to the repo root (readable on GitHub,
// editable via editUrl). `slug` is the Starlight route. `scripts/sync-docs.ts`
// copies each file to src/content/docs/<slug>.md, injects frontmatter and
// rewrites cross-page links — never hand-edit the generated output.
export const REPO = "https://github.com/Zetaduo/pagekit";

export interface DocPage {
  /** Canonical source, relative to the repo root. */
  src: string;
  /** Starlight route without a leading slash ("index" is the homepage). */
  slug: string;
  title: string;
  description: string;
  /** Set false for pages reachable via links but kept out of the sidebar. */
  sidebar?: boolean;
}

export interface Section {
  title: string;
  pages: DocPage[];
}

export const SECTIONS: Section[] = [
  {
    title: "Start",
    pages: [
      { src: "docs/index.md", slug: "index", title: "Overview", description: "pagekit is a page builder kit for React apps, built on Puck." },
      { src: "docs/getting-started.md", slug: "getting-started", title: "Getting started", description: "Scaffold a site or install the packages, define a kit, mount the editor, serve the API, render pages." },
    ],
  },
  {
    title: "Guides",
    pages: [
      { src: "docs/guides/error-handling.md", slug: "guides/error-handling", title: "Error handling", description: "Keep one broken block from taking down a route, in the editor and on public pages." },
      { src: "docs/guides/editor.md", slug: "guides/editor", title: "Editor", description: "Editor behaviour: persisted UI state, autosave, conflicts, viewports and publishing." },
      { src: "docs/guides/permissions.md", slug: "guides/permissions", title: "Permissions", description: "Authorize every storage action from the host with authorize()." },
      { src: "docs/guides/media.md", slug: "guides/media", title: "Media library", description: "The MediaAdapter contract: list, upload, search and remove assets without a framework." },
      { src: "docs/guides/link-providers.md", slug: "guides/link-providers", title: "Link providers", description: "Feed the link field with pages, posts and custom sources with async search." },
      { src: "docs/guides/css-hosts.md", slug: "guides/css-hosts", title: "Hosting CSS", description: "Run pagekit CSS next to Tailwind, Bootstrap or legacy globals without leaks either way." },
      { src: "docs/guides/upgrade.md", slug: "guides/upgrade", title: "Upgrading", description: "Semver policy, data compatibility and upgrade notes." },
      { src: "docs/guides/headless.md", slug: "guides/headless", title: "Headless runtime", description: "Share the page schema across an admin app, a content API and a public site. Each host supplies its own renders." },
      { src: "docs/guides/deployment.md", slug: "guides/deployment", title: "Headless deployment", description: "Run the TanStack Start admin and the Next.js public site as two servers, with draft preview between them." },
      { src: "docs/guides/preview.md", slug: "guides/preview", title: "Draft preview", description: "Short-lived preview tokens for drafts, and a host iframe that follows the editor live." },
    ],
  },
  {
    title: "Recipes",
    pages: [
      { src: "docs/recipes/README.md", slug: "recipes", title: "Codegen recipes", description: "Discovery recipes per stack: CLI codegen or host-side glob, no bundler plugins." },
      { src: "docs/recipes/vite.md", slug: "recipes/vite", title: "Vite", description: "Run codegen inside Vite: once on build, watching in dev." },
      { src: "docs/recipes/next.md", slug: "recipes/next", title: "Next.js", description: "Run the CLI from next.config.ts and keep prebuild for CI." },
      { src: "docs/recipes/tanstack-start.md", slug: "recipes/tanstack-start", title: "TanStack Start", description: "Mount the editor in a TanStack Start admin app. The public site stays a separate deployment." },
      { src: "docs/recipes/bun.md", slug: "recipes/bun", title: "Bun", description: "Run the CLI natively under Bun, including TypeScript configs." },
      { src: "docs/recipes/glob.md", slug: "recipes/glob", title: "Glob", description: "Zero-tooling discovery with registryFromGlob and registryFromContext." },
    ],
  },
  {
    title: "Reference",
    pages: [
      { src: "docs/reference/fields.md", slug: "reference/fields", title: "Fields", description: "Every field type in defaultFields: options, values and editor UI." },
      { src: "docs/reference/blocks.md", slug: "reference/blocks", title: "Blocks", description: "Every block in basicBlocks: token-driven, RSC-safe sections and primitives." },
      { src: "docs/reference/theme.md", slug: "reference/theme", title: "Theme", description: "The site theme document: tokens as data, validation, import and export." },
      { src: "docs/reference/adapters.md", slug: "reference/adapters", title: "Adapters", description: "Link, theme, media, data and action adapters: the host object the editor and the public site each implement." },
      // Landing page for /api/ (the TypeDoc plugin only emits symbol pages).
      // Not in the sidebar: the plugin's own "API reference" group sits below.
      { src: "apps/docs/api-overview.md", slug: "api", title: "API reference", description: "TypeDoc-generated API docs for every public package.", sidebar: false },
    ],
  },
  {
    title: "Project",
    pages: [
      { src: "docs/security.md", slug: "security", title: "Security", description: "Security review of the render path, editor, persistence handler and assets." },
      { src: "RELEASING.md", slug: "releasing", title: "Releasing", description: "Release pipeline: changesets, npm trusted publishing from GitHub Actions, GitHub Releases." },
      { src: "docs/design/DESIGN.md", slug: "design", title: "Design system", description: "Editor design spec: tokens, layout, inspector anatomy and controls." },
      { src: "docs/roadmap.md", slug: "roadmap", title: "Roadmap", description: "Roadmap to a standalone, npm-installable page builder on Puck." },
    ],
  },
];

export const PAGES = SECTIONS.flatMap((s) => s.pages);

/** "Edit this page" target for a synced page (injected as frontmatter `editUrl`). */
export const editUrl = (page: DocPage): string => `${REPO}/edit/main/${page.src}`;

/**
 * Docs homepage hero (Starlight splash template). The hero *presentation* is
 * site-owned like the sidebar; the copy below it is synced from docs/index.md
 * (see src/homepage.mdx, `<!--overview-->`). Screenshots live in public/screenshots/.
 */
export const HOMEPAGE_HERO = {
  title: "pagekit",
  tagline: "npm-installable, backend-agnostic page builder on Puck — a visual editor that stays inside your design system.",
  actions: [
    { text: "Get started", link: "/getting-started", variant: "primary" as const },
    { text: "API reference", link: "/api/", variant: "secondary" as const },
  ],
};

/** Sidebar groups for astro.config.mts, derived from SECTIONS (slug shorthand). */
export function starlightSidebar(): { label: string; items: string[] }[] {
  return SECTIONS.map((s) => ({ label: s.title, items: s.pages.filter((p) => p.sidebar !== false).map((p) => p.slug) }));
}
