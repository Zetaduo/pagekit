# Changesets

Run `bun changeset` to describe a change. Release flow: `bun run version-packages` (= `changeset version && bun install`), then `bun run release` (build → `bun pm pack` → `npm publish <tarball>` → `changeset tag`).
