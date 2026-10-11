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
| `image` (media) | `dimensions?: boolean`, `focal?: boolean` | `{ src, alt?, width?, height?, focal?: { x, y } }` (0–1) or `null`. Upload via `Transport.uploadAsset`, URL fallback, focal point picker (click/drag; arrows nudge, Shift = 10%) | `focalPosition(focal)` → `object-position` |
| `link` | `pages?`, `advanced?: boolean`, `providers?: string[]` | `{ href, target?, anchor?, rel?, title?, ref? }` or `null`. Grouped picker over [link providers](../guides/link-providers.md) (pages via `Transport.listPages` built in); manual URLs always work | `linkProps(v)` → safe `href` (+`#anchor`), `target`, `rel` (adds `noopener noreferrer` for new tabs), `title`; unsafe schemes become `#` |
| `icon` | `icons?: string[]` | lucide name or `""`. Search (spaces match dashes), keyboard grid (arrows, Home/End, Enter picks the first result) | `IconGlyph` in blocks |
| `responsive` | `field` (any field config), `breakpoints?: ("sm"\|"md"\|"lg")[]` | `{ base, sm?, md?, lg? }` (mobile first; theme breakpoints 640/768/1024) | `valueAt(v, width)`, `responsiveVars(name, v)`; blocks use `rvars` + literal classes (`rcols`) |
| `code` | `language?`, `rows?`, `maxLength?` | string. The editor (line gutter, Tab/Shift-Tab indent, Enter keeps indentation) is a lazy chunk | – |
| `date` | `time?: boolean`, `min?`, `max?`, `locale?` | `YYYY-MM-DD`, or ISO 8601 with offset when `time` | `formatDate(iso, locale, withTime)` (date-only values are UTC-safe) |
| `gradient` | `maxStops?` | `{ kind: "linear"\|"radial", angle, stops: [{ color, at }] }` (colours accept tokens) or `null` | `gradientCss(v)` |
| `shadow` | `custom?: boolean` | `"none"\|"sm"\|"md"\|"lg"` (tokens) or `{ layers: [{ x, y, blur, spread, color, inset? }] }` | `shadowCss(v)` |

## Reset to default

Inside the editor every top-level block prop and page meta field shows a reset button in its label row when its value
differs from the component's `defaultProps` (page meta: `pageMeta` defaults). Custom shells get it for free through
`FieldShell`; outside the editor provide one with `FieldResetProvider`.

## Screenshots

`apps/catalogue/fields.html` renders every field (built-ins and the types above) in default / error / disabled; the
Playwright `field-states.visual.spec.ts` captures default, hover, focus, error and disabled in both editor themes,
plus the colour and icon pickers open and the link "Advanced" section.
