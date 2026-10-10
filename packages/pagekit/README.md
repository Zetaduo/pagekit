# pagekit

One install for the whole kit. Each subpath re-exports a `@pagekit/*` package:

| Import | Same as |
|---|---|
| `pagekit/core` | `@pagekit/core` |
| `pagekit/editor` (+ `pagekit/editor.css`, `pagekit/fields.css`) | `@pagekit/editor` |
| `pagekit/render` | `@pagekit/render` |
| `pagekit/blocks` (+ `pagekit/styles.css`, `styles.important.css`, `styles.no-preflight.css`, `theme.css`) | `@pagekit/blocks` |
| `pagekit/fields` | `@pagekit/fields` |
| `pagekit/persistence` (+ `/testing`) | `@pagekit/persistence` |

The CLI is separate: `bunx @pagekit/cli`. See https://github.com/Zetaduo/pagekit.
