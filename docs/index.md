# pagekit

pagekit is a page builder kit for React apps. It is built on [Puck](https://puckeditor.com) and gives your team a visual editor that stays inside your design system: editors compose pages from your blocks, developers own the components and the data, and nothing ships editor code to the public site.

Editors get a polished canvas with insert panel, layers, inspector and viewports, plus revision history with compare and preview, autosave with conflict handling, a media library, and a theme builder that edits your design tokens as data. Developers get RSC-safe rendering for public pages, a manifest-driven component system (drop a `blocks/hero/` folder with a `component.yaml` into the host app and it appears in the editor), CLI codegen that writes a typed registry, and persistence contracts (`Storage` for any database, `Transport` plus `createRequestHandler` for any HTTP layer) with contract test suites included.

All CSS is scoped to `.pagekit__root`, so it never leaks into your app. The [host matrix](guides/css-hosts.md) proves this in both directions.

**Start here:** [Getting started](getting-started.md), then read the guides on [the editor](guides/editor.md), [error handling](guides/error-handling.md), [permissions](guides/permissions.md), [media](guides/media.md), [hosting CSS](guides/css-hosts.md) and [upgrading](guides/upgrade.md). Framework recipes are under [Recipes](recipes/README.md). The full API is in the [API reference](api/index.html).
