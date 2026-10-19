# Self-hosted CI runners

GitHub-hosted Actions for this org are blocked by a billing lock, so every workflow job defaults to an organization
self-hosted runner:

```yaml
runs-on: ${{ fromJSON(vars.CI_RUNNER || '["self-hosted","linux","x64"]') }}
```

`vars.CI_RUNNER` must be a JSON array. `fromJSON` rejects a bare `ubuntu-latest`.

| `CI_RUNNER` | Jobs run on |
|---|---|
| unset | `self-hosted`, `linux`, `x64` |
| `["ubuntu-latest"]` | GitHub-hosted |
| `["self-hosted","linux","x64","pagekit"]` | a runner that also has the `pagekit` label |

Set it under Settings → Secrets and variables → Actions → Variables, on the repository or the org. The same variable
switches CI, Release, and Release tarballs.

## Register an org runner

1. Organization Settings → Actions → Runners → New runner → Linux x64.
2. Keep the default labels `self-hosted`, `linux`, and `x64`. Those are what the workflows request.
3. Run the commands GitHub prints as a dedicated user (not root), then install the service so it survives logout:
   `./svc.sh install && ./svc.sh start`.
4. Runner group: the Default group is enough when this repository is allowed to use it (Settings → Actions → Runner
   groups). A group that excludes `pagekit` leaves jobs queued forever.

## Fork pull requests

Jobs that check out code are skipped when `github.event_name == 'pull_request'` and the head repository is not
`Zetaduo/pagekit`. Fork code never runs on these machines.

## What the machine needs

No workflow step uses `sudo`.

- `git`, `curl`, `jq`, `unzip`, and the GitHub CLI `gh` (the tarball release job calls `gh release`).
- Node 22 and Bun are installed by `actions/setup-node` and `oven-sh/setup-bun` (Bun version from `package.json`).
- Playwright's OS libraries, installed once as root (`bunx playwright install-deps chromium`, or the packages that
  command prints). The job then runs `bunx playwright install chromium` with no `--with-deps`. Visual baselines are
  Playwright's Chromium, so do not set `PW_CHROME` on this runner.
- A home directory the runner user can write (`~/.bun`, `~/.cache/ms-playwright`). That disk persists between jobs.
  `actions/cache` for Bun and Playwright runs only when `runner.environment == 'github-hosted'`.

## npm publish

Trusted publishing (OIDC, `id-token: write`) works on GitHub-hosted runners only. npm documents self-hosted runners as
unsupported (https://docs.npmjs.com/trusted-publishers/). Provenance is also rejected when the OIDC claim
`runner_environment` is `self-hosted`.

The publish job therefore:

- on a GitHub-hosted runner, uses OIDC and ignores `NPM_TOKEN` (provenance only if the repository is public);
- on a self-hosted runner, unsets the Actions id-token variables and publishes with the `NPM_TOKEN` secret from the
  `npm` environment, without provenance.

Until hosted runners can start, add `NPM_TOKEN` (granular access token, bypass 2FA, publish rights for the
`@pagekitjs` scope and `create-pagekit`). If a package disallows token publishing, either allow tokens again or set
`CI_RUNNER` to `["ubuntu-latest"]` after the billing lock is lifted. Do not limit the `npm` environment to the
GitHub-hosted runner group while this job uses the org runner.
