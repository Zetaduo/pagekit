# Field types (`@pagekitjs/fields`)

All types ship in the `defaultFields` preset (`createPagekit({ presets: [defaultFields, basicBlocks] })`). Each has a
manifest `type`, an options schema (`field.options`), a value schema (`field.value`, used by `validatePage` and the
HTTP handler's `kit` option) and an editor UI built from the DESIGN.md §6 primitives. Pure value helpers (no React)
live in `@pagekitjs/core` so blocks can render values on the server.

| type | options | value | render helper (`@pagekitjs/core`) |
|---|---|---|---|
| `color` | `swatches?: string[]`, `tokens?: boolean \| string[]` (default: all site colour tokens), `alpha?: boolean` | `"#rgb[a]"`, `"#rrggbb[aa]"`, `"token:<name>"` or `""` | `colorCss(v)` → hex or `var(--pagekit-color-<name>)` |
| `spacing` | `rings?: ("margin"\|"padding")[]`, `steps?: string[]`, `auto?: boolean` (margins, default true) | `{ margin?, padding? }`, each `{ top, right, bottom, left }` of token steps (`0 1 2 3 4 6 8 12 16 24`) or `auto` | `spacingStyle(v)` → inline style with `var(--pagekit-space-N)` |
| `typography` | `hide?: (…)[]`, `sample?: string` | `{ preset?, family?, size?, weight?, lineHeight?, letterSpacing?, italic?, uppercase? }` (token scales; explicit properties override the preset) | `typographyStyle(v)`, `TYPE_PRESETS` |
| `image` (media) | `dimensions?: boolean`, `focal?: boolean`, `placeholder?: boolean`, `accept?: "image" \| "video" \| "both"` (omit or `"image"`: images only) | `{ src, alt?, width?, height?, focal?: { x, y }, mediaId? }` (0–1) or `null`. With a media library the preview opens the modal (X clears it); otherwise upload via `Transport.uploadAsset`. Focal point picker (click/drag; arrows nudge, Shift = 10%) when there is no library | `focalPosition(focal)` → `object-position` |
| `link` | `pages?`, `advanced?: boolean`, `providers?: string[]` | `{ href, target?, anchor?, rel?, title?, ref? }` or `null`. Grouped picker over [link providers](../guides/link-providers.md) (pages via `Transport.listPages` built in); manual URLs always work | `linkProps(v)` → safe `href` (+`#anchor`), `target`, `rel` (adds `noopener noreferrer` for new tabs), `title`; unsafe schemes become `#` |
| `icon` | `icons?: string[]` | lucide name or `""`. Search (spaces match dashes), keyboard grid (arrows, Home/End, Enter picks the first result) | `IconGlyph` in blocks |
| `responsive` | `field` (any field config), `breakpoints?: ("sm"\|"md"\|"lg")[]` | `{ base, sm?, md?, lg? }` (mobile first; theme breakpoints 640/768/1024) | `valueAt(v, width)`, `responsiveVars(name, v)`; blocks use `rvars` + literal classes (`rcols`) |
| `code` | `language?`, `rows?`, `maxLength?` | string. The editor (line gutter, Tab/Shift-Tab indent, Enter keeps indentation) is a lazy chunk | – |
| `date` | `time?: boolean`, `min?`, `max?`, `locale?` | `YYYY-MM-DD`, or ISO 8601 with offset when `time` | `formatDate(iso, locale, withTime)` (date-only values are UTC-safe) |
| `gradient` | `maxStops?` | `{ kind: "linear"\|"radial", angle, stops: [{ color, at }] }` (colours accept tokens) or `null` | `gradientCss(v)` |
| `shadow` | `custom?: boolean` | `"none"\|"sm"\|"md"\|"lg"` (tokens) or `{ layers: [{ x, y, blur, spread, color, inset? }] }` | `shadowCss(v)` |
| `animation` | `stagger?`, `parallax?`, `interactions?: boolean` | `{ preset, trigger?: "load"\|"in-view"\|"scroll", duration?, delay?, easing? (preset or `cubic-bezier()`), stagger?, parallax? (-1…1), hover?, tap?, spring? }` or `null`. Controls are a lazy chunk; replay button + live preview in the canvas | `animationAttrs(v)`, `animationItemAttrs(i)`, `parallaxAttrs(v)` (see [Motion](#motion)) |
| `rich-text` | `headings?: number[]` (default `[2, 3, 4]`, `[]` hides them), `images?: boolean` (default true), `rows?` | ProseMirror JSON `{ type: "doc", content }`, or a legacy plain string. Tiptap 3 editor (lazy chunk) with a toolbar: text style, bold/italic/underline/strike/code, link (the `link` field + providers), lists, quote, code block, align, image (media modal), clear | `renderRichText(v)` / `<RichText value>`: allow-listed nodes, marks and attributes, `isSafeHref` links, safe image sources; RSC-safe, no editor JS |

## Motion

The `animation` field (#27) is applied with helpers from `@pagekitjs/core`; the runtime is CSS in `@pagekitjs/blocks`:

- `animationAttrs(value)` returns `data-pk-anim`, `data-pk-trigger`, `data-pk-hover`/`-tap`/`-spring` and `--pk-anim-*`
  variables (untrusted values are clamped/allow-listed). It never emits inline opacity or transforms, so server HTML
  is the final state: content is visible without JS or CSS support.
- `load` plays a time-based CSS animation; `in-view` and `scroll` use native `animation-timeline: view()` under
  `@supports` (zero JS). Browsers without scroll timelines get a lazily loaded island (IntersectionObserver reveals,
  `motion` `scroll()` parallax) through `MotionRuntime`, which `PagekitRoot` renders (custom roots should render it).
- Everything that moves sits under `@media (prefers-reduced-motion: no-preference)`; the island doesn't load either.
- Hover/tap use the `translate`/`scale`/`rotate` properties (CSS transitions). `spring: true` opts into a small lazy
  `motion` island (`hover()`/`press()` with spring physics).
- Editor canvas: animations are paused (final state) while editing; the header's "Play animations" toggle or
  Puck's interactive preview plays them. The field's replay button and every change to the entrance replay the
  selected block.

## Rich text (#29)

`rich-text` stores **ProseMirror JSON**, the same document model Puck's own `richtext` field uses through Tiptap. The
field depends on the Tiptap 3 packages Puck already resolves (`^3.11`), so hosts get one copy. The editor and toolbar
are a lazy chunk (`rich-text-editor.js`); the eager fields bundle stays within its budget.

- **Rendering:** `renderRichText(value, { headings? })` (or `<RichText value />`) in `@pagekitjs/core` walks the JSON
  into React elements. It never uses `dangerouslySetInnerHTML`. Only known nodes (paragraph, heading, lists, quote,
  code block, hard break, rule, image) and marks (bold, italic, underline, strike, code, link) are rendered; unknown
  nodes keep their text, unknown marks and attributes are dropped, link hrefs must pass `isSafeHref`, and image
  sources must be `http(s)`, `/` or `data:image/`. It imports nothing from Tiptap, so it works in Server Components.
- **Back-compat, no migration:** a plain string (for example a former `textarea` value) is a valid value. It renders
  exactly as before and becomes a document only when someone edits it. Selecting a block does not rewrite it. To
  convert in bulk, `plainTextToDoc(text)` makes one paragraph per line.
- **Text block:** `Text.text` is a `rich-text` field (it was a `textarea`). Strings still render as one `<p>` with
  line breaks kept; documents render inside a `.pk-prose` `<div>`. Inline canvas editing for `Text` is not available
  for rich values yet (edit in the inspector). `Paragraph` keeps Puck's `richtext` field (HTML string, inline editing).
- Helpers: `isRichTextDoc`, `isRichTextEmpty`, `richTextToPlainText` (search, summaries), `isSafeImageSrc`.

## Reset to default

Inside the editor every top-level block prop and page meta field shows a reset button in its label row when its value
differs from the component's `defaultProps` (page meta: `pageMeta` defaults). Custom shells get it for free through
`FieldShell`; outside the editor provide one with `FieldResetProvider`.

## Screenshots

`apps/catalogue/fields.html` renders every field (built-ins and the types above) in default / error / disabled; the
Playwright `field-states.visual.spec.ts` captures default, hover, focus, error and disabled in both editor themes,
plus the colour and icon pickers open and the link "Advanced" section.
