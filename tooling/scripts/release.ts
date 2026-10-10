// Release: bun pm pack (rewrites workspace:/catalog:) → npm publish <tarball> (OIDC provenance).
// Run AFTER `changeset version && bun install` so bun.lock carries the new versions.
import { $, Glob } from "bun";

for await (const manifest of new Glob("packages/*/package.json").scan()) {
  const pkg = await Bun.file(manifest).json();
  if (pkg.private) continue;
  const dir = manifest.replace(/\/package\.json$/, "");
  const exists = await $`npm view ${pkg.name}@${pkg.version} version`.nothrow().quiet();
  if (exists.exitCode === 0 && exists.stdout.toString().trim()) continue;
  await $`bun pm pack --destination ../../.release`.cwd(dir);
  const tgz = `.release/${pkg.name.replace("@", "").replace("/", "-")}-${pkg.version}.tgz`;
  const tag = String(pkg.version).includes("-") ? "next" : "latest";
  await $`npm publish ${tgz} --access public --tag ${tag}`;
}
