# pagekit

An npm-installable, backend-agnostic page builder on [Puck](https://puckeditor.com) (`@puckeditor/core` 0.23.x, peer dependency).

> **Status:** early scaffold (pre-alpha). Package names are placeholders. See [`docs/roadmap.md`](docs/roadmap.md).

## Packages

| Package | Description |
|---|---|
| `@pagekit/core` | Component/field definitions, Zod manifest schema (+ JSON Schema), `createPagekit`, envelope types |
| `@pagekit/persistence` | `Storage`/`Transport` contracts, reference adapters, `createRequestHandler`, contract tests |
| `@pagekit/render` | RSC-safe `<PageRender>` and `resolvePage` |
| `@pagekit/editor` | `<PageEditor>` on Puck composition mode, scoped portals |
| `@pagekit/blocks` | Default block library (precompiled, scoped CSS) |
| `@pagekit/fields` | Default custom field types |
| `@pagekit/cli` | `pagekit generate [--watch] [--check]` / `validate` / `new` / `migrate` / `import`: block + field discovery, typed registry codegen (+ `Register`), batch migrations and legacy import ([recipes](docs/recipes/README.md) for Vite, Next, Bun, glob) |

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

All pagekit CSS is scoped under `.pagekit__root` (Tailwind CSS v4 + `postcss-prefixwrap`), so it never leaks into the host app. See [AGENTS.md](AGENTS.md) for architecture, conventions and the release flow.

## License

MIT
