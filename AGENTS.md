# AGENTS.md

Guidance for humans and AI coding agents working in this repository. Read it fully before changing code.
The source of truth for product and architecture decisions is [`docs/roadmap.md`](docs/roadmap.md). If this file and the roadmap disagree, the roadmap wins; update this file in the same PR.

## 0. Branches (until 0.1.0 is published)
`main` holds the 0.1.0 release. **New work targets the `v0.2.0` integration branch:** branch from `v0.2.0`, open PRs against it, and use merge commits. Release fixes for 0.1.0 still go to `main`. After 0.1.0 is published, `v0.2.0` merges into `main` and this section goes away. Issues don't auto-close from `v0.2.0`; comment "Merged into v0.2.0 via #N" instead.

## 1. What pagekit is

pagekit is an **npm-installable, backend-agnostic page builder** built on top of [Puck](https://puckeditor.com) (`@puckeditor/core` 0.23.x). It adds:

- a **manifest-driven component system**: drop a folder (`blocks/hero/{index.tsx, component.yaml}`) into the host app and it appears in the editor, with no edits to package internals;
- a **Zod v4 manifest schema** (also emitted as JSON Schema for IDE autocomplete) and a compiler from manifests to Puck `ComponentConfig`;
- a **CLI codegen** (`pagekit generate`) that discovers component folders and writes a static, typed registry;
- an **editor** (`<PageEditor>`) on Puck composition mode, porting Steve's existing Astryx shell behind slots;
- **RSC-safe rendering** (`<PageRender>`, `resolvePage`) with no editor code in the render path;
- **persistence contracts** (`Transport` for the editor, `Storage` for backends), reference adapters, a framework-neutral `createRequestHandler`, and a contract test suite;
- **scoped styling**: Tailwind CSS v4 precompiled per UI package, every selector wrapped under `.pagekit__root` by `postcss-prefixwrap`.

Non-goals: framework/server integrations (Hono, Next, Express), bundler plugins, hosting/auth/DB, forking Puck.

## 2. Architecture

```
host app: blocks/*/index.tsx + component.yaml, fields/*, pagekit.config.ts
   │  discovery: `pagekit generate` | registryFromGlob (planned) | explicit defineComponent
   ▼
@pagekitjs/core        manifest schema (zod) → compiler → Puck Config; createPagekit; envelope types
   ├── editorConfig ─▶ @pagekitjs/editor  (<PageEditor>, "use client", Tailwind, .pagekit__root)
   └── renderConfig ─▶ @pagekitjs/render  (<PageRender>, resolvePage, RSC-safe)
                          │ Transport                 │ Storage
                          ▼                           ▼
                    @pagekitjs/persistence  contracts + memory/localStorage/fetch adapters
                                          + createRequestHandler(Request) => Response + /testing
   ═════════════════ package boundary ═════════════════
   the HOST implements Transport/Storage and mounts the handler in ITS framework
```

Puck is always a **peer dependency** (single instance: its store/context are shared with plugins that call `createUsePuck()`).

## 3. Package map

| Path | Package | Builder | Published | Purpose |
|---|---|---|---|---|
| `packages/core` | `@pagekitjs/core` | tsdown (ESM+CJS) | yes | Types, `defineComponent`/`defineField`/`definePlugin`/`defineManifest`, `createPagekit`, manifest schema (`@pagekitjs/core/manifest`), envelope types, `PAGEKIT_SCOPE`. Emits `schema/component.schema.json` at build. |
| `packages/persistence` | `@pagekitjs/persistence` | tsdown (ESM+CJS) | yes | `Storage`/`Transport` contracts, errors, `memoryStorage`, `transportFromStorage`, `memoryTransport`, `localStorageTransport`, `fetchTransport`, `createRequestHandler`; `./testing` contract suite. |
| `packages/render` | `@pagekitjs/render` | tsdown (ESM+CJS) | yes | `<PageRender>` and `resolvePage`. No editor imports, ever. |
| `packages/editor` | `@pagekitjs/editor` | Vite lib (ESM) | yes | `<PageEditor>`, `PagekitPortalProvider`/`usePortalContainer`; later the ported shell and persistence controller. Ships `styles.css`. |
| `packages/blocks` | `@pagekitjs/blocks` | Vite lib (ESM) | yes | Default blocks (Layout, Typography, Actions, Media), `pageRoot`/`PagekitRoot`, presets (`basicBlocks`, `layoutPreset`…), opt-in `createEmbedBlock({ sanitize })`. Ships `styles.css`, `styles.no-preflight.css`, `theme.css` (raw `@theme` map for host Tailwind). |
| `packages/fields` | `@pagekitjs/fields` | Vite lib (ESM) | yes | Default field types `color`, `image`, `link`, `icon`, `spacing`, `typography`, `responsive`, `code`, `date`, `gradient`, `shadow`, `animation`, `rich-text` (`defaultFields` preset; see docs/reference/fields.md), shared portal-aware `Popover`, `Segmented`, `MiniSelect`. Ships `styles.css`. |
| `packages/cli` | `@pagekitjs/cli` | tsdown (ESM, node) | yes | `pagekit generate` / `pagekit validate`: folder discovery + Zod validation + registry codegen. |
| `tooling/tsconfig` | `@pagekitjs/tsconfig` | – | private | `base.json`, `library.json`, `react.json`, `node.json`. |
| `tooling/vite-config` | `@pagekitjs/vite-config` | – | private | `pagekitLibrary()` preset: Tailwind → prefixwrap PostCSS chain, preserveModules, directive preservation, externals. |
| `tooling/tokens` | `@pagekitjs/tokens` | – | private | `tokens.css`: SITE theme tokens (`--pagekit-color-*` …, `pk-*` utilities). `editor-ui.css`: EDITOR UI tokens (`--pagekit-ui-*`, `ui-*` utilities) from `docs/design/DESIGN.md`; imported by editor/fields only. |
| `tooling/scripts` | `@pagekitjs/scripts` | – | private | `check-css-scope.ts`, `emit-schema.ts`, `release.ts` (+ pure `release-plan.ts`: publish order, skip-dependents, summary; `test/`). |
| `apps/catalogue` | `@pagekitjs/catalogue` | – | private | Block/field catalogue: Playwright pages (render + editor at 3 viewports, host isolation, visual baselines) and the Storybook (`bun run --filter @pagekitjs/catalogue storybook`). |
| `apps/spikes` | `@pagekitjs/spikes` | – | private | Phase 0 spikes kept as regression tests: CSS-scoping E2E (Playwright), directive and RSC-graph checks, legacy shell compile. |
| `apps/` (others) | – | – | private | Example apps, docs site, Storybook (later phases). The ONLY place Hono/Next code may live. |
| `docs/` | – | – | – | `roadmap.md`, `spikes/` (findings + decision records), `design/` (editor design brief; source of truth for UI), `reference/legacy-shell/*` (Steve's original editor files; compiled only by `apps/spikes` with stubs). |
| `fixtures/legacy/` | – | – | – | Legacy page payloads for migration tests. |

Planned (not yet scaffolded): `@pagekitjs/editor-astryx`, `@pagekitjs/ai`, (the umbrella now ships as `@pagekitjs/kit`).

## 4. Commands

Bun 1.4.x is the package manager and script runner; Turborepo orchestrates tasks. Do not use npm/pnpm/yarn to install.

```sh
bun install                    # install; CI uses --frozen-lockfile
bun run build                  # turbo run build (all packages)
bun run typecheck              # turbo run typecheck (tsc --noEmit per package)
bun run test                   # turbo run test (vitest run per package)
bun run check:css-scope        # verify every dist CSS selector is under .pagekit__root + token defaults present (after build)
bun run check:imports         # no @/, next/*, hono or astryx imports in packages/*/src; core/editor/fields/render/persistence also refuse routers (@tanstack/*, react-router, …) and app code
bun run check:codegen         # playground: pagekit validate (Node) + generate --check (Bun)
bun run check:contrast        # WCAG AA for --pagekit-ui-* text/border pairs (light + dark)
bun run check:pack             # publish dry-run on a temp copy (changeset version, bun install, bun pm pack, npm publish --dry-run, turbo prune)
bun run test:e2e               # Playwright CSS-scoping E2E (CI installs chromium; locally PW_CHROME=/usr/bin/google-chrome works)
bun run changeset              # add a changeset
bunx turbo run build --filter=@pagekitjs/core      # one package (+ its deps)
cd packages/cli && bun run test                  # inside a package
```

Notes:
- tsdown and Changesets need Node ≥ 22. Package scripts run them on Bun (`bun --bun tsdown`, `bun --bun x changeset`), so they work on older local Node versions too. CI uses Node 22.
- `typecheck` and `test` depend on `^build`: workspace packages are consumed through their built `dist/`.
- Add dependencies with `bun add <pkg> --cwd packages/<name>`; shared versions go into the root `catalog` and are referenced as `"catalog:"` (test tools: `"catalog:testing"`). Internal deps use `workspace:^` (published) or `workspace:*` (private tooling).

## 5. Coding conventions

**TypeScript**
- `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `isolatedModules`. No `any` without a comment explaining why. Prefer `unknown` + narrowing.
- Use `import type` for type-only imports (enforced by `verbatimModuleSyntax`).
- ESM everywhere (`"type": "module"`). Relative imports are extensionless inside `src` (bundler resolution).
- Public API is re-exported from `src/index.ts(x)`; anything not exported there is private. Keep subpath exports (`./manifest`, `./testing`, `./styles.css`) in sync with `package.json#exports` and the build entries.

**Naming and layout**
- Files: React components in `PascalCase.tsx`; everything else `kebab-case.ts`. Tests in `test/*.test.ts(x)`.
- Packages: `@pagekitjs/<kebab>`. Component names: PascalCase (`Hero`, `CallToAction`). Field type ids: lowercase kebab (`color`, `image-picker`).
- Factory functions are `camelCase` verbs or nouns (`memoryStorage()`, `createRequestHandler()`); definition helpers are `defineX`.
- CSS custom properties: `--pagekit-*`. Tailwind token utilities: `pk-*` (`bg-pk-primary`). Keyframes: `pk-*`.

**Component folders and manifests**
```
blocks/<kebab-folder>/
  index.tsx          # default export: the React component (pure render; may be "use client")
  component.yaml     # OR component.json OR component.ts (defineManifest) — exactly one
  hooks.ts           # optional: resolveData/resolveFields/resolvePermissions, external fetchers, migrations
  icon.svg, preview.png   # optional
```
- `name` defaults to PascalCase(folder). Manifests are validated by the Zod schema in `@pagekitjs/core/manifest`; never bypass it. Add the `# yaml-language-server: $schema=…/component.schema.json` header for IDE support.
- Field `type` names mirror Puck (`text`, `select`, `slot`, …). pagekit sugar (`toggle`, option shorthand, `visibleWhen`, `itemSummary`, `$preset`, `required`) compiles to Puck primitives.
- Hook references in manifests use `hooks#exportName`.
- More than one manifest in a folder is an error. Codegen output must be deterministic (sorted).
- Custom fields: `fields/<type>/{index.tsx, field.yaml}`.

**CSS scoping rules (critical)**
- **Never write `.pagekit__root` in source CSS.** prefixwrap adds it; writing it yourself double-prefixes. To style the wrapper itself, write `:root { … }` / `:root[data-theme=dark]`.
- Source CSS imports `tailwindcss/theme.css`, `preflight.css`, `utilities.css` separately in layers, restricts `@source` to the package, and imports `@pagekitjs/tokens`.
- The wrapper class must be an ancestor of everything we render: the editor root, `<PageRender>`'s root, the page root inside the iframe, and the portal container. Use `PAGEKIT_SCOPE_CLASS` from `@pagekitjs/core` in JSX rather than a string literal.
- **Never portal to `document.body`.** Use `usePortalContainer()` (or `ctx.portalContainer` in fields) and pass it to `createPortal`, Radix `container`, floating-ui `root`, etc.
- In package CSS entries, **all `@import`s must come before `@source`/`@custom-variant`**, or they are silently dropped (Phase 0 bug: token defaults vanished).
- UI packages never `import "./styles.css"` from JS (it would leak into the emitted `.d.ts` and consumers' module graphs). Pass the CSS entry to the preset instead: `pagekitLibrary({ entry, css: "src/styles.css" })` compiles it to `dist/styles.css` as a hidden entry. Consumers import `@pagekitjs/*/styles.css` themselves.
- UI package types are emitted by `tsdown -c tsdown.dts.config.ts` (declarations only), which adds `.js` extensions so they resolve under `node16`/`nodenext`. `tsc` declaration emit is not used for published packages.
- Unlayered host element rules (`button {}`) beat our layered utilities. Give interactive primitives component classes with enough specificity until the `important` build ships (Phase 7).
- Never import or wrap Puck's CSS (`@puckeditor/core/puck.css`); it is blacklisted in the preset. Files named `*.global.css` are the only intentional global escape hatch and need review.
- `bun run check:css-scope` must pass.

**Dependencies and boundaries**
- `@puckeditor/core`, `react`, `react-dom` are **peers**; never bundle them (they are externals in every build) and never list them in `dependencies`.
- **No framework imports in `packages/*`**: no `next`, `next/*`, `hono`, `express`, `@remix-run/*`, `vite` runtime APIs, etc. Use Web-standard `Request`/`Response`/`fetch`. Framework code goes only in `apps/*` or docs.
- `@pagekitjs/render` must never import from `@pagekitjs/editor` or any editor-only module. Under `react-server`, Puck exports only `Render`, `migrate`, `resolveAllData`, `transformProps` and `walkTree`. Render paths (render package, block `render`s) may import only these from Puck. `apps/spikes/test/rsc-graph.test.ts` enforces the graph.
- `yaml`, `fast-glob` (and later `chokidar`) are CLI-only; never import them from browser packages.
- Tailwind, `@tailwindcss/postcss`, `postcss-prefixwrap` are **devDependencies** of UI packages; consumers get precompiled CSS.
- UI packages ship ESM only; headless packages ship ESM + CJS.

## 5b. Editor UI and fields (v3 requirements)

- Two token sets, never mixed: `--pagekit-ui-*` (editor chrome and field UIs, fixed by design) and the site theme tokens `--pagekit-color-*` etc. (blocks and rendered pages, editable by the theme builder). Blocks never use `ui-*` utilities; `check-css-scope` fails if UI tokens leak into block CSS.
- Tailwind only generates utilities it finds in the package's own `src`, so a class used only in tests or apps won't exist in the compiled CSS.
- The editor UI is a **custom, pixel-perfect design** specified in `docs/design/DESIGN.md` (inspiration in `docs/design/inspiration/`). Match it exactly (spacing, type, color, radius, states, motion) using `--pagekit-*` tokens. Never hard-code colors or sizes that a token covers. Until the brief lands, keep UI token-driven so the reskin stays cheap.
- **Every Puck default field UI is replaced** (`text`, `textarea`, `number`, `select`, `radio`, `array`, `object`, `external`, `custom`) by our own components registered through one `overrides.fieldTypes` plugin (`createFieldTypesPlugin`). Don't render Puck's `children` default UI. Wrap every field in our `FieldShell` (label, description, error, reset).
- Custom field types: `defineField({ type, render, options? })`, rendered natively via `overrides.fieldTypes`. The renderer receives `ctx.portalContainer` and must use it for overlays. Puck renders each field twice (desktop + mobile layouts), so never use fixed DOM `id`s in field components.
- Advanced fields (color, spacing, typography, media, link, icon, responsive, code, date), extended blocks and the **theme builder** (tokens as CSS variables, editable, JSON import/export) are planned phases (roadmap Phases 3b, 6b, 6c). Blocks must read styling from tokens so themes apply.

## Motion notes (#27)

- Blocks animate only through `animationAttrs()` / `animationItemAttrs()` / `parallaxAttrs()` from `@pagekitjs/core` (data attributes + CSS variables). Never put inline opacity/transform in server HTML: the rendered state must be the final state.
- Movement lives in `packages/blocks/src/motion.css` under `prefers-reduced-motion: no-preference`; scroll triggers under `@supports (animation-timeline: view())`. Keyframes define only `from`. Entrances use `transform`; hover/tap/parallax use `translate`/`scale`/`rotate`.
- `motion` is imported only by the lazy `motion-runtime.ts` island (budgeted in `check:size`); never from eager block code.

## Blocks and fields notes (Phase 6b)

- Value helpers for field values live in `@pagekitjs/core` (`values.ts`); blocks import those, never `@pagekitjs/fields`.
- Block colours come from `pk-*` tokens only. Responsive props: `responsiveSelect()` field + `rvars()` vars + literal classes (`rcols`); never interpolate class names.
- Interactivity: prefer native (`<details name>`); otherwise a small `"use client"` island in `islands.tsx`. Forms submit through `metadata.onFormSubmit`.
- Reset-to-default comes from `FieldResetProvider`; a custom field's own nested `FieldShell`s must not show the parent's reset (the plugin wraps `render` in `FieldResetProvider value={null}`).
- `bun run check:size` holds gzip budgets; update the budget only with a reason in the PR.

## Blocks and fields notes (Phase 2)

- Follow roadmap §9 block rules: literal class maps only, runtime values via CSS variables + arbitrary-property utilities (`style={{ "--pk-cols": n }}` + `grid-cols-[repeat(var(--pk-cols),minmax(0,1fr))]`), `data-pk="<Name>"` on every block, hook-free render code, interactivity in `"use client"` islands (`IconGlyph`, `VideoEmbed`).
- **Utilities never style the `.pagekit__root` element itself.** prefixwrap emits `.pagekit__root .x` (descendant), so a class on the scope element doesn't match. `PagekitRoot` puts the page surface on an inner `[data-pk-page]` element. The root only carries the scope class, `data-theme` and token variables.
- Slot components (`<Content />`) accept only DropZone props (className, style, collisionAxis, …): put `data-pk` on a wrapper element.
- Puck renders `resolveData` for slot children more than once (see Phase 1). Keep it idempotent.
- `lucide-react` has no `exports` map, so the bare `lucide-react/dynamic` subpath works in bundlers but fails in Node ESM. Import `lucide-react/dynamic.mjs` (the canary caught this).
- Editor kits need the field preset: `createPagekit({ presets: [defaultFields, basicBlocks], root: pageRoot })`. Render-only kits can skip the field UIs with `unknownFieldTypes: "ignore"`.
- Host components are injected through render metadata: `<Render metadata={{ components: { Image, Link } }}>` (e.g. `next/image`, router links). Never import a framework in blocks.
- Field UIs use only `--pagekit-ui-*` utilities (DESIGN.md §6) and portal popovers into `ctx.portalContainer` via `Popover` (inline fallback when there is no container; never `document.body`).

## Persistence notes (Phase 5)

- Storage semantics live on the `Storage` interface docs and in `runStorageContract`; change both together. Every adapter (reference or example) must run the contract suites in its tests.
- Check errors with `ConflictError.is(e)` etc., not `instanceof` (duplicate package copies in host apps).
- `apps/example-*` are HOST code: Hono, Next, Drizzle, libSQL imports are fine there and never in `packages/`. They are private and not published.
- Both example apps run the shared E2E flows in `tooling/e2e/persistence-flows.ts`; extend the flows there, not per app.
- example-next: `typecheck` runs `next typegen` first; `next-env.d.ts` is committed.

## Versioning notes (Phase 6)

- Bumping a component's `version` requires a `migrations[version]` step if stored props change shape; migrations must be pure and keep working on already-migrated input only via the recorded versions (never "detect" old shapes twice).
- Anything that saves page data must send `components` (kit versions) with it, or migrations run again on the next read. The editor does this; host scripts should use `pagekit migrate` or pass `components` to `saveDraft`.
- `@pagekitjs/core` must not import Puck's client entry at runtime: use `@puckeditor/core/rsc` for pure helpers (`migrate`), types from `@puckeditor/core`.
- Storage adapters with history must record one entry per successful write and nothing for failed ones (`runStorageContract` checks it).
- Legacy imports: add payloads to `fixtures/legacy/`, extend `importer.mjs`, regenerate/review `expected/` and the golden screenshots together.

## Discovery notes (Phase 4)

- Codegen is the default discovery path; recipes in `docs/recipes/` are host code. Never add a bundler/framework plugin package.
- Generated files (`pagekit.generated.ts`, `.render.ts`) are committed; after changing a host block/field or the codegen, run `pagekit generate` and keep `bun run check:codegen` green.
- Core stays filesystem-free: discovery that touches disk lives in `@pagekitjs/cli`; `@pagekitjs/core/glob` only pairs module records the host already imported.
- Error messages from the CLI must carry `file:line` when the source is YAML/JSON (use `lineOf` in `discover.ts`).
- CLI tests write fixtures under `packages/cli/test/.tmp` (gitignored) so generated modules resolve workspace packages.

## Field UI notes (Phase 3b)

- Every Puck field type renders through `@pagekitjs/fields` built-ins (wired by `createFieldTypesPlugin`). Don't style Puck's default field DOM; change the built-in component. New controls follow DESIGN.md §6 via `controlClass` (+ `editableClass` only on `input`/`textarea`: `:read-only` matches buttons too).
- Labels: `field.label ?? humanize(propName)`. Validation rules live in `metadata.pagekit` (`required`, `pattern`, `maxLength`, `min`, `max`, `description`, `unit`, `disabled`).
- Nested fields render through Puck's public `AutoField`, which replaces `id` and drops `name`: pass paths via `FieldNameProvider`, errors via `FieldErrorsProvider`. Built-ins never import Puck (array/object get a renderer from `SubFieldProvider`).
- CSS that targets Puck's hashed classes goes in `packages/editor/src/chrome.css` (unlayered, prefix-matched `[class*="_Name_"]`). Anything Puck portals into the iframe outside our tree must bring its own `.pagekit__root` wrapper.
- `bun run check:contrast` must pass after any token change. Field-state baselines: `apps/catalogue/e2e/field-states.visual.spec.ts` (CI writes missing ones; commit the artifact).

## Editor notes (Phase 3)

- The editor never imports a router or app module: navigation via `onExit`, extras via `slots` (`headerStart`, `headerEnd`, `leftTabs`), strings via `dictionary` (`pagekit.*` keys; the same object goes to Puck's Dictionary). `bun run check:imports` fails CI on `@/`, `next/*`, `hono` or `@astryxdesign/*` in `packages/*/src`, and on router libraries (`@tanstack/*`, `react-router`, `@remix-run/*`, …) or app packages in `core`, `editor`, `fields`, `render` and `persistence`.
- Persistence lives in `createPersistenceController` (pure TS, unit-tested with fake timers). Keep save status (`idle/pending/saving/saved/error/conflict`) separate from publish status; read the latest Puck data at click time with `useGetPuck`.
- Field UIs get Transport capabilities as `ctx.transport` (`listPages`, `uploadAsset`); hide the UI when absent.
- Responsive visibility classes that must beat a base utility use `!` (`max-[1099.98px]:not-data-open:hidden!`): other pagekit stylesheets emit the same utilities later in the same layer.
- Shell components carry `data-pk-*` hooks (`data-pk-shell`, `data-pk-header`, `data-pk-left`, `data-pk-right`, `data-pk-rail`, `data-pk-save-status`, …) for E2E. Don't rename them casually.
- jsdom editor tests: `iframe={false}` and reveal `.Puck` (inline `visibility:hidden`), see `packages/editor/test/page-editor.test.tsx`.
- `apps/playground` is the Phase 3 exit app (localStorage transport, seeded pages, `view.html` shows published data) with functional E2E and editor-shell visual baselines (CI-generated like the catalogue's).

## 6. Testing

- Vitest is the only test runner (`vitest run`); do not use `bun test`. UI packages run in `jsdom` (configured in `vite.config.ts`).
- Put tests in `packages/<pkg>/test/`. Cover: manifest schema valid/invalid fixtures, compiler output, codegen with tmp dirs, server render of blocks (output contains `.pagekit__root`), persistence via `runStorageContract` and the `createRequestHandler` ↔ `fetchTransport` round trip.
- New `Storage`/`Transport` adapters must pass `@pagekitjs/persistence/testing`.
- Playwright E2E lives in `apps/spikes/e2e` (hostile host CSS, portals, iframe, dark mode) `apps/playground/e2e` (editor shell: autosave, conflict-free reload, Page tab, page picker, uploads, viewports, publish, folding, dark) and `apps/catalogue/e2e` (every block on the server and in the editor at mobile/tablet/desktop, host isolation, field popovers). Extend them when touching CSS, portals, blocks or the root wrapper. Locally: `PW_CHROME=/usr/bin/google-chrome bun run test:e2e`.
- **Visual baselines** (`apps/catalogue/e2e/visual.spec.ts`, `__screenshots__/`) are compared only on CI (ubuntu + Playwright Chromium); locally they're skipped unless `PK_VISUAL=1`. To add/refresh one: delete the PNG, push, download the `visual-baselines` artifact from the CI run (`gh run download <id> -n visual-baselines`), commit it. CI uploads only new or changed screenshots, and the artifact expires after 3 days. Never commit baselines rendered on another OS/browser.
- Every new block needs: a server-render test (`packages/blocks/test/blocks.test.tsx` covers all of `basicBlocks`), an entry in the catalogue fixture, and a story.
- Puck in jsdom: use `test/setup.ts` (ResizeObserver/matchMedia shims) and `findAll*` queries (each field renders twice).

## 7. Changesets and releases

- Every PR that changes a published package's behaviour adds a changeset: `bun run changeset`.
- `core`, `editor`, `render`, `blocks`, `fields`, `persistence` are **linked**; `cli` versions independently.
- Puck minor bumps are breaking for us while Puck is 0.x: a release that widens the Puck peer range is a minor with a migration note.
- Release flow (automated by `.github/workflows/release.yml` once added):
  1. `bun run version-packages` → `changeset version && bun install` (the `bun install` refreshes `bun.lock`; **required**, because `bun pm pack` reads sibling versions from the lockfile).
  2. `bun run release` → `turbo run build --filter=./packages/*`, then `tooling/scripts/release.ts` runs `bun pm pack` per public package (rewrites `workspace:`/`catalog:`) and `npm publish <tarball>` (npm ≥ 11.5, OIDC trusted publishing, provenance), then `changeset tag`.
- Do not use `changeset publish` or plain `npm publish` in a package dir (they don't rewrite `workspace:`/`catalog:`). `bun publish` is only a fallback (no provenance).
- Commit `bun.lock` (text). Never commit `bun.lockb`.

## 8. Commits and PRs

- Conventional Commits: `feat(core): …`, `fix(editor): …`, `chore: …`, `docs: …`, `test(cli): …`, `build: …`, `ci: …`. Scope = package short name.
- Small, focused PRs against `main`. CI (typecheck, build, css-scope, test) must be green.
- PR description: what/why, roadmap section reference (e.g. "§11.4"), screenshots for UI, changeset included or "no changeset: internal".
- Never force-push shared branches; never rewrite `main` history.

## 9. Rules for AI agents

Do:
- Read `docs/roadmap.md` for the relevant section before implementing a feature, and cite it in the PR.
- Run `bun install`, `bun run build`, `bun run typecheck`, `bun run test`, `bun run check:css-scope` (and `bun run test:e2e` / `bun run check:pack` when touching CSS or packaging) before declaring work done.
- Record spike results and changed decisions in `docs/spikes/` and update the roadmap/AGENTS.md in the same PR.
- Work phase by phase: one branch `phase-<n>-<slug>` and one PR per phase, stacked on the previous phase branch until it's merged.
- Keep the public API minimal and exported from `src/index.ts`; update `package.json#exports` and build entries together.
- Add or update tests with every behaviour change; add a changeset for published packages.
- Use catalog versions for shared deps; keep peers as peers.
- When porting from `docs/reference/legacy-shell/`, remove app coupling (`next/navigation`, `@/features/*`, Astryx, hard-coded icon maps) and replace it with props/slots/manifest metadata.

Don't:
- Don't add `next`, `hono`, `express` or any framework/bundler plugin to `packages/*`.
- Don't bundle or `dependencies`-list `@puckeditor/core`, `react` or `react-dom`.
- Don't write `.pagekit__root` in source CSS, and don't portal to `document.body`.
- Don't import editor modules from `@pagekitjs/render`, or Node-only modules from browser packages.
- Don't switch package managers, add pnpm/yarn/npm lockfiles, or use `bun test`.
- Don't edit generated output (`dist/`, `schema/`, `pagekit.generated.ts`) by hand.
- Don't compile or import `docs/reference/**`; it is reference material.
- Don't weaken `tsconfig` strictness or add `@ts-ignore` without a comment and an issue.
- Don't publish, tag, or force-push from an agent session unless explicitly asked.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

## Headless notes (#70)

Phase 1:

- Share the schema, not the runtime. `defineComponentSchema` / `defineFieldSchema` are the shared part; `createPagekit({ schema, components: { Hero } })` supplies renders. `defineComponent` / `defineField` and `presets: [defaultFields, basicBlocks]` stay valid.
- Missing component render throws `PagekitMissingImplementationError`. An implementation with no schema warns and is not registered. A field schema with no editor input still validates; editor kits warn, render-only kits pass `unknownFieldTypes: "ignore"`.
- Adapters are one object on the kit (`link`, `theme`, `media`, `data`, `action`). `LinkAdapter` is render-time. Do not rename or merge `LinkProvider` (editor picker). `metadata.components` still works, logs one deprecation warning, and is the fallback when `LinkAdapter` / `MediaAdapter.Image` are absent.
- `GET /schema` + `fetchSchema` share the JSON content model. YAML/TS manifests and the CLI stay supported.
- `@pagekitjs/blocks/schema` and `@pagekitjs/fields/schema` export schemas only. They import `@pagekitjs/core/schema` (and `values` / `animation`), not React, Tiptap, lucide, motion, or UI modules. `bun run check:schema` fails the build graph if that regresses. `fetchSchema` shares the JSON document across deployments; it is not required to avoid loading renders.

Phases 2–3 (draft preview):

- Preview tokens are optional `Storage` methods (`createPreview`, `readPreview`, `revokePreview`). `memoryStorage` stores a SHA-256 of a 32-byte token. `readPreview` returns null for unknown, expired, revoked and deleted pages — one outcome, no draft. Default TTL 15 minutes, max 24 hours. A token reads the latest draft, not a snapshot.
- `GET /preview/:token` does not call `authorize`. Mint and revoke use action `preview`. `preview: false` on the handler hides the routes. Published reads stay published-only.
- `<PageEditor preview>` swaps the canvas for a host iframe. Protocol lives in `@pagekitjs/core` (`createPreviewBridge`, `subscribePreview`): exact http(s) origin, `ready` before any page data, never `targetOrigin: "*"`. Omit the prop and the canvas stays `Puck.Preview`. `HostPreview` is a lazy editor chunk. Do not fold this into `LinkProvider`.

Phases 4–5 (two servers, neutral built-ins):

- `apps/example-start` is the TanStack Start admin: PageEditor, `createRequestHandler`, CORS (`PAGEKIT_CORS_ORIGIN`), preview iframe at `PAGEKIT_SITE_URL`. `apps/example-next` is the public site. With `PAGEKIT_API_URL` it renders from that API using its own `next/link`, `next/image` (`MediaAdapter.Image`) and a Callout render. The Callout schema and the `rating` field are served by `GET /schema`; the Next app does not import the admin package at runtime.
- Example storages implement preview tokens: Next/Start file storage delegates to `memoryStorage` (tokens are process memory). The Hono Drizzle adapter stores a SHA-256 in `preview_tokens`.
- `basicBlocks` stays the neutral set. Do not add commerce or other app-specific blocks to `@pagekitjs/blocks`. Host blocks share a schema.
- No MedusaJS. Artifact retention stays 3 days.

## Theme notes (Phase 6c)
- The site theme is data (`Theme`, Zod + JSON Schema in `@pagekitjs/core`), never CSS in packages: render it with `themeVars`/`themeToCss`. Validate every import/PUT with `parseTheme`.
- It reaches blocks through render metadata (`pagekitTheme`), only through `PageRender siteTheme` / the editor. Blocks keep using `pk-*` utilities and `--pagekit-*` variables. Don't read the theme object in blocks.
- New tokens: add them to the schema, `themeVars`, `tooling/tokens/tokens.css` (defaults), `theme.css` (utility map) and `docs/reference/theme.md` together.

## Hardening notes (Phase 7)
- Block CSS ships in three builds: `styles.css` (layered hosts), `styles.important.css` (unlayered hosts: Tailwind v3, Bootstrap, legacy globals) and `styles.no-preflight.css`. Shared rules live in `base-rules.css` and `prose.css` and are imported layered by `blocks.css` and unlayered by `blocks.important.css`. Never put rules directly in those two entry files.
- Any CSS change must keep `apps/catalogue/e2e/host-matrix.spec.ts` green (no leakage in either direction) and `a11y.spec.ts` (axe) clean in both apps.
- Accent as text → `text-ui-accent-text`; filled accent buttons → `bg-ui-accent-strong`. `ui-tertiary` text is only for the panel background (it fails on sunken/subtle).
- Links in blocks always go through `linkProps` / `isSafeHref`. Don't pass raw `href`/`action` values through.
- Roots that render `.pagekit__root` themselves set `[RENDERS_SCOPE]: true` (and `toRenderComponent` must keep it).
- Report zod issues with `flattenIssues`, not `issue.message`.

## Release & docs notes (Phase 8)
- Publishing goes ONLY through `.github/workflows/release.yml` → `tooling/scripts/release.ts` (pack → publish), triggered by merging the Changesets "Version Packages" PR on `main` (npm trusted publishing, `npm` environment; see RELEASING.md). Its `workflow_dispatch` is a dry run. Never run `npm publish` by hand from an agent.
- A new public package must be added to `packages/kit` (umbrella subpath and test) if it is user-facing, to the Changesets `linked` group, and to `apps/docs/typedoc.json` (with an `@module` tag in its entry).
- Docs pages are registered in `apps/docs/site.ts` (`SECTIONS`). The docs test fails on broken relative links and anchors.
- `create-pagekit/template` must keep passing `bun run check:template`.
