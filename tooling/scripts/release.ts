// Release: bun pm pack (rewrites workspace:/catalog: ranges) → npm publish <tarball>.
// Run AFTER `changeset version && bun install` (bun run version-packages) so bun.lock carries the new versions.
// In GitHub Actions, npm trusted publishing (OIDC) authenticates and adds provenance automatically: no NPM_TOKEN.
// Manual publishes (local terminal): the script prompts for an npm 2FA code before each package, since codes expire after ~30s.
//   Re-run after a failure; already-published packages are skipped. NPM_OTP=<code> still works and skips the prompt (non-interactive use).
//   --dry-run   pack + `npm publish --dry-run` (verifies tarballs, versions, tags; uploads nothing)
import { $, Glob } from "bun";
import { mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";

const dry = process.argv.includes("--dry-run");

// Prompts for an npm 2FA code. Skipped in CI (OIDC needs none) and when there's no terminal to type into.
async function promptOtp(label: string): Promise<string | undefined> {
  if (process.env.GITHUB_ACTIONS || process.env.CI || !process.stdin.isTTY) return undefined;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const code = (await rl.question(`npm one-time code for ${label} (Enter to skip): `)).trim();
    if (code && !/^\d{6,8}$/.test(code)) throw new Error(`"${code}" doesn't look like a 2FA code (expected 6 digits)`);
    return code || undefined;
  } finally {
    rl.close();
  }
}

const out = ".release";
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const results: string[] = [];
for await (const manifest of new Glob("packages/*/package.json").scan()) {
  const pkg = await Bun.file(manifest).json();
  if (pkg.private) continue;
  // dirname() handles both / and \ (Bun's Glob yields backslash paths on Windows).
  const dir = dirname(manifest);
  const exists = await $`npm view ${pkg.name}@${pkg.version} version`.nothrow().quiet();
  if (exists.exitCode === 0 && exists.stdout.toString().trim()) {
    results.push(`skip  ${pkg.name}@${pkg.version} (already on npm)`);
    continue;
  }
  await $`bun pm pack --destination ${resolve(out)} --quiet`.cwd(resolve(dir));
  const tgz = join(out, `${pkg.name.replace("@", "").replace("/", "-")}-${pkg.version}.tgz`);
  // Packed manifests must not leak workspace:/catalog: protocols.
  const packed = await $`tar -xzOf ${tgz} package/package.json`.text();
  if (/"(workspace|catalog):/.test(packed)) throw new Error(`${pkg.name}: packed package.json still has workspace:/catalog: ranges`);
  const tag = String(pkg.version).includes("-") ? (String(pkg.version).split("-")[1]!.split(".")[0] ?? "next") : "latest";
  // Manual publish from a terminal: ask for a fresh code per package (codes expire after ~30s, so one code can't cover them all).
  const otp = dry ? undefined : (process.env.NPM_OTP || (await promptOtp(`${pkg.name}@${pkg.version}`)));
  const args = [tgz, "--access", "public", "--tag", tag, ...(dry ? ["--dry-run"] : []), ...(process.env.GITHUB_ACTIONS && !dry ? ["--provenance"] : []), ...(otp ? [`--otp=${otp}`] : [])];
  await $`npm publish ${args}`.quiet();
  results.push(`${dry ? "dry " : "pub "}  ${pkg.name}@${pkg.version} --tag ${tag}`);
}
console.log(results.sort().join("\n"));
console.log(dry ? "release: dry run, nothing was published" : "release: done");