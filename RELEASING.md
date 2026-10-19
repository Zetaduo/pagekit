# Releasing

Releases are automatic: **`.github/workflows/release.yml`** versions with Changesets and publishes to npm from GitHub
Actions with **npm trusted publishing** (OIDC, no `NPM_TOKEN`). CI also runs the publish path as a dry run on every PR
(`bun tooling/scripts/release.ts --dry-run`).

Public packages (9): `@pagekitjs/core`, `@pagekitjs/render`, `@pagekitjs/editor`, `@pagekitjs/fields`,
`@pagekitjs/blocks`, `@pagekitjs/persistence`, `@pagekitjs/cli`, `@pagekitjs/kit` (umbrella) and `create-pagekit`
(unscoped, for `npm create pagekit`). Apps and tooling are private. All nine are on npm at `0.1.0` (`latest`),
published by hand on 2026-10-14, without provenance.

## Flow
1. PRs add changesets (`bun run changeset`).
2. **Push to `main`** → the `version` job runs `changesets/action`. While changesets are pending it opens or updates the
   **Version Packages** PR (`bun run version-packages` = `changeset version && bun install`, so `bun.lock` matches).
   It never publishes.
3. **Merge the Version Packages PR** → no changesets are pending and `release.ts --check` finds versions that aren't on
   npm yet, so the `publish` job runs in the **`npm` environment** (`id-token: write`, Node 22, npm ≥ 11.5.1):
   `bun run release` = `turbo build` → `release.ts` (`bun pm pack` per public package, which rewrites
   `workspace:`/`catalog:` ranges and fails if any remain, then `npm publish <tgz> --access public --tag <latest|beta|…>
   --provenance`) → `changeset tag`. Then it adds the `v<@pagekitjs/kit version>` tag and pushes all new tags.
   Versions already on npm are skipped, so a re-run continues where a failed run stopped. Prerelease versions publish
   under their preid tag.

   `release.ts` publishes in **dependency order** (`dependencies`, `peerDependencies` and `optionalDependencies` between
   workspace packages, plus the packages `create-pagekit`'s template installs): `@pagekitjs/core` first, `@pagekitjs/kit`
   and `create-pagekit` last. A dependency cycle fails the run. Before anything is published, a **preflight** packs every
   tarball, checks that no `workspace:`/`catalog:` range is left and, in CI, that npm is ≥ 11.5.1. If one `npm publish`
   fails, the packages that don't depend on it are still published, its dependents are skipped ("skipped because X
   failed"), a summary table (published / already on npm / failed / skipped, also in the job summary) is printed and the
   job fails, so `changeset tag`, the tags and the GitHub Release only happen after a fully successful publish.
4. The `github-release` job calls `release-tarballs.yml`, which creates the GitHub Release `v<kit version>` with the
   CHANGELOG section of every published package and attaches all nine tarballs.

Pushes to `main` that don't bump anything are no-ops (the publish job is skipped).

**Dry run:** Actions → Release → Run workflow (`workflow_dispatch`). It shows pending changesets, runs
`bun run release:dry` (build, pack, `npm publish --dry-run`) and uploads the tarballs and a release-notes preview as the
`release-dry-run` artifact. It publishes, tags and opens nothing.

**Retry a failed publish:** fix the cause shown in the summary table (an `E404`/`E403`/`ENEEDAUTH` usually means that
package's trusted publisher is missing or mismatched, see below), then open the failed Release run and use "Re-run failed
jobs". It skips what is already on npm and publishes the failed and skipped packages. Don't use the Run workflow button
for this, since that only does the dry run.

In 0.2.0 the old script stopped at the first failure in file-system order: `@pagekitjs/kit@0.2.0` was on npm while
`@pagekitjs/core@0.2.0` wasn't, until the re-run. Dependency order plus skipping dependents prevents that.

## One-time setup (Steve)

### 1. npmjs.com: a trusted publisher for EACH of the 9 packages
Trusted publishing is configured per package. Open each package's settings page, go to **Trusted Publisher** → **GitHub
Actions**, and enter exactly (the fields are case-sensitive and npm doesn't validate them on save):

| Field | Value |
|---|---|
| Organization or user | `Zetaduo` |
| Repository | `pagekit` |
| Workflow filename | `release.yml` (the file name only, not `.github/workflows/…`) |
| Environment name | `npm` |
| Allowed actions | tick **`npm publish`** (configurations created after 2026-09-03 only allow `npm stage publish` by default, and the workflow uses `npm publish`). `npm dist-tag` is not needed. |

Packages (each link opens the settings page):
1. [`@pagekitjs/core`](https://www.npmjs.com/package/@pagekitjs/core/access)
2. [`@pagekitjs/render`](https://www.npmjs.com/package/@pagekitjs/render/access)
3. [`@pagekitjs/editor`](https://www.npmjs.com/package/@pagekitjs/editor/access)
4. [`@pagekitjs/fields`](https://www.npmjs.com/package/@pagekitjs/fields/access)
5. [`@pagekitjs/blocks`](https://www.npmjs.com/package/@pagekitjs/blocks/access)
6. [`@pagekitjs/persistence`](https://www.npmjs.com/package/@pagekitjs/persistence/access)
7. [`@pagekitjs/cli`](https://www.npmjs.com/package/@pagekitjs/cli/access)
8. [`@pagekitjs/kit`](https://www.npmjs.com/package/@pagekitjs/kit/access)
9. [`create-pagekit`](https://www.npmjs.com/package/create-pagekit/access)

**Timing:** a new trusted-publisher configuration expires if it hasn't completed a successful publish within **2 days**.
Add the nine configurations shortly before you merge the Version Packages PR. If one expires, delete it and add it again.
A configuration is only used once that package has a new version to publish. A package the release doesn't bump keeps
an unvalidated configuration, which then expires, so re-add it before the release that bumps it.

After the first successful CI publish of a package, set its **Publishing access** to "Require two-factor
authentication and disallow tokens". Trusted publishing keeps working, because it doesn't use tokens.

Every `package.json` already has `repository.url` = `git+https://github.com/Zetaduo/pagekit.git`. npm requires that
value to match the publishing repository.

### 2. GitHub
- **Environment `npm`** (Settings → Environments): this already exists. Its name must match the "Environment name" above.
  Optional: restrict deployment branches to `main` and add yourself as a required reviewer, so every publish waits for
  your approval. On a private repository these protection rules need a paid plan.
- **Settings → Actions → General → Workflow permissions:** "Read and write permissions" and **"Allow GitHub Actions to
  create and approve pull requests"**. Both are already set, and the Version Packages PR needs them.
- The Version Packages PR is opened with `GITHUB_TOKEN`, so GitHub doesn't run CI on it. To get checks, close and
  reopen the PR, or push a commit to its branch (`changeset-release/main`).

### 3. Provenance and where publish runs
npm trusted publishing (OIDC) supports **GitHub-hosted runners only**. Self-hosted runners are not supported
([trusted publishers](https://docs.npmjs.com/trusted-publishers/)); the CLI reports `ENEEDAUTH` there. Provenance has
the same limit, and also requires a **public** repository.

The publish job follows `CI_RUNNER` (self-hosted by default; see
[docs/ci/self-hosted-runner.md](docs/ci/self-hosted-runner.md)):

- **GitHub-hosted** (`CI_RUNNER` = `["ubuntu-latest"]`): OIDC, no token. Provenance is attached only when the repository
  is public. While it is private the workflow sets `NPM_CONFIG_PROVENANCE=false`.
- **Self-hosted** (the default while hosted Actions are billing-locked): the job does not use OIDC. It publishes with
  the `NPM_TOKEN` secret on the `npm` environment and without provenance. Create a granular access token that can
  publish `@pagekitjs/*` and `create-pagekit`, with bypass 2FA, and store it as the environment secret `NPM_TOKEN`.
  If a package's publishing access is "disallow tokens", token publish is rejected; allow tokens again, or switch
  `CI_RUNNER` back to GitHub-hosted once billing lets those runners start.

Do not restrict the `npm` environment to GitHub's hosted runner group while publishes run on the org runner.

## Branches
`main` carries the released line. Work happens on feature branches (or an integration branch such as `v0.2.0`) and
merges into `main`. The release happens on `main` through the Version Packages PR.

## Manual fallback (not the normal path)
From a clean checkout of `main`: `bun run version-packages` (if needed), `npm login`, `bun run release`. With passkey 2FA,
npm prints an "Authenticate your account at" link for each package. `NPM_OTP=<code>` works for authenticator-app codes.
Without provenance. Agents never run this.

## GitHub Release tarballs only
`.github/workflows/release-tarballs.yml` attaches every public package as a `.tgz` to a GitHub Release. `release.yml`
calls it after a publish. It also runs on a pushed `v*` tag, or manually (Actions → Release tarballs → Run workflow;
`tag` defaults to `v<version of @pagekitjs/kit>`), and those runs write install-from-tarball notes. Locally:
`bun run release:pack && bun tooling/scripts/release-notes.ts v0.1.0 > .release/NOTES.md`
(`--npm "<name@version> …"` writes the npm-style notes).
