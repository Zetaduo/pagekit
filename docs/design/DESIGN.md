# pagekit editor design spec

Status: v1 (Oct 10, 2026). Source: the research in [`inspiration/REPORT.md`](inspiration/REPORT.md) and the 12 reference shots in `inspiration/`. This spec is the source of truth for the editor chrome and the UI-first field kit (roadmap Phase 3b). Implementation tokens: [`tooling/tokens/editor-ui.css`](../../tooling/tokens/editor-ui.css) (`--pagekit-ui-*`).

> **Two token sets, never mixed.**
> - `--pagekit-ui-*` (this document): the **editor's own UI** (toolbar, panels, fields, popovers). Fixed by design and not user-editable. Tailwind utilities: `bg-ui-*`, `text-ui-*`, `border-ui-*`, `rounded-ui-*`, `font-ui-*`, `text-ui-<size>`, `shadow-ui-popover`.
> - `--pagekit-color-*`, `--pagekit-font-*`, … (`tooling/tokens/tokens.css`): the **site theme**. These style rendered pages and blocks and are edited by the theme builder (Phase 6c). Utilities: `*-pk-*`.
>
> Blocks never use `ui` tokens, and editor chrome never uses site tokens (except inside the canvas preview, which shows the site). `check-css-scope` fails if `--pagekit-ui-*` shows up in block CSS.

## 1. Principles

1. **Dense and calm.** 32px controls, a 4px grid and neutral surfaces, so the canvas carries the colour.
2. **Accent is for selection, not action.** Indigo `#646BF0` marks selection, focus, active drop zones and toggles. Primary actions (Save Draft, Save Changes) use near-black `#111318`. Publish is the only accent-coloured button.
3. **Numbers are mono.** Numeric, unit and hex values use JetBrains Mono so columns line up.
4. **Every panel answers "what is this?"** Each one has a heading, a short description, the fields, helper text and microcopy (ref 08).
5. **Both themes come from the same tokens.** Dark mode only swaps values (`[data-theme=dark]`), never structure.

## 2. Colour

| Role | Token | Light | Dark |
|---|---|---|---|
| Canvas surround / app background | `--pagekit-ui-canvas` | `#F4F6F8` | `#0A0A0A` |
| Panel | `--pagekit-ui-panel` | `#FFFFFF` | `#141414` |
| Subtle / hover | `--pagekit-ui-subtle` | `#F2F5F7` | `#1B1A17` |
| Sunken / disabled | `--pagekit-ui-sunken` | `#E9EDF1` | `#0F0F0E` |
| Raised (popover, modal) | `--pagekit-ui-raised` | `#FFFFFF` | `#1B1A17` |
| Divider | `--pagekit-ui-divider` | `#D8DDE3` | `#2A2A28` |
| Input border | `--pagekit-ui-border-input` | `#8A94A1` | `#6B665E` |
| Text primary | `--pagekit-ui-text` | `#161B22` | `#F1E2D4` (warm cream) |
| Text secondary (labels) | `--pagekit-ui-text-secondary` | `#4A5563` | `#C4B8AC` |
| Text tertiary (helper, placeholder) | `--pagekit-ui-text-tertiary` | `#6B7480` | `#8C847B` |
| Accent (selection, focus, toggles, drop zone) | `--pagekit-ui-accent` | `#646BF0` | `#8B92FF` |
| Accent soft (drop highlight, selected row) | `--pagekit-ui-accent-soft` | `#EEF0FE` | `#23253F` |
| Primary action bg / fg | `--pagekit-ui-primary` / `--pagekit-ui-on-primary` | `#111318` / `#FFFFFF` | `#F1E2D4` / `#141414` |
| Warning (unsaved changes) | `--pagekit-ui-warning` | `#C2661F` | same |
| Danger / success (validation only) | `--pagekit-ui-danger` / `--pagekit-ui-success` | `#D92D20` / `#12805C` | `#F0645A` / same |
| Focus ring | `--pagekit-ui-focus-ring` | `0 0 0 2px accent` | same |

Dark-mode secondary/tertiary/sunken/input-border values are derived (the research gives only canvas, panel, raised, border, text and accent). Phase 3b checked every pair against WCAG AA (4.5:1 for text, 3:1 for control borders and accent) and adjusted light tertiary (`#8A94A1` → `#6B7480`), input borders (light `#B9C1CA` → `#8A94A1`, dark `#3A3A37` → `#6B665E`) and dark danger (`#F0645A`). `bun run check:contrast` enforces this in CI.

## 3. Typography

UI face: **Inter** (fallback: system grotesk). Numbers and hex: **JetBrains Mono**. pagekit does not bundle fonts. If the host doesn't load them, the stacks fall back to system fonts; an optional `@pagekitjs/editor/fonts.css` is decided in Phase 3b.

| Use | Token | Size / line | Weight | Notes |
|---|---|---|---|---|
| Helper, meta | `text-ui-helper` | 11 / 16 | 400 | tertiary colour |
| Field label | `text-ui-label` | 12 / 16 | 500 | secondary colour |
| Section header | `text-ui-label` | 12 / 16 | 500 | UPPERCASE, `0.04em` tracking (`--pagekit-ui-tracking-section`) |
| Input text, block labels | `text-ui-body` | 13 / 18 | 400 | |
| Tabs, segmented labels | `text-ui-body` | 13 / 18 | 500 | |
| Panel title | `text-ui-title` | 14 / 20 | 600 | |
| Modal title | `text-ui-modal` | 16 / 24 | 600 | |
| Screen title | `text-ui-screen` | 20 / 28 | 600 | |
| Numeric / hex values | `font-ui-mono` + `text-ui-body` | 13 / 18 | 400 | tabular |

## 4. Spacing, radius, elevation

- **Spacing (4px base):** `--pagekit-ui-space-{1,2,3,4,5,6,8}` = 4, 8, 12, 16, 20, 24, 32.
  - Panel padding 16; gap between sections 16; label to input 6 (`--pagekit-ui-label-gap`); gap between field rows 12.
- **Radius:**
  - `xs` 4: chips, dense inputs, Insert rows
  - `sm` 6: buttons, inputs
  - `md` 8: segmented controls, popovers
  - `lg` 12: block cards, theme cards
  - `xl` 16: modals
  - `full`: toggles, pills
- **Elevation:** panels are flat, separated by 1px dividers. Popovers and modals use `--pagekit-ui-shadow-popover` on `raised`. Modal backdrop is `--pagekit-ui-backdrop`.
- **Icons:** 16px outline icons with a 1.5px stroke (lucide). Filled accent icons are used only for block-type identity in the Insert list. Drag handles use a 6-dot grip.

## 5. Layout (1440px reference)

```
┌────────────────────────────────────────────── 48px toolbar ──────────────────────────────────────────────┐
│ breadcrumb · "Unsaved changes"        [▭ ▯ ▯] 1280 × 800        ↶ ↷  [Preview] [Save Draft] [Publish] │
├──────────────┬───────────────────────────────────────────────────────────────────────┬─────────────────┤
│ Insert│Layers│                                                                       │Properties│Theme │ 40px tab bars
│  260px       │                      fluid canvas (min 640px)                         │     296px       │
│  (56px rail  │          neutral surround · device frame · dashed drop zones          │ collapsible     │
│  collapsed)  │                                                                       │ sections        │
└──────────────┴───────────────────────────────────────────────────────────────────────┴─────────────────┘
```

| Region | Token | Spec |
|---|---|---|
| Top toolbar | `--pagekit-ui-toolbar-h` 48px | Panel background, bottom divider. **Left:** breadcrumb (page title / slug, page switcher slot) and save status ("Unsaved changes" in warning colour; Saving… / Saved in tertiary). **Centre:** viewport segmented control (desktop / tablet / mobile icons) plus a mono `W × H` readout. **Right:** Undo / Redo icon buttons, Preview (outline), Save Draft (primary black), Publish (accent). |
| Left panel | `--pagekit-ui-left-w` 260px, collapses to `--pagekit-ui-rail-w` 56px | 40px underline tabs **Insert \| Layers**. Insert: search plus a list/grid segmented toggle (persisted UI state), then either a single-column list of 36px rows (`--pagekit-ui-insert-row-h`) with icon, label and a grip on hover, or a grid of tiles (2 columns at the 260px panel, 3 from a 22rem container; 1.4:1 tiles, `radius-md`, 1px divider border, 20px icon over a 2-line label, hover `subtle` + `border-input`, focus ring accent; arrow keys move in 2D). Both are grouped by category with uppercase section headers. Layers: collapsible tree with eye and trash on hover, selected row in accent-soft. The collapsed rail shows tab icons; clicking the active tab collapses or expands. |
| Canvas | fluid, min `--pagekit-ui-canvas-min-w` 640px (target 55–60% of 1440) | Canvas-colour surround, device frame sized to the viewport with a size label, dashed accent drop zones ("Drag a block here"), and an accent selection outline. |
| Right panel | `--pagekit-ui-right-w` 296px | 40px underline tabs **Properties \| Theme**. Properties: panel title, description, then collapsible sections with 1px dividers (Content, Layout, Typography, Colour, Spacing, Visibility). Empty state: "Select a section or block". Theme: the site-token editor (Phase 6c), with colour tokens as swatch + hex, font and weight selects, size and letter-spacing pair, and an "Advanced" modal for CSS upload and Google Fonts (ref 06). |

Responsive behaviour: below 1100px the right panel becomes an overlay drawer; below 840px the left panel collapses to the rail (this keeps the fold logic from the legacy shell).

## 6. Controls

All controls are `--pagekit-ui-control-h` (32px) unless noted, with text-ui-body text, a 6px radius, a 1px input border, a focus ring on `:focus-visible`, and the sunken background when disabled. Labels sit above the control (6px gap); helper text sits below in tertiary.

| Control | Spec |
|---|---|
| **Text input / textarea** | 32px; 1px `border-input`; radius sm; 8px horizontal padding; placeholder tertiary. Textarea min 3 rows. Error: danger border plus an 11px message. |
| **Number with unit** | Input plus a mono unit suffix (`PX`, `%`, `EM`) inside the right edge. Drag-to-scrub on the label; arrow keys step ±1 (Shift ±10). Paired values (W/H) are joined by a link toggle (tooltip "Lock aspect ratio"). |
| **Select** | Full width, chevron on the right, popover list in raised + shadow, radius md, using the portal container. |
| **Segmented control** | `--pagekit-ui-segmented-h` 28px; radius md; subtle track; active segment filled (panel bg + 1px divider, or accent for toggled modes); inactive segments ghost; labels 13/500 or 16px icons. Used for viewport, Flex/Grid, direction, alignment. |
| **Spacing box** | Box-model diagram: outer margin ring and inner padding ring, with one mono input per side (top/right/bottom/left) on each ring, a centre preview, and a link toggle per ring for equal values. Values accept site spacing tokens. |
| **Slider** | 4px track (`--pagekit-ui-slider-track`) in sunken, accent fill, 14px round thumb (`--pagekit-ui-slider-thumb`) with a panel-colour border, and a mono value input on the right. |
| **Pill toggle** | 28×16 (`--pagekit-ui-toggle-w/h`), radius full; off = sunken track, on = accent track; the white knob animates 120ms. |
| **Checkbox** | 16px (`--pagekit-ui-checkbox`), radius xs; on = primary fill with a white check. |
| **Colour row** | 18px rounded swatch (`--pagekit-ui-swatch`) plus a mono hex input (no `#` typed; shown as a prefix) plus an optional opacity `%` input. Clicking the swatch opens a picker popover (saturation area, hue and alpha sliders, site-token swatches first). |
| **Tabs** | 40px bar, 13/500 labels, active = text primary with a 2px underline (primary in light, cream in dark), inactive = secondary. |
| **Buttons** | 32px, radius sm. Primary: `primary` bg. Accent: `accent` bg (Publish only). Outline: 1px `border-input`. Ghost / icon: 32×32, hover subtle. |
| **Section header** | Uppercase 12/500, tracked, secondary; a chevron to collapse; an optional "+" on the right. |
| **Array (list) field** | Rows in a 1px divider container (radius sm), each with grip, summary and kebab menu (duplicate, delete). "Add item" ghost button. Reorder by drag and by keyboard (Alt+↑/↓). |
| **Object field** | Collapsible group with an indented 1px left rule. |
| **External field** | Readonly summary row with a "Choose…" button that opens a modal picker (search, list, select). |

States for every control: default, hover (border becomes text-tertiary), focus-visible (accent ring), active, disabled, readOnly (no border, subtle bg), error.

- **Scrollbars:** every panel scroll area uses the `pk-scroll` utility: thin (8px in WebKit), transparent track, `border-input` pill thumb that darkens to `text-tertiary` on hover. Light and dark come from the tokens.

## 7. Motion

120ms ease-out for hover, toggle and tab underline; 180ms for panel collapse and popover enter. Respect `prefers-reduced-motion` (no transforms).

## 8. Reference map

| Area | Shots |
|---|---|
| Overall layout, page tree, theme panel, spacing box | 01, 12 |
| Properties panel structure, labels, helper text | 02, 03, 08 |
| Paired numeric inputs with lock, colour + hex | 04, 10 |
| Insert list, drop zones | 05, 09 |
| Theme/advanced modal | 06 |
| Save/publish popover, status | 07 |
| Colour row, border grid, slider | 10 |
| Segmented controls, toggles, collapsible inspector sections | 11, 12 |

Caveat from the research: 7 of 12 shots come from one designer's series (02–08). The palette has been cross-checked against 01, 09, 10, 11 and 12.
