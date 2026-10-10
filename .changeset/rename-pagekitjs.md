---
"@pagekitjs/core": patch
"@pagekitjs/render": patch
"@pagekitjs/editor": patch
"@pagekitjs/fields": patch
"@pagekitjs/blocks": patch
"@pagekitjs/persistence": patch
"@pagekitjs/cli": patch
"@pagekitjs/kit": patch
"create-pagekit": patch
---

Rename the npm scope from `@pagekit/*` to `@pagekitjs/*` (the `@pagekit` scope is taken). The umbrella package `pagekit` is now `@pagekitjs/kit` (`@pagekitjs/kit/editor`, `@pagekitjs/kit/styles.css`, …). `create-pagekit` stays unscoped and the CLI bin is still `pagekit`. CSS classes and variables (`.pagekit__root`, `--pagekit-*`) are unchanged.
