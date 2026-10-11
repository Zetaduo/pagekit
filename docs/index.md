# pagekit

pagekit is a page builder kit for React apps. It is built on [Puck](https://puckeditor.com) and gives you:

- **An editor** (`@pagekitjs/editor`) with a polished custom UI, advanced fields, revision history (with compare and preview), a theme builder, autosave and conflict handling.
- **RSC-safe rendering** (`@pagekitjs/render`) for public pages. It ships no editor code.
- **A block library** (`@pagekitjs/blocks`) covering layout, typography, media, and marketing sections (hero, pricing, FAQ, forms…). All of it is token-driven and themeable.
- **Persistence contracts** (`@pagekitjs/persistence`): bring your own database through `Storage`, and your own HTTP layer through `createRequestHandler` and `fetchTransport`. Contract test suites are included.
- **Codegen** (`@pagekitjs/cli`): it discovers your blocks and fields, runs migrations and imports legacy data.

All CSS is scoped to `.pagekit__root`, so it never leaks into your app. The [host matrix](guides/css-hosts.md) proves this in both directions.

**Start here:** [Getting started](getting-started.md), then read the guides on [the editor](guides/editor.md), [error handling](guides/error-handling.md), [permissions](guides/permissions.md), [media](guides/media.md), [hosting CSS](guides/css-hosts.md) and [upgrading](guides/upgrade.md). Framework recipes are under [Recipes](recipes/README.md). The full API is in the [API reference](api/index.html).
