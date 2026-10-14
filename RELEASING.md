# Releasing

The pipeline lives in `.github/workflows/release.yml` and **currently publishes nothing**: the publish step is
`release:dry`. CI also runs the dry run on every PR.

## GitHub Release tarballs (until npm is available)
`.github/workflows/release-tarballs.yml` attaches every public package as a `.tgz` to a GitHub Release. It runs on a
pushed `v*` tag, or manually (Actions → Release tarballs → Run workflow; `tag` defaults to `v<version of @pagekitjs/kit>`).
It runs `bun run release:pack` (build + `release.ts --pack-only`: `bun pm pack` into `.release/` with the
`workspace:`/`catalog:` guard, no npm calls), writes notes with `tooling/scripts/release-notes.ts`, then creates the
release (or edits it) and uploads with `gh release upload --clobber`. To do it locally:
`bun run release:pack && bun tooling/scripts/release-notes.ts v0.1.0 > .release/NOTES.md`, then the same `gh` commands.

The packed manifests depend on each other with plain ranges (`"@pagekitjs/core": "^0.1.0"`), which the registry can't
resolve yet, so users must install every needed `@pagekitjs/*` tarball together (npm: one `npm i <urls…>`, or
`overrides` with `$` references on npm 11; bun/pnpm: `overrides` with the URLs). The generated notes carry the recipes.
## Branches
`main` carries 0.1.0 (versioned, not yet published). Only release fixes for 0.1.0 land on `main`; all other work goes to the `v0.2.0` integration branch. After 0.1.0 is published, merge `v0.2.0` into `main` (merge commit) and the next release follows the normal flow below.

## Flow
1. PRs add changesets (`bun run changeset`).
2. On `main`, the Release workflow opens or updates a **Version Packages** PR (`changeset version && bun install`, so `bun.lock` matches).
3. Merging that PR runs the publish step: `turbo build`, then `bun pm pack` for each public package (this rewrites `workspace:`/`catalog:` ranges; the script fails if any remain), then `npm publish <tgz> --access public --tag <latest|beta|…>`. Versions already on npm are skipped. Prerelease versions publish under their preid tag.

Public packages: `@pagekitjs/core`, `@pagekitjs/render`, `@pagekitjs/editor`, `@pagekitjs/fields`, `@pagekitjs/blocks`,
`@pagekitjs/persistence`, `@pagekitjs/cli`, `@pagekitjs/kit` (umbrella) and `create-pagekit` (unscoped, for `npm create pagekit`). Apps and tooling are private.

## Before the first publish
1. **npm scope:** the `pagekitjs` npm organization owns `@pagekitjs/*` (created). `create-pagekit` is unscoped and is published from an account that is a member of the org. The `@pagekit` scope is taken (see #14).
2. **First version of each package:** trusted publishing is configured per package, and npm only lets you configure it on a package that already exists. Publish each package once by hand from a clean checkout (`bun run version-packages`, `npm login`, `bun run release`), or use npm's pending/trusted-publisher setup if it's available for new packages.
3. **Trusted publisher:** on npmjs.com, for each package go to Settings → Trusted publishing → GitHub Actions and enter: organization `Zetaduo`, repository `pagekit`, workflow `release.yml`, environment `npm`. Then set "Require 2FA and disallow tokens" for publishing.
4. **GitHub:** create the `npm` environment (optionally with required reviewers). Allow Actions to create PRs (Settings → Actions → Workflow permissions).
5. **Beta:** run `bun run changeset pre enter beta` and commit, so the first release is `0.1.0-beta.x` on the `beta` tag. Run `changeset pre exit` before 0.1.0.
6. **Go live:** in `release.yml`, change `publish: bun run release:dry` to `publish: bun run release`.

Provenance is added automatically under trusted publishing (the script also passes `--provenance` in Actions).
