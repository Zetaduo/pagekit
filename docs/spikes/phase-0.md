# Phase 0: spikes and decision record

Date: Oct 10, 2026 (CT) · Puck `@puckeditor/core` 0.23.0 · Bun 1.4.2 · Turborepo 2.11.7 · Vite 8.3 · tsdown 0.23 · Tailwind 4.3.3 · postcss-prefixwrap 1.59.1 · Vitest 4 · Playwright 1.64 (Chrome)

All spikes are executable and run in CI. Where they live:

| Spike | Code | Command |
|---|---|---|
| (a) CSS scoping | `apps/spikes/e2e/*` (hostile host page + Playwright) | `bun run test:e2e` |
| (b) Publish dry-run | `tooling/scripts/check-pack.ts` | `bun run check:pack` |
| (c) Native custom field types | `packages/core/src/fields.tsx`, `packages/editor/src/field-types.tsx`, `packages/editor/test/field-types.test.tsx` | `bun run test` |
| (d) Directives + RSC graph | `apps/spikes/test/directives.test.ts`, `apps/spikes/test/rsc-graph.test.ts` | `bun run test` |
| (e) Legacy shell compile | `apps/spikes/tsconfig.legacy.json`, `apps/spikes/fixtures/legacy-shell/*` | `bun run typecheck` |

## (a) CSS scoping: green, with one known limitation

Setup: a Vite host page with hostile CSS: unlayered `button { background: red; border: 3px green }`, `body { font-family: Georgia }`, and Tailwind-v4-style **layered** `@layer base { h2 { color: red; font-weight: 300; margin: 20px } p { line-height: 3 } }`. It loads `@puckeditor/core/puck.css`, `@pagekitjs/editor/styles.css`, `@pagekitjs/blocks/styles.css`, renders `<PageEditor>` (iframe on, `syncHostStyles` default), a Radix dialog portalled into `usePortalContainer()`, and a control dialog portalled to `document.body`.

Results (all asserted in `css-scope.spec.ts`):
1. **No leakage into the host.** Computed styles of host `h2/p/button/input/body` are identical with and without pagekit CSS. `--pagekit-*` is not defined on `:root`.
2. **Editor chrome** gets scoped utilities and tokens; **Puck's CSS is unwrapped** and its hashed classes still style Puck's UI.
3. **Blocks inside Puck's iframe are styled** thanks to the `pageRoot` wrapper (`<div class="pagekit__root" data-pk-root>`) plus `syncHostStyles`. Our utilities beat the host's *layered* `h2` rules (color, weight) and scoped Preflight beats the host's layered `base` margin (higher specificity in the same merged layer).
4. **Dark mode** via `data-theme="dark"` on the wrapper switches tokens.
5. **Portals:** content in the scoped portal root is styled and follows the provider's theme; content portalled to `document.body` is unstyled (as predicted).
6. **Known limitation (confirmed):** unlayered host element rules beat our layered utilities. The `bg-pk-bg` close button inside the scoped dialog is **red**.

Bug found and fixed: in the package CSS entries, `@import "@pagekitjs/tokens"` placed after `@source`/`@custom-variant` was **silently dropped**, so every token default was missing (the CSS scope check still passed). Fixed by moving it next to the other `@import`s. `check-css-scope.ts` now also fails if `styles.css` lacks the `--pagekit-*` defaults on `.pagekit__root`.

Decisions:
- **Wrapper name:** `.pagekit__root` (exported as `PAGEKIT_SCOPE`, `PAGEKIT_SCOPE_CLASS`; portal root adds `pagekit__portal-root`). Confirmed.
- **Layers:** keep **merged** Tailwind layer names (`theme, base, components, utilities`). They behave correctly against a layered Tailwind-v4-style host. Namespaced layers are not needed.
- **`important` build:** **needed for interactive controls against legacy (unlayered) hosts.** Plan: ship it in Phase 7 as `styles.important.css`. Phase 3b's field/editor primitives should also use component-level classes with sufficient specificity for buttons/inputs (mitigation 2 in §13.6). The E2E test pins the current behaviour so the fix is visible when it lands.
- **Tailwind `prefix()`:** no (prefixwrap isolation is enough; revisit in Phase 7 matrix).
- Vite library builds with `cssCodeSplit: false` **remove** the `import "./styles.css"` from JS output. Consumers must import `@pagekitjs/*/styles.css` explicitly (as documented). Upside: the RSC graph stays CSS-free.

## (b) Publish dry-run: green

`check-pack.ts` copies the repo to a temp dir, adds a changeset, runs `changeset version`, then:
- **Stale-lock caveat reproduced:** packing before `bun install` gives `@pagekitjs/editor → @pagekitjs/core ^0.0.0` after core was bumped to 0.1.0.
- After `bun install`: every public package packs with `workspace:`/`catalog:` rewritten, sibling ranges point at the new versions, the Puck peer is `^0.23.0`, React/Puck are never in `dependencies`, and `npm publish <tgz> --dry-run` succeeds.
- `turbo prune @pagekitjs/editor` produces a pruned `bun.lock`.

Decision: keep **changeset version → bun install → bun pm pack → npm publish <tgz>**. `check:pack` runs in CI.

## (c) Native custom field types: green

`createFieldRegistry(defs, { mode })` (core) + `createFieldTypesPlugin(registry)` (editor) supply `overrides.fieldTypes[type]`. Verified by mounting a real `<Puck>` in jsdom:
- works for a top-level field, **inside `object`**, and **inside `array`** (after expanding the item);
- custom option keys (e.g. `tone`) reach the renderer; `onChange` updates Puck data;
- fallback mode compiles to `{ type: "custom", render }` and the plugin contributes nothing.

Findings that affect later phases:
- For user field types, `overrides.fieldTypes` **replaces the whole field, label included**. The plugin re-adds Puck's `FieldLabel` (`el="div"`). Phase 3b's `FieldShell` replaces that.
- Puck mounts desktop and mobile layouts at the same time, so every field renders twice in the DOM. Tests must use `findAll*` and take the first match. Field components must not use fixed DOM ids.
- `defineField` now requires `render` and receives `ctx.portalContainer`.

Decision: **native mode is the default**; fallback stays for hosts that compose their own overrides.

## (d) Directives and the RSC import graph: green

- Vite 8 (Rolldown) + `preserveModules` + `rollup-preserve-directives`: `"use client"` is preserved **per module** in `editor`, `blocks`, `fields`, and not added to modules without it.
- tsdown 0.23 `unbundle: true`: preserved in both ESM and CJS output for client modules only (fixture build).
- Bundling `@pagekitjs/render` + `@pagekitjs/blocks` + `@pagekitjs/core` with `react-server` conditions resolves `@puckeditor/core/dist/rsc.mjs` and **never** `dist/index.mjs`, no `@pagekitjs/editor`, no CSS (158 modules vs 265 without the condition).

Constraint for later phases: under `react-server`, Puck only exports `Render`, `migrate`, `resolveAllData`, `transformProps` and `walkTree`. `@pagekitjs/render` and every block `render` path may import only these from Puck.

Tooling finding: tsdown 0.23 and Changesets 3 need Node ≥ 22 (`Promise.withResolvers`, `module.enableCompileCache`). The box has Node 20, so package scripts run them on Bun (`bun --bun tsdown`, `bun --bun x changeset`). CI uses Node 22.

## (e) Legacy shell: green

The six original files compile **unchanged** against the real Puck 0.23 types (`tsc --noEmit`, strict) with only app imports stubbed: `@astryxdesign/core/*`, `next/navigation`, `@/features/*`, and the missing local siblings (`MiniSidebar`, `PanelScaffold`, `inspector-primitives`). So the composition API they use (`Puck.*`, `Drawer`, `createUsePuck`, `useGetPuck`, `setUi`, history) is still compatible with 0.23. With `--noUnusedLocals` they show dead imports (`usePuck`, `LayoutFooter`, `HashIcon`), matching the §2 audit.

## Decision record

| Topic | Decision |
|---|---|
| Name / scope | `pagekit` / `@pagekit/*` placeholder at the time; renamed to `@pagekitjs/*` in #14 (the `@pagekit` npm scope was taken) |
| Wrapper | `.pagekit__root`, portal root `.pagekit__root.pagekit__portal-root` |
| Tailwind `prefix()` | No |
| Layers | Merged Tailwind layer names |
| `important` build | Needed for legacy hosts. Ship in Phase 7; Phase 3b primitives use stronger component classes |
| Custom fields | Native `overrides.fieldTypes` by default, fallback available |
| Astryx skin | Reference only. v3 replaces it with the custom design (Phase 3b); `@pagekitjs/editor-astryx` is dropped unless Steve asks for it |
| Page meta location | Envelope `meta` (unchanged) |
| Publish flow | changeset version → bun install → bun pm pack → npm publish <tgz> |
| Editor design | `docs/design/DESIGN.md`; editor UI tokens `--pagekit-ui-*` (`tooling/tokens/editor-ui.css`, editor/fields only), separate from site theme tokens |
| Runtime for tools | Bun runs tsdown/changesets locally; CI Node 22 |

## Deferred

- Host matrix (Tailwind v3/Bootstrap) and the `important` build: Phase 7.
- Visual baselines / Storybook: Phase 2.
- `styles.no-preflight.css`: Phase 2.
- publint/attw on tarballs: Phase 1 (hook into `check-pack.ts`).
