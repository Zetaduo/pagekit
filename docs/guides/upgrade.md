# Upgrading

pagekit follows semver. Until 1.0, minor versions may contain breaking changes, and the changelog of each package
calls them out. Data compatibility is designed in, so most upgrades need **no data migration**:

- **Page envelopes** carry `schemaVersion` and the Puck version. `migratePage` upgrades old envelopes and Puck data on read (`PageRender` and the editor both do this).
- **Per-component migrations:** when you change a block's props, bump its `version` and add a step to its `migrations` (`{ 2: (props) => … }`). Old pages are upgraded when loaded, and `pagekit migrate` rewrites them in bulk (`--dry-run` first).
- **Legacy data:** `pagekit import` converts pages from the previous app shell.
- **Theme JSON** carries `schemaVersion`. `parseTheme` validates it and explains what is wrong.

## Checklist for a release upgrade
1. Read the changesets in each package's `CHANGELOG.md`.
2. Update every `@pagekitjs/*` package together (they are versioned as a linked group), or just update `@pagekitjs/kit`.
3. Run `pagekit generate` if you use codegen, then typecheck.
4. Run your `runStorageContract` / `runTransportContract` tests. New optional contract methods (for example `getTheme`) are feature-detected, so existing adapters keep working.
5. Run `pagekit migrate --dry-run` against a copy of production data.

## Notable changes
- **0.1 (Phase 7):** `PageRender` wraps only when the root doesn't render `.pagekit__root` itself (`wrap` is automatic). The new `styles.important.css` is for unlayered host CSS. Light `muted-fg` is darker, for AA contrast.
