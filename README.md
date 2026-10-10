# pagekit

An npm-installable, backend-agnostic page builder on [Puck](https://puckeditor.com) (`@puckeditor/core` 0.23.x, peer dependency).

> **Status:** early scaffold (pre-alpha). Package names are placeholders. See [`docs/roadmap.md`](docs/roadmap.md).

## Quick start

```sh
npm create pagekit@latest my-site   # Vite + React app with the editor and public render
```

Or `npm install @pagekitjs/kit @puckeditor/core` in an existing app. See [Getting started](docs/getting-started.md); the docs site (guides plus the TypeDoc API reference) builds from `apps/docs` (`bun run --filter @pagekitjs/docs build`).

## Packages

| Package | Description |
|---|---|
| `@pagekitjs/core` | Component/field definitions, Zod manifest schema (+ JSON Schema), `createPagekit`, envelope types |
| `@pagekitjs/persistence` | `Storage`/`Transport` contracts, reference adapters, `createRequestHandler`, contract tests |
| `@pagekitjs/render` | RSC-safe `<PageRender>` and `resolvePage` |
| `@pagekitjs/editor` | `<PageEditor>` on Puck composition mode, scoped portals |
| `@pagekitjs/blocks` | Default block library (precompiled, scoped CSS) |
| `@pagekitjs/fields` | Default custom field types |
| `@pagekitjs/kit` | Umbrella: `@pagekitjs/kit/editor`, `@pagekitjs/kit/render`, `@pagekitjs/kit/styles.css`… re-export the scoped packages |
| `create-pagekit` | `npm create pagekit` scaffolder (Vite + React template) |
| `@pagekitjs/cli` | `pagekit generate [--watch] [--check]` / `validate` / `new` / `migrate` / `import`: block + field discovery, typed registry codegen (+ `Register`), batch migrations and legacy import ([recipes](docs/recipes/README.md) for Vite, Next, Bun, glob) |

Private example hosts (host code, not published): `apps/example-vite-hono` (Vite SPA editor + Hono + Drizzle/SQLite, SSR public pages) and `apps/example-next` (Next 16 App Router route handler + RSC public pages). Both run the same E2E: edit → autosave → publish → public page, plus the conflict flow.

## Development

Requires [Bun](https://bun.sh) 1.4.x (Node ≥ 22 recommended for Vite/Vitest).

```sh
bun install
bun run build
bun run typecheck
bun run test
bun run check:css-scope
```

All pagekit CSS is scoped under `.pagekit__root` (Tailwind CSS v4 + `postcss-prefixwrap`), so it never leaks into the host app. See [AGENTS.md](AGENTS.md) for architecture and conventions, and [RELEASING.md](RELEASING.md) for the release flow (currently dry-run only).

## License

MIT
