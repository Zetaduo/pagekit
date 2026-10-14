// Release: bun pm pack (rewrites workspace:/catalog: ranges) → npm publish <tarball>.
// Run AFTER `changeset version && bun install` (bun run version-packages) so bun.lock carries the new versions.
// In GitHub Actions, npm trusted publishing (OIDC) authenticates and adds provenance automatically: no NPM_TOKEN.
// Manual publishes (local terminal): npm's own output is shown and stdin is passed through, so with passkey/security-key 2FA npm
//   prints an "Authenticate your account at: <url>" link (press ENTER to open it) and you approve with your passkey in the browser.
//   Re-run after a failure; already-published packages are skipped. NPM_OTP=<code> (authenticator-app users) skips the browser flow.
//   --dry-run   pack + `npm publish --dry-run` (verifies tarballs, versions, tags; uploads nothing)
//   --pack-only pack every public package into .release/ and print the files; no npm calls at all (GitHub Release tarballs)
import { $, Glob } from "bun";
import { mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const dry = process.argv.includes("--dry-run");
const packOnly = process.argv.includes("--pack-only");
const out = ".release";
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const results: string[] = [];
for await (const manifest of new Glob("packages/*/package.json").scan()) {
  const pkg = await Bun.file(manifest).json();
  if (pkg.private) continue;
  // dirname() handles both / and \ (Bun's Glob yields backslash paths on Windows).
  const dir = dirname(manifest);
  if (!packOnly) {
    const exists = await $`npm view ${pkg.name}@${pkg.version} version`.nothrow().quiet();
    if (exists.exitCode === 0 && exists.stdout.toString().trim()) {
      results.push(`skip  ${pkg.name}@${pkg.version} (already on npm)`);
      continue;
    }
  }
  await $`bun pm pack --destination ${resolve(out)} --quiet`.cwd(resolve(dir));
  const tgz = join(out, `${pkg.name.replace("@", "").replace("/", "-")}-${pkg.version}.tgz`);
  // Packed manifests must not leak workspace:/catalog: protocols.
  const packed = await $`tar -xzOf ${tgz} package/package.json`.text();
  if (/"(workspace|catalog):/.test(packed)) throw new Error(`${pkg.name}: packed package.json still has workspace:/catalog: ranges`);
  if (packOnly) {
    results.push(tgz.replaceAll("\\", "/"));
    continue;
  }
  const tag = String(pkg.version).includes("-") ? (String(pkg.version).split("-")[1]!.split(".")[0] ?? "next") : "latest";
  const otp = dry ? undefined : process.env.NPM_OTP;
  const args = [tgz, "--access", "public", "--tag", tag, ...(dry ? ["--dry-run"] : []), ...(process.env.GITHUB_ACTIONS && !dry ? ["--provenance"] : []), ...(otp ? [`--otp=${otp}`] : [])];
  // Interactive manual publish: inherit stdio so npm can show the passkey auth link and read ENTER. Otherwise stay quiet (CI, dry run, OTP env).
  const interactive = !dry && !otp && !process.env.GITHUB_ACTIONS && !process.env.CI && process.stdin.isTTY;
  if (interactive) {
    const proc = Bun.spawn(["npm", "publish", ...args], { stdio: ["inherit", "inherit", "inherit"] });
    if ((await proc.exited) !== 0) throw new Error(`${pkg.name}@${pkg.version}: npm publish failed`);
  } else {
    await $`npm publish ${args}`.quiet();
  }
  results.push(`${dry ? "dry " : "pub "}  ${pkg.name}@${pkg.version} --tag ${tag}`);
}
console.log(results.sort().join("\n"));
console.log(packOnly ? `release: packed ${results.length} tarballs into ${out}/, nothing was published` : dry ? "release: dry run, nothing was published" : "release: done");