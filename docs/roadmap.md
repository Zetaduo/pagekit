# Roadmap: a standalone, npm-installable page builder on Puck

> **Status:** Draft v2 (revised after Steve's feedback) · **Prepared:** Fri Oct 9, 2026 (CT) · **For:** Steve Brain
> **Working name:** `pagekit` (placeholder; check npm scope availability before use. Avoid "puck" in the published name to stay clear of upstream branding)
> **Target upstream:** `@puckeditor/core@0.23.0` (latest stable), React 18/19 · **Styling:** Tailwind CSS 4.3.x + `postcss-prefixwrap` 1.59.x · **Monorepo:** Bun 1.4.x workspaces + Turborepo 2.11.x

> **v2 changes:**
> 1. The package is **backend-agnostic only**. It ships persistence *contracts* and reference adapters, with no Hono or Next integration. Host examples moved to Appendix D.
> 2. UI styling uses **Tailwind v4**, and all CSS is **scoped under `.pagekit__root`** with `postcss-prefixwrap` in the Vite build.
> 3. The monorepo uses **Bun workspaces + Turborepo**, with a verified Changesets + Bun publish flow.

> **v3 changes (Oct 10, 2026, Steve's new requirements; details in §19 "v3 additions"):**
> 1. **Custom, pixel-perfect editor UI** from a design brief (Dribbble/Behance/Pinterest research) that will land in `docs/design/`. The ported Astryx shell becomes a structural reference only.
> 2. **Replace ALL of Puck's default field UIs** (`text`, `textarea`, `number`, `select`, `radio`, `array`, `object`, `external`, `custom`) with our own UI-first field components through Puck's `overrides.fieldTypes`.
> 3. **Advanced fields** (color, spacing/box model, typography, media/image, link, icon picker, responsive values, code, date) and an **extended block library** (hero, cards, grid, image, video, accordion, tabs, testimonial, pricing, nav, footer, form…) after the core work.
> 4. **Theme builder:** design tokens as CSS variables (colors, typography, spacing, radius, shadows, breakpoints), editable in the editor, applied to rendered sites, exportable/importable as JSON.
>
> **Phase 0 status:** done. Findings and decision record: [`docs/spikes/phase-0.md`](spikes/phase-0.md).

---

## 0. TL;DR (key recommendations)

1. **Build on `@puckeditor/core` `^0.23.0` and declare it as a peer dependency.** `@measured/puck` is the legacy name. It stopped at 0.20.2, and Puck moved to the `@puckeditor/*` scope in 0.21 (Jan 2026). Puck has to be a single instance because its store and context are shared with any plugin that calls `createUsePuck()`.
2. **Generate the component registry at build time (codegen) as the main discovery mechanism.** A framework-agnostic CLI (`pagekit generate [--watch]`) scans `blocks/*/{index.tsx,component.yaml|json}` and `fields/*/…`, validates every manifest with Zod, and writes a **static, typed `pagekit.generated.ts`**. The package ships **no bundler or framework plugins**. Wiring the watcher into Vite or Next is a few lines in the host (recipes in Appendix D). Two lighter options also ship: a runtime `registryFromGlob()` helper (fed by the host's own `import.meta.glob`) and an **explicit `defineComponent` registry** that always works.
3. **Use one manifest schema in Zod v4.** Export it as **JSON Schema** too, so YAML and JSON manifests get IDE autocomplete. Manifests compile into Puck `ComponentConfig`. Anything a manifest can't express goes in an optional sibling `hooks.ts` file (the code escape hatch).
4. **Register custom field types the Puck-native way**, through a generated plugin that supplies `overrides.fieldTypes[type]` plus optional `fieldTransforms[type]`. Puck documents this pattern under "Introducing new field types", and the 0.23 source confirms it. The fallback compiles each use to `{ type: "custom", render }`.
5. **Persistence is contracts, not integrations.** `@pagekitjs/persistence` defines a client **`Transport`** (how the editor loads and saves) and a server-side **`Storage`** (where pages live). It also provides:
   - reference adapters: `memoryStorage`, `localStorageTransport`, `memoryTransport`, and a generic `fetchTransport`;
   - an optional **framework-neutral `createRequestHandler(storage)` → `(Request) => Promise<Response>` helper**;
   - a **contract test suite** that integrators run against their own adapters.

   Integrating platforms (Hono, Next, Express, a CMS…) implement or mount these themselves. **Hono and Next code lives only in example apps and docs, never in a published package.**
6. **Style with Tailwind v4 and scope everything.** UI packages (editor chrome, default blocks, default fields) are built with **Vite**, with `@tailwindcss/postcss` followed by **`postcss-prefixwrap('.pagekit__root')`**. Every selector, including the Preflight reset and the `:root` theme variables, is nested under the `.pagekit__root` wrapper class. Things to know:
   - Puck's own CSS is **excluded** from wrapping.
   - Our portals render into a scoped portal container.
   - The iframe preview and public pages get the wrapper from the root render.
   - Design tokens are `--pagekit-*` CSS variables mapped into Tailwind through `@theme inline`.
7. **Port your Astryx editor shell as the default "chrome", but behind slots.** Puck runs in composition mode. Remove the app coupling (`next/navigation`, `@/features/*`, `CmsPageSwitcher`, the hard-coded icon map). Ship a design-system-neutral Tailwind default and an optional `@pagekitjs/editor-astryx` skin.
8. **Make rendering safe for React Server Components** at the React level, with no framework code. Generate a **render config** with no editor-only code, separate from the **editor config**. Use Puck's `react-server` export condition, and keep `slot`/`richtext` field definitions in the render config.
9. **Version on three layers:** the Puck data model (`migrate()`), component props (per-component `version` + `transformProps` migrations), and the envelope schema (`schemaVersion`).
10. **Use Bun workspaces + Turborepo and `catalog:` versions.** Build UI packages with **Vite 8 library mode** (CSS pipeline + `preserveModules` + directive preservation) and headless packages with **tsdown**.
    - **Release with Changesets for versioning**, then `bun install` to refresh the lockfile, then **`bun pm pack`** (resolves `workspace:`/`catalog:`), then **`npm publish <tarball>`** for OIDC trusted publishing with automatic provenance, then `changeset tag`. I verified the pack step locally (§17).
    - `bun publish` doesn't support OIDC or provenance yet, and Changesets 3.0.3 has no Bun publish path.
11. **Expect roughly 14–16 weeks to 1.0 for one senior developer.** It is about one week shorter than v1 because the framework adapters are gone, but a CSS-scoping hardening task was added. Plan 9 phases, starting with a short spike that de-risks the main unknowns.

---

## 1. Research findings: the current state of Puck

### 1.1 Package and version

| Package | Latest | Notes |
|---|---|---|
| **`@puckeditor/core`** | **0.23.0** (published 2026-08-07; canary `0.24.0-canary.*`) | Current. Peer: `react ^18 \|\| ^19`. Exports: `.` (with a **`react-server`** condition pointing at the `rsc` build), `./rsc`, `./internal`, `./puck.css`, `./no-external.css`. |
| `@measured/puck` | 0.20.2 | **Legacy.** Renamed in 0.21 ("Puck has moved: All packages have moved to the `@puckeditor` scope"). |
| `@puckeditor/plugin-ai` | 0.8.3 (canary 1.0.0-*) | AI plugin; peer `@puckeditor/core ^0`. Requires a Puck Cloud API key + `@puckeditor/cloud-client`. |
| `@puckeditor/cloud-client` | 0.8.3 | `puckHandler(request, opts)`: Web-standard handler (mountable in Hono or Next). |
| `@puckeditor/plugin-heading-analyzer`, `plugin-emotion-cache`, `field-contentful` | 0.23.0 | Official extras. |
| `@puckeditor/cli` | canary only | "Set up Puck and Puck Cloud from the command line". Not stable; don't depend on it. |

**Release history to keep in mind:**
- **0.21 (Jan 2026):** scope rename, `richtext` field (TipTap), **Plugin Rail**, `Puck.Layout`, slot `as` API, `resolveDataById`/`resolveDataBySelector`, `getParentById`, `parent` passed to `resolveData`/`resolvePermissions`, custom field `key` to force remount, **"support extending all field types via declaration merging"**, **"support extending ComponentConfig via declaration merging"**, "support overrides for custom fields".
- **0.21.2:** a large performance pass and `_experimentalVirtualization`.
- **0.22 (Jun 2026):** **theming through CSS custom properties** (`--puck-*`), automatic CSS loading, `iframe.syncHostStyles`, `root` passed to `resolveData`.
- **0.23 (Aug 2026):** new drag and drop (`dnd.behavior: "auto" | "fluid" | "static"`), a draggable outline, and the **Dictionary API** (`dictionary` prop) for i18n.

> Note: your existing files already import from `@puckeditor/core` and use the compositional API (`Puck.Preview`, `Puck.Fields`, `Puck.Outline`, `Drawer`, `createUsePuck`, `useGetPuck`), so you are at 0.21 or later. Moving to 0.23 should be mostly additive. Re-test the drawer and outline after the 0.23 DnD and outline rework.

### 1.2 API surface we build on (checked against `dist/*.d.ts` of 0.23.0)

**`<Puck>` props:** `config`, `data` (Partial), `ui`, `onChange`, `onPublish`, `onAction(action, appState, prevAppState)`, `permissions`, `plugins`, `overrides`, `fieldTransforms`, `renderHeader*` (legacy), `headerTitle/Path`, `viewports`, `iframe: { enabled, waitForStyles, syncHostStyles }`, `dnd: { disableAutoScroll, disableOutlineDrag, behavior }`, `initialHistory`, `metadata`, `dictionary`, `height`, `_experimentalFullScreenCanvas`, `_experimentalVirtualization`. **Composition:** `Puck.Components`, `Puck.Fields`, `Puck.Layout`, `Puck.Outline`, `Puck.Preview`.

**`Config`:** `{ components, root?, categories? }`. Categories: `{ components?, title?, visible?, defaultExpanded? }` plus a special **`other`** key for uncategorised components.

**`ComponentConfig`:** `render`, `label`, `defaultProps`, `fields`, `permissions`, `inline`, `resolveFields(data, {changed, fields, lastFields, lastData, metadata, appState, parent})`, `resolveData(data, {changed, lastData, metadata, trigger, parent, root})`, `resolvePermissions(...)`, `metadata`, plus anything added through `ComponentConfigExtensions` (declaration merging; plugin-ai uses this to add `ai`).

**Field types:** `text`, `textarea`, `number`, `select`, `radio`, `richtext`, `array` (`arrayFields`, `defaultItemProps`, `getItemSummary`, `min`, `max`), `object` (`objectFields`), `external` (`fetchList`, `mapProp`, `mapRow`, `filterFields`, `cache`…), `custom` (`render`, `contentEditable`, `key`), `slot` (`allow`, `disallow`). Every field has the base keys `label`, `labelIcon`, `metadata`, `visible`. `text`, `textarea` and `richtext` support `contentEditable` (inline canvas editing).

**Custom field typing:** `Config<{ components, root, categories, fields: { myType: MyFieldShape } }>` with `ConfigParams.fields` (user field extensions) and `FieldRenderFunctions`, which supply `overrides.fieldTypes` for every type in the union except `custom`.

**Overrides keys:** `fieldTypes`, `header`, `headerActions`, `actionBar`, `preview`, `fields`, `fieldLabel`, `components`, `componentItem`, `drawer`, `drawerItem`, `iframe`, `outline`, `componentOverlay`, `puck`.

**Plugin:** `{ name, label, icon, render, overrides, fieldTransforms, mobilePanelHeight }`. Built-ins are `blocksPlugin`, `fieldsPlugin`, `outlinePlugin` and `legacySideBarPlugin`. Overrides from several plugins are **curried**, applied in definition order.

**Internal API:** `createUsePuck<Config>()` (a selector hook), `usePuck()`, and `useGetPuck()` (reads the latest state without re-rendering). State fields: `appState`, `config`, `dispatch`, `getPermissions`, `refreshPermissions`, `resolveDataById`, `resolveDataBySelector`, `selectedItem`, `getItemBySelector`, `getItemById`, `getSelectorForId`, `getParentById`, `history{back,forward,hasPast,hasFuture,…}`, `dictionary`.

**Actions:** `insert`, `duplicate`, `replace`, `replaceRoot`, `reorder`, `move`, `remove`, `setUi`, `setData`, `set`, `registerZone`, `unregisterZone`. Each accepts `recordHistory?`.

**Functions:** `Render`, `resolveAllData(data, config, metadata?)`, `migrate(data, config?, { migrateDynamicZonesForComponent })`, `transformProps(data, transforms, config?)`, `walkTree(data, config, cb)`, `setDeep`, `registerOverlayPortal`.

**Data model:** `{ root: { props }, content: ComponentData[], zones?: Record<string, Content> }`, where `ComponentData = { type, props: { id, ... }, readOnly? }`. Slots are stored **inline in props** as `ComponentData[]`. `zones` is the legacy DropZone storage.

**AI (`@puckeditor/plugin-ai`):** `createAiPlugin({ host, chat, prepareRequest, designMode, defaultMode: "assembly" | "design" })` and `withDynamicConfig(config, data)`. Per-component `ai: { instructions, exclude, defaultZone }` and per-field `ai: { instructions, exclude, required, stream, schema (JSON Schema), bind }`. The backend proxies to Puck Cloud through `puckHandler`. **This is a paid cloud service and is opt-in.**

### 1.3 Puck docs used (citations)

- Introduction: https://puckeditor.com/docs
- Component configuration: https://puckeditor.com/docs/integrating-puck/component-configuration
- Root configuration: https://puckeditor.com/docs/integrating-puck/root-configuration
- Multi-column layouts: https://puckeditor.com/docs/integrating-puck/multi-column-layouts
- Categories: https://puckeditor.com/docs/integrating-puck/categories
- Rich text: https://puckeditor.com/docs/integrating-puck/rich-text-editing
- Dynamic props / fields: https://puckeditor.com/docs/integrating-puck/dynamic-props · https://puckeditor.com/docs/integrating-puck/dynamic-fields
- External data: https://puckeditor.com/docs/integrating-puck/external-data-sources
- Server components: https://puckeditor.com/docs/integrating-puck/server-components
- Data migration: https://puckeditor.com/docs/integrating-puck/data-migration
- Styling (iframe, CSS): https://puckeditor.com/docs/integrating-puck/styling
- Viewports: https://puckeditor.com/docs/integrating-puck/viewports
- Localization: https://puckeditor.com/docs/integrating-puck/localization
- Feature toggling: https://puckeditor.com/docs/integrating-puck/feature-toggling
- Overlay portals: https://puckeditor.com/docs/integrating-puck/overlay-portals
- Composition: https://puckeditor.com/docs/extending-puck/composition
- Custom fields: https://puckeditor.com/docs/extending-puck/custom-fields
- Field transforms: https://puckeditor.com/docs/extending-puck/field-transforms
- Internal Puck API: https://puckeditor.com/docs/extending-puck/internal-puck-api
- Theming: https://puckeditor.com/docs/extending-puck/theming
- Plugins: https://puckeditor.com/docs/extending-puck/plugins
- UI overrides: https://puckeditor.com/docs/extending-puck/ui-overrides
- API: Config: https://puckeditor.com/docs/api-reference/configuration/config · ComponentConfig: https://puckeditor.com/docs/api-reference/configuration/component-config
- API: Fields: https://puckeditor.com/docs/api-reference/fields (slot: https://puckeditor.com/docs/api-reference/fields/slot, custom: https://puckeditor.com/docs/api-reference/fields/custom, external: https://puckeditor.com/docs/api-reference/fields/external, richtext: https://puckeditor.com/docs/api-reference/fields/richtext)
- API: Overrides `fieldTypes`: https://puckeditor.com/docs/api-reference/overrides/field-types · Overrides index: https://puckeditor.com/docs/api-reference/overrides
- API: Plugin: https://puckeditor.com/docs/api-reference/plugin · blocks plugin: https://puckeditor.com/docs/api-reference/plugins/blocks-plugin
- API: Permissions: https://puckeditor.com/docs/api-reference/permissions
- API: Puck component: https://puckeditor.com/docs/api-reference/components/puck · Render: https://puckeditor.com/docs/api-reference/components/render · DropZone: https://puckeditor.com/docs/api-reference/components/drop-zone · AutoField: https://puckeditor.com/docs/api-reference/components/auto-field · Drawer: https://puckeditor.com/docs/api-reference/components/drawer
- API: Data model: https://puckeditor.com/docs/api-reference/data-model/data
- API: Functions: migrate https://puckeditor.com/docs/api-reference/functions/migrate · transformProps https://puckeditor.com/docs/api-reference/functions/transform-props · resolveAllData https://puckeditor.com/docs/api-reference/functions/resolve-all-data · walkTree https://puckeditor.com/docs/api-reference/functions/walk-tree · useGetPuck https://puckeditor.com/docs/api-reference/functions/use-get-puck
- API: Actions: https://puckeditor.com/docs/api-reference/actions · Dictionary: https://puckeditor.com/docs/api-reference/dictionary · Theming tokens: https://puckeditor.com/docs/api-reference/theming/global
- Guide: DropZones → Slots: https://puckeditor.com/docs/guides/migrations/dropzones-to-slots
- AI: https://puckeditor.com/docs/ai/overview · https://puckeditor.com/docs/ai/getting-started · https://puckeditor.com/docs/api-reference/ai/configuration/components · https://puckeditor.com/docs/api-reference/ai/configuration/fields
- Releases: https://github.com/puckeditor/puck/releases
- (Non-Puck) Next.js 16.3 Turbopack `import.meta.glob`: https://nextjs.org/blog/next-16-3-turbopack · tsup deprecation notice (npm README) → https://tsdown.dev/guide/migrate-from-tsup
- (Styling) Tailwind CSS v4 Preflight and layer imports: https://tailwindcss.com/docs/preflight · theme variables / `@theme`: https://tailwindcss.com/docs/theme · PostCSS install: https://tailwindcss.com/docs/installation/using-postcss · postcss-prefixwrap README: https://github.com/dbtedman/postcss-prefixwrap
- (Tooling) Bun workspaces: https://bun.com/docs/pm/workspaces · Bun catalogs: https://bun.com/docs/pm/catalogs · `bun publish`: https://bun.com/docs/pm/cli/publish · Bun provenance/OIDC issues: https://github.com/oven-sh/bun/issues/15601, https://github.com/oven-sh/bun/issues/22423 · Changesets + Bun workspace issue: https://github.com/changesets/changesets/issues/1468 · npm trusted publishing: https://docs.npmjs.com/trusted-publishers/ · Turborepo 2.6 (Bun stable): https://turborepo.dev/blog/turbo-2-6 · Vite build options: https://vite.dev/config/build-options

---

## 2. Audit of your existing code: what to keep, extract, or fix

The six attached files (`EditorShell`, `BlocksPanel`, `CanvasStage`, `ComponentIcons`, `EditorHeader`, `InspectorPanel`) are a strong base. They already use **Puck composition mode** with a custom Astryx chrome. The table covers each file.

| File | Pattern worth keeping | Coupling to remove | Fix or improvement |
|---|---|---|---|
| `EditorShell.tsx` | `<Puck>` used as a provider with a custom 3-pane layout; resizable rails (`useResizable`); width-based folding (`FOLD_RAIL`/`FOLD_INSPECTOR`) kept separate from the user's View toggles; preview mode hides the chrome. | `@astryxdesign/core`, `CmsPageSettings` type, `@/features/cms/...` | Unused imports (`usePuck`, `LayoutFooter`). `-mb-12` and `h-screen` placeholder hacks. Turn into `<EditorLayout slots={{header,left,canvas,inspector}}>`. |
| `BlocksPanel.tsx` | Groups the drawer by `config.categories`, with search and a single scroll container; uses `Drawer` + `Drawer.Item` with a render-prop child. | Astryx `TextInput`/`Text`; hard-coded `DrawerItemOverride` | Doesn't handle Puck's special **`categories.other`** key (it invents `__other`) or `defaultExpanded`. Search only matches the label; add manifest `keywords`/`description`. The `config.components as Record<…>` cast appears 3× across files, so move it into a `getComponentMeta(config, name)` helper. |
| `ComponentIcons.tsx` | Drawer tile UI. | **Hard-coded icon map** keyed by component name (the main obstacle to "add a folder, no internal edits"). | Read the icon from the manifest (`icon: "heading"` as a lucide name, or `icon: ./icon.svg`), carried through `ComponentConfig.metadata.pagekit.icon`. Fall back to `TypeIcon`. |
| `CanvasStage.tsx` | Sizes `Puck.Preview` to `appState.ui.viewports.current.width` (composition mode doesn't do this for you); undo/redo through `history`; a segmented viewport switcher that dispatches `setUi`. | `VIEWPORTS` from `cms-editor-chrome`, Astryx | The `useEffect` that forces `controlsVisible:false` on every change causes extra renders. Pass the initial `ui` (`viewports.controlsVisible=false`) through `<Puck ui>` instead. Viewports become a prop with defaults. |
| `EditorHeader.tsx` | **Draft autosave status kept separate from publish** (`idle/pending/saving/saved/error`) with an exhaustive switch; `useGetPuck()` at publish time to avoid re-rendering on every keystroke; preview toggle through `setUi({previewMode})`. | `next/navigation` `useRouter`, `CmsPageSwitcher`, `useCmsEditorChrome` | Replace with `onExit`, `headerStart`/`headerEnd` slots, and a framework-agnostic `useSaveStatus()` from the package's persistence controller. |
| `InspectorPanel.tsx` | Block/Page tabs; **state derived during render** to flip to "Block" when a selection happens (no effect, no flash); both panes stay mounted (`hidden`) so local form state survives. | `CmsPageSettingsPanel` | Turn Page settings into a **schema-driven form** that uses the same field system (rendered with Puck's `AutoField`). It is stored in the envelope `meta` (title, slug, SEO, layout), separate from Puck data. |

**Styling note:** your chrome already styles with Tailwind utility classes (`flex min-h-0 flex-1 …`, `max-[839.98px]:hidden!`, `rounded-[calc(var(--radius-container)-var(--spacing-1))]!`) on top of Astryx tokens. That suits the Tailwind v4 + `postcss-prefixwrap` strategy in §13: the classes move over as they are, and the scoping wrapper and build pipeline are new.

**Takeaway:** the shell needs very little rework. Most of the work is (a) replacing app-specific imports with props and slots, (b) moving per-component metadata (label, icon, category, keywords) into the manifest, and (c) a persistence controller to replace `useCmsEditorChrome`.

---

## 3. Goals, non-goals, and guiding principles

**Goals**
- `bun add @pagekitjs/core @pagekitjs/editor @puckeditor/core` (or npm/pnpm/yarn) followed by `<PageEditor/>` gives a working editor with a default block library.
- **Drop a folder in to add a component:** `blocks/hero/{index.tsx, component.yaml}` appears in the editor with no edits to package internals. The same applies to custom field types (`fields/color/{index.tsx, field.yaml}`).
- **Backend-agnostic:** the package defines *what* persistence must do (`Storage`/`Transport` contracts plus reference adapters). The host platform decides *how*.
- **Style-isolated:** pagekit CSS never leaks into the host app. Everything is scoped under `.pagekit__root`.
- Server rendering is RSC-safe; the editor bundle never leaks into public pages.
- Strong typing end to end. Codegen emits prop types from manifests.
- Upgrades are safe through data versioning and migrations.

**Non-goals (v1)**
- **Framework or server integrations:** no Hono/Next/Express adapters, route handlers, `next.config` wrappers, or bundler plugins in published packages. Examples only.
- Hosting, auth, databases, or multi-tenant SaaS. These are host concerns behind the `Storage`/`Transport` contracts and the `authorize` hook.
- Replacing Puck's core DnD or state engine. We **compose** Puck and never fork it.
- Visual CSS design tooling (a Webflow-style class editor). Style controls only, through presets.

**Principles**
1. **Puck stays visible.** Users can always drop down to raw `ComponentConfig`, `Plugin` and `overrides`.
2. **Declarative first, code second.** YAML/JSON covers about 80% of cases; `hooks.ts` covers the rest.
3. **Fail at build time.** Manifest errors surface in codegen or CI, never as a blank editor in production.
4. **Contracts over integrations.** Web-standard types (`Request`/`Response`, `fetch`) at the edges, no host-framework imports.
5. **Scoped by construction.** No pagekit selector exists outside `.pagekit__root`, and CI enforces it.

---

## 4. Architecture

### 4.1 Layered view

```
                          ┌────────────────────────────────────────────┐
  Host app (any)          │ blocks/*/index.tsx + component.yaml        │
  Next / Vite / Remix /…  │ fields/*/index.tsx + field.yaml            │
                          │ pagekit.config.ts (theme, plugins, root)   │
                          └───────────────┬────────────────────────────┘
                                          │ discovery: `pagekit generate` | registryFromGlob | explicit
                          ┌───────────────▼────────────────────────────┐
  @pagekitjs/core           │ manifest schema (zod) → compiler → Puck    │
  (isomorphic, RSC-safe)  │ Config | field registry | migrations | types│
                          └──────┬──────────────────────────┬──────────┘
                                 │ editorConfig             │ renderConfig
                  ┌──────────────▼───────────┐   ┌──────────▼──────────────┐
  @pagekitjs/editor │ <PageEditor> "use client"│   │ <PageRender> (RSC-safe) │ @pagekitjs/render
  (Tailwind,      │ shell, panels, autosave, │   │ resolvePage(), Render   │
   .pagekit__root)│ field-type plugin        │   └──────────┬──────────────┘
                  └──────────────┬───────────┘              │
                                 │ Transport contract       │ Storage contract
                  ┌──────────────▼──────────────────────────▼──────────────┐
  @pagekitjs/       │ interfaces + reference adapters (memory, localStorage, │
  persistence     │ fetchTransport) + createRequestHandler() + contract tests│
                  └──────────────┬──────────────────────────┬──────────────┘
                     ════════════╪══════ package boundary ══╪═══════════════
                                 │                          │
                  host implements Transport       host implements Storage (DB/KV/CMS)
                  (or uses fetchTransport)        and mounts the handler in ITS framework
                                                  (Hono / Next / Express – see Appendix D)
```

### 4.2 Monorepo layout (Bun workspaces + Turborepo + Changesets)

```
pagekit/
├─ package.json            # "packageManager": "bun@1.4.x", workspaces + catalogs (below)
├─ bun.lock                # text lockfile (v2) – Turborepo 2.6+ parses it (2.11.7 verified)
├─ bunfig.toml             # install settings (e.g. linker, exact=false, registry scopes)
├─ turbo.json
├─ .changeset/
├─ tooling/
│  ├─ tsconfig/            @pagekitjs/tsconfig (private) – base/react/library presets
│  ├─ vite-config/         @pagekitjs/vite-config (private) – shared library-mode config with
│  │                       tailwind → prefixwrap PostCSS chain, preserveModules, directives
│  ├─ tokens/              @pagekitjs/tokens (private) – tokens.css: --pagekit-* defaults + @theme inline map
│  └─ scripts/             release.ts (pack + publish), check-css-scope.ts, emit-schema.ts
├─ packages/
│  ├─ core/            @pagekitjs/core         – types, defineComponent/defineField/definePlugin,
│  │                                           createPagekit(), manifest schema + compiler,
│  │                                           migrations, envelope types (tsdown)
│  ├─ persistence/     @pagekitjs/persistence  – Storage + Transport contracts, memory/localStorage
│  │                                           reference adapters, fetchTransport,
│  │                                           createRequestHandler(), /testing contract suite (tsdown)
│  ├─ editor/          @pagekitjs/editor       – <PageEditor>, EditorLayout + panels (ported shell),
│  │                                           persistence controller, field-type plugin (Vite + Tailwind)
│  ├─ render/          @pagekitjs/render       – <PageRender>, resolvePage(), RSC-safe (tsdown)
│  ├─ blocks/          @pagekitjs/blocks       – default component library + styles.css (Vite + Tailwind)
│  ├─ fields/          @pagekitjs/fields       – default custom fields (Vite + Tailwind)
│  ├─ cli/             @pagekitjs/cli          – `pagekit generate|validate|migrate|new` (tsdown, Node+Bun)
│  ├─ editor-astryx/   @pagekitjs/editor-astryx – optional Astryx skin (your current chrome)
│  └─ ai/              @pagekitjs/ai           – optional Puck AI glue, client side only (later phase)
├─ apps/                   # NOT published – examples, playgrounds, docs
│  ├─ docs/                Fumadocs or Starlight site
│  ├─ example-vite-hono/   Vite 8 SPA editor + Hono server implementing Storage (Appendix D)
│  ├─ example-next/        Next 16 App Router: editor route + RSC render + route handler (Appendix D)
│  └─ storybook/           Blocks catalogue + visual regression
└─ fixtures/               legacy data payloads for migration tests
```

**Root `package.json` (Bun workspaces + catalogs):**

```jsonc
{
  "name": "pagekit-monorepo",
  "private": true,
  "packageManager": "bun@1.4.2",
  "workspaces": {
    "packages": ["packages/*", "apps/*", "tooling/*"],
    "catalog": {
      "@puckeditor/core": "^0.23.0",
      "react": "^19.3.0",
      "react-dom": "^19.3.0",
      "zod": "^4.6.0",
      "tailwindcss": "^4.3.3",
      "@tailwindcss/postcss": "^4.3.3",
      "postcss-prefixwrap": "1.59.1",
      "vite": "^8.3.0",
      "tsdown": "^0.23.0",
      "typescript": "^5.9.0"
    },
    "catalogs": {
      "testing": { "vitest": "^4.0.0", "@playwright/test": "^1.56.0", "@testing-library/react": "^16.3.0" }
    }
  },
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev --filter=./apps/*",
    "test": "turbo run test",
    "typecheck": "turbo run typecheck",
    "lint": "turbo run lint",
    "check:css-scope": "bun tooling/scripts/check-css-scope.ts",
    "changeset": "changeset",
    "version-packages": "changeset version && bun install",
    "release": "turbo run build --filter=./packages/* && bun tooling/scripts/release.ts && changeset tag"
  },
  "devDependencies": { "turbo": "^2.11.7", "@changesets/cli": "^3.0.3", "typescript": "catalog:" }
}
```

**Workspace package (`packages/editor/package.json`, excerpt):**

```jsonc
{
  "name": "@pagekitjs/editor",
  "version": "0.1.0",
  "dependencies": { "@pagekitjs/core": "workspace:^", "@pagekitjs/persistence": "workspace:^" },
  "peerDependencies": { "@puckeditor/core": "catalog:", "react": "^18.2.0 || ^19.0.0", "react-dom": "^18.2.0 || ^19.0.0" },
  "devDependencies": { "@pagekitjs/vite-config": "workspace:*", "tailwindcss": "catalog:", "@tailwindcss/postcss": "catalog:",
                       "postcss-prefixwrap": "catalog:", "vite": "catalog:", "vitest": "catalog:testing" }
}
```

- `workspace:^` / `workspace:*` and `catalog:` are rewritten into real ranges by `bun pm pack` and `bun publish`. I verified this locally with Bun 1.4.2: `workspace:^` became `^1.2.3`, `workspace:*` became `1.2.3`, and `catalog:` became the catalog range.
- **Caveat:** the rewrite reads versions from **`bun.lock`**. After `changeset version` bumps versions you must run `bun install` before packing. Otherwise the tarball keeps the *old* sibling versions (also verified: a stale lockfile packed `^1.2.3` after a bump to 1.3.0).
- Peer ranges for React stay literal (wider than the dev catalog). `@puckeditor/core` peer uses the catalog so it moves with the tested version.

**`turbo.json`:**

```jsonc
{
  "$schema": "https://turborepo.dev/schema.json",
  "tasks": {
    "build":     { "dependsOn": ["^build"], "outputs": ["dist/**", "schema/**"] },
    "typecheck": { "dependsOn": ["^build"] },
    "test":      { "dependsOn": ["^build"], "outputs": ["coverage/**"] },
    "lint":      {},
    "check:css-scope": { "dependsOn": ["build"] },
    "dev":       { "cache": false, "persistent": true }
  }
}
```

**Alternative (simpler install):** an umbrella `pagekit` package that re-exports subpaths (`pagekit/editor`, `pagekit/render`, `pagekit/persistence`, `pagekit/blocks`, `pagekit/styles.css`). **Recommendation:** develop as multiple packages and also publish the umbrella.

### 4.3 Dependency policy

| Dependency | Kind | Range | Why |
|---|---|---|---|
| `@puckeditor/core` | **peer** | `^0.23.0` (for 0.x, `^` means `>=0.23.0 <0.24.0`) | Single instance (shared zustand store and context with user plugins). Widen deliberately per Puck minor after CI passes. |
| `react`, `react-dom` | peer | `^18.2 \|\| ^19` | Matches Puck. |
| `zod` | dependency (core) | `^4` | Internal manifest schema + `z.toJSONSchema()`. User schemas accepted via **Standard Schema** (zod, valibot, arktype). |
| `yaml`, `fast-glob`, `chokidar` | dependency (cli only) | | Never shipped to the browser in the codegen path. |
| `tailwindcss`, `@tailwindcss/postcss`, `postcss-prefixwrap` | **devDependencies only** | catalog | CSS is **precompiled** into `dist/*.css`; consumers don't need Tailwind to use pagekit. |
| `lucide-react` | optional peer (editor/blocks) | `*` | Icons by name; same set Puck uses. |
| ~~`next`, `hono`~~ | — | — | **Not dependencies of any published package** (examples only). |

---

## 5. Public API design

### 5.1 Entry points at a glance

```ts
// @pagekitjs/core (isomorphic)
defineComponent(def)  defineField(def)  definePlugin(def)  defineManifest(obj)
createPagekit(options)        // → { editorConfig, renderConfig, plugins, categories, migrations, versions, meta }
compileManifest(manifest, component, hooks?, fieldRegistry)
migratePage(envelope, kit)
type PageEnvelope, PageMeta, InferProps<...>

// @pagekitjs/persistence (isomorphic, no framework imports)
interface Storage { … }   interface Transport { … }
memoryStorage()  memoryTransport()  localStorageTransport({ key? })
fetchTransport({ baseUrl, headers?, fetch? })                   // speaks the reference REST shape (§11.4)
transportFromStorage(storage)                                   // in-process (SPA demos, tests, Electron…)
createRequestHandler({ storage, authorize?, basePath?, kit?, hooks? }) : (req: Request) => Promise<Response>
// @pagekitjs/persistence/testing
runStorageContract(name, factory)   runTransportContract(name, factory)

// @pagekitjs/editor ("use client")
<PageEditor kit transport pageId? initialPage? layout? slots? viewports? permissions? onExit? dictionary? />
<EditorLayout/> <BlocksPanel/> <OutlinePanel/> <InspectorPanel/> <CanvasStage/> <CanvasToolbar/> <EditorHeader/>
<PagekitPortalProvider/>  usePortalContainer()                  // scoped portals (§13.5)
usePagekit (= createUsePuck<KitConfig>())  useSaveStatus()  usePublish()  usePageMeta()  useComponentMeta(name)

// @pagekitjs/render (RSC-safe)
<PageRender kit page metadata? />    resolvePage(page, kit, { metadata })

// CSS entry points (precompiled, scoped under .pagekit__root)
"@pagekitjs/editor/styles.css"  "@pagekitjs/blocks/styles.css"  "@pagekitjs/fields/styles.css"
"@pagekitjs/blocks/theme.css"   // optional: @theme tokens for the HOST's Tailwind so custom blocks share tokens
```

### 5.2 `defineComponent`, code-first (always available)

```tsx
// blocks/hero/index.tsx – code-first, no YAML needed
import { defineComponent } from "@pagekitjs/core";

export default defineComponent({
  name: "Hero",
  label: "Hero banner",
  category: "marketing",
  icon: "sparkles",
  version: 2,
  fields: {
    title:   { type: "text", label: "Title", contentEditable: true },
    align:   { type: "radio", options: ["left", "center", "right"] },
    image:   { type: "image" },
    content: { type: "slot", allow: ["Heading", "Paragraph", "Button"] },
  },
  defaultProps: { title: "Hello", align: "center", image: null, content: [] },
  render: ({ title, align, image, content: Content }) => (
    <section data-pk="hero" className="flex flex-col gap-6 px-6 py-16 data-[align=center]:items-center" data-align={align}>
      {image && <img className="rounded-pk-lg" src={image.src} alt={image.alt ?? ""} />}
      <h1 className="text-pk-4xl font-pk-heading text-pk-fg">{title}</h1>
      <Content className="flex flex-col gap-4" />
    </section>
  ),
  migrations: { 2: ({ heading, ...p }) => ({ ...p, title: heading }) },
});
```

`defineComponent` returns a **`PagekitComponent`**: the Puck `ComponentConfig` plus pagekit metadata (`name`, `category`, `icon`, `keywords`, `version`, `migrations`). Its generics infer props from `fields`. (Tailwind classes in **user** blocks are compiled by the *host's* Tailwind; see §13.6.)

### 5.3 Manifest-first: component folder plus YAML or JSON

```
blocks/hero/
  index.tsx          # default export = React component (pure render; may be "use client")
  component.yaml     # or component.json / component.ts (defineManifest)
  hooks.ts           # optional: resolveData, resolveFields, resolvePermissions, fetchList…, migrations
  icon.svg           # optional
  preview.png        # optional drawer thumbnail / docs image
```

The full YAML schema is in §7.

### 5.4 `createPagekit`

```tsx
// pagekit.config.tsx (host app)
import { createPagekit } from "@pagekitjs/core";
import { basicBlocks } from "@pagekitjs/blocks";
import { defaultFields } from "@pagekitjs/fields";
import { registry } from "./pagekit.generated";

export const kit = createPagekit({
  presets: [defaultFields, basicBlocks],     // order = precedence (later wins)
  registry,                                  // host components + fields
  exclude: ["Video"],
  override: { Heading: { label: "Title" } },
  categories: { layout: { title: "Layout" }, typography: { title: "Text" }, marketing: { title: "Marketing" } },
  root: {                                    // optional: replace the default root preset
    fields: { theme: { type: "select", options: ["light", "dark"] } },
    // the default root preset already renders the .pagekit__root wrapper (§13.4);
    // a custom root must keep it: use <PagekitRoot> from @pagekitjs/blocks
    render: ({ children, theme }) => <PagekitRoot theme={theme}>{children}</PagekitRoot>,
  },
  theme: { tokens: { "--pagekit-color-primary": "oklch(0.55 0.2 270)" } },
  pageMeta: {
    title: { type: "text", required: true },
    slug:  { type: "text", pattern: "^[a-z0-9-/]+$" },
    seo:   { type: "object", fields: { description: { type: "textarea" }, ogImage: { type: "image" } } },
  },
  plugins: [],
});

export type KitConfig = typeof kit.editorConfig;
```

`createPagekit` returns `editorConfig`, `renderConfig` (§10.2), `plugins` (generated field-types plugin, user plugins, default rail plugins), `categories` (with Puck's `other` handled), `migrations`/`versions`, and `meta(name)` (label, icon, keywords, description, thumbnail).

### 5.4a Headless schema and adapters (#70)

From 0.3, a block's shared part (fields, defaults, version, migrations) can be registered without its React render. Hosts pass `createPagekit({ schema, components: { Hero: MyHero } })`. The same split applies to custom fields (`defineFieldSchema` for the zod value, `defineField` when the editor input is included). `presets: [defaultFields, basicBlocks]` stays the reference implementation and does not change call shape.

Host concerns that are not page data go through one adapter object on the kit: `link` (render-time href and host link component — not `LinkProvider`, which remains the editor picker), `theme`, `media` (the existing `MediaAdapter`), `data` (block fetch, draft vs published, `AbortSignal`, composed with `resolveData` / `resolvePage`) and `action` (serializable value, listed in the editor, run by the host). Defaults preserve current renders.

`createRequestHandler` serves `GET /schema` (authorize as `view`) and `fetchSchema` reads it, so an admin app and a public site can share the content model without a shared component package. Copying is acceptable: pages store type and version. See `docs/guides/headless.md` and `docs/reference/adapters.md`.

Draft preview (#70 phases 2–3) is optional on `Storage`: `createPreview` / `readPreview` / `revokePreview`. The handler exposes `POST /pages/:id/preview` (action `preview`), `GET /preview/:token` (the token is the credential; bad tokens are one 404) and `DELETE /preview/:token`. `<PageEditor preview={{ src }}>` replaces the canvas with the host's page and posts the live draft via `postMessage` (`subscribePreview` on the host). Omit `preview` and the canvas stays Puck's preview. `LinkProvider` is unchanged. See `docs/guides/preview.md`.

Phases 4–5 are the example, not a new package. `apps/example-start` (TanStack Start) hosts the editor and the API. `apps/example-next` renders the same pages with its own `next/link`, `next/image` (`MediaAdapter.Image`) and a Callout block whose schema arrives on `GET /schema`. The two processes take base URLs and CORS. `metadata.components` still works and warns once. `basicBlocks` stays the neutral set: no commerce blocks in the shared package. See `docs/guides/deployment.md`.

### 5.5 `defineField`: custom field types

```tsx
// fields/color/index.tsx
"use client";
import { defineField } from "@pagekitjs/core";
import { FieldLabel } from "@puckeditor/core";
import { z } from "zod";

export default defineField({
  type: "color",
  options: z.object({ swatches: z.array(z.string()).optional(), alpha: z.boolean().default(false) }),
  value: z.string().regex(/^#([0-9a-f]{3,8})$/i),
  defaultValue: "#000000",
  render: ({ field, name, value, onChange, readOnly }) => (
    <FieldLabel label={field.label ?? name} readOnly={readOnly}>
      <div className="flex items-center gap-2">
        <input type="color" className="size-8 rounded-pk-sm" value={value ?? "#000000"} disabled={readOnly}
               onChange={(e) => onChange(e.currentTarget.value)} />
        {field.swatches?.map((s) => (
          <button key={s} type="button" className="size-6 rounded-full ring-1 ring-pk-border"
                  onClick={() => onChange(s)} style={{ background: s }} />
        ))}
      </div>
    </FieldLabel>
  ),
});
```

Field UIs render inside Puck's fields panel, which sits inside `.pagekit__root` in our editor shell, so scoped utilities apply (§13.3).

### 5.6 `definePlugin`

```tsx
import { definePlugin } from "@pagekitjs/core";
export const seoPlugin = definePlugin({
  name: "seo-check",
  puck: { label: "SEO", icon: <SearchCheck />, render: () => <SeoPanel /> }, // passed through to Puck
  components: [], fields: [],
  pageMeta: { seo: { type: "object", fields: { noindex: { type: "toggle" } } } },
  persistenceHooks: { beforePublish: async (page) => validateSeo(page) }, // used by createRequestHandler if present
});
```

---

## 6. Component and field discovery: options and recommendation

**The core constraint:** a package in `node_modules` **cannot glob the host's source tree at runtime**. Bundlers only transform `import.meta.glob` and `require.context` written as static calls in the host's own source. Discovery therefore happens either in **host code** or in a **build step**. Because the package ships no framework or bundler plugins (v2 scope), the build step is our **CLI**, and the host wires it into its own toolchain.

### Option A: explicit registry (baseline, works everywhere)

```ts
// pagekit.registry.ts
import Hero from "./blocks/hero";
import Pricing from "./blocks/pricing";
import Color from "./fields/color";
export const registry = { components: [Hero, Pricing], fields: [Color] };
```

- **Pros:** zero magic, any bundler, RSC, or test runner.
- **Cons:** one line per component (an edit to *host* files only, never package internals).

### Option B: host-side `import.meta.glob` + `registryFromGlob` (zero tooling)

```ts
// pagekit.registry.ts  (works where the HOST bundler supports import.meta.glob: Vite, Next ≥16.3 Turbopack, Vitest…)
import { registryFromGlob } from "@pagekitjs/core/glob";

export const registry = registryFromGlob({
  components: import.meta.glob("./blocks/*/index.tsx", { eager: true }),
  manifests:  import.meta.glob("./blocks/*/component.json", { eager: true, import: "default" }),
  hooks:      import.meta.glob("./blocks/*/hooks.ts", { eager: true }),
  fields:     import.meta.glob("./fields/*/index.tsx", { eager: true }),
});
```

`registryFromGlob` is a plain function: it pairs files by folder, validates manifests at runtime (zod), and compiles them. The glob call itself is host code, so the package stays bundler-agnostic.
- **Pros:** automatic, with HMR, and no CLI.
- **Cons:** runtime validation cost, no generated prop types, YAML requires a host loader (or `?raw` + runtime parse, which ships the `yaml` parser). Webpack hosts use `require.context` with the twin `registryFromContext`.

### Option C: CLI codegen (recommended core engine)

`pagekit generate` (plus `--watch`) reads `pagekit.config.ts` (`dirs: { blocks: "src/blocks", fields: "src/fields" }`). It works under **Node and Bun** (`bunx pagekit generate`). It then:
1. globs folders (ignoring `_*` and `*.stories.*`);
2. parses YAML or JSON and validates with the **same zod schema**, with file:line errors;
3. cross-checks the manifests: field types exist, `slot.allow` names exist, no duplicates, default export present, `hooks#…` references resolve;
4. writes `src/pagekit.generated.ts` (static imports + pre-validated compiled manifests + prop types) and `pagekit.generated.render.ts` (no field editors).

```ts
// src/pagekit.generated.ts  — AUTO-GENERATED by `pagekit generate`, do not edit
import Hero from "./blocks/hero/index.tsx";
import * as HeroHooks from "./blocks/hero/hooks.ts";
import ColorField from "./fields/color/index.tsx";
import { fromCompiled } from "@pagekitjs/core/registry";
import type { Slot } from "@puckeditor/core";
import type { ImageValue } from "@pagekitjs/fields";

const manifests = { Hero: { name: "Hero", label: "Hero banner", category: "marketing", icon: "sparkles", version: 2,
                            fields: { /* … */ }, defaultProps: { title: "Hello", align: "center" } } } as const;

export const registry = fromCompiled({ components: { Hero: [Hero, manifests.Hero, HeroHooks] }, fields: { color: ColorField } });

export type PagekitProps = { Hero: { title: string; align: "left" | "center" | "right"; image: ImageValue | null; content: Slot } };
declare module "@pagekitjs/core" { interface Register { props: PagekitProps } }
```

- **Pros:** works with **any** bundler; static imports keep `"use client"` boundaries correct for RSC; no runtime validation or YAML cost; typed `Data`; errors at build or CI time (`pagekit validate`); reviewable diffs.
- **Cons:** a generated file (we recommend committing it), and dev needs `--watch` running.

### Option D (host-side recipes, not shipped): run the CLI from the host toolchain

Because framework and bundler plugins are out of scope, the docs give **copy-paste recipes** (Appendix D.4):
- **Any stack:** `"dev": "pagekit generate --watch & vite"` (or Turborepo's `with` sidecar task, or `concurrently`); `"prebuild": "pagekit generate"`.
- **Vite host:** a ~15-line inline plugin in the host's `vite.config.ts` that calls the CLI's programmatic API (`import { generate, watch } from "@pagekitjs/cli/api"`) in `buildStart`/`configureServer`.
- **Next host:** call `generate()` at the top of `next.config.ts` in dev (and run `pagekit generate` in `prebuild`).

The CLI exposes a **programmatic API** (`generate`, `watch`, `validate`) precisely so these recipes stay tiny. If demand appears later, `@pagekitjs/vite` could be published as a *separate, optional* package without changing core.

### Comparison and recommendation

| | A Explicit | B Glob | C Codegen | D Recipes (C inside) |
|---|---|---|---|---|
| "Add folder, done" | ✗ | ✓ | ✓ (watch) | ✓ |
| Bundler-agnostic package | ✓ | ✓ (glob is host code) | ✓ | ✓ (recipe per host) |
| RSC-correct boundaries | ✓ | ✓ (eager) | ✓ | ✓ |
| Typed props from YAML | ✗ | ✗ | ✓ | ✓ |
| Build-time validation | n/a | ✗ (runtime) | ✓ | ✓ |
| Browser cost | none | zod (+ yaml) | none | none |

**Recommendation:** **C is the engine and the documented default**, with D recipes for Vite and Next hosts, B as the zero-tooling path, and A as the underlying primitive. All four converge on the same `Registry` type. Custom fields (`fields/<type>/…`) are discovered the same way and registered before components compile.

---

## 7. Manifest schema (YAML/JSON → Puck)

### 7.1 Example `component.yaml`

```yaml
# yaml-language-server: $schema=../../../node_modules/@pagekitjs/core/schema/component.schema.json
schemaVersion: 1
name: Hero                 # unique; defaults to PascalCase(folder name)
label: Hero banner
description: Large header with title, image and nested content
category: marketing
icon: sparkles             # lucide name | ./icon.svg
keywords: [banner, header, jumbotron]
version: 2                 # component data version → migrations (hooks.ts)
inline: false              # Puck `inline` (no wrapper div; component must attach puck.dragRef)
permissions: { duplicate: true, delete: true }
ai: { instructions: "Use at the top of landing pages only" }   # passthrough if the AI plugin is present

fields:
  title:
    type: text
    label: Title
    default: "Hello"
    contentEditable: true
    required: true          # pagekit validation (+ ai.required)
  subtitle: { type: textarea, placeholder: "Optional subtitle" }
  align:
    type: radio
    options: [left, center, right]           # shorthand → [{label:"Left", value:"left"}, …]
    default: center
  variant:
    type: select
    options:
      - { label: Light, value: light }
      - { label: Dark, value: dark }
    default: light
  overlay:
    type: number
    min: 0
    max: 100
    default: 40
    visibleWhen: { variant: dark }           # compiled into resolveFields
  image: { type: image, default: null }      # custom field type from fields/image
  links:
    type: array
    max: 3
    itemSummary: "{{label}}"                 # compiled into getItemSummary
    fields:
      label: { type: text, default: "Learn more" }
      href:  { type: link }
  style:
    $preset: spacing                         # reusable field group from a preset
  content:
    type: slot
    allow: [Heading, Paragraph, Button, Flex]
  product:
    type: external
    fetchList: hooks#fetchProducts           # reference to an export in hooks.ts
    getItemSummary: hooks#productSummary
```

### 7.2 Zod schema (core of `@pagekitjs/core/schema`)

```ts
import { z } from "zod";

const Option = z.union([
  z.string().transform((v) => ({ label: titleCase(v), value: v })),
  z.object({ label: z.string(), value: z.union([z.string(), z.number(), z.boolean(), z.null()]) }),
]);
const HookRef = z.string().regex(/^hooks#[A-Za-z_$][\w$]*$/);
const Condition = z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.any())]));

const Base = z.object({
  label: z.string().optional(),
  description: z.string().optional(),
  default: z.unknown().optional(),
  required: z.boolean().optional(),
  visibleWhen: Condition.optional(),
  readOnly: z.boolean().optional(),
  ai: z.object({ instructions: z.string(), exclude: z.boolean(), required: z.boolean(), stream: z.boolean() })
       .partial().optional(),
});

const BUILTIN = ["text","textarea","richtext","number","select","radio","toggle","array","object","slot","external"] as const;

export const Field: z.ZodType = z.lazy(() =>
  z.union([
    z.discriminatedUnion("type", [
      Base.extend({ type: z.literal("text"), placeholder: z.string().optional(),
                    contentEditable: z.boolean().optional(), pattern: z.string().optional(),
                    maxLength: z.number().optional() }),
      Base.extend({ type: z.literal("textarea"), placeholder: z.string().optional(),
                    contentEditable: z.boolean().optional() }),
      Base.extend({ type: z.literal("richtext"), contentEditable: z.boolean().optional(),
                    initialHeight: z.union([z.number(), z.string()]).optional(),
                    options: z.record(z.string(), z.union([z.literal(false), z.record(z.string(), z.unknown())])).optional() }),
      Base.extend({ type: z.literal("number"), min: z.number().optional(), max: z.number().optional(),
                    step: z.number().optional() }),
      Base.extend({ type: z.literal("select"), options: z.array(Option).min(1) }),
      Base.extend({ type: z.literal("radio"),  options: z.array(Option).min(1) }),
      Base.extend({ type: z.literal("toggle") }),                       // sugar → radio true/false
      Base.extend({ type: z.literal("array"), fields: z.record(z.string(), Field),
                    min: z.number().optional(), max: z.number().optional(),
                    itemSummary: z.string().optional(), defaultItem: z.record(z.string(), z.unknown()).optional() }),
      Base.extend({ type: z.literal("object"), fields: z.record(z.string(), Field) }),
      Base.extend({ type: z.literal("slot"), allow: z.array(z.string()).optional(),
                    disallow: z.array(z.string()).optional(),
                    minEmptyHeight: z.union([z.number(), z.string()]).optional() }),
      Base.extend({ type: z.literal("external"), fetchList: HookRef, mapProp: HookRef.optional(),
                    mapRow: HookRef.optional(), getItemSummary: HookRef.optional(),
                    showSearch: z.boolean().optional(), placeholder: z.string().optional() }),
    ]),
    // custom field types: validated in a 2nd pass against that field's own `options` schema
    Base.extend({ type: z.string().regex(/^[a-z][\w-]*$/).refine((t) => !BUILTIN.includes(t as any)) }).loose(),
    z.object({ $preset: z.string() }).loose(),
  ])
);

export const ComponentManifest = z.strictObject({
  schemaVersion: z.literal(1).default(1),
  name: z.string().regex(/^[A-Z][A-Za-z0-9]*$/).optional(),
  label: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  icon: z.string().optional(),
  keywords: z.array(z.string()).default([]),
  version: z.number().int().positive().default(1),
  inline: z.boolean().optional(),
  permissions: z.record(z.string(), z.boolean()).optional(),
  ai: z.object({ instructions: z.string(), exclude: z.boolean() }).partial().optional(),
  fields: z.record(z.string(), Field).default({}),
  hooks: z.object({ resolveData: HookRef, resolveFields: HookRef, resolvePermissions: HookRef }).partial().optional(),
});
export type ComponentManifest = z.infer<typeof ComponentManifest>;

// shipped for IDEs: scripts/emit-schema.ts → schema/component.schema.json
export const componentJsonSchema = z.toJSONSchema(ComponentManifest, { target: "draft-2020-12", io: "input" });
```

> **Design choice: YAML `type` names deliberately mirror Puck** (`text`, `select`, `slot`…), so Puck's docs stay useful. Pagekit sugar (`toggle`, option shorthand, `visibleWhen`, `itemSummary`, `$preset`, `required`) compiles down to Puck primitives.
> *Alternative considered:* authoring the schema in JSON Schema with Ajv as the validator. We rejected it as the source of truth because zod gives typed parse output, transforms (shorthand expansion), and readable errors, and it can still *emit* JSON Schema.

### 7.3 Compiler (manifest → Puck `ComponentConfig`)

```tsx
export function compileManifest(
  m: ComponentManifest, Component: React.ComponentType<any>,
  hooks: Record<string, any> = {}, reg: FieldRegistry,
): PagekitComponent {
  const defaults: Record<string, unknown> = {};
  const conditions: Record<string, Condition> = {};

  const toPuck = (name: string, f: any, path: string[] = []): Field => {
    if ("$preset" in f) return reg.preset(f.$preset);
    if (f.default !== undefined && path.length === 0) defaults[name] = f.default;
    if (f.visibleWhen) conditions[[...path, name].join(".")] = f.visibleWhen;
    const base = { label: f.label ?? titleCase(name), ...(f.ai && { ai: f.ai }),
                   metadata: { pagekit: { required: f.required, description: f.description } } };
    switch (f.type) {
      case "toggle":
        return { ...base, type: "radio", options: [{ label: "On", value: true }, { label: "Off", value: false }] };
      case "select": case "radio":
        return { ...base, type: f.type, options: f.options };
      case "array":
        return { ...base, type: "array", min: f.min, max: f.max,
          arrayFields: mapValues(f.fields, (sf, k) => toPuck(k, sf, [...path, name, "[]"])),
          defaultItemProps: f.defaultItem ?? collectDefaults(f.fields),
          getItemSummary: f.itemSummary ? template(f.itemSummary) : undefined };
      case "object":
        return { ...base, type: "object",
          objectFields: mapValues(f.fields, (sf, k) => toPuck(k, sf, [...path, name])) };
      case "external":
        return { ...base, type: "external", fetchList: ref(hooks, f.fetchList), mapProp: ref(hooks, f.mapProp),
                 mapRow: ref(hooks, f.mapRow), getItemSummary: ref(hooks, f.getItemSummary), showSearch: f.showSearch };
      case "text": case "textarea": case "richtext": case "number": case "slot":
        return { ...base, ...omit(f, ["default", "required", "visibleWhen", "description", "pattern", "maxLength"]) };
      default: {                                         // custom field type
        const def = reg.get(f.type) ?? fail(`Unknown field type "${f.type}" in ${m.name}.${name}`);
        const opts = def.options ? parseStandard(def.options, omit(f, BASE_KEYS)) : {};
        return reg.mode === "native"
          ? { ...base, type: f.type, ...opts }                          // rendered via overrides.fieldTypes
          : { ...base, type: "custom", render: def.render, ...opts };   // fallback mode
      }
    }
  };

  const fields = mapValues(m.fields, (f, k) => toPuck(k, f));
  const resolveFields = Object.keys(conditions).length || hooks.resolveFields
    ? composeResolveFields(conditions, hooks.resolveFields) : undefined;

  return {
    name: m.name!, label: m.label, inline: m.inline, permissions: m.permissions,
    fields, defaultProps: defaults,
    render: (props) => <Component {...props} />,     // call, don't pass (Puck RSC guidance)
    resolveData: hooks.resolveData, resolveFields, resolvePermissions: hooks.resolvePermissions,
    ...(m.ai && { ai: m.ai }),
    metadata: { pagekit: { icon: m.icon, category: m.category, keywords: m.keywords,
                           description: m.description, version: m.version } },
    migrations: hooks.migrations ?? {}, version: m.version,
  };
}
```

`composeResolveFields(conditions, user)` returns `(data, params) => …`. It evaluates each `visibleWhen` against `data.props` and sets `visible: false` (every Puck field accepts `visible`), then hands the result to the user's `resolveFields`. Because custom fields are validated in a second pass, unknown option keys on a custom field type are caught by **that field's** own `options` schema.

### 7.4 JSON and TS manifests

- `component.json`: same schema; add `"$schema": "…/component.schema.json"`.
- `component.ts`: `export default defineManifest({...})`, for people who want TS checking without YAML.
- **Precedence:** if more than one manifest format exists in a folder, codegen reports an error (deliberately strict).

---

## 8. Custom field registration

### 8.1 Two compilation modes

| | **Native mode (recommended)** | Fallback mode |
|---|---|---|
| Puck field emitted | `{ type: "color", ...options }` | `{ type: "custom", render }` |
| Editor UI | Generated plugin `overrides.fieldTypes.color` | Field's `render` inline |
| Canvas transform | `fieldTransforms.color` (e.g. inline editing via `registerOverlayPortal`) | none |
| Theming/overrides by others | ✓ other plugins can curry `fieldTypes.color` | ✗ |
| Typing | `Config<{ fields: { color: ColorField } }>` via `ConfigParams.fields` | `CustomField<string>` |
| Works inside `array`/`object` | ✓ (AutoField dispatches by `type`) | ✓ |

The 0.23 source builds its field renderer map as `{...overrides.fieldTypes, custom, array, external, object, select, textarea, radio, text, number, richtext}`, so **new keys are accepted**. Plugin overrides are collected per field type, and the Plugins docs show this exact pattern under "Introducing new field types". **Native mode is supported upstream.** One caveat: `custom` can't be overridden, and built-in names must not be reused, which the schema enforces.

```tsx
// generated inside createPagekit → kit.plugins[0]
export function fieldTypesPlugin(reg: FieldRegistry): Plugin {
  return {
    name: "pagekit-field-types",
    overrides: {
      fieldTypes: Object.fromEntries(reg.all().map((def) => [
        def.type,
        ({ field, name, value, onChange, readOnly, id }) =>
          def.render({ field, name, id: id ?? name, value: value ?? def.defaultValue, onChange, readOnly }),
      ])),
    },
    fieldTransforms: Object.fromEntries(
      reg.all().filter((d) => d.canvasTransform).map((d) => [d.type, d.canvasTransform!]),
    ),
  };
}
```

### 8.2 Field definition contract

```ts
export interface PagekitFieldDef<V, O extends object = {}> {
  type: string;                                 // must not collide with Puck built-ins
  label?: string;
  options?: StandardSchemaV1<unknown, O>;       // validates YAML options (zod/valibot/arktype)
  value?: StandardSchemaV1<unknown, V>;         // validates saved values (server + AI schema)
  defaultValue?: V;
  render: (p: { field: O & BaseField; name: string; id: string; value: V;
                onChange: (v: V, ui?: Partial<UiState>) => void; readOnly?: boolean }) => ReactElement;
  canvasTransform?: FieldTransformFn<any>;      // editor-only canvas transform
  serverTransform?: (value: V) => unknown;      // optional render-time normalisation (via resolvePage)
}
```

### 8.3 Default field pack (`@pagekitjs/fields`)

`color`, `image` (URL, alt and dimensions, plus an optional `Transport.uploadAsset` for uploads), `link` (internal page picker through `Transport.listPages`, external URL, target), `icon` (lucide picker), `spacing` (a 4-side box model using tokens), `date`, `code` (optional, lazy-loaded), `tokenSelect` (design-token picker reading theme tokens), and `responsive<T>` (per-viewport values, Phase 7+).

---

## 9. Default component library (`@pagekitjs/blocks`)

This mirrors the names already in your `ComponentIcons` map so data migrates cleanly. **All blocks are styled with Tailwind v4 utilities driven by `--pagekit-*` token variables, and are compiled and scoped at package build time (§13).**

| Category | Component | Key fields | Notes |
|---|---|---|---|
| **Layout** | `Section` | `content: slot`, background, paddingY, maxWidth, anchorId | Page band; optionally the only top-level block in strict mode. |
| | `Box` (alias `Container`) | `content: slot`, padding, radius, border, background | Generic wrapper. (Named `Box` to avoid clashing with Tailwind's `container` utility.) |
| | `Flex` | `items: slot`, direction, wrap, gap, justify, align | Slot `collisionAxis` follows direction (`x` for row). |
| | `Grid` | `items: slot`, columns (1–12), gap, minItemWidth | CSS grid; `collisionAxis: "dynamic"`. |
| | `Multicolumn` (alias `Columns`) | `columns: array<{ span, content: slot }>`, gap, stackBelow | Slots nested in array items. Default 2 columns. |
| | `Spacer` | size (token) | |
| | `Divider` | style, thickness, color | |
| **Typography** | `Heading` | `text` (contentEditable), level h1–h6, size token, align | Scoped Preflight unstyles headings, so sizes come from tokens. |
| | `Text` | `text` (contentEditable), variant (body/lead/small/caption), align | |
| | `Paragraph` | `content: richtext` (contentEditable), align | Rich-text output styled by a scoped `.pk-prose` component class (written in `@layer components`). |
| | `Quote` | quote, cite | |
| | `List` | items: array<text>, ordered | Restores list markers (Preflight removes them); keeps `role="list"` semantics. |
| **Actions** | `Button` | label (contentEditable), `href: link`, variant, size, icon, fullWidth | Rendered as `<a>` when `href` is set. |
| | `ButtonGroup` | `buttons: slot (allow: [Button])`, align, gap | |
| **Media** | `Image` | `image: image`, aspect, fit, radius, caption | An image component (e.g. `next/image`) can be **injected by the host** through render `metadata.components.Image`; no framework import in the package. |
| | `Video` | url (YouTube/Vimeo/mp4), poster, autoplay | Lazy embed (client island). |
| | `Gallery` | images: array<image>, layout | |
| | `Icon` | `icon: icon`, size, color | |
| | `Embed` (opt-in) | html / url | **Sanitise** (DOMPurify); disabled by default. |
| **Marketing** (optional preset `marketingBlocks`) | `Hero`, `FeatureGrid`, `FeatureSplit`, `StatStrip`, `LogoCloud`, `QuoteBand`, `CtaBanner` | | Port from your existing project as folder-based examples. |

**Root preset (`pageRoot`) / `<PagekitRoot>`:** renders `<div className="pagekit__root" data-pk-root data-theme={theme} style={tokenOverrides}>{children}</div>`. **This wrapper is what makes scoped CSS work in the editor iframe and on public pages** (§13.4). Fields: `title`, theme (light/dark), font pair, max width, background, and token overrides.

**Block implementation rules (Tailwind specific)**
- **Only literal class names**, so Tailwind's scanner sees them. Map props to classes with lookup objects (`const gap = { sm: "gap-2", md: "gap-4", lg: "gap-8" } as const`) or `cva`. Never build classes with string templates like `` `gap-${n}` ``.
- **Runtime values** (a colour picked in the editor, a custom max width) go through **CSS variables plus arbitrary-property utilities**, not dynamic classes: `style={{ "--pk-bg": bg }}` with `className="bg-(--pk-bg)"`.
- **Variants through data attributes** where possible (`data-align={align}` + `data-[align=center]:items-center`). This keeps class lists static and lets users target blocks from CSS.
- **`className` passthrough** is merged with `tailwind-merge` (a dependency of blocks; small). User classes come from the *host's* Tailwind and aren't scoped by us, which is fine because they're applied inside `.pagekit__root`.
- Render code is pure and hook-free (RSC-friendly). Interactivity goes in `"use client"` islands.
- Never import `@puckeditor/core` editor APIs in render code; use `puck.isEditing` for editor-only affordances.
- Every block gets `data-pk="<name>"`; inline components (`inline: true`) attach `puck.dragRef`.

---

## 10. Rendering and SSR (framework-neutral)

### 10.1 Render paths

```tsx
// Any React Server Components host (pseudo-code; concrete Next example in Appendix D.2)
import { PageRender, resolvePage } from "@pagekitjs/render";
import "@pagekitjs/blocks/styles.css";          // host imports the precompiled, scoped CSS once
import { kit } from "./pagekit.config";

export default async function PublicPage({ slug }: { slug: string }) {
  const page = await myStorage.getBySlug(slug, { published: true }); // host's Storage implementation
  if (!page?.published) return <NotFound />;
  const resolved = await resolvePage(page, kit, { metadata: { locale: "en" } });
  return <PageRender kit={kit} page={resolved} />;   // output is wrapped in <div class="pagekit__root">
}
```

`resolvePage` runs `migratePage` (§12), then Puck's `resolveAllData(data, renderConfig, metadata)`, then field `serverTransform`s. It has no framework imports and works in any server runtime (Node, Bun, Deno, edge) or in the browser.

### 10.2 Editor config vs render config

`createPagekit` produces `renderConfig` by:
- keeping `render`, `defaultProps`, `resolveData`, and **field definitions for `slot` and `richtext`** (Puck needs them to transform props; the server-components docs warn that omitting them escapes rich text and breaks slots);
- dropping custom field `render`s, `resolveFields`, `resolvePermissions`, external `fetchList` UIs, and plugins.

Codegen writes `pagekit.generated.render.ts`, which **does not import `fields/*/index.tsx`**, so field editors never reach public bundles.

### 10.3 Client-only rendering

- The editor is client-only by nature (`"use client"` entry).
- In SPAs, `<PageRender>` works client-side. For streaming SSR the host uses its own `react-dom/server` setup.
- A static export command (`pagekit export`) is an optional Phase 9 item. It needs only a `Storage` instance.

---

## 11. Persistence: contracts and reference adapters (`@pagekitjs/persistence`)

**Scope (v2):** the package defines the **data shape** (envelope), the **two contracts** (`Transport`, `Storage`), **reference adapters** for demos and tests, a **framework-neutral HTTP helper**, and a **contract test suite**. It doesn't ship database drivers or Hono/Next/Express mounting; those are the integrating platform's job (Appendix D).

### 11.1 Page envelope (storage format)

```ts
export interface PageEnvelope<D = Data> {
  id: string;
  schemaVersion: 1;                       // envelope format
  puck: string;                           // "0.23.0" – Puck version that last wrote the data
  components: Record<string, number>;     // component versions at save time (for prop migrations)
  meta: { title: string; slug: string; seo?: Record<string, unknown>; [k: string]: unknown }; // Page tab
  draft: D;                               // Puck Data
  published?: { data: D; meta: PageEnvelope["meta"]; at: string; by?: string; revision: number };
  revision: number;                       // optimistic concurrency (ETag)
  updatedAt: string; updatedBy?: string;
}
export const PageEnvelopeSchema = z.object({ /* … */ });  // exported for host-side validation
```

Page settings (`CmsPageSettings`) live in `meta` and Puck `Data` in `draft`/`published`. Draft autosave and publish stay separate.

### 11.2 `Transport`: what the editor needs (client side)

```ts
export interface Transport {
  load(id: string): Promise<PageEnvelope>;
  saveDraft(id: string, input: { data: Data; meta?: PageMeta; revision: number }): Promise<{ revision: number; updatedAt: string }>;
  publish(id: string, input: { data: Data; meta?: PageMeta; revision: number }): Promise<{ revision: number; publishedAt: string }>;
  listPages?(q?: { search?: string }): Promise<Array<{ id: string; title: string; slug: string }>>; // link field, page switcher
  create?(input: { title: string; slug: string; template?: string }): Promise<PageEnvelope>;
  uploadAsset?(file: File): Promise<{ src: string; width?: number; height?: number; alt?: string }>; // image field
}
// Errors: throw ConflictError (revision mismatch), NotFoundError, UnauthorizedError – exported classes,
// so the editor can show the right UI regardless of the host's transport implementation.
```

**Integrators can either:**
- **(a)** implement `Transport` directly against their existing API (most flexible; e.g. your current HonoJS endpoints, GraphQL, tRPC, Supabase client, or a CMS SDK); or
- **(b)** use `fetchTransport({ baseUrl })`, which speaks the **reference REST protocol** (§11.4), and mount `createRequestHandler` (or their own compatible endpoints) on the server.

**The persistence controller in the editor replaces `useCmsEditorChrome`:**
- `onChange` is debounced (default 1200 ms) and calls `saveDraft`. Status follows `idle → pending → saving → saved | error | conflict`.
- Requests are serialised and coalesced.
- A `beforeunload` guard warns while status is `pending` or `saving`.
- A `ConflictError` puts the editor in a "Reload / Overwrite" state.
- `publish()` reads `useGetPuck()().appState.data` at click time.

### 11.3 `Storage`: what a backend needs (server side, or in-process)

```ts
export interface Storage {
  get(id: string): Promise<PageEnvelope | null>;
  getBySlug(slug: string, opts?: { published?: boolean }): Promise<PageEnvelope | null>;
  list(q?: { search?: string; cursor?: string; limit?: number }): Promise<{ items: PageSummary[]; cursor?: string }>;
  create(input: NewPage): Promise<PageEnvelope>;
  saveDraft(id: string, patch: DraftPatch, expectedRevision: number): Promise<PageEnvelope>; // throws ConflictError
  publish(id: string, expectedRevision: number, by?: string): Promise<PageEnvelope>;
  delete?(id: string): Promise<void>;
  history?(id: string): Promise<Revision[]>;
}
```

### 11.4 Reference adapters and the generic HTTP helper

| Export | Kind | Use |
|---|---|---|
| `memoryStorage(seed?)` | Storage | Tests, demos, the playground. |
| `transportFromStorage(storage)` | Transport | In-process editor ↔ storage (SPA demos, Electron, tests); no HTTP. |
| `memoryTransport()` / `localStorageTransport({ key })` | Transport | Zero-backend demos and prototyping (localStorage = single browser). |
| `fetchTransport({ baseUrl, headers?, fetch? })` | Transport | Client for the reference REST protocol below. |
| `createRequestHandler({ storage, authorize, basePath?, kit?, hooks? })` | `(Request) => Promise<Response>` | **Framework-neutral** server helper implementing the protocol with Web-standard `Request`/`Response`. Any host whose router can hand over a `Request` can use it (Appendix D shows Hono and Next). Optional. |

**Reference REST protocol** (documented so hosts can also implement it by hand):

| Method & path | Body | Notes |
|---|---|---|
| `GET {base}/pages?search=&cursor=` | – | list |
| `POST {base}/pages` | `NewPage` | create |
| `GET {base}/pages/:id` | – | load (migrated on read if `kit` given) |
| `PUT {base}/pages/:id/draft` | `{ data, meta?, revision }` | `If-Match: <revision>` → 412/409 on conflict |
| `POST {base}/pages/:id/publish` | `{ data?, meta?, revision }` | `If-Match` |
| `DELETE {base}/pages/:id` | – | optional |

```ts
// createRequestHandler sketch – no framework imports, URLPattern + JSON
export function createRequestHandler(o: {
  storage: Storage;
  authorize: (req: Request, action: "read" | "write" | "publish", id?: string) => Promise<boolean | { userId: string }>;
  basePath?: string; kit?: Pagekit; allowAnonymous?: boolean;
  hooks?: { beforeSave?(p: PageEnvelope): Promise<void>; afterPublish?(p: PageEnvelope): Promise<void> };
}): (req: Request) => Promise<Response> { /* … */ }
```

### 11.5 Contract test suite

```ts
// host repo: storage.contract.test.ts
import { runStorageContract } from "@pagekitjs/persistence/testing";
import { myDrizzleStorage } from "./storage";
runStorageContract("drizzle-postgres", () => myDrizzleStorage(testDb()));
// covers: CRUD, slug lookup, revision/ConflictError semantics, publish snapshot isolation, pagination
```

**Security notes:**
- `createRequestHandler` **requires** `authorize` unless `allowAnonymous: true` is set explicitly.
- Bodies are validated against `PageEnvelopeSchema`; props are validated against field `value` schemas when `kit` is passed.
- `Embed` HTML is sanitised before render.
- Auth, rate limiting and CSRF are host concerns.

---

## 12. Versioning and migrations

| Layer | Trigger | Mechanism |
|---|---|---|
| **Puck data model** | Puck upgrades (e.g. DropZone `zones` → slots) | `migrate(data, config, { migrateDynamicZonesForComponent })` on load. Store `envelope.puck`. |
| **Component props** | Your block's `version` bumps | `migrations: { [toVersion]: (props) => props }` in `defineComponent` or `hooks.ts`. Applied in sequence from `envelope.components[name]` up to the current version, using `transformProps` / `walkTree`. |
| **Envelope** | Pagekit storage format changes | `schemaVersion` plus migration functions in `@pagekitjs/core` (`migratePage`), applied by `resolvePage` and optionally by `createRequestHandler` on read. |
| **Package** | Pagekit releases | SemVer with Changesets. Puck minor bumps are **breaking for us while Puck is 0.x**, so a pagekit minor that widens the Puck peer range includes a migration note. |

```ts
export function migratePage(page: PageEnvelope, kit: Pagekit): PageEnvelope {
  let data = migrate(page.draft, kit.editorConfig);                          // Puck-level
  const transforms = buildTransforms(page.components, kit.versions, kit.migrations);
  if (transforms) data = transformProps(data, transforms, kit.editorConfig); // component-level (slots included)
  return { ...page, draft: data, components: { ...kit.versions }, puck: PUCK_VERSION };
}
```

- **Migrate on read** in the editor and `resolvePage` (a "read repair"). The migrated version is saved on the next draft save.
- **Batch:** `pagekit migrate --storage ./server/storage.ts --dry-run` iterates over every page through the `Storage` interface and reports diffs.
- **Unknown components** (a block was removed) render a configurable `MissingComponent` placeholder in the editor and nothing in production, and are logged.
- *Option:* per-node versions (`props._v`) instead of an envelope map. These are more robust when blocks are copied between pages, but they pollute props. **Start with the envelope map** and add per-node versions only if cross-page copy-paste or templates are added.
- **Legacy import:** your previous project's payloads go into `fixtures/legacy/*.json` and get a one-off `legacyImporter` transform (component renames, prop renames, `zones` → slots).

---


---

## 13. Theming and styling: Tailwind CSS v4 + postcss-prefixwrap (`.pagekit__root`)

**Decision (v2):**
- Editor chrome, default blocks and built-in fields are styled with **Tailwind CSS v4** (4.3.x).
- Design tokens are **`--pagekit-*` CSS variables** mapped into Tailwind with `@theme inline`.
- Each UI package is **precompiled** in its Vite library build with `@tailwindcss/postcss` **followed by** `postcss-prefixwrap`. Every generated selector is wrapped under **`.pagekit__root`**.
- Consumers import `@pagekitjs/*/styles.css`. They don't need Tailwind, and nothing leaks into the host page.

### 13.1 How prefixwrap scopes (it wraps, it doesn't rename)

`postcss-prefixwrap` **adds a parent selector in front of each selector**. It doesn't rename classes the way Tailwind's `prefix()` does.

These are actual outputs from a test build (prefixwrap 1.59.1 after Tailwind 4.3.3):

| Source selector | Output |
|---|---|
| `.flex` | `.pagekit__root .flex` |
| `.hover\:bg-pk-primary:hover` | `.pagekit__root .hover\:bg-pk-primary:hover` |
| `:root, :host` (Tailwind theme vars) | `.pagekit__root, .pagekit__root` (root tags become the wrapper **itself**) |
| `html, :host` / `body` (Preflight) | `.pagekit__root` |
| `:root[data-theme=dark]` | `.pagekit__root[data-theme=dark]` |
| `*, ::before, ::after, ::backdrop` | `.pagekit__root *, .pagekit__root ::before, …, .pagekit__root ::backdrop` |
| `.pagekit__root .x` (written in source) | `.pagekit__root .pagekit__root .x`, **double-prefixed: never write the wrapper in source** |
| `@property --tw-…`, `@keyframes spin` | unchanged (global) |

Consequences:
1. Classes keep their normal Tailwind names (`flex`, `gap-4`). Isolation comes from **requiring an ancestor `.pagekit__root`**.
2. The wrapper class must sit on an element that is an **ancestor of everything we style**: the editor root, the portal root (§13.5) and the page root inside the iframe and on public pages (§13.4).
3. To style the wrapper element itself, write `:root { … }` or `:root[data-…]` in source. prefixwrap maps it to `.pagekit__root`.
4. We use `.pagekit__root` rather than a bare `.pagekit__`. Both satisfy the `pagekit__` prefix requirement, but `.pagekit__root` reads intentionally, leaves room for `.pagekit__portal-root` and `.pagekit__editor`, and is exported as the constant `PAGEKIT_SCOPE`.
5. Specificity rises by one class: utilities go from (0,1,0) to (0,2,0), and Preflight's `*` goes from (0,0,0) to (0,1,0). Inside the root we therefore beat host *layered* rules of equal or lower specificity. See §13.6 for unlayered host CSS.

### 13.2 Build pipeline (shared Vite library preset)

Steve's pattern runs `tailwindPostcss()` first, then `PrefixWrap(...)` with a blacklist. It is applied identically to every UI package via `tooling/vite-config`:

```ts
// tooling/vite-config/library.ts
import { defineConfig, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindPostcss from "@tailwindcss/postcss";
import PrefixWrap from "postcss-prefixwrap";
import preserveDirectives from "rollup-preserve-directives"; // keep "use client" (verify on Vite 8/Rolldown in Phase 0)

export const PAGEKIT_SCOPE = ".pagekit__root";

export function pagekitLibrary(opts: { entry: Record<string, string>; external?: (string | RegExp)[] }): UserConfig {
  return defineConfig({
    plugins: [react(), preserveDirectives()],
    css: {
      postcss: {
        plugins: [
          tailwindPostcss(),                                  // 1) generate Tailwind CSS
          PrefixWrap(PAGEKIT_SCOPE, {                         // 2) then wrap every selector
            blacklist: [
              /@puckeditor[\\/]/,                             //    never wrap Puck's own CSS (§13.3)
              /puck\.css$/,
              /\.global\.css$/,                               //    escape hatch for intentionally global files
            ],
          }),
        ],
      },
    },
    build: {
      lib: { entry: opts.entry, formats: ["es"], cssFileName: "styles" }, // → dist/styles.css
      cssCodeSplit: false,
      sourcemap: true,
      rolldownOptions: {
        external: [/^react($|\/)/, /^react-dom($|\/)/, /^@puckeditor\//, /^@pagekitjs\//, ...(opts.external ?? [])],
        output: { preserveModules: true, preserveModulesRoot: "src" },
      },
    },
  });
}
```

Notes:
- **`@tailwindcss/postcss`, not `@tailwindcss/vite`.** Inside the PostCSS chain the order "Tailwind, then prefixwrap" is explicit and guaranteed. The Vite plugin runs as a separate transform, so ordering against PostCSS plugins is harder to reason about.
- **`blacklist` entries match against the CSS file path** (as with `nprogress.css` in Steve's example). Ours exclude Puck. We don't `@import` Puck CSS into our bundles anyway (Puck loads its own stylesheet, or the host imports `@puckeditor/core/puck.css`), so this is a safety net.
- `ignoredSelectors` is available for one-off global selectors. We aim to need none.

CSS entry per package. This is source, so it has no `.pagekit__root` in it:

```css
/* packages/editor/src/styles.css */
@layer theme, base, components, utilities;
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/preflight.css" layer(base);     /* scoped by prefixwrap; see §13.6 */
@import "tailwindcss/utilities.css" layer(utilities);

@source not "../node_modules";
@source "./";                                        /* scan only this package's sources */
@source "../../fields/src";                          /* built-in field UIs rendered in the editor */

@import "@pagekitjs/tokens";                           /* private workspace pkg tooling/tokens (tokens.css): defaults + @theme inline map, inlined at build */
@import "./puck-bridge.css";                         /* maps --puck-* to --pagekit-* (§13.3) */
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
```

- Importing `theme.css`, `preflight.css` and `utilities.css` separately (instead of `@import "tailwindcss"`) is the documented way to control Preflight, and lets us offer a no-Preflight build later.
- `@source` restricts scanning so host code can never inflate our CSS.

### 13.3 Puck's own CSS: not wrapped, and how the two coexist

Puck's stylesheet must **not** be prefixed:
- its tokens live on `:root` inside `@layer puck-tokens` (0.22+);
- component styles are hashed CSS-module classes;
- the iframe uses selectors such as `#frame-root` and `body:has(…)`;
- some Puck UI (drag overlays, popovers) renders outside any wrapper.

Wrapping it would break the iframe and those overlays, which is why it is blacklisted. Interplay:

- **Cascade layers:** Puck's component rules are **unlayered**, and ours are in layers, so **unlayered beats layered regardless of specificity**. Inside the editor, Puck's rules win wherever both style the same element, and our scoped Preflight only affects what Puck leaves unstyled. That is the order we want: Preflight never breaks Puck. A visual smoke test in Phase 0 confirms this (inputs, buttons and headings inside Puck panels).
- **Theming Puck:** our `puck-bridge.css` sets Puck variables on the wrapper:
  ```css
  :root { --puck-color-azure-04: var(--pagekit-color-primary); --puck-font-family: var(--pagekit-font-sans); }
  ```
  prefixwrap turns that into `.pagekit__root { … }`. Puck's components inherit the nearer value, so the host page's own Puck instances (if any) are unaffected.
- **Composition-mode chrome** (your `EditorShell`, `BlocksPanel`, `InspectorPanel`, `EditorHeader`) is **ours** and is styled with scoped Tailwind. `Puck.Preview`, `Puck.Fields` and `Puck.Outline` keep Puck's styling.
- **Host-side prefixwrap:** if the host app runs its own prefixwrap (like Steve's `.__installer` example), it must add `/@pagekit[\\/]/` and `/@puckeditor[\\/]/` to its `blacklist` (Appendix D.5).

### 13.4 Iframe preview and public pages

The Puck canvas is an **iframe with its own document**. The editor's `.pagekit__root` doesn't exist in it, so scoped block CSS would match nothing. Two fixes, both shipped:

1. **The page root renders the wrapper.** The `pageRoot` preset and `<PageRender>` output `<div class="pagekit__root" data-pk-root data-theme="light">…</div>`. The same markup exists in the iframe, the editor preview and on public pages, so styles match everywhere (WYSIWYG).
2. **Stylesheets reach the iframe** via Puck's default `iframe.syncHostStyles: true`, which mirrors host `<style>` and `<link>` into the frame, including `@pagekitjs/blocks/styles.css` and the host's own Tailwind output for custom blocks. Editor-chrome CSS is copied too. It is harmless, because chrome selectors don't match content, but wasteful.
   - **Opt-in optimisation:** `createPagekit({ iframe: { syncHostStyles: false, styles: ["/pagekit-blocks.css", "/app.css"] } })` uses the `iframe` override to inject only listed stylesheets. The trade-off is that the host must list its own CSS for custom blocks.

Root tags inside the frame:
- Preflight's `html`/`body` rules were rewritten to `.pagekit__root`, so the frame's real `<body>` isn't reset by us. Font, line-height and colour are applied to the page root instead.
- Puck's own iframe rules (unwrapped) continue to manage `body`/`#frame-root`.

### 13.5 Portals, modals, popovers

**Anything portalled to `document.body` escapes `.pagekit__root` and renders unstyled.** Rules:
- `<PagekitPortalProvider>` (rendered by `<PageEditor>`) appends **`<div class="pagekit__root pagekit__portal-root" data-theme=…>`** to `document.body`. It mirrors the editor's `data-theme` and token overrides and sits at a high z-index.
- `usePortalContainer()` returns it. All our dialogs, popovers, menus, toasts and comboboxes pass it explicitly, e.g. Radix `<Dialog.Portal container={portal}>`, floating-ui `<FloatingPortal root={portal}>`, or `createPortal(node, portal)`.
- Custom field authors get the same hook (`ctx.portalContainer` in `defineField`). The docs carry a "never portal to body" rule.
- A lint rule (`no-restricted-syntax` on `createPortal(*, document.body)`) runs in our packages.
- Native `<dialog>` in the top layer works if the element is inside a wrapper: `.pagekit__root ::backdrop` matches.
- Puck's own portals keep Puck's unwrapped styles. No action is needed.
- Because the portal root is itself a `.pagekit__root`, scoped Preflight's root rules (font, line-height, colour) and the token defaults apply there too.

### 13.6 Preflight / base layer and leakage in both directions

- **Our CSS never reaches the host.** Every rule needs a `.pagekit__root` ancestor or self. Preflight is scoped: it resets only our subtree.
- **Host CSS reaching us** is the remaining risk, because prefixwrap only protects in one direction:
  - **Host layered CSS** (Tailwind v4 hosts and most modern setups) loses to ours by specificity (0,2,0) inside the root. Note that **layer names are global**: our `theme/base/components/utilities` layers *merge* with a Tailwind-v4 host's layers of the same names. Ordering stays consistent, and our selectors still win on specificity. Spike: namespaced layers (`pagekit.base` …) vs merged layers (Phase 0).
  - **Host unlayered CSS** (Tailwind v3, Bootstrap, legacy globals like `button { … }` or `.container { … }`) **beats any layered rule**. Mitigations, in order:
    1. Document it.
    2. Use more specific component classes for critical chrome.
    3. Optionally add an **`important` build** (`@import "tailwindcss/utilities.css" layer(utilities) important;`). Layered `!important` beats unlayered normal declarations. It ships as `styles.important.css` if needed (Phase 7 decision).
    4. Optionally use Tailwind `prefix(pk)` to avoid class-name collisions with unlayered host classes like `.container`. It is off by default: prefixwrap already gives isolation, and unprefixed classes read better in user docs.
- **`@property` and `@keyframes` stay global.** Tailwind's `@property --tw-*` registrations match a Tailwind-v4 host's (benign duplicates). Our own keyframes are named `pk-*`.
- **No-Preflight variant:** hosts wanting inherited typography inside pages can use `@pagekitjs/blocks/styles.no-preflight.css` (built from the same entry without `preflight.css`).

### 13.7 Tokens and dark mode

```css
/* tooling/tokens/tokens.css (imported into each package's entry; published as @pagekitjs/blocks/theme.css minus defaults) */
:root {                                   /* → .pagekit__root after prefixwrap */
  --pagekit-color-bg: oklch(1 0 0);
  --pagekit-color-fg: oklch(0.21 0.02 265);
  --pagekit-color-primary: oklch(0.55 0.2 265);
  --pagekit-radius-lg: 0.75rem;
  --pagekit-font-sans: ui-sans-serif, system-ui, sans-serif;
}
:root[data-theme=dark] { --pagekit-color-bg: oklch(0.18 0.02 265); --pagekit-color-fg: oklch(0.96 0 0); }

@theme inline {                           /* utilities reference the variable, not a copied value */
  --color-pk-bg: var(--pagekit-color-bg);
  --color-pk-fg: var(--pagekit-color-fg);
  --color-pk-primary: var(--pagekit-color-primary);
  --radius-pk-lg: var(--pagekit-radius-lg);
  --font-pk-sans: var(--pagekit-font-sans);
}
```

- `@theme inline` makes `bg-pk-primary` compile to `background-color: var(--pagekit-color-primary)`. Overriding a token at runtime (root field, `style` on the wrapper, host CSS on `.pagekit__root`) restyles everything without a rebuild.
- The `pk-` namespace avoids clashing with host utility names like `bg-primary`.
- Dark mode uses `data-theme` on the wrapper with the `@custom-variant dark` from §13.2, not `prefers-color-scheme`. That lets the editor preview both themes.

### 13.8 Styling user (folder-discovered) blocks

- User blocks are compiled by the **host's** Tailwind (any version) or any CSS approach. They render inside `.pagekit__root`, so pagekit tokens are available as variables.
- Tailwind-v4 hosts add `@import "@pagekitjs/blocks/theme.css";` to get the `pk-*` utilities. That file holds only the `@theme inline` map; values come from our scoped CSS.
- The host's Tailwind must scan the blocks folder (automatic detection usually covers it; otherwise add `@source "./src/pagekit"`).
- Hosts that want their block CSS scoped too can run their own prefixwrap with `.pagekit__root` (Appendix D.5).
- `pagekit init` scaffolds an example block using `bg-pk-primary text-pk-fg`.

### 13.9 Enforcement

`tooling/scripts/check-css-scope.ts` runs in CI after build (`bun run check:css-scope`). It parses every `dist/**/*.css` with PostCSS and fails if:
- any rule's selector doesn't start with `.pagekit__root`, ignoring rules inside `@keyframes`, `@property` and `@font-face`; or
- any selector contains `.pagekit__root .pagekit__root` (double prefix); or
- any Puck selector (`._Puck`, `#frame-root`) appears wrapped.

Playwright then checks computed styles for portal content and iframe content (§16).

---

## 14. Editor package (`@pagekitjs/editor`)

```tsx
"use client";
import { PageEditor } from "@pagekitjs/editor";
import { fetchTransport } from "@pagekitjs/persistence";
import "@pagekitjs/editor/styles.css";   // scoped chrome CSS (.pagekit__root …)
import "@pagekitjs/blocks/styles.css";   // scoped block CSS (also synced into the iframe)
import { kit } from "./pagekit.config";

export function Edit({ id, role, onExit }: { id: string; role: string; onExit: () => void }) {
  return (
    <PageEditor
      kit={kit}
      pageId={id}
      transport={fetchTransport({ baseUrl: "/api/pages" })}  // or the host's own Transport implementation
      theme="light"                                          // sets data-theme on .pagekit__root + portal root
      viewports={[
        { width: 390, icon: "Smartphone", label: "Mobile" },
        { width: 834, icon: "Tablet", label: "Tablet" },
        { width: "100%", icon: "Monitor", label: "Desktop" },
      ]}
      permissions={{ delete: role !== "viewer", publish: role === "editor" }}
      slots={{ headerStart: <PageSwitcher />, headerEnd: <ShareButton /> }}
      onExit={onExit}                    // host decides navigation (router.push, window.location, …)
      dictionary={es}                    // Puck 0.23 Dictionary + pagekit strings
      autosave={{ debounceMs: 1200 }}
    />
  );
}
```

**DOM structure**

```
<div class="pagekit__root pagekit__editor" data-theme="light">  ← scoped chrome CSS applies
  <Puck …><EditorLayout/></Puck>                                ← Puck's own (unwrapped) CSS
</div>
<div class="pagekit__root pagekit__portal-root" data-theme="light"/>  ← appended to <body>; dialogs/popovers
<iframe> … <div class="pagekit__root" data-pk-root>page</div> … </iframe>  ← root render wrapper
```

**Internals (ported from your files):**
- `PageEditor` renders the wrapper, then `<PagekitPortalProvider>`, then `<Puck config={kit.editorConfig} data={…} plugins={kit.plugins} overrides={…} ui={initialUi} iframe dnd={{ behavior: "auto" }} onChange={controller.onChange} metadata={…}>` with `<EditorLayout/>` as children (composition mode).
- `EditorLayout` is your `EditorShell`. It already uses Tailwind utilities, which now go through our scoped build (classes swap to `pk-*` tokens: `bg-pk-bg`, `border-pk-border`). It has slot props and no Astryx dependency in the default skin. `@pagekitjs/editor-astryx` provides `AstryxEditorLayout`, your current file with its imports parameterised. Its Tailwind classes are compiled and scoped by the same Vite preset; Astryx's own CSS must either be scoped too or blacklisted and documented (Phase 3 check).
- `BlocksPanel` comes from your file. It uses `kit.meta(name)` for label, icon, keywords and thumbnail, honours `categories.other` and `defaultExpanded`, and adds keyboard navigation.
- `CanvasStage`/`CanvasToolbar` come from your files. The viewport list is a prop, and the initial UI sets `controlsVisible: false` (no effect loop).
- `InspectorPanel` comes from your file. The Page tab renders `kit.pageMeta` through Puck `AutoField`, bound to the controller's `meta` state, and saves with drafts. The derived-state tab switching and "keep both mounted" behaviour are kept.
- `EditorHeader` comes from your file. The save status comes from the controller, the preview toggle stays, and Publish uses `useGetPuck`. **`next/navigation` is removed** in favour of `onExit`/`onNavigate` callbacks.
- Every popover or dialog in these files gets `container={usePortalContainer()}` (§13.5).
- **Typed hooks:** `export const usePagekit = createUsePuck<KitConfig>()`. Users can write their own panels and add them as Puck plugins (Plugin Rail) or to the left panel through `slots.leftTabs`. User panels are styled by the host's CSS and render inside `.pagekit__root`, so tokens are available.
- **Escape hatch:** `<PageEditor layout="puck">` uses Puck's default UI (`Puck.Layout`) with the same kit, still inside the wrapper.

---

## 15. AI features (optional, later phase)

- Puck AI (`@puckeditor/plugin-ai`, `createAiPlugin`) adds a chat to the Plugin Rail, with "assembly" mode (builds pages from your components) and "design" mode (creates components on the fly).
- It needs a **Puck Cloud API key** and a backend proxy through `@puckeditor/cloud-client` `puckHandler(request, { ai: { context } })`, which is a Web-standard `(Request) → Response` handler. **Mounting it is the host's job.** Pagekit ships no server code (recipe in Appendix D.6).
- **`@pagekitjs/ai` (client side only):**
  - Manifest `ai` keys pass through to the `ComponentConfig.ai` and `field.ai` augmentations that plugin-ai declares.
  - A custom field's `value` schema becomes `ai.schema` (JSON Schema through `z.toJSONSchema` / Standard-Schema converters), so custom field types are AI-fillable.
  - Manifest `description` becomes the default `ai.instructions`.
  - `aiPlugin({ host: "/api/puck" })` wraps `createAiPlugin`, and its chat UI renders inside the editor wrapper.
- **Risks:** a paid service; the plugin is at 0.8 with a 1.0 canary (API churn); and data governance, since page content goes to Puck Cloud. Keep it strictly opt-in.

---

## 16. Testing strategy

Tests run under Bun as the package manager and script runner: `bun run test` runs `turbo run test`, which runs `vitest run` per package. **Vitest is the test framework** throughout (jsdom/browser mode and RTL compatibility). `bun test` is not used, so there is one runner and one config style. Playwright is invoked with `bunx playwright test`.

| Level | Tooling | What |
|---|---|---|
| Unit | Vitest | Manifest schema (valid and invalid fixtures, error messages with file:line), compiler snapshots (YAML → Config), option shorthand, `visibleWhen`, presets, field registry, controller state machine (fake timers). |
| Types | `expectTypeOf` (Vitest) | `defineComponent` infers render props; generated `PagekitProps` match manifests; `Data` typed through module augmentation. |
| Codegen | Vitest + tmp dirs | Folder scan, collisions, missing default export, watch mode, deterministic output; the programmatic API (`generate`/`watch`). |
| Render | RTL + `react-dom/server` | Every default block renders with default props; `<PageRender>` under the `react-server` condition, asserting editor-only modules **aren't** in the import graph (metafile check). Output contains the `.pagekit__root` wrapper. |
| Migrations | Vitest + `fixtures/` | Legacy payloads → current. Idempotency. Unknown component handling. |
| Persistence contracts | `runStorageContract` / `runTransportContract` (exported from `@pagekitjs/persistence/testing`) | Run against the reference adapters in our CI. **Integrators run the same suites against their own implementations.** |
| HTTP helper | Vitest with `Request` objects | `createRequestHandler` routes, `authorize`, ETag/If-Match, validation errors; `fetchTransport` against the handler (round trip, no framework). |
| **CSS scope** | `check-css-scope.ts` (PostCSS AST) + Vitest | Every dist selector starts with `.pagekit__root` (except `@keyframes`/`@property`/`@font-face`); no double prefix; Puck selectors not wrapped; Preflight root rules mapped to the wrapper. Snapshot of selector counts to catch bloat. |
| **CSS behaviour (E2E)** | Playwright | A host page with aggressive global CSS (`button{background:red}` unlayered, a Tailwind-v4 host, a Tailwind-v3 host, Bootstrap) proves: (1) host elements are unchanged after loading pagekit CSS; (2) editor chrome computed styles are correct; (3) **portal content** (dialog, popover, combobox) is styled; (4) **iframe blocks** are styled (`frameLocator`, computed styles); (5) dark theme switches via `data-theme`. |
| E2E flows | Playwright | Example apps (`example-vite-hono`, `example-next`, both non-published): drag `Heading` into the canvas, edit inline, autosave hits the API, publish, view the public page, switch viewport, custom `color` field, a new folder component appears after codegen watch. |
| Visual | Storybook + Playwright screenshots | Blocks × themes × viewports (stories wrap content in `.pagekit__root`). |
| Compatibility | CI matrix | React 18/19 · Puck `^0.23` latest and `canary` (allowed to fail) · Node 20/22/24 **runtime for consumers** · host CSS {none, Tailwind v3, Tailwind v4}. |
| Package | `publint`, `@arethetypeswrong/cli`, `size-limit` | Run against the **packed tarball** (`bun pm pack`), so `workspace:`/`catalog:` rewriting is verified as well. |

---

## 17. Build and publishing (Bun + Turborepo + Vite/tsdown + Changesets)

### 17.1 Build tools per package

| Package | Builder | Why |
|---|---|---|
| `editor`, `blocks`, `fields`, `editor-astryx` (UI, CSS) | **Vite 8 library mode** (shared `pagekitLibrary()` preset, §13.2) | The Tailwind + prefixwrap PostCSS chain runs in the Vite build, as Steve specified. `preserveModules` keeps per-file `"use client"`. Types via `tsc -b --emitDeclarationOnly` (or `vite-plugin-dts`). |
| `core`, `persistence`, `render`, `cli`, `ai` (headless, no CSS) | **tsdown** | Rolldown-based, fast, built-in dts, `unbundle: true`. No PostCSS needed. |
| Any | ~~`bun build`~~ | Not used for libraries: no d.ts, and weaker library output controls. Bun is the package manager and script runner here, not the library bundler. |

```ts
// packages/core/tsdown.config.ts
import { defineConfig } from "tsdown";
export default defineConfig({
  entry: ["src/index.ts", "src/manifest.ts"],
  format: ["esm", "cjs"], dts: true, sourcemap: true, platform: "neutral", unbundle: true,
  external: ["react", "react-dom", "@puckeditor/core", /^@pagekitjs\//],
});
```

```ts
// packages/blocks/vite.config.ts
import { pagekitLibrary } from "@pagekitjs/vite-config";  // tooling/vite-config (private workspace pkg)
export default pagekitLibrary({ entry: { index: "src/index.ts", render: "src/render.ts" } });
// → dist/*.js (ESM, preserved modules), dist/styles.css (scoped), + styles.no-preflight.css (2nd CSS entry)
```

**Directive check:** Phase 0 verifies that `"use client"` survives Vite 8/Rolldown with `preserveModules`. Fallback: a 20-line post-build script that re-prepends the directive to files whose source starts with it.

### 17.2 `package.json` exports (UI package excerpt)

```jsonc
{
  "name": "@pagekitjs/blocks",
  "type": "module",
  "sideEffects": ["**/*.css"],
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
    "./render": { "react-server": "./dist/render.js", "types": "./dist/render.d.ts", "import": "./dist/render.js" },
    "./styles.css": "./dist/styles.css",
    "./styles.no-preflight.css": "./dist/styles.no-preflight.css",
    "./theme.css": "./src/theme.css",          // raw @theme inline map for host Tailwind v4 (unprocessed by design)
    "./package.json": "./package.json"
  },
  "peerDependencies": { "@puckeditor/core": "catalog:", "react": "^18.2.0 || ^19.0.0" },
  "dependencies": { "@pagekitjs/core": "workspace:^", "tailwind-merge": "catalog:" },
  "devDependencies": { "tailwindcss": "catalog:", "@tailwindcss/postcss": "catalog:", "postcss-prefixwrap": "catalog:", "vite": "catalog:" },
  "files": ["dist", "src/theme.css"]
}
```

- **Tailwind is a devDependency only.** Consumers get compiled CSS.
- UI packages ship ESM only (React context identity, no dual-package hazard). Headless packages ship ESM + CJS.
- At pack time `workspace:^` and `catalog:` are rewritten to concrete ranges (verified with Bun 1.4.2, §17.3).

### 17.3 Publishing: what works with Bun (verified)

| Option | Result |
|---|---|
| `changeset publish` | ❌ Changesets 3.0.x detects npm/pnpm/yarn only. With Bun it shells out to `npm publish` in each package dir, which **doesn't** rewrite `workspace:`/`catalog:` (open issue changesets#1468). |
| `bun publish` | ⚠️ Rewrites `workspace:`/`catalog:` correctly, but has **no OIDC trusted publishing and no `--provenance`** (oven-sh/bun #15601, #22423). It needs a long-lived `NPM_TOKEN`. Acceptable fallback. |
| **`bun pm pack` → `npm publish <tarball>`** | ✅ **Chosen.** Bun produces a correct tarball (versions rewritten from `bun.lock`). npm ≥ 11.5 publishes it with **trusted publishing (OIDC)**, which generates provenance automatically. |

**Caveat found while testing:** `bun pm pack` reads versions from **`bun.lock`**. After `changeset version` bumps package.json files, run **`bun install`** first, or sibling ranges are packed with the *old* versions. That is why `version-packages` runs `changeset version && bun install`.

```ts
// tooling/scripts/release.ts  – run by changesets/action as the "publish" command
import { $ } from "bun";
import { Glob } from "bun";

for await (const manifest of new Glob("packages/*/package.json").scan()) {
  const pkg = await Bun.file(manifest).json();
  if (pkg.private) continue;
  const dir = manifest.replace(/\/package\.json$/, "");
  const exists = await $`npm view ${pkg.name}@${pkg.version} version`.nothrow().quiet();
  if (exists.exitCode === 0) continue;                          // already published
  await $`bun pm pack --destination ../../.release`.cwd(dir);
  const tgz = `.release/${pkg.name.replace("@", "").replace("/", "-")}-${pkg.version}.tgz`;
  const tag = pkg.version.includes("-") ? "next" : "latest";
  await $`npm publish ${tgz} --access public --tag ${tag}`;     // OIDC → provenance
}
```

`changeset tag` then creates git tags. Root script: `"release": "turbo run build --filter=./packages/* && bun tooling/scripts/release.ts && changeset tag"`.

### 17.4 CI (GitHub Actions)

```yaml
# .github/workflows/ci.yml
name: CI
on: { pull_request: {}, push: { branches: [main] } }
jobs:
  check:
    runs-on: ubuntu-latest
    env: { TURBO_TOKEN: "${{ secrets.TURBO_TOKEN }}", TURBO_TEAM: "${{ vars.TURBO_TEAM }}" }  # optional remote cache
    steps:
      - uses: actions/checkout@v5
      - uses: oven-sh/setup-bun@v2
        with: { bun-version-file: "package.json" }       # reads "packageManager": "bun@1.4.2"
      - run: bun install --frozen-lockfile
      - run: bun run lint && bun run typecheck
      - run: bun run build
      - run: bun run check:css-scope
      - run: bun run test
      - run: bunx playwright install --with-deps chromium && bun run test:e2e
```

```yaml
# .github/workflows/release.yml
name: Release
on: { push: { branches: [main] } }
permissions: { contents: write, pull-requests: write, id-token: write }   # id-token → npm OIDC
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: oven-sh/setup-bun@v2
        with: { bun-version-file: "package.json" }
      - uses: actions/setup-node@v5
        with: { node-version: 24, registry-url: "https://registry.npmjs.org" }  # npm ≥ 11.5 for trusted publishing
      - run: bun install --frozen-lockfile
      - uses: changesets/action@v1
        with:
          version: bun run version-packages      # changeset version && bun install (lock refresh!)
          publish: bun run release               # build → bun pm pack → npm publish <tgz> → changeset tag
          commit: "chore: version packages"
        env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }
```

**Notes:**
- Configure a **trusted publisher** on npmjs.com for each package (repo + `release.yml`). A brand-new package needs a one-off first publish (granular token, or `bun publish` locally) before trusted publishing can be configured. Check whether the npm package settings allow direct `npm publish` from the trusted publisher (newer npm defaults may prefer staged publishing).
- `bun install --frozen-lockfile` in CI fails on lock drift. The version PR therefore commits the refreshed `bun.lock`.
- Turborepo 2.11 parses `bun.lock` (text lockfile v2) for task hashing and `turbo prune` (verified locally with `turbo ls`). Commit `bun.lock`, never the legacy `bun.lockb`.
- Changesets config: linked versions for `core`, `editor`, `render`, `blocks`, `fields`, `persistence`; independent versions for `cli`, `ai`, `editor-astryx`. `ignore` the `apps/*` and `tooling/*` workspaces.
- Prereleases use `changeset pre enter next`. `canary` snapshots (`changeset version --snapshot canary`) are tested against Puck canary.
- **License:** MIT (compatible with Puck's MIT core). Don't bundle Puck; it is a peer.

---

## 18. Documentation plan

- **Site:** Starlight or Fumadocs in `apps/docs` (a private workspace, built by Turbo).
- **Pages:**
  - Quickstart: Vite SPA with `localStorageTransport` (zero backend, ~5 minutes); then "connect your backend" (implement `Transport`, or use `fetchTransport` + `createRequestHandler`)
  - Concepts (registry, manifest, kit, envelope, contracts)
  - Writing components (code-first vs folder plus YAML)
  - Manifest reference (generated from the zod schema, with JSON Schema link)
  - Custom fields (including `ctx.portalContainer`)
  - **Styling:** Tailwind tokens, `pk-*` utilities, using `@pagekitjs/blocks/theme.css` in your Tailwind, dark mode, the `.pagekit__root` scope, portals, host CSS conflicts and the `important` build, using pagekit inside a host that runs its own prefixwrap
  - Editor customisation (slots, skins, plugins, `usePagekit`)
  - Persistence (contracts, reference protocol, contract test suites)
  - Rendering and RSC (framework-neutral)
  - Migrations
  - AI (optional)
  - Upgrading Puck
  - API reference (TypeDoc)
  - **Integration recipes** (clearly labelled as host code, not package code): Hono, Next App Router, Express, Vite codegen wiring, Next codegen wiring (Appendix D content; Phase 4 recipes live in `docs/recipes/`)
- Storybook catalogue for the default blocks.
- `bun create pagekit` / `npm create pagekit@latest`: a template that scaffolds `src/pagekit/` (a sample folder component and field), `pagekit.config.ts`, a `localStorageTransport` editor page and the codegen script.
- `pagekit new block <name>` and `pagekit new field <type>` generators.
- A "Porting from raw Puck" guide (your migration path from the previous project, including moving the Hono endpoints behind `Storage`).

---

## 19. Phased milestones

Estimates assume one senior developer, **about 14–16 weeks**. Phases 3–6 can run in parallel with a second developer (about 9–11 weeks). Dropping the Hono/Next adapters and discovery plugins saves about a week; the CSS scoping work and its tests add about a week back.

### Phase 0: Spikes and decisions (1 week) ✅ done, see [docs/spikes/phase-0.md](spikes/phase-0.md)
- **Deliverables:** a spike repo (Bun workspace) verifying:
  - (a) **CSS scoping:** Vite library build with `@tailwindcss/postcss` → `PrefixWrap(".pagekit__root")`, an editor inside a host page with aggressive global CSS, Puck CSS unwrapped, a scoped Radix dialog in the portal root, blocks styled inside the iframe via the root wrapper + `syncHostStyles`. Layer merge vs namespaced layers decision. Whether the `important` build is needed.
  - (b) **Publish dry-run:** `changeset version && bun install`, `bun pm pack`, inspect the tarball (`workspace:`/`catalog:` rewritten), `npm publish --dry-run`, plus `turbo prune` with `bun.lock`.
  - (c) **Native custom field types** through `overrides.fieldTypes` in a plugin, including inside `array`/`object`.
  - (d) `"use client"` preservation in Vite 8 (Rolldown, `preserveModules`) and tsdown, and the `<Render>` RSC import graph.
  - (e) Your six shell files compiled standalone, with app imports stubbed.
- **Decision record:** name/scope, wrapper name (`.pagekit__root`), Tailwind `prefix()` yes/no, Astryx skin scope, page-meta location.
- **Exit criteria:** all spikes are green, or fallbacks are chosen.

### Phase 1: Monorepo and core foundations (2 weeks)
- **Deliverables:**
  - **Bun workspaces + Turborepo** monorepo: root catalogs, `workspace:^` links, `tooling/{tsconfig,vite-config,scripts}`, Vitest, Changesets (`version-packages`, `release.ts`), CI (setup-bun, `--frozen-lockfile`, Turbo cache), publint/attw on packed tarballs.
  - `@pagekitjs/core`: types, `defineComponent`/`defineField`/`definePlugin`/`createPagekit`, explicit registry (Option A), manifest zod schema, JSON Schema emit, compiler, field registry (native and fallback modes), editor and render config split.
  - `@pagekitjs/render`: `PageRender`, `resolvePage` (without migrations yet).
- **Exit criteria:** a YAML component compiles to a Config that `<Puck>` and `<Render>` both accept; `bun run build && bun run test` passes in CI; a canary tarball installs into a fresh npm project and into a fresh Bun project.
- **Status: done (PR #2).** Notes that affect later phases:
  - Presets are `PagekitRegistry` objects (`{ components, fields, fieldPresets }`), not arrays. Precedence: presets in order, then `registry`, then inline `components`/`fields`.
  - The field-types plugin is added by `<PageEditor>`, not returned in `kit.plugins` (needs editor-only context; core stays RSC-safe). Raw `<Puck>` users add `createFieldTypesPlugin(kit.fields)`.
  - Field schemas are Standard Schema, validated synchronously.
  - `resolveData` must be idempotent (Puck may run it twice for slot children).
  - `serverTransform` is applied to top-level props only (nested array/object values: Phase 6 with migrations).
  - UI packages: CSS is a hidden Vite entry (no `import "./styles.css"` in JS); types are emitted by tsdown so they pass attw `node16`/`esm-only`.
  - `check:pack` runs publint (strict) and attw on every tarball, then installs all tarballs into fresh npm and Bun projects and runs `tooling/scripts/canary/smoke.mjs` (CJS + ESM entries, manifest compile, memoryStorage → resolvePage → PageRender).

### Phase 2: Blocks, fields and the Tailwind scoping pipeline (2–2.5 weeks)
- **Deliverables:**
  - `pagekitLibrary()` Vite preset (Tailwind → prefixwrap) and the `check-css-scope` CI step.
  - Token layer (`--pagekit-*`, `@theme inline`, dark variant).
  - `@pagekitjs/blocks` (Layout, Typography, Actions, Media, root preset with the `.pagekit__root` wrapper, presets), with `styles.css`, `styles.no-preflight.css` and `theme.css`.
  - `@pagekitjs/fields` (color, image, link, icon, spacing) with portal-aware popovers.
  - Storybook catalogue.
- **Exit criteria:** every block renders on the server and in the editor at three viewports; the CSS scope check passes; a host page with global CSS is unaffected; visual baselines are captured.
- **Status: done (PR #3).** Notes that affect later phases:
  - Blocks: Section, Box, Flex, Grid, Multicolumn, Spacer, Divider, Heading, Text, Paragraph (`.pk-prose`), Quote, List, Button, ButtonGroup, Image, Video (lazy island), Gallery, Icon (lazy lucide island). Embed is opt-in through `createEmbedBlock({ sanitize })`: the host supplies the sanitizer, and no DOMPurify is bundled. The optional `marketingBlocks` preset moves to Phase 6b with the extended library.
  - Fields: color (swatch + mono hex + picker popover), image (URL/alt/W×H; upload via `Transport.uploadAsset`: done in Phase 3), link (safe-scheme validation, new-tab toggle, optional `pages` suggestions; the Transport-backed page picker: done in Phase 3), icon (searchable lucide popover), spacing (DESIGN.md box model over `--pagekit-space-*`). These are the first UI-first fields and are restyled/extended in Phase 3b.
  - Site tokens grew to colours (bg/fg/muted/surface/border/primary/secondary/accent), fonts (sans/serif/mono/heading), radius, shadow, containers and the spacing scale. This is the token set the Phase 6c theme builder edits.
  - **The scope element can't be styled by utilities** (prefixwrap emits descendant selectors), so `PagekitRoot` renders an inner `[data-pk-page]` surface.
  - Scoped base rule `h1…p,li { color: inherit }` beats a Tailwind-v4 host's layered `@layer base` element colours.
  - `styles.no-preflight.css` is built by the same pipeline (`pagekitLibrary({ extraCss })`). `theme.css` is the raw `@theme inline` map, copied unprocessed and checked by `check-css-scope` to contain only `@theme`.
  - Visual baselines are generated on CI (ubuntu + bundled Chromium) and committed from the `visual-baselines` artifact. The catalogue uses Inter (`@fontsource/inter`) and data-URL images for determinism.
  - `createPagekit({ unknownFieldTypes: "ignore" })` for render-only kits that don't import field UIs.

### Phase 3: Editor package, ported shell (2 weeks) — **done (PR #4)**
- **Deliverables:**
  - `@pagekitjs/editor`: `PageEditor` (wrapper + `PagekitPortalProvider`), an `EditorLayout` from your five shell files with Tailwind classes moved to `pk-*` tokens and all overlays portalled to the scoped container.
  - Manifest-driven icons and labels; schema-driven Page tab.
  - Persistence controller (autosave state machine, conflicts, publish) against the `Transport` contract, using `memoryTransport` and `localStorageTransport`.
  - Puck token bridge; Dictionary support.
  - `@pagekitjs/editor-astryx` (optional; can slip to Phase 8).
- **Exit criteria:** the playground edits and autosaves to localStorage; Playwright smoke tests including portal and iframe styling pass; there are no `@/` or `next/*` imports in any package.
- **Also delivered (moved in from Phase 2):** image upload through `Transport.uploadAsset` (`AssetStore`, `inlineAssetStore`, `POST /assets` in the reference protocol) and the Transport-backed link page picker (`Transport.listPages`), exposed to field UIs as `ctx.transport`.
- **Deferred:** `@pagekitjs/editor-astryx` → Phase 8 (as allowed). Overlay drawer for the left panel below 840px (it folds to the rail only) → Phase 3b. Puck `overrides` restyling of drawer item / action bar / outline beyond the token bridge → Phase 3b.
- **Phase 3 notes (for later phases):**
  - `PageEditor` = `.pagekit__root.pagekit__editor` > `PagekitPortalProvider` > `<Puck>` (composition mode, `iframe`, `dnd: auto`, initial `ui` with `controlsVisible:false`) > `EditorLayout`. `layout="puck"` keeps Puck's default UI in the same wrapper.
  - The persistence controller is framework-agnostic (`createPersistenceController`): debounced, strictly serialised saves, JSON-snapshot dedupe (Puck's mount `onChange` is a no-op), revision concurrency with a `conflict` state resolved by `reload()` (remounts Puck via `dataVersion`) or `overwrite()`, `publish()` flushes first. Save status and publish status are separate.
  - `Transport.publish` over HTTP now saves the carried draft before publishing (the reference handler previously ignored `data`).
  - Puck renders each `Drawer.Item` twice (static clone + dnd-kit draggable); keyboard handling targets the draggable (`[data-puck-drawer-item][tabindex]`), capture-phase Enter inserts at the end.
  - Puck's root has inline `visibility:hidden` until its stylesheet loads: jsdom tests must reveal it (role queries skip hidden nodes) and pass `iframe={false}`.
  - Several pagekit stylesheets emit the same utilities in the same `utilities` layer; a later sheet's `.flex` beats an earlier sheet's responsive `max-[…]:hidden`. Responsive hide/show that must win uses `!` (as the legacy shell did).
  - Puck token bridge: `--puck-*` re-pointed at `--pagekit-ui-*` on the editor root (`src/puck-tokens.css`); custom properties inherit, so this beats Puck's `:root` declarations without layer games.
  - `pageRoot` fills the iframe (`min-h-screen`) only while editing (`puck.isEditing`), never on public pages.

### Phase 3b (v3): Custom editor design + UI-first field kit (3–4 weeks) — status: done (PR #5)
- **Inputs:** the design spec [`docs/design/DESIGN.md`](design/DESIGN.md) (landed in Phase 0, based on `docs/design/inspiration/REPORT.md`): light/dark palettes, Inter + JetBrains Mono type scale, 4px spacing, radius scale, a 1440px layout (48px toolbar; ~260px left panel with Insert|Layers that collapses to a 56px rail; ~296px right panel with Properties|Theme; fluid canvas) and control specs. The tokens are already encoded as `--pagekit-ui-*` in `tooling/tokens/editor-ui.css`, separate from the site theme tokens. Phase 3 builds structure with these tokens so this phase is polish, not a rewrite.
- **Deliverables:**
  - **Pixel-perfect editor chrome** (header, rails, blocks drawer, outline, inspector, canvas toolbar, empty/loading/error states, dark mode) implemented with scoped Tailwind + `--pagekit-*` editor tokens; Puck's own visible UI (`Puck.Fields`, drawer items, outline, action bar, component overlay) restyled through `overrides` (`fields`, `fieldLabel`, `drawerItem`, `componentItem`, `actionBar`, `componentOverlay`, `outline`, `header`) and the `--puck-*` bridge.
  - **`@pagekitjs/fields` UI kit replacing every Puck default field UI** via one plugin supplying `overrides.fieldTypes` for `text`, `textarea`, `number`, `select`, `radio`, `array`, `object`, `external` and `custom` (custom = our frame + label around the user `render`). Shared primitives: `FieldShell` (label, description, required, error, readOnly, reset-to-default), inputs, segmented control, combobox, popover, sortable list (array), collapsible group (object), external picker dialog. All overlays use `usePortalContainer()`.
  - Keyboard and a11y parity with Puck's defaults (focus order, labels, `aria-*`, array add/remove/reorder by keyboard), inline-edit (`contentEditable`) untouched.
  - Visual regression baselines (Playwright screenshots) against the design comps, per field × state × theme.
- **Phase 0 evidence:** `overrides.fieldTypes` replaces the whole field including the label for user types, and works nested in `array`/`object` (see spike c). Built-in types receive `children` (Puck's default UI) which we deliberately do not render.
- **Exit criteria:** no Puck default field UI visible anywhere in the editor; screenshot diffs vs. comps within tolerance; axe clean; all field types usable by keyboard.
- **Phase 3b notes (as built):**
  - `@pagekitjs/fields` exports the built-in kit (`builtinFields`: `TextField`, `TextareaField`, `NumberField`, `SelectField`, `RadioField`, `ArrayField`, `ObjectField`, `ExternalField`, `RichtextField`) plus `FieldShell`, `humanize`, `validate`/`fieldRules` (rules from `metadata.pagekit`: required, pattern, maxLength, min/max, description, unit, disabled), `Modal`, and the contexts `SubFieldProvider` (how array/object render children), `FieldPortalProvider`, `FieldErrorsProvider`, `FieldNameProvider`. The components are plain React (no Puck import), so they are usable and testable without an editor.
  - `@pagekitjs/editor`'s `createFieldTypesPlugin` maps every built-in type plus `custom` (our frame around the user's `render`; Puck honours `fieldTypes.custom` at runtime although its type omits it) and keeps the pagekit registry types, all framed by `FieldShell`. Nested fields go through Puck's public `AutoField`, which swaps in its own `id` and drops `name`, so the prop path travels via `FieldNameProvider` (humanised labels for nested fields use the key). `<PageEditor fieldUI="puck">` restores Puck's field UIs.
  - Select = button + listbox popover (type-ahead, Home/End), radio = segmented control for ≤4 short options else a radio list (roving tabindex), number = unit suffix, ↑/↓ ±step (Shift ×10), drag-to-scrub on the label, array = divider rows with grip, summary, kebab (duplicate/delete), expand-to-edit, Alt+↑/↓ and drag reorder, min/max; external = summary + Choose… modal (search, table, `mapProp`/`mapRow`/`getItemSummary`, legacy `adaptor`). Errors: invalid values show immediately, "Required" after blur; the Page tab passes its localised messages via `FieldErrorsProvider`.
  - Richtext keeps Puck's TipTap editor inside our frame (restyled via `[data-pk-richtext]`); replacing the editor engine is out of scope. Slot fields have no sidebar UI; slot chrome = restyled empty drop zones ("Drag a block here", dashed accent) and the line placeholder.
  - Chrome: `createChromePlugin` overrides `actionBar` (our toolbar; Puck renders it inside the iframe outside any pagekit element, so it brings its own `.pagekit__root` + theme), `fieldLabel` and `fields`. `src/chrome.css` restyles hashed Puck classes by prefix and is **unlayered** on purpose (Puck's CSS is unlayered and beats any `@layer` rule). Insert rows show a lifted accent card while dragging.
  - Narrow screens: below 840px the left panel opens as an overlay next to the rail (backdrop, Escape, rail toggle; hidden backdrop while dragging so drops reach the canvas). Fixed: Puck's root drops to `height:auto` below its breakpoint, collapsing the shell.
  - WCAG AA: `bun run check:contrast` checks text (4.5:1) and control-border/accent (3:1) pairs in light and dark; light tertiary, both input borders and dark danger were adjusted (DESIGN.md §2 updated).
  - Visual baselines: `apps/catalogue/fields.html` gallery × `field-states.visual.spec.ts` = 8 types × 5 states × 2 themes (80 shots), plus the playground shell (regenerated for the new tokens) and a narrow-overlay shot.
- **Deferred from 3b:** reset-to-default in `FieldShell` (Puck doesn't pass component defaults to field overrides; needs a config lookup) → Phase 6b; axe audit in CI → Phase 7 (keyboard/ARIA covered by unit + E2E tests); `@pagekitjs/editor/fonts.css` → not shipped (hosts load Inter/JetBrains Mono; stacks fall back); per-state baselines for the pagekit custom fields (color, image, link, icon, spacing) → Phase 6b with the advanced fields; `drawerItem`/`outline`/`componentOverlay` overrides beyond CSS (our Insert panel renders its own rows; outline + overlay are restyled via tokens/CSS) → Phase 8 if needed.

### Phase 4: Discovery tooling (1.5 weeks) — status: done (PR #6)
- **Deliverables:**
  - `@pagekitjs/cli`: `generate [--watch]`, `validate` (CI), `new block|field`, and the programmatic API (`@pagekitjs/cli/api`).
  - Split editor and render registries plus generated types.
  - `registryFromGlob` (host passes `import.meta.glob`) and `registryFromContext`.
  - **Recipes only** for Vite/Next wiring (Appendix D.4); no bundler plugins are published.
- **Exit criteria:** adding `src/pagekit/blocks/pricing/{index.tsx,component.yaml}` makes the block appear in the running example apps **without editing any file** (codegen watch). A bad manifest fails `pagekit validate` with a file:line message.
- **Phase 4 notes (as built):**
  - `@pagekitjs/cli`: `generate [--watch] [--check]`, `validate`, `new block <Name> [--format yaml|json|ts]`, `new field <type>`; config `pagekit.config.{ts,mts,mjs,js,json}` (`dirs`, `out`, `renderOut`, `knownFieldTypes`, `knownComponents`, `importExtension`); programmatic API `@pagekitjs/cli/api` (`generate`, `validate`, `check`, `watch`, `loadConfig`, `defineConfig`, `newBlock`, `newField`). `fast-glob` dropped (plain `readdir`).
  - Discovery: `blocks/<folder>/index.{tsx,ts,jsx,js}` + one of `component.{yaml,yml,json,ts,mts,js}` (+ `hooks.ts`), code-first folders (no manifest: default-export `defineComponent`), `fields/<type>/index.tsx` (folder name = field type). `_folders` ignored.
  - Validation with `file:line:col` (YAML/JSON via the `yaml` CST): schema, parse errors, unknown field types, `hooks#name` without a matching export (static export scan), duplicate names, missing default export, field folder/type mismatch, `slot.allow/disallow` names (warning, error once `knownComponents` is set). `component.ts` manifests are imported and validated when the runtime can load TS (Bun, Node ≥ 22.18); otherwise a warning and `createPagekit` validates at runtime.
  - Output: `pagekit.generated.ts` (editor: blocks + hooks + fields, `manifests`, `registry`, `PagekitProps` with literal unions for select/radio, `Slot`, arrays/objects, and `FieldValue<typeof F>` for discovered fields) and `pagekit.generated.render.ts` (no field UIs; use with `unknownFieldTypes: "ignore"`). Deterministic; files are rewritten only on change. `--watch` keeps the last good output while a manifest is broken.
  - Core: `PagekitRegistry.manifests` (`ManifestSource[]`, compiled by `createPagekit` after all field types are known), `CompileContext.unknownFieldTypes`, and `@pagekitjs/core/glob` (`registryFromGlob`, `registryFromContext`, `GlobRegistryError`).
  - Recipes: `docs/recipes/` (any stack, Vite, Next, Bun, glob/require.context). The Vite recipe is live in `apps/playground` (host block `feature-list` + host field `rating`); `codegen.spec.ts` adds a block folder to the running dev server and sees it in the Insert panel (exit criterion). `bun run check:codegen` (CI) validates under Node and checks freshness under Bun.
- **Deferred from 4:** `declare module "@pagekitjs/core" { interface Register }` augmentation for typed `Data` (core has no `Register` yet) → Phase 6 with versioning; Next recipe exercised end-to-end in `example-next` → Phase 5; better messages for zod union failures (currently "Invalid input" at the field path, with the right line) → Phase 7 docs/DX.

### Phase 5: Persistence contracts and reference adapters (1.5 weeks) — status: done (PR #7)
- **Deliverables:**
  - `@pagekitjs/persistence`: envelope schema, `Transport`/`Storage`, error classes, `memoryStorage`, `transportFromStorage`, `fetchTransport`, `createRequestHandler` (Web `Request`/`Response`, `authorize` required), and `runStorageContract`/`runTransportContract`.
  - The **example apps** (private) implement them: `example-vite-hono` (Hono + SQLite/Drizzle Storage) and `example-next` (route handler + RSC page).
- **Exit criteria:** E2E edit → autosave → publish → public page in both example apps; contract suites pass against the reference and example Storage implementations; the conflict test passes.
- **Phase 5 notes (as built):**
  - Contracts: `Storage` semantics are now written down on the interface (revision +1 per write, stale → `ConflictError` with no change, atomic concurrent writes, unique draft slugs, publish snapshot isolation, copies not aliases, list order `updatedAt` desc/id, search on title+slug, opaque cursor). `DraftPatch` gains `components` and `by` (→ `updatedBy`); `PageSummary` gains `publishedAt`.
  - Schemas: `PageEnvelopeSchema`, `PageMetaSchema` (slug = lowercase segments joined by `/`), `NewPageSchema`, `DraftInputSchema`, `PublishInputSchema`, `DataSchema`, `parseOrThrow`, `isPageEnvelope` (zod; persistence now depends on zod).
  - Errors carry `code` + `status`; `XError.is(e)` works across duplicate package copies (the editor uses it); new `ForbiddenError`, `ValidationError` (with `issues`), `errorFromStatus`.
  - `createRequestHandler`: body validation (400 + issues), `If-Match` must agree with the body revision, `ETag`/`Location`, 405 + `Allow`, 413 (`maxBodyBytes`, default 5 MB), 500 without leaking messages (`onError`), `authorize(req, action, id)` with actions `read|write|publish|delete|upload|view` and `{ userId }` → `updatedBy`/`published.by`, `hooks.beforeSave/beforePublish/afterPublish`, and `GET {base}/published/:slug…` (nested slugs) for public reads. `fetchTransport` takes dynamic `headers()` and `credentials`; `fetchPublished()` is the public client.
  - Reference adapters: `memoryStorage` (monotonic clock, unique slugs, safe ids next to seeds), shared helpers `listPages`, `newEnvelope`, `clock` for host adapters.
  - Contract suites (`@pagekitjs/persistence/testing`): `runStorageContract` (11 cases incl. a 5-way concurrent write race) and `runTransportContract` (5 cases). Green against `memoryStorage`, `transportFromStorage`, `fetchTransport ↔ createRequestHandler`, `localStorageTransport`, the Drizzle/libSQL Storage (example-vite-hono, also through the Hono app) and the JSON-file Storage (example-next).
  - `apps/example-vite-hono` (host code): Hono app mounting the handler at `/api`, demo bearer auth, Drizzle + libSQL Storage with conditional `UPDATE … WHERE revision = ?`, disk `AssetStore` served at `/uploads`, SSR public pages (`renderToString(<PageRender>)`), Vite SPA editor at `/edit`, Bun entry.
  - `apps/example-next` (host code): Next 16 App Router; one catch-all route handler for the protocol, `/edit` (RSC page list + client create form), `/edit/[id]` (client `PageEditor`), `(site)/[[...slug]]` RSC public pages with `generateMetadata`; JSON-file Storage per process.
  - E2E (shared flows in `tooling/e2e/persistence-flows.ts`, run by both apps): edit text + insert → autosave → public page still 404 → publish → public page server-rendered with the edit → later drafts don't leak; two-tab conflict → Reload / Overwrite bar → Reload shows the other version → saving resumes. Plus uploads (Hono) and route-handler auth/validation/nested slugs (Next).
  - Editor fix found by the E2E: editing after a publish now returns the status to "Draft saved" instead of staying on "Published".
- **Deferred from 5:** `Storage.history` / revisions list → Phase 6 (with versioning); kit-aware prop validation in the handler (`kit` option, field `value` schemas) and migrate-on-read → Phase 6; Express example (D.3) → docs only; the double `.pagekit__root` wrapper on public pages (PageRender wrapper + root preset) → Phase 7 cleanup.

### Phase 6: Versioning and migrations (1 week) — status: done (PR #8)
- **Deliverables:** envelope versioning, `migratePage`, per-component migrations, `pagekit migrate --dry-run` (runs against any `Storage`), `MissingComponent` handling, and a legacy importer with fixtures. **Moved in:** revision history, kit-aware prop validation on save, migrate-on-read in the handler, nested `serverTransform`s, the typed `Register` interface.
- **Exit criteria:** all legacy fixtures migrate idempotently and render identically to golden screenshots.
- **Phase 6 notes (as built):**
  - `@pagekitjs/core`: `migratePage` / `migratePageWithReport(page, kit, { puck })` = envelope upgrade (schemaVersion-less payloads → v1; `ENVELOPE_UPGRADES` table for future versions; unknown versions throw) → Puck `migrate` (only when needed: `zones`, legacy root shape, or explicit options; imported from the server-safe `@puckeditor/core/rsc` entry so core never loads dnd-kit) → per-component `migrations[v]` from the recorded version up to `kit.versions` (ids preserved, slots walked by a config-independent tree walker). Draft and the published snapshot migrate from their own versions (`published.components`, new optional envelope field written by `publish`). Pure; returns the same object when nothing changes (idempotency is a test). `createPagekit` rejects migration keys outside `2..version`.
  - Unknown components: `migratePage` keeps and reports them; `resolvePage` drops them by default (`missing: "drop" | "keep"`, `onMissing` logs once per type); the editor shows a `MissingComponent` placeholder (overridable via `missingComponent`) through `withMissingComponents(config, data)` (hidden category, props kept, deletable).
  - `validatePage(data, kit)`: manifest rules (required, maxLength, pattern), number min/max, select/radio options, array min/max, nested arrays/objects, custom field `value` Standard Schemas (sync or async), root fields; unknown types are issues only with `allowMissing: false`. Fallback-compiled fields keep `pagekitType` so validation finds the definition.
  - Nested `serverTransform`s: `kit.serverTransforms[Component]` keys are paths (`image`, `items[].image`, `media.poster`) and `root`; `transformAtPath` applies them.
  - Typed `Register`: `@pagekitjs/core` exports `Register`, `RegisteredProps`, `PagekitNode`, `PagekitData`, `TypedPageEnvelope`. `pagekit generate` augments it (`register: false` opts out; `register.extend: ["@pagekitjs/blocks#BasicBlocksProps"]` adds preset props; `@pagekitjs/blocks` exports `BasicBlocksProps`). A CLI test type-checks a consumer with `@ts-expect-error` cases.
  - Persistence: `Transport.saveDraft/publish` carry `components` (the editor sends `kit.versions`, so a migrated draft is never migrated twice); optional `Storage.history/getRevision` and `Transport.history/getRevision` (`RevisionInfo { revision, kind: create|draft|publish, at, by, title }`, `RevisionSnapshot` adds data/meta/components); `memoryStorage` keeps history (`historyLimit`, default 100; 0 disables). Contract suites gained "publish snapshots component versions", "history" (storage) and "history follows the editor's writes" (transport). `createRequestHandler({ kit })` migrates on read (`GET` page, published, revisions; read repair, nothing written) and validates draft/publish bodies (400 + `issues`; `rejectUnknownComponents` optional); routes `GET /pages/:id/revisions` and `/revisions/:rev`.
  - Editor: `PageEditor` migrates on load (`migrate={false}` opts out) and sends kit versions; header **Revision history** dialog (newest first, load more, Restore → migrate the snapshot, `controller.replace()`, autosave as a new revision; history is never rewritten).
  - CLI: `pagekit migrate --storage <module> --kit <module> [--dry-run|--check]` pages through any Storage, prints per-page reports, saves migrated drafts at the current revision (conflicts reported, not overwritten), leaves published snapshots to migrate-on-read. `pagekit import --legacy <dir> --importer <module>` runs `importLegacyPage` → `migratePage` → Storage (re-publishes the legacy live version, then puts the newer draft on top). Modules: default or named export, factories are called; TS modules need Bun or Node ≥ 22.18.
  - Legacy: `importLegacyPage(raw, { components, props, zonesToSlots, meta, id })` finds the data in common wrappers (`puckData`, `data`, `draft`, bare Data), moves DropZone `zones` into slot props (keyed by the legacy type, before prop rewrites), lifts legacy root props, maps `settings` (title/slug/seo*) to `meta`. `fixtures/legacy/*.json` (3 synthetic payloads modelled on the old app: wrapper + zones + renames, bare data, draft/published with a removed block) + `importer.mjs` + `expected/*.json`.
  - Exit criterion: catalogue unit tests (import+migrate == expected, idempotent, pure, SSR markup identical to expected, expected passes `validatePage`) + Playwright (`legacy.spec.ts`: browser-imported legacy vs expected render pixel- and DOM-identical, draft and published; `legacy.visual.spec.ts`: golden screenshots generated on the CI image and committed).
  - Examples: Drizzle `page_revisions` table (history + `published.components`), both handlers pass `kit: renderKit`; shared `historyFlow` E2E (two saves → restore previous → autosaved → survives reload) in both apps.
- **Deferred from 6:** real legacy payloads from the previous app (the fixtures are synthetic; drop real ones into `fixtures/legacy/` and extend `importer.mjs`); history diff view and per-revision preview → Phase 8; history persistence in example-next's JSON-file storage (in-memory only); per-node versions (`props._v`) → only if cross-page copy/paste or templates land; validating custom field values in the examples' handlers (they use the render kit, so image/link/icon values are not schema-checked server side) → hosts that need it pass the editor kit.

### Phase 6b (v3): Advanced fields and extended block library (3–4 weeks) — status: done (PR #9)
- **Advanced fields** (`@pagekitjs/fields`, built on the Phase 3b primitives, each with manifest `type`, options schema, value schema, docs and tests): `color` (tokens + custom, alpha, swatches), `spacing` (box model: margin/padding per side, linked values, token steps), `typography` (family, size, weight, line-height, letter-spacing, token presets), `media`/`image` (upload through `Transport.uploadAsset`, alt text, focal point, URL fallback), `link` (internal page via `Transport.listPages`, external URL, anchor, target/rel), `icon` (lucide picker with search), `responsive` (wrapper making any field per-breakpoint, keyed by theme breakpoints), `code` (lightweight editor, language option; lazy-loaded), `date` (date/datetime, locale-aware).
- **Extended blocks** (`@pagekitjs/blocks`): hero, cards, grid/columns, image, video (embed + file), accordion, tabs, testimonial, pricing, nav/header, footer, form (fields + submit action contract, no backend), plus section/container/spacer/divider, button group, logo cloud, stats, CTA, FAQ. All blocks token-driven (no hard-coded colors), responsive via the `responsive` field, RSC-safe render, interactive parts isolated in small `"use client"` islands.
- **Exit criteria:** every block renders server-side and in the editor at three viewports and both themes; each field has unit + interaction tests and screenshots; bundle/CSS budgets respected.
- **Phase 6b notes (as built):**
  - Value shapes + pure CSS helpers moved to `@pagekitjs/core` (`values.ts`: `colorCss`, `spacingStyle`, `typographyStyle`/`TYPE_PRESETS`, `responsiveVars`/`valueAt`/`BREAKPOINTS` (640/768/1024), `gradientCss`, `shadowCss`, `focalPosition`, `linkProps`/`isSafeHref`, `formatDate`) so blocks render field values on the server without importing editor UI. Reference: [docs/reference/fields.md](reference/fields.md), [docs/reference/blocks.md](reference/blocks.md).
  - Fields: new `typography`, `responsive` (wraps any field config via `SubFieldProvider`; Base + SM/MD/LG overrides, inherited value shown, "Clear override"), `code` (lazy chunk, gutter, Tab/Shift-Tab, auto-indent), `date` (date or ISO datetime with offset, Intl preview), `gradient` (linear/radial, angle, 2–8 stops, token colours), `shadow` (tokens or custom layer, alpha colour). Upgrades: `color` tokens (`token:<name>`) + alpha, `spacing` unlink + `auto` margins + step subset, `image` focal point (pointer + keyboard), `link` anchor/title/rel (`noopener noreferrer` added for new tabs by `linkProps`), `icon` keyboard grid. New UI primitives: `Segmented`, `MiniSelect`, `SubRow`.
  - The `media` type is the upgraded `image` field (no separate alias); video stays a URL (YouTube/Vimeo/file) on the `Video` block.
  - Reset to default: `FieldShell` renders a reset button from `FieldResetProvider`; `createFieldTypesPlugin({ config })` supplies it for top-level props from the selected component's `defaultProps`, PageSettings from `pageMeta` defaults. Nested paths get none (explicitly, so nested shells never inherit the parent's).
  - Blocks: `marketingBlocks` (in `basicBlocks`, also `marketingPreset`): Hero, NavHeader, Footer, Banner, Cards, FeatureGrid, Steps, Stats, LogoCloud, Testimonial, Pricing, CTA, FAQ, Accordion, Tabs, Form. Token-only colours (the image-hero scrim is `pk-fg`). Accordion/FAQ/mobile nav use native `<details>` (exclusive via `name`); islands: `TabsIsland`, `FormIsland`. Form submit contract: `metadata.onFormSubmit({ formId, data })`, native POST to `action` otherwise, ignored while editing. FAQ JSON-LD is `<`-escaped.
  - Responsive props: `rvars()` writes unset breakpoints as `initial` (guaranteed-invalid) so nested blocks never inherit an ancestor's override; `rcols` is the literal class chain.
  - Exit criteria: SSR test renders every block with default props (`blocks.test.tsx`), marketing SSR/islands unit tests; Playwright `marketing.spec.ts` (every block in render + editor at 3 viewports, responsive column counts, tabs/accordion/form/mobile nav, reset-to-default in the editor), `marketing.visual.spec.ts` (themes × viewports) and `field-states.visual.spec.ts` extended to all 11 pagekit field types (+ colour/icon pickers open, link advanced); baselines generated on the CI image and committed. `bun run check:size` (CI) enforces gzip budgets (blocks/fields CSS 12 kB, JS 32 kB, lazy code editor 3 kB).
- **Deferred from 6b:** responsive variants for spacing/typography inside blocks (the field supports any type; blocks use it for columns only so far); multi-layer shadows UI (schema allows 4 layers, UI edits one); a richer code editor (syntax highlighting) if needed; theme-driven breakpoints and token lists → Phase 6c (theme builder); Tabs panels as slots (Puck array-of-slots) → revisit with Puck 0.24.

### Phase 6c (v3): Theme builder (2–3 weeks) — **done**
- **Token model** (`@pagekitjs/core/theme`): a Zod-validated `Theme` JSON (`schemaVersion`, `colors` (semantic + palette, light/dark), `typography` (families, scale, weights, line-heights), `spacing` scale, `radius`, `shadows`, `breakpoints`), exported as JSON Schema. Maps 1:1 to `--pagekit-*` CSS variables; `themeToCss(theme)` emits a scoped `:root { … }` / `[data-theme=dark]` block that hosts can inline (no rebuild, consistent with `@theme inline`).
- **Editor:** a Theme panel (plugin rail entry) editing tokens live with preview in the iframe, contrast checks, reset per token, and **export/import as JSON** (file + clipboard), validated with the schema.
- **Rendering:** the theme is stored with the site (new optional `Storage`/`Transport` methods `getTheme`/`saveTheme`, or in page envelope `meta.theme` for single-page hosts) and applied by `<PageRender theme>`; blocks and advanced fields reference tokens (color/spacing/typography fields offer token values first).
- **Breakpoints** drive editor viewports and the `responsive` field.
- **Exit criteria:** editing a token updates the canvas instantly; exported JSON re-imports identically; a published page renders with the saved theme with no editor code; contract tests cover theme persistence.
- **Phase 6c notes:**
  - `Theme` (`schemaVersion: 1`) lives in `@pagekitjs/core` (main entry; the JSON Schema ships as `schema/theme.schema.json`). Palette tokens = the 11 semantic colours per mode; typography = 3 stacks + heading family/weight + base size; spacing = one unit (steps × unit); see `docs/reference/theme.md`.
  - Applied via render metadata (`pagekitTheme`): `PageRender siteTheme` → `pageRoot` → `PagekitRoot siteTheme` (inline variables for the page's mode; page `tokens` overrides still win). The editor passes the live theme the same way, plus `pagekitPreviewMode` while the Theme tab previews the other colour set.
  - Persistence: optional `getTheme`/`saveTheme` on `Storage` and `Transport` (revision concurrency, one theme per storage), `/theme` routes, `fetchSiteTheme`, `localStorageTransport` support; Drizzle (`site_theme` row) and Next file (sidecar JSON) adapters pass the contract; both example hosts render public pages with the saved theme.
  - Breakpoints drive the editor's tablet viewport (= md) and the responsive field's labels. Prebuilt block CSS keeps the default 640/768/1024 media queries; hosts compiling Tailwind get theme breakpoints from `themeToTailwind`.
  - Fixed from 6b: the block action bar overflowed out of the canvas for blocks near the left edge (Puck right-aligns it), which clipped the parent button; it now shifts back inside the iframe. The off-state switch track is outlined (border-input) so it reads in dark.
- **Deferred from 6c:** a palette (non-semantic) colour scale and a type scale/line-heights in the theme (blocks use the fixed Tailwind scale); offering theme token values first in colour/spacing/typography fields; `meta.theme` for single-page hosts; runtime breakpoints in prebuilt block CSS (would need container queries or CSS-variable media hacks).

### Phase 7: Hardening (1.5–2 weeks) — **done**
- **Deliverables:**
  - Performance and accessibility work, as in v1.
  - **CSS hardening:** host matrix (none / Tailwind v3 / Tailwind v4 / Bootstrap); decide and ship the `important` build if needed; Tailwind `prefix()` decision; CSS size budget (scoped CSS per package); `syncHostStyles: false` injection option.
  - Permissions recipes, error boundaries, security review.
- **Exit criteria:** size budgets met (JS and CSS); axe checks clean; no host-CSS leakage in either direction in the matrix; no high-severity findings.

- **Phase 7 notes:**
  - **CSS host matrix** (`apps/catalogue/e2e/host-matrix.spec.ts`, hosts built by `scripts/build-hosts.mjs`) covers no host, Tailwind v3 (unlayered), Tailwind v4 (layered), Bootstrap 5 and a hostile unlayered global sheet. It compares computed styles of every element against the no-host baseline (inward) and every host element with and without pagekit CSS in both load orders (outward). Result: the standard build is clean under layered hosts (Tailwind v4). Unlayered hosts leak about 90 (Tailwind v3), 150 (Bootstrap) and 330 (global) properties. **Decision: ship `@pagekitjs/blocks/styles.important.css`**, which is clean under all of them. It combines `!important` utilities, unlayered scoped Preflight, base and prose, and a small inherit-reset. The scope element now pins its inherited text styles in every build. See `docs/guides/css-hosts.md`.
  - **`prefix()`**: not used (scoping plus `pk-*` tokens already isolate). **`syncHostStyles: false`**: `PageEditor canvasStyles` prunes mirrored host CSS from the canvas iframe and can inject stylesheets.
  - **axe in CI**: covers catalogue pages (light and dark), the field gallery and the editor shell (selection, layers, theme, page tabs). Fixes: light `muted-fg` darkened (4.5:1 on `muted`, added to `CONTRAST_PAIRS`), `--pagekit-ui-accent-text`/`-strong` tokens for accent text and filled buttons, dark `ui-success`, LogoCloud/CTA opacity, tabpanel ids/`aria-controls`, and the empty-list role. Exemptions: disabled gallery states (WCAG inactive UI) and Puck's Outline `nested-interactive` (upstream).
  - **One `.pagekit__root`** on public pages: roots marked `RENDERS_SCOPE` (`pageRoot`) make `PageRender` skip its wrapper (`wrap` is now auto). Kit tokens reach the root through metadata.
  - **Readable schema errors**: `flattenIssues` explains zod unions (the deepest branch wins, otherwise alternatives are listed), and built-in fields with bad options report the real problem instead of "reserved built-in field type". It's used by manifests/CLI, `parseTheme`, Standard Schema values and `validatePage`.
  - **Error boundaries**: each canvas block renders inside `BlockErrorBoundary` (inline alert, `onBlockError`, retry on prop change).
  - **Security review** (`docs/security.md`): Button links and Form actions now go through the safe-href rules. No high-severity findings open. **Permissions recipes**: `docs/guides/permissions.md`.
  - **Size/perf**: the Theme panel is a lazy chunk. Budgets now cover every shipped stylesheet, the editor (eager plus lazy) and render. JS is counted recursively (the old fields count skipped `builtin/`; the budget was re-based to 40 kB).
- **Deferred from 7:** an `important` build for the editor chrome (editor routes rarely share hostile global CSS; `canvasStyles` covers the canvas) → Phase 8 if requested. Public-page error boundaries are host-level (`error.tsx` in Next; RSC can't catch per block) → docs in Phase 8. Puck Outline `nested-interactive` → upstream.

### Phase 8: Docs, examples, beta release (1.5–2 weeks) — **done (publish pending)**
- **Deliverables:** docs site including styling and integration recipes, `create-pagekit` template, upgrade guide, TypeDoc, and a `0.1.0-beta` published through the **pack → npm publish (OIDC/provenance)** flow. Your real project is the first consumer: its Hono backend implements `Storage`, and its Next frontend uses the editor/render packages.
- **Exit criteria:** your production app runs on the published packages with no local patches.

- **Phase 8 notes:**
  - **Docs site** (`apps/docs`): markdown from `docs/` plus a TypeDoc API reference for every package (module names come from `@module` tags in each entry). The tests check that every page and API module builds, that no relative link or anchor is broken, and that key exports are documented. New pages: overview, getting started, error handling (public pages: validate/migrate/drop, Next `error.tsx`, try/catch and streaming `onError` for Hono/Bun, client-side boundaries), upgrade guide. The existing guides, recipes and reference pages are included.
  - **Umbrella `pagekit`**: hand-written subpath re-exports (`pagekit/core|render|editor|fields|blocks|persistence[/testing]`) and CSS entries (`styles.css`, `styles.important.css`, `styles.no-preflight.css`, `theme.css`, `editor.css`, `fields.css`). It is ESM-only, linked with the scoped packages in Changesets, and tested for binding identity.
  - **`create-pagekit`**: a zero-dependency scaffolder with a Vite + React template on the umbrella package (editor, public view, localStorage transport). `check:template` scaffolds inside the repo and typechecks and builds it against the workspace in CI. This check already caught a template bug.
  - **Release workflow**: `release.yml` runs the Changesets "Version Packages" PR (`changeset version && bun install`). Its publish step runs `bun pm pack`, then fails if the packed manifest still contains `workspace:`/`catalog:` ranges, then runs `npm publish <tgz>`. Auth uses npm trusted publishing (OIDC, `id-token: write`, `npm` environment, npm ≥ 11.5.1) with provenance. It went live after 0.1.0 (published by hand): merging the Version Packages PR publishes, tags and creates the GitHub Release with the tarballs. `workflow_dispatch` and every PR run the dry run. `RELEASING.md` lists the npm org and trusted-publisher setup.
  - **History compare/preview**: `diffPages` (core) matches nodes by id and reports added, removed, changed (with prop names) and moved nodes, ignoring sibling shifts and slot contents, plus root and meta keys. The History panel's **Compare** shows the changes since a revision and a read-only `<Render>` preview. Both are covered in the persistence flow of both example apps.
- **Not done in Phase 8 (future work, Phase 9):** `@pagekitjs/ai`, the optional `@pagekitjs/editor-astryx` skin, a hosted docs deployment (Pages), the first real `0.1.0-beta` publish (needs the npm setup in `RELEASING.md`), and migrating your production app onto the published packages (the exit criterion).

### Phase 9: Optional extensions (ongoing)
- `@pagekitjs/ai` (client glue), templates/patterns library, i18n content, revisions UI, asset-upload reference adapter, multi-page site tree, `pagekit export`.
- **1.0 criteria:** two minor Puck upgrades absorbed without breaking user data, API frozen, docs complete.

| Phase | Duration | Cumulative (1 dev) |
|---|---|---|
| 0 Spikes (CSS, publish, fields, RSC) | 1 wk | 1 wk |
| 1 Bun/Turbo monorepo + core | 2 wk | 3 wk |
| 2 Blocks/fields + Tailwind scoping | 2–2.5 wk | 5.5 wk |
| 3 Editor | 2 wk | 7.5 wk |
| 4 Discovery (CLI + recipes) | 1.5 wk | 9 wk |
| 5 Persistence contracts | 1.5 wk | 10.5 wk |
| 6 Migrations | 1 wk | 11.5 wk |
| 7 Hardening (incl. CSS) | 1.5–2 wk | 13.5 wk |
| 8 Docs + beta | 1.5–2 wk | 15–15.5 wk (+ buffer → 16) |
| **v3 additions** | | |
| 3b Custom design + UI-first field kit | 3–4 wk | +3–4 wk |
| 6b Advanced fields + extended blocks | 3–4 wk | +3–4 wk |
| 6c Theme builder | 2–3 wk | +2–3 wk |
| **Revised total (1 dev)** | | **≈ 24–27 wk** |

**v3 ordering:** 0 → 1 → 2 → 3 → 3b (gated on the design brief; if it is late, 4 and 5 run first) → 4 → 5 → 6 → 6b → 6c → 7 → 8. Phase 2's `@pagekitjs/fields` scope shrinks to the field registry, plugin plumbing and a minimal `color` field; the UI kit is 3b and the advanced fields are 6b.

---

## 20. Risks and mitigations

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| 1 | **Puck is 0.x and minor versions break** | High / High | Narrow peer range (`^0.23`), CI against Puck canary, only public exports, an "Upgrading Puck" checklist. |
| 2 | Native custom field types behave differently in edge cases | Medium / Medium | Phase 0 spike; fallback `type: "custom"` mode behind a flag. |
| 3 | Discovery differs across host bundlers | Medium / Medium | Codegen writes real files (works everywhere); glob/context helpers are opt-in; recipes are tested in the example apps. |
| 4 | RSC boundary mistakes (editor code in public bundles, `"use client"` stripped by Vite 8/Rolldown or tsdown) | Medium / High | Split registries, `preserveModules`/`unbundle`, directive re-prepend fallback, CI import-graph check. |
| 5 | YAML can't express everything | Certain / Low | `hooks.ts` escape hatch, `component.ts` manifests, code-first `defineComponent`. |
| 6 | **Portalled UI renders unstyled** (outside `.pagekit__root`) | High (if unguarded) / Medium | Scoped portal root + `usePortalContainer`, lint rule against `document.body` portals, `ctx.portalContainer` for field authors, Playwright computed-style tests. |
| 7 | **Host unlayered CSS leaks into the editor/blocks** (prefixwrap protects one direction only) | Medium / Medium | Layered + higher-specificity utilities; optional `important` build; optional Tailwind `prefix()`; host CSS matrix in CI; docs. |
| 8 | **Puck's CSS accidentally wrapped**, breaking the iframe/drag overlays | Low / High | prefixwrap `blacklist` for `@puckeditor`/`puck.css`; we never import Puck CSS into our bundles; scope check asserts Puck selectors are unwrapped; host recipe adds the same blacklist. |
| 9 | Double prefix / wrong root mapping (`.pagekit__root .pagekit__root`, compound root selectors) | Medium / Low | Rule: never write the wrapper in source, use `:root`; CI check fails on double prefixes. |
| 10 | Iframe preview unstyled or bloated | Medium / Medium | Root render emits the wrapper; `syncHostStyles` default; optional explicit injection list; E2E inside `frameLocator`. |
| 11 | Global `@property`/`@keyframes` and shared layer names collide with host Tailwind | Low / Low | Same Tailwind major gives identical registrations; our keyframes are `pk-*`; namespaced-layer option from the Phase 0 spike. |
| 12 | Scoped CSS size (preflight + utilities per package, duplicated tokens) | Medium / Low | `@source` limited to package sources; single shared tokens file; size budget in CI; optional combined `@pagekitjs/editor/all.css`. |
| 13 | **Publishing gaps with Bun:** Changesets can't publish Bun workspaces; `bun publish` lacks OIDC/provenance; stale `bun.lock` packs old versions | Certain (known) / High | Pack-then-`npm publish` flow; `version-packages` runs `bun install`; release dry-run in Phase 0; publint/attw on tarballs; fall back to `bun publish` + token if needed. |
| 14 | Bun/Turborepo integration edge cases (lockfile parsing, `turbo prune`, Bun version drift) | Low / Medium | Pin `packageManager: bun@1.4.x` and Turbo 2.11.x; text `bun.lock` only; CI `--frozen-lockfile`; `turbo prune` checked in the Phase 0 spike. |
| 15 | Consumers on npm/pnpm/yarn hit `catalog:`/`workspace:` specifiers | Low / High | Only packed tarballs are published (rewritten); a tarball install test in CI with npm and pnpm. |
| 16 | Dual-package hazard (two React contexts or Puck stores) | Low / High | Peers + externals; UI packages ESM-only; attw/publint. |
| 17 | Data loss from autosave races | Medium / High | Revision/ETag concurrency in the contracts, serialised saves, conflict UI, contract suite enforces semantics for every integrator. |
| 18 | Integrators implement `Storage` insecurely (no auth) | Medium / High | `createRequestHandler` requires `authorize`; security section in the docs; examples show auth. |
| 19 | Puck AI dependency or cost | Low (opt-in) / Medium | Separate package, off by default. |
| 20 | Scope creep (pressure to re-add framework adapters, CMS features) | High / Medium | Non-goals ("contracts over integrations"), recipes instead of packages, phase gates. |
| 21 | Manifests/hooks are code | Low / High | Build-time, trusted, repo-owned only; never loaded from the DB at runtime. |

---

## 21. Open questions for Steve

1. **Package naming and scope:** a public npm org, or private (GitHub Packages)? (The private route changes the trusted-publishing setup.) Is the Astryx skin public?
2. **Wrapper class:** `.pagekit__root` (recommended) or a bare `.pagekit__`? Should consumers be able to rename it (requires rebuilding CSS, so probably no)?
3. **Host CSS reality:** which hosts must we support? Your apps (Tailwind v4?), plus any with unlayered global CSS? This decides whether the `important` build and Tailwind `prefix()` are needed.
4. **Preflight:** include scoped Preflight in the block CSS by default (recommended for WYSIWYG consistency), or inherit host typography?
5. **Is Vite-for-UI + tsdown-for-headless OK**, or do you want every package on one builder (Vite library mode for all)?
6. **Release auth:** npm trusted publishing (OIDC, recommended) or a token with `bun publish`?
7. **Where does page meta live?** Envelope `meta` (recommended) or Puck `root.props`?
8. **Default strictness:** may any block be dropped anywhere, or only `Section` at the top level?
9. **Do your existing marketing blocks** become an example preset or stay app-private?
10. **Your Hono backend's `Storage`:** Drizzle + Postgres? Revision history in v1? (It lives in your app, or in the private example app, not in the package.)
11. **Responsive per-viewport props:** v1 or deferred?
12. **Puck AI:** interested (paid Puck Cloud), or exclude entirely?

---

## Appendix A: Example end-to-end for a user who adds a component

```bash
npx pagekit new block pricing     # scaffolds src/blocks/pricing/{index.tsx,component.yaml,pricing.test.tsx}
```

```yaml
# src/blocks/pricing/component.yaml
label: Pricing table
category: marketing
icon: badge-dollar-sign
fields:
  heading: { type: text, default: "Pricing", contentEditable: true }
  plans:
    type: array
    itemSummary: "{{name}} – {{price}}"
    fields:
      name:     { type: text, default: "Pro" }
      price:    { type: text, default: "$19/mo" }
      features: { type: array, fields: { label: { type: text } } }
      cta:      { type: link }
      featured: { type: toggle, default: false }
```

```tsx
// src/blocks/pricing/index.tsx
import type { PagekitProps } from "../../pagekit.generated";

export default function Pricing({ heading, plans }: PagekitProps["Pricing"]) {
  return (
    <section data-pk="pricing">
      <h2>{heading}</h2>
      <div className="pk-pricing__grid">
        {plans.map((p, i) => (
          <article key={i} data-featured={p.featured || undefined}>
            <h3>{p.name}</h3>
            <p>{p.price}</p>
            <ul>{p.features.map((f, j) => <li key={j}>{f.label}</li>)}</ul>
            {p.cta && <a href={p.cta.href}>{p.cta.label ?? "Choose"}</a>}
          </article>
        ))}
      </div>
    </section>
  );
}
```

Save it, and the watcher regenerates the registry. "Pricing table" then appears under Marketing in the Blocks panel with its icon, fully typed, with no package files touched.

## Appendix B: Mapping your Puck usage to pagekit APIs

| Your current code | Pagekit equivalent |
|---|---|
| `createUsePuck()` in each file | `usePagekit` (pre-typed) exported from `@pagekitjs/editor` |
| `ComponentIcons[name]` | `kit.meta(name).icon` from the manifest `icon` |
| `config.categories` grouping in `BlocksPanel` | `kit.categories` (manifest `category` + options), with `other` handled |
| `VIEWPORTS` constant | `viewports` prop (defaults provided) |
| `useCmsEditorChrome()` (`saveStatus`, `onPublish`, `pageId`, `title`, `slug`) | `useSaveStatus()`, `usePublish()`, `usePageMeta()` from the persistence controller |
| `CmsPageSettingsPanel` | `kit.pageMeta` schema → Page tab (AutoField) |
| `router.push(...)` | `onExit` / `slots.headerStart` |
| `dispatch({ type: "setUi", ui: { previewMode } })` | unchanged (public Puck action), wrapped as `usePreviewMode()` |
| `useGetPuck()` in `PublishButton` | used internally by `usePublish()` (same pattern) |

## Appendix C: Glossary

- **Kit:** the object returned by `createPagekit`. It holds configs, plugins, metadata and migrations.
- **Manifest:** a `component.yaml|json|ts` file that describes a component's fields and metadata.
- **Registry:** the set of components and fields (from codegen, glob, or explicit imports).
- **Envelope:** the stored page record (`meta` + `draft` + `published` + versions).
- **Transport / Storage:** the client-side and server-side persistence adapters.


---

## Appendix D: Example integrations (host code, *not* part of the packages)

These live in docs and the private `apps/example-*` workspaces. They show how a platform plugs into the contracts. None of this code is published under `@pagekitjs/*`.

### D.1 Hono backend: implement `Storage`, mount the generic handler

> Working code: `apps/example-vite-hono` (`server/storage.ts`, `server/app.tsx`).

```ts
// your-api/src/pagekit-storage.ts  (Drizzle + Postgres, your schema)
import type { Storage } from "@pagekitjs/persistence";
import { ConflictError } from "@pagekitjs/persistence";
export function drizzleStorage(db: Db): Storage {
  return {
    async get(id) { return rowToEnvelope(await db.query.pages.findFirst({ where: eq(pages.id, id) })); },
    async saveDraft(id, patch, expected) {
      const [row] = await db.update(pages)
        .set({ draft: patch.data, meta: patch.meta, revision: sql`${pages.revision} + 1`, updatedAt: new Date() })
        .where(and(eq(pages.id, id), eq(pages.revision, expected))).returning();
      if (!row) throw new ConflictError(id);
      return rowToEnvelope(row);
    },
    /* getBySlug, list, create, publish … */
  };
}
```

```ts
// your-api/src/app.ts
import { Hono } from "hono";
import { createRequestHandler } from "@pagekitjs/persistence";
const pagesHandler = createRequestHandler({
  storage: drizzleStorage(db),
  basePath: "/api/pages",
  authorize: async (req, action) => verifySession(req, { role: action === "publish" ? "editor" : "author" }),
  hooks: { afterPublish: async (p) => fetch(`${FRONTEND}/api/revalidate?slug=${p.meta.slug}`, { method: "POST" }) },
});
const app = new Hono();
app.all("/api/pages/*", (c) => pagesHandler(c.req.raw));   // Web Request in, Response out
export default app;
```

Alternative: keep your existing Hono routes and write a custom `Transport` in the frontend that calls them. In that case you don't need `createRequestHandler` at all.

### D.2 Next.js App Router: route handler + RSC public page

> Working code: `apps/example-next` (`app/api/pagekit/[...path]/route.ts`, `app/(site)/[[...slug]]/page.tsx`).

```ts
// app/api/pages/[...path]/route.ts
import { createRequestHandler } from "@pagekitjs/persistence";
const handler = createRequestHandler({ storage, basePath: "/api/pages", authorize });
export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
```

```tsx
// app/[...slug]/page.tsx  (server component)
import { notFound } from "next/navigation";
import { PageRender, resolvePage } from "@pagekitjs/render";
import "@pagekitjs/blocks/styles.css";
import { kit } from "@/pagekit.config";
export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const slug = "/" + ((await params).slug ?? []).join("/");
  const page = await storage.getBySlug(slug, { published: true });
  if (!page?.published) notFound();
  return <PageRender kit={kit} page={await resolvePage(page, kit)} />;
}
```

```tsx
// app/admin/pages/[id]/edit/page.tsx → client component from §14, with onExit={() => router.push("/admin/pages")}
```

### D.3 Express / Node `http`

Convert Node requests with `@whatwg-node/server` or Node's `Request` support, or use a small adapter (`toWebRequest(req)`), then pipe the `Response` back. Same `createRequestHandler`.

### D.4 Discovery wiring recipes (no pagekit bundler plugins)

```jsonc
// package.json (Vite or Next host)
{ "scripts": {
  "pagekit:gen": "pagekit generate",
  "dev": "pagekit generate --watch & vite",          // or: "concurrently 'pagekit generate --watch' 'next dev'"
  "build": "pagekit validate && pagekit generate && vite build"
} }
```

```ts
// vite.config.ts – optional inline plugin using the programmatic API (host code, ~10 lines)
import { watch, generate } from "@pagekitjs/cli/api";
export default defineConfig({ plugins: [react(), {
  name: "pagekit-codegen",
  buildStart: () => generate({ root: "src/pagekit" }),
  configureServer: () => { watch({ root: "src/pagekit" }); },
}] });
```

```ts
// Runtime glob alternative (Option B, Vite or Next ≥ 16.3 Turbopack)
import { registryFromGlob } from "@pagekitjs/core";
export const registry = registryFromGlob({
  components: import.meta.glob("./pagekit/blocks/*/index.tsx", { eager: true }),
  manifests: import.meta.glob("./pagekit/blocks/*/component.{yaml,json}", { eager: true, query: "?raw", import: "default" }),
});
```

### D.5 Host app that runs its own prefixwrap (like Steve's `.__installer` example)

```ts
// host vite.config.ts
import tailwindPostcss from "@tailwindcss/postcss";
import PrefixWrap from "postcss-prefixwrap";
export default defineConfig({
  css: { postcss: { plugins: [
    tailwindPostcss(),
    PrefixWrap(".__installer", {
      blacklist: ["nprogress.css", /@pagekit[\\/]/, /@puckeditor[\\/]/],  // pagekit CSS is already scoped; Puck must stay global
    }),
  ] } },
});
```

To scope the host's *own* custom-block CSS to pagekit content, use `PrefixWrap(".pagekit__root", { whitelist: [/src[\\/]pagekit[\\/]/] })` on those files only.

### D.6 Mounting Puck AI (optional)

```ts
// Hono
import { puckHandler } from "@puckeditor/cloud-client";
app.all("/api/puck/*", (c) => puckHandler(c.req.raw, { ai: { context: "Marketing site for …" } }));
// Next: app/api/puck/[...all]/route.ts → export const POST = (req: Request) => puckHandler(req, { ai: { … } });
```
