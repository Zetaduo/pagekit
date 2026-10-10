# Site theme (theme builder)

A site theme is a JSON document validated by `ThemeSchema` (`@pagekitjs/core`; JSON Schema at
`@pagekitjs/core/schema/theme.schema.json`). It maps 1:1 to the `--pagekit-*` CSS variables the blocks use.

| Group | Keys | Variables |
|---|---|---|
| `colors.light` / `colors.dark` | primary, primary-fg, secondary, secondary-fg, accent, bg, fg, muted, muted-fg, surface, border (`#rrggbb`) | `--pagekit-color-*` (the page's `data-theme` picks the set) |
| `typography` | `sans`, `serif`, `mono` (font stacks), `heading` (`sans`/`serif`/`mono`), `headingWeight` (500–800), `baseSize` (px) | `--pagekit-font-*`, `--pagekit-heading-weight`, `--pagekit-text-base` |
| `spacing.unit` | px per step | `--pagekit-space-{1,2,3,4,6,8,12,16,24}` = step × unit |
| `radius` | sm, md, lg, xl | `--pagekit-radius-*` |
| `shadows` | sm, md, lg | `--pagekit-shadow-*` |
| `breakpoints` | sm < md < lg (px) | `--pagekit-breakpoint-*`; also editor viewports + responsive field labels |
| `containers` | sm, md, lg, xl | `--pagekit-container-*` |

Presets: `THEME_PRESETS` (default, ocean, forest, sunset, mono). Every preset meets WCAG AA (4.5:1) for the
`CONTRAST_PAIRS` text pairs in both modes, and the test suite checks this.

## Helpers
- `parseTheme(jsonOrObject)` validates the document and throws one readable error that lists every issue. `themeToJson(theme)` exports it.
- `themeVars(theme, mode)` returns the variable map. `<PageRender siteTheme={theme}>` and the `pageRoot` preset apply it inline.
- `themeToCss(theme, selector?)` returns a `.pagekit__root { … }` / `[data-theme="dark"]` block that hosts can inline, with no rebuild.
- `themeToTailwind(theme)` returns an `@theme { --breakpoint-pk-* }` block for host Tailwind builds, because media queries can't use variables. Pair it with `@pagekitjs/blocks/theme.css`, which is the `pk-*` utility map (colours, fonts, radius, shadows, containers, spacing, `text-pk-base`).
- `contrastRatio(a, b)` returns the WCAG contrast ratio of two colours.

## Persistence
`Storage.getTheme()` / `saveTheme(theme, expectedRevision, by?)` are optional and hold one theme per storage.
The first save uses revision 0, and a stale revision throws `ConflictError`. `runStorageContract` and
`runTransportContract` test them. Over HTTP, `GET /theme` is a public read (`view`) and `PUT /theme` (`theme`)
validates the body with the schema. `fetchSiteTheme({ baseUrl })` reads the theme for public rendering.

## Editor
The **Theme** rail tab edits the theme live through render metadata, so the canvas updates instantly. The Colors
section switches between the Light and Dark sets and previews that set in the canvas while the tab is open. The tab
also has hex inputs with swatch pickers, contrast checks, font selects, a heading family and weight, scales,
per-token reset (to the preset the theme is named after), and Export (file) / Import (file or paste, validated).
Saving is debounced and serialised through `Transport.saveTheme`. Without it, the theme is edited locally
(`PageEditor siteTheme` / `onThemeChange`) and can be exported.
