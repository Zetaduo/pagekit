# @pagekitjs/editor

## 0.3.0

### Minor Changes

- cf8dbdc: Draft preview for the headless runtime (#70 phases 2–3).

  `createPreview` mints a short-lived unguessable token for a page's current draft. `GET /preview/:token` returns that draft; expired, invalid and unknown tokens are the same 404 and do not include it. Published reads are unchanged. `fetchPreview` / `revokePreview` are the host helpers. The methods are optional on `Storage`, so existing adapters keep working.

  `<PageEditor preview>` renders the host's own page in the canvas and posts the live draft with `postMessage`, only to that origin and only after the frame is ready. Omit it and the in-editor preview stays. `LinkProvider` is unchanged.

- 0efae17: Headless schema and host adapters (0.3.0).

  A block's fields, defaults, version and migrations can be registered without a React render (`createPagekit({ schema, components: { Hero: MyHero } })`). Custom fields split the same way: `defineFieldSchema` is the zod value, `defineField` adds the editor input. Render hosts validate stored values without loading field UIs.

  Host integrations are one adapter object: `link` (render-time href and host link component, distinct from `LinkProvider`; unsafe hrefs are replaced with `#`), `theme`, `media`, `data` (draft/published fetches with `AbortSignal`, composed with `resolvePage`; an envelope with no published snapshot loads as draft) and `action` (a serializable value, an action field, list in the editor, run on the site). Defaults keep `createPagekit({ presets: [defaultFields, basicBlocks] })` working. `metadata.components` still works and is deprecated in favour of adapters.

  `GET /schema` and `fetchSchema` share the content model so an admin app and a public site do not have to publish a component package. Existing manifests and `pagekit generate` stay supported.

### Patch Changes

- Updated dependencies [cf8dbdc]
- Updated dependencies [688d470]
- Updated dependencies [0efae17]
  - @pagekitjs/core@0.3.0
  - @pagekitjs/persistence@0.3.0
  - @pagekitjs/fields@0.3.0

## 0.2.0

### Minor Changes

- 8217fc1: Media modal: image fields open a media library (Library with search, load more and a details pane for alt text and focal point; Upload with per-file progress and cancel; From link; custom tabs via `mediaSources`) when a `MediaAdapter` is available (`PageEditor media` or `transport.media`). `useMediaPicker()` and `MediaSourcesProvider` are exported; the media contract types now live in `@pagekitjs/core`. The modal is a lazy chunk. `Modal` no longer re-traps focus on every render when given an inline `onClose`.
- ceda573: Insert panel list/grid toggle (persisted through the UI state store) with 2D keyboard navigation, and a thin token-driven `pk-scroll` scrollbar on every panel scroll area.
- 91113d4: Motion (#27): an `animation` field (entrance preset, load / in-view / scroll trigger, duration, delay, easing presets or a cubic-bezier editor, stagger, parallax, hover/tap micro-interactions, opt-in spring physics, replay button) and a CSS-first runtime. `animationAttrs()` (core) emits data attributes and CSS variables only; `@pagekitjs/blocks` animates them with native scroll-driven animations under `prefers-reduced-motion: no-preference`, with a lazy fallback / spring island (`motion`) loaded by `MotionRuntime` only when needed. `Section` and `Box` gain the field (Motion section). The editor canvas keeps blocks static while editing; "Play animations" in the header plays them.
- 8b776bb: Canvas context menu (#17): right-click, Shift+F10 or the Menu key on blocks (select parent, duplicate, copy, paste after, paste properties, insert before/after, move up/down, delete) and on empty drop areas (insert block here, paste here), inside the canvas iframe. Hosts customise it with the `contextMenu` prop. `Popover` now accepts a virtual anchor, `role="menu"`, `width="auto"` and a padding `className`.
- 6812ff1: Link providers (#36): a framework-free `LinkProvider` API (`search` with query, cursor and `AbortSignal`; optional `resolve`) so a host CMS can offer categorised link sources (pages, posts, products…). The link field's picker shows a tab per provider, debounced async search, grouped results and Load more, and manual URL entry still works. `PageEditor linkProviders` registers providers; a built-in `pagesLinkProvider` wraps `transport.listPages`; the field option `providers` restricts and orders them. Link values gain an optional `ref` (`{ provider, id }`); `href` stays the rendered source of truth, and existing values are unchanged. `resolveLinks(tree, providers)` and `resolvePage(..., { links })` refresh hrefs from `resolve` at render or publish time (renamed slugs). Unsafe hrefs from providers are never offered or applied.
- 769e939: 0.2.0: second minor release of Pagekit. First release published through GitHub Actions with npm trusted publishing and provenance.
- c3192b2: Empty images show a built-in inline-SVG placeholder (`placeholderSrc`) instead of "No image"; configurable or disabled via `metadata.placeholderImage`.
- 428d9be: Selected-block chrome (#16): solid 2px accent outline with a label tab (block icon + label) on the top-left corner, a floating toolbar pill centred on the top edge (insert after, select parent, duplicate, delete) and a reorder rail on the left edge (move up / down). Hover is a thin 1px outline without the toolbar; a nested selection outlines its parent dashed; the page is no longer dimmed. The pieces flip inside at the page top, avoid each other and stay inside the canvas. Blocks: `Section` spaces its children (`space-y-4`) and headings use tight leading, so stacked blocks no longer touch. Fields: the responsive field's inner control is stacked, so its breakpoint label isn't truncated.
- 1154fd2: Animated blocks (#28): band blocks, Gallery, Section and Box get the `animation` field with tasteful defaults (staggered in-view reveals, Hero fade-up on load, hover lift on Cards); Hero layered parallax; LogoCloud marquee (CSS, paused on hover, static under reduced motion); Stats count-up island (server renders the final number); new `Testimonials` block (grid or scroll-snap carousel with an optional autoplay island); Accordion/FAQ height transitions and a Tabs panel fade. Theme: motion tokens (`--pagekit-duration-*`, `--pagekit-ease-*`) with a "Motion" section in the Theme tab; `animationItemAttrs(i, value)` and `interactionAttrs(value)` in core.
- 6a48ecb: Fields v2 (#25): a design-tool inspector. Block title row with a ⋯ block menu; collapsible caret sections (Content, Layout, Size, Spacing, Typography, Background, Border, Effects) with collapse state persisted in the UI state store; fields pick a section with the new manifest `section` key (or `metadata.pagekit.section`), otherwise one is inferred. Compact inline label-left rows (`layout`), half-width pairs with in-input labels (`width: "half"`), icon and text segmented controls (option `icon`), a redesigned switch, slider (`metadata.pagekit.control: "slider"`), select, colour row with token chip, typography row and "+" shadow effect rows, and a new box-model spacing editor (dashed margin box, padding box, Auto, edge handles, centre link). New violet accent and neutral dark palette (`--pagekit-ui-*`), 28px controls. Field APIs and stored values are unchanged.
- 03c8c8c: Persisted editor UI state on nanostores: the left panel, left and inspector tabs, collapsed Insert categories and Theme sections survive reloads. `PageEditor uiState={{ id, storage, initial, onChange }}` namespaces, swaps or disables (`storage: null`) the storage; `useUiState` is exported for custom panels.
- 817158c: Image fields always use the media modal. Transports with only `uploadAsset` (now deprecated) are wrapped with `mediaFromTransport`, so they keep working. Library picks store an optional `mediaId` on the image value; no migration is needed.

### Patch Changes

- 81a50ca: The header preview toggle is icon-only (eye / eye-off). "Preview" / "Back to editing" stay as its accessible name and tooltip, and `aria-pressed` reflects preview mode.
- Updated dependencies [8217fc1]
- Updated dependencies [91113d4]
- Updated dependencies [8b776bb]
- Updated dependencies [15cde4b]
- Updated dependencies [6812ff1]
- Updated dependencies [59fb5d8]
- Updated dependencies [769e939]
- Updated dependencies [c3192b2]
- Updated dependencies [bb705d9]
- Updated dependencies [06d0efa]
- Updated dependencies [428d9be]
- Updated dependencies [1154fd2]
- Updated dependencies [6a48ecb]
- Updated dependencies [817158c]
  - @pagekitjs/fields@0.2.0
  - @pagekitjs/core@0.2.0
  - @pagekitjs/persistence@0.2.0

## 0.1.0

### Minor Changes

- 14fd812: Phase 8: `@pagekitjs/kit` umbrella package (subpath re-exports + CSS entries), `create-pagekit` scaffolder, `diffPages` and revision Compare (diff summary + read-only preview) in the History panel, `@module` docs for the API reference.
- 0838388: Phase 3b: pagekit's own UI for every Puck field type (text, textarea, number, select, radio, array, object, external, richtext frame, custom frame) with `FieldShell` (humanised labels, description, validation errors), `Modal`, and sub-field/portal/error contexts. The editor wires them by default (`fieldUI="puck"` opts out), restyles the action bar, field labels, drop zones and drag items, and opens the left panel as an overlay below 840px. Editor UI tokens adjusted for WCAG AA (light tertiary, input borders, dark danger).
- a5004d8: Phase 6b: advanced fields (typography, responsive, code, date, gradient, shadow; colour tokens + alpha, spacing unlink/auto, image focal point, link anchor/rel/title, icon keyboard grid), reset-to-default in the editor, and 16 marketing blocks (Hero, NavHeader, Footer, Banner, Cards, FeatureGrid, Steps, Stats, LogoCloud, Testimonial, Pricing, CTA, FAQ, Accordion, Tabs, Form). Value helpers (`colorCss`, `spacingStyle`, `typographyStyle`, `gradientCss`, `shadowCss`, `linkProps`, `focalPosition`, `responsiveVars`, `formatDate`) are exported from `@pagekitjs/core`.
- b4b1419: Phase 3: the ported editor shell (`EditorLayout`: toolbar, Insert/Layers, canvas, Properties/Page), the framework-agnostic persistence controller (debounced serialised autosave, conflicts, publish), the Puck token bridge, Dictionary support, schema-driven Page tab, `AssetStore`/`inlineAssetStore` + `uploadAsset` in the reference transports and `POST /assets`, image uploads and the Transport-backed link page picker via `ctx.transport`, and `pageRoot` filling the editor canvas.
- ba24fec: Phase 1 core foundations: manifest compiler (`compileManifest`), `createPagekit` with presets, categories, exclude/override, pageMeta and theme tokens, editor/render config split, Standard Schema field contract, `resolvePage` with server transforms. `basicBlocks` and `defaultFields` are now `PagekitRegistry` presets.
- 0d96620: Phase 7 hardening: `@pagekitjs/blocks/styles.important.css` for unlayered host CSS (validated by a Tailwind v3/v4, Bootstrap and global-CSS host matrix); `PageEditor canvasStyles` (`syncHostStyles: false`); one `.pagekit__root` on public pages (`RENDERS_SCOPE`); readable union errors (`flattenIssues`); per-block error boundaries in the canvas; axe-clean pages and editor (contrast/ARIA fixes, new `ui-accent-text`/`ui-accent-strong` tokens); safe-href for Button links and Form actions; lazy Theme panel and extended size budgets.
- c80fcc3: Versioning and migrations: `migratePage`/`migratePageWithReport` (envelope, Puck data model, per-component migrations for draft and published), `validatePage`, `importLegacyPage`, nested `serverTransform` paths, typed `Register`/`PagekitData`; `resolvePage` migrates on read and drops unknown components; persistence revision history (`Storage.history/getRevision`, revision routes), `published.components`, kit-aware `createRequestHandler` (migrate on read, validate on save); editor migrate-on-load, `MissingComponent`, Revision history panel; CLI `pagekit migrate` / `pagekit import` and Register augmentation; `BasicBlocksProps`.
- c842dae: Theme builder: `Theme` schema (+ JSON Schema), presets, `themeVars`/`themeToCss`/`themeToTailwind`, contrast helpers; `PageRender siteTheme`; optional `getTheme`/`saveTheme` on Storage/Transport with `/theme` routes and contract tests; the editor's Theme tab (live preview, export/import, autosave). Fixes the action bar overflowing the canvas and the dark switch track.
- 680b9ea: Native custom field types: `defineField` now takes `render` (receiving `ctx.portalContainer`), plus `createFieldRegistry` (native/fallback modes) in core and `createFieldTypesPlugin` in the editor. Adds the `pageRoot` preset to blocks, and fixes missing `--pagekit-*` token defaults in the compiled CSS.

### Patch Changes

- 1b079e0: Phase 5 persistence: documented Storage semantics, zod envelope/input schemas, error codes with cross-copy `is()` checks, slug uniqueness and list ordering/search/cursor in `memoryStorage`, a hardened `createRequestHandler` (validation, If-Match/ETag, 405/413/500, hooks, `updatedBy`/`published.by`, `GET /published/:slug`), `fetchPublished`, and full `runStorageContract`/`runTransportContract` suites. Editor: editing after publishing returns the status to "Draft saved".
- a1895b6: Initial monorepo scaffold with placeholder implementations.
- 85bf358: Rename the npm scope from `@pagekit/*` to `@pagekitjs/*` (the `@pagekit` scope is taken). The umbrella package `pagekit` is now `@pagekitjs/kit` (`@pagekitjs/kit/editor`, `@pagekitjs/kit/styles.css`, …). `create-pagekit` stays unscoped and the CLI bin is still `pagekit`. CSS classes and variables (`.pagekit__root`, `--pagekit-*`) are unchanged.
- Updated dependencies [1b079e0]
- Updated dependencies [14fd812]
- Updated dependencies [0838388]
- Updated dependencies [a1895b6]
- Updated dependencies [f6e68bf]
- Updated dependencies [a5004d8]
- Updated dependencies [85bf358]
- Updated dependencies [b4b1419]
- Updated dependencies [ba24fec]
- Updated dependencies [0d96620]
- Updated dependencies [c80fcc3]
- Updated dependencies [c842dae]
- Updated dependencies [680b9ea]
- Updated dependencies [02b6a15]
  - @pagekitjs/persistence@0.1.0
  - @pagekitjs/core@0.1.0
  - @pagekitjs/fields@0.1.0
