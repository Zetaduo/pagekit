---
"@pagekitjs/core": minor
"@pagekitjs/editor": minor
"@pagekitjs/blocks": minor
"@pagekitjs/fields": minor
---

Native custom field types: `defineField` now takes `render` (receiving `ctx.portalContainer`), plus `createFieldRegistry` (native/fallback modes) in core and `createFieldTypesPlugin` in the editor. Adds the `pageRoot` preset to blocks, and fixes missing `--pagekit-*` token defaults in the compiled CSS.
