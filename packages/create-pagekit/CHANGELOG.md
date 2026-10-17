# create-pagekit

## 0.1.1

### Patch Changes

- 0760a4d: The bin's shebang line is LF again (0.1.0 shipped `#!/usr/bin/env node\r\n`, which `env` rejects on macOS/Linux when the file is run directly).

## 0.1.0

### Minor Changes

- 14fd812: Phase 8: `@pagekitjs/kit` umbrella package (subpath re-exports + CSS entries), `create-pagekit` scaffolder, `diffPages` and revision Compare (diff summary + read-only preview) in the History panel, `@module` docs for the API reference.

### Patch Changes

- 85bf358: Rename the npm scope from `@pagekit/*` to `@pagekitjs/*` (the `@pagekit` scope is taken). The umbrella package `pagekit` is now `@pagekitjs/kit` (`@pagekitjs/kit/editor`, `@pagekitjs/kit/styles.css`, …). `create-pagekit` stays unscoped and the CLI bin is still `pagekit`. CSS classes and variables (`.pagekit__root`, `--pagekit-*`) are unchanged.
