# @pagekitjs/kit

One install for the whole kit. Each subpath re-exports a `@pagekitjs/*` package:

| Import | Same as |
|---|---|
| `@pagekitjs/kit/core` | `@pagekitjs/core` |
| `@pagekitjs/kit/editor` (+ `@pagekitjs/kit/editor.css`, `@pagekitjs/kit/fields.css`) | `@pagekitjs/editor` |
| `@pagekitjs/kit/render` | `@pagekitjs/render` |
| `@pagekitjs/kit/blocks` (+ `@pagekitjs/kit/styles.css`, `styles.important.css`, `styles.no-preflight.css`, `theme.css`) | `@pagekitjs/blocks` |
| `@pagekitjs/kit/fields` | `@pagekitjs/fields` |
| `@pagekitjs/kit/persistence` (+ `/testing`) | `@pagekitjs/persistence` |

The CLI is separate: `bunx @pagekitjs/cli`. See https://github.com/Zetaduo/pagekit.
