# pagekit editor design spec

Status: v2 (Oct 10, 2026; fields v2 / #25: palette, inspector anatomy and controls updated from [`inspiration/fields-v2/`](inspiration/fields-v2/)). v1: Source: the research in [`inspiration/REPORT.md`](inspiration/REPORT.md) and the 12 reference shots in `inspiration/`. This spec is the source of truth for the editor chrome and the UI-first field kit (roadmap Phase 3b). Implementation tokens: [`tooling/tokens/editor-ui.css`](../../tooling/tokens/editor-ui.css) (`--pagekit-ui-*`).

> **Two token sets, never mixed.**
> - `--pagekit-ui-*` (this document): the **editor's own UI** (toolbar, panels, fields, popovers). Fixed by design and not user-editable. Tailwind utilities: `bg-ui-*`, `text-ui-*`, `border-ui-*`, `rounded-ui-*`, `font-ui-*`, `text-ui-<size>`, `shadow-ui-popover`.
> - `--pagekit-color-*`, `--pagekit-font-*`, … (`tooling/tokens/tokens.css`): the **site theme**. These style rendered pages and blocks and are edited by the theme builder (Phase 6c). Utilities: `*-pk-*`.
>
> Blocks never use `ui` tokens, and editor chrome never uses site tokens (except inside the canvas preview, which shows the site). `check-css-scope` fails if `--pagekit-ui-*` shows up in block CSS.

## 1. Principles

1. **Dense and calm.** 28px controls (32px buttons), a 4px grid and neutral surfaces, so the canvas carries the colour.
2. **Accent is for selection, not action.** Violet `#6E4BF5` (dark `#7C48FF`, sampled from Steve's reference inspector) marks selection, focus, active drop zones, toggles, the padding box and active icon segments. Primary actions (Save Draft, Save Changes) use near-black `#111318`. Publish is the only accent-coloured button.
3. **Numbers are mono.** Numeric, unit and hex values use JetBrains Mono so columns line up.
4. **Every panel answers "what is this?"** Each one has a heading, a short description, the fields, helper text and microcopy (ref 08).
5. **Both themes come from the same tokens.** Dark mode only swaps values (`[data-theme=dark]`), never structure.

## 2. Colour

| Role | Token | Light | Dark |
|---|---|---|---|
| Canvas surround / app background | `--pagekit-ui-canvas` | `#F4F5F7` | `#0A0A0A` |
| Panel | `--pagekit-ui-panel` | `#FFFFFF` | `#131313` |
| Subtle / hover | `--pagekit-ui-subtle` | `#F3F4F6` | `#1C1C1E` |
| Sunken (input wells, segmented tracks, slider track) | `--pagekit-ui-sunken` | `#ECEEF2` | `#0C0C0C` |
| Raised (popover, modal, active segment) | `--pagekit-ui-raised` | `#FFFFFF` | `#1C1C1E` |
| Divider | `--pagekit-ui-divider` | `#E4E6EA` | `#262628` |
| Input border (hover, off switch track) | `--pagekit-ui-border-input` | `#8A919E` | `#636369` |
| Text primary | `--pagekit-ui-text` | `#15171C` | `#ECECEE` |
| Text secondary (labels) | `--pagekit-ui-text-secondary` | `#4B5060` | `#A5A4A7` |
| Text tertiary (inline labels, helper, placeholder) | `--pagekit-ui-text-tertiary` | `#656A79` | `#8B8A90` |
| Accent (selection, focus, toggles, drop zone) | `--pagekit-ui-accent` | `#6E4BF5` | `#7C48FF` |
| Accent as text | `--pagekit-ui-accent-text` | `#5F3CE6` | `#A283FF` |
| Accent soft (drop highlight, selected row, token chip) | `--pagekit-ui-accent-soft` | `#F0ECFE` | `#2A2142` |
| Primary action bg / fg | `--pagekit-ui-primary` / `--pagekit-ui-on-primary` | `#111318` / `#FFFFFF` | `#ECECEE` / `#131313` |
| Warning (unsaved changes) | `--pagekit-ui-warning` | `#C2661F` | same |
| Danger / success (validation only) | `--pagekit-ui-danger` / `--pagekit-ui-success` | `#D92D20` / `#12805C` | `#F0645A` / `#3FBF8A` |
| Focus ring | `--pagekit-ui-focus-ring` | `0 0 0 2px accent` | same |

**Fields v2 (#25) palette.** The dark theme moved from warm (cream text on `#141414`) to the neutral greys of Steve's reference (panel `#131313`, wells `#0C0C0C`, active cells `#1C1C1E`); light follows SlothUI (white panel, `#ECEEF2` wells). The violet was sampled from the reference's link button and active alignment icon (`#7C48FF`) and darkened slightly for light (`#6E4BF5`, 5.3:1 with white). Inputs are **filled wells** with a transparent border that shows `border-input` on hover and the accent on focus; they are identified by the well, the label and the value, as in both references. The off switch track uses `border-input`, so it keeps 3:1 against the panel.

Dark-mode secondary/tertiary/sunken/input-border values are derived (the research gives only canvas, panel, raised, border, text and accent). Phase 3b checked every pair against WCAG AA (4.5:1 for text, 3:1 for control borders and accent) and adjusted light tertiary (`#8A94A1` → `#6B7480`), input borders (light `#B9C1CA` → `#8A94A1`, dark `#3A3A37` → `#6B665E`) and dark danger (`#F0645A`). `bun run check:contrast` enforces this in CI. Fields v2 adds pairs: secondary/tertiary text on `sunken` (labels and values inside wells), `accent-text` on panel/raised, `on-accent` on `accent-strong`, and the accent on `sunken`.

## 3. Typography

UI face: **Inter** (fallback: system grotesk). Numbers and hex: **JetBrains Mono**. pagekit does not bundle fonts. If the host doesn't load them, the stacks fall back to system fonts; an optional `@pagekitjs/editor/fonts.css` is decided in Phase 3b.

| Use | Token | Size / line | Weight | Notes |
|---|---|---|---|---|
| Helper, meta | `text-ui-helper` | 11 / 16 | 400 | tertiary colour |
| Field label (stacked) | `text-ui-label` | 12 / 16 | 500 | secondary colour |
| Field label (inline row, in-input prefix) | `text-ui-label` | 12 / 16 | 400 | tertiary colour |
| Inspector section header | `text-ui-body` | 13 / 18 | 500 | primary colour, caret left (fields v2) |
| Panel group header (Insert) | `text-ui-label` | 12 / 16 | 500 | UPPERCASE, `0.04em` tracking (`--pagekit-ui-tracking-section`) |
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
| Right panel | `--pagekit-ui-right-w` 296px | 40px underline tabs **Properties \| Theme**. Properties: the block title row, then collapsible caret sections (see §6.1). Empty state: "Select a section or block". Theme: the site-token editor (Phase 6c), with colour tokens as swatch + hex, font and weight selects, size and letter-spacing pair, and an "Advanced" modal for CSS upload and Google Fonts (ref 06). |

Responsive behaviour: below 1100px the right panel becomes an overlay drawer; below 840px the left panel collapses to the rail (this keeps the fold logic from the legacy shell).

### 5.1 Block chrome (#16)

The canvas page stays un-dimmed; accent appears only for selection. All pieces use `--pagekit-ui-*` tokens and are measured against the canvas viewport so nothing is clipped.

| State | Spec |
|---|---|
| Idle | No chrome. |
| Hover | 1px solid `accent` at 50%, inset; no fill, no toolbar. |
| Selected | 2px solid `accent`, inset. **Label tab** flush on the top-left corner, above the outline: 20px high, `accent-strong` fill, `on-accent` 11/500 text, 12px block icon + label, top radius `xs`. **Toolbar** pill on the top edge, centred: 28px, `raised` fill, 1px `divider` border, `shadow-popover`, `radius-full`; 24×22 icon buttons: Insert after (+), Select parent, Duplicate, Delete. **Reorder rail** outside the left edge, vertically centred: up / grip / down pill, same surface as the toolbar. |
| Nested selection | The selected child gets the full selected treatment; its parent gets a 1px dashed `accent` 45% outline, and the toolbar shows Select parent. |
| Dragging | Puck's ghost; the target slot gets a 2px dashed accent outline and `accent-soft` fill (only while dragging). |

Collision rules: when the block touches the page top, the tab moves inside the outline (bottom-right radius) and the toolbar sits inside below it. The toolbar steps right of the tab on narrow blocks and is clamped 4px inside the canvas. The rail goes outside left, else outside right, else inside top-left (below an inside tab). Fade-in 120ms, none under `prefers-reduced-motion`.

## 6. Controls (fields v2, #25)

References: [`01-steve-reference-dark-inspector.png`](inspiration/fields-v2/01-steve-reference-dark-inspector.png) (primary) and [`02-slothui-page-builder.jpg`](inspiration/fields-v2/02-slothui-page-builder.jpg) (light variant). Magicweb is a loose field reference only: no black tab bar, no white sections.

### 6.1 Inspector anatomy

```
┌ Properties │ Page ─────────────────────────┐  40px tabs
│ [H] Heading                           ⋯   │  44px block title row: icon, name (description as tooltip), ⋯ = block menu
├───────────────────────────────────────────┤
│ ⌄ Content                                 │  36px section header (13/500, caret), 1px divider above
│   Text      [Build pages, not tickets   ] │  inline row: 76px muted label + 28px control
│   Level     [H1                       ⌄ ] │
│ ⌄ Typography                              │
│   Align     [ ≡ | ≡ | ≡ ]                 │  icon segmented, active cell filled + violet icon
│ › Spacing                                 │  collapsed (state persisted per section title, #19 UI store)
└───────────────────────────────────────────┘
```

- **Sections.** Fields are grouped into collapsible caret sections in the order Content, Layout, Size, Spacing, Typography, Background, Border, Effects, then any custom section in first-seen order. A field picks its section with `section` in a manifest (or `metadata.pagekit.section` in code; blocks use the `section()` helper). Without one, the editor infers it from the prop name and type (`padding*`/`gap`/spacing → Spacing, colour/gradient/`background` → Background, `radius`/`border` → Border, shadow/`opacity` → Effects, `width`/`height`/`min*`/`max*` → Size, `align`/`direction`/`columns` → Layout, everything else → Content). Grouping only reorders the inspector; stored data is untouched.
- **Collapse state** is UI state (`inspector.section.<Title>`), shared by every block with that section and persisted with the rest of the editor UI state.
- **Block title row:** the block's icon and label, and a ⋯ button that opens the canvas block menu (duplicate, copy/paste, insert, move, select parent, delete) anchored under it. Hidden when `contextMenu={false}`.
- **Grid.** The field list is a 2-column grid with an 8px gap; rows span both columns except half-width fields (`width: "half"`), which pair up (W/H, Min/Max, X/Y).

### 6.2 Rows

| Layout | When | Spec |
|---|---|---|
| **Inline** (default for text, number, select, segmented radio, switch, colour, icon, date) | single-value controls | `--pagekit-ui-label-w` 76px label (12/400 tertiary, truncates) + control; helper/error under the control column. Reset-to-default sits after the label. |
| **Stacked** (textarea, rich text, array, object, external, image, link, spacing, typography, gradient, shadow, code, responsive; text with a counter) | composite editors | label above (12/500 secondary), 6px gap. |
| **Half / bare** (`width: "half"`) | paired values | no outer label: the label is a muted prefix inside the well (`W 462`), still drag-to-scrub; the input carries the label as its accessible name. |

Override per field with `layout: "inline" | "stacked"` (manifest) or `metadata.pagekit.layout`. Custom field types declare a default with `defineField({ layout })`.

### 6.3 Control specs

All controls are `--pagekit-ui-control-h` (28px), 13px text, radius sm, a filled `sunken` well with a transparent 1px border (`border-input` on hover, accent + 25% accent ring on focus-visible, danger when invalid), and 50% opacity when disabled. Read-only drops the well.

| Control | Spec |
|---|---|
| **Text input / textarea** | 28px well, 8px padding, placeholder tertiary. Textarea min 3 rows. |
| **Number with unit** | Mono value, unit suffix (`PX`, `%`) inside the right edge. Drag-to-scrub on the label (or the in-input prefix for half-width pairs); ↑/↓ ±step (Shift ×10). |
| **Slider** (`metadata.pagekit.control: "slider"` with min/max) | 4px `sunken` track with an accent fill, 14px panel-coloured thumb with a 2px accent ring, then a 64px mono value input. A native range input keeps keyboard/AT support. Also used for the colour picker's alpha. |
| **Select** | Well with a 14px chevron; listbox popover in raised + shadow, 28px options, check on the selected one. |
| **Segmented (text)** | 28px `sunken` track, 2px inset; cells 12/500 tertiary; the active cell is **filled** (`raised` + hairline + soft shadow) with primary text. Used for Display (Block/Flex/Grid/None), viewport, presets. Radio fields with ≤4 short options render this way. |
| **Segmented (icon)** | Same track; 15px lucide icons; the active icon turns `accent-text`. Options name an icon with `icon` (`align-left`, `eye-off`, `crop`…), or well-known values get one (left/center/right/justify, visible/hidden/clip/scroll). Each cell's label is its accessible name and tooltip. |
| **Switch** | 30×18, radius full; off = `border-input` track, on = accent; 14px white knob slides 120ms. Boolean radios (the manifest `toggle` sugar) render as a switch in an inline row. |
| **Spacing box** | Nested box model: an outer **dashed** margin box and an inner **solid accent** padding box (accent-soft tint), a value on every side shown in px (token steps × 4) with **Auto** for margins, 7px square **handles** on each edge that scrub a side by dragging (8px per step, outward = larger), and a centre **link toggle** (filled accent when linked) that makes every side of a ring follow the one you edit. Each value is a native select (keyboard + screen reader). Replaces the v1 ring editor; the value shape is unchanged. |
| **Colour row** | One well: 20px swatch (opens the picker), `#` + mono hex, and an alpha readout after a hairline. A site token shows as an accent-soft **token chip** with a detach ×. |
| **Typography row** | Family select (full width), then Weight + Size and Line + Tracking pairs, then a Style row of icon toggles (italic, uppercase). |
| **Effect rows** (shadow) | Preset segmented (None/SM/MD/LG) beside a mini preview, then a "Box shadows" header with **+** (up to 4 layers). Each layer is a row (caret, colour dot, `x y blur spread` summary, −); expanded it shows paired X/Y and Blur/Spread cells with in-well labels, the colour row and an Inset switch. |
| **Checkbox** | 16px (`--pagekit-ui-checkbox`), radius xs; on = primary fill with a white check. |
| **Tabs** | 40px bar, 13/500 labels, active = text primary with a 2px underline, inactive = secondary. |
| **Buttons** | 32px, radius sm. Primary: `primary` bg. Accent: `accent` bg (Publish only). Outline: 1px `border-input`. Ghost / icon: 28–32px square, hover subtle. |
| **Array (list) field** | Rows in a 1px divider container (radius sm), each with grip, summary and kebab menu (duplicate, delete). "Add item" ghost button. Reorder by drag and by keyboard (Alt+↑/↓). |
| **Object field** | Collapsible group with an indented 1px left rule. |
| **External field** | Readonly summary row with a "Choose…" button that opens a modal picker (search, list, select). |

States for every control: default, hover, focus-visible (accent ring), active, disabled, readOnly, error. Every field state has light and dark visual baselines (`apps/catalogue/e2e/field-states.visual.spec.ts`, including the v2 variants toggle, slider, display, overflow and pair).

- **Scrollbars:** every panel scroll area uses the `pk-scroll` utility: thin (8px in WebKit), transparent track, `border-input` pill thumb that darkens to `text-tertiary` on hover. Light and dark come from the tokens.

### 6.4 Deferred from the references

Selector/class chips with a dropdown (Steve's "Selector" section), Transition / Transforms / Filters / Backdrop-filter effect rows, and Position/X/Y controls need block props that don't exist yet; the row patterns above (token chip, "+" effect rows, half-width pairs) are what they will use.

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
| Fields v2: inspector anatomy, box-model spacing, rows, palette | `fields-v2/01` (dark, primary), `fields-v2/02` (light) |

Caveat from the research: 7 of 12 shots come from one designer's series (02–08). The palette has been cross-checked against 01, 09, 10, 11 and 12.
