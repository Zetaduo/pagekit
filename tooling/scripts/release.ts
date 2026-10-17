// Release: preflight (pack every tarball, no workspace:/catalog: ranges left, npm >= 11.5.1 in CI) → npm publish <tarball>
// in dependency order.
// Run AFTER `changeset version && bun install` (bun run version-packages) so bun.lock carries the new versions.
// In GitHub Actions (.github/workflows/release.yml), npm trusted publishing (OIDC) authenticates: no NPM_TOKEN. Provenance is
//   requested with --provenance unless NPM_CONFIG_PROVENANCE=false (the workflow sets that for a private repository, where npm
//   can't generate provenance and would reject the publish).
// Order: a package is published only after the workspace packages in its dependencies/peerDependencies/optionalDependencies
//   (and, for a scaffolder, in template/_package.json), so @pagekitjs/core goes first and @pagekitjs/kit and create-pagekit go
//   last. A dependency cycle fails the run before anything is packed.
// Failures: nothing is published unless every tarball packs cleanly. If `npm publish` fails for one package, the others that
//   don't depend on it are still published, its dependents are skipped ("skipped because X failed"), a summary table is printed
//   and the script exits 1, so `changeset tag` and the GitHub Release don't run. Re-run after fixing the cause: versions that
//   are already on npm are skipped, so the re-run finishes the job.
// Manual publishes (local terminal): npm's own output is shown and stdin is passed through, so with passkey/security-key 2FA npm
//   prints an "Authenticate your account at: <url>" link (press ENTER to open it) and you approve with your passkey in the browser.
//   NPM_OTP=<code> (authenticator-app users) skips the browser flow.
//   --dry-run   preflight + `npm publish --dry-run` (verifies tarballs, versions, tags; uploads nothing)
//   --pack-only pack every public package into .release/ and print the files; no npm calls at all (GitHub Release tarballs)
//   --check     list the public packages whose current version isn't on npm yet; no packing, no publishing
// In Actions, the result is also written to $GITHUB_OUTPUT: `unpublished` (--check) or `published` (publish), each a
// space-separated list of name@version, plus `count`. The summary table also goes to $GITHUB_STEP_SUMMARY.
import { $, Glob } from "bun";
import { appendFile, mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  allSucceeded,
  type Manifest,
  type Outcome,
  publishOrder,
  type ReleasePackage,
  runPublish,
  summaryMarkdown,
  summaryTable,
  versionAtLeast,
  workspaceDeps,
} from "./release-plan";

const MIN_NPM = "11.5.1"; // npm trusted publishing (OIDC)

const dry = process.argv.includes("--dry-run");
const packOnly = process.argv.includes("--pack-only");
const check = process.argv.includes("--check");
const ci = !!process.env.GITHUB_ACTIONS || !!process.env.CI;
const out = ".release";

async function output(key: string, list: string[]) {
  if (!process.env.GITHUB_OUTPUT) return;
  await appendFile(process.env.GITHUB_OUTPUT, `${key}=${list.join(" ")}\ncount=${list.length}\n`);
}
const fail = (msg: string) => {
  console.error(process.env.GITHUB_ACTIONS ? `::error::${msg.replaceAll("\n", "%0A")}` : msg);
};

// ---- discover public packages and their release order ----
interface Pkg extends ReleasePackage {
  dir: string;
  tgz: string;
}
const manifests = new Map<string, { dir: string; pkg: Manifest & { name: string; version: string; private?: boolean } }>();
for await (const manifest of new Glob("packages/*/package.json").scan()) {
  const pkg = await Bun.file(manifest).json();
  // dirname() handles both / and \ (Bun's Glob yields backslash paths on Windows).
  if (!pkg.private) manifests.set(pkg.name, { dir: dirname(manifest), pkg });
}
const names = new Set(manifests.keys());
const discovered: Pkg[] = [];
for (const [name, { dir, pkg }] of manifests) {
  // A scaffolder's template (create-pagekit) installs workspace packages at publish time too, so it goes after them.
  const template = Bun.file(join(dir, "template", "_package.json"));
  const templateManifest = (await template.exists()) ? await template.json() : undefined;
  discovered.push({
    name,
    version: String(pkg.version),
    deps: workspaceDeps(name, names, pkg, templateManifest),
    dir,
    tgz: join(out, `${name.replace("@", "").replace("/", "-")}-${pkg.version}.tgz`),
  });
}
let packages: Pkg[];
try {
  packages = publishOrder(discovered) as Pkg[];
} catch (e) {
  fail(e instanceof Error ? e.message : String(e));
  process.exit(1);
}
const id = (p: { name: string; version: string }) => `${p.name}@${p.version}`;

const onNpm = async (p: Pkg) => {
  const res = await $`npm view ${id(p)} version`.nothrow().quiet();
  return res.exitCode === 0 && res.stdout.toString().trim() !== "";
};

// ---- --check: which versions still need publishing ----
if (check) {
  const todo: string[] = [];
  for (const p of packages) {
    if (await onNpm(p)) console.log(`skip  ${id(p)} (already on npm)`);
    else {
      console.log(`todo  ${id(p)}`);
      todo.push(id(p));
    }
  }
  await output("unpublished", [...todo].sort());
  console.log(`release: ${todo.length} package version(s) not on npm yet`);
  process.exit(0);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// ---- preflight: nothing is published unless all of this passes ----
const problems: string[] = [];
if (!packOnly) {
  const npmVersion = (await $`npm --version`.nothrow().quiet().text()).trim();
  if (!versionAtLeast(npmVersion || "0.0.0", MIN_NPM)) {
    const msg = `npm ${npmVersion || "(not found)"} < ${MIN_NPM}: trusted publishing needs npm >= ${MIN_NPM}`;
    // Only the real CI publish needs OIDC; a dry run (also on PR CI with Node 22's npm 10) just warns.
    if (ci && !dry) problems.push(msg);
    else if (ci) console.warn(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `warning: ${msg}`);
  }
}
const existing = new Set<string>();
if (!packOnly) for (const p of packages) if (await onNpm(p)) existing.add(p.name);
for (const p of packages) {
  if (existing.has(p.name)) continue;
  const res = await $`bun pm pack --destination ${resolve(out)} --quiet`.cwd(resolve(p.dir)).nothrow().quiet();
  if (res.exitCode !== 0 || !(await Bun.file(p.tgz).exists())) {
    problems.push(`${id(p)}: bun pm pack failed\n${res.stderr}${res.stdout}`.trim());
    continue;
  }
  // Packed manifests must not leak workspace:/catalog: protocols.
  const packed = await $`tar -xzOf ${p.tgz} package/package.json`.nothrow().quiet();
  if (packed.exitCode !== 0) problems.push(`${id(p)}: can't read package/package.json from ${p.tgz}`);
  else if (/"(workspace|catalog):/.test(packed.stdout.toString())) problems.push(`${id(p)}: packed package.json still has workspace:/catalog: ranges`);
}
if (problems.length) {
  for (const msg of problems) fail(msg);
  console.error(`release: preflight failed (${problems.length} problem(s)); nothing was published`);
  process.exit(1);
}
if (packOnly) {
  console.log(packages.map((p) => p.tgz.replaceAll("\\", "/")).join("\n"));
  console.log(`release: packed ${packages.length} tarballs into ${out}/, nothing was published`);
  process.exit(0);
}
console.log(`release: preflight ok; publish order: ${packages.map((p) => p.name).join(" → ")}`);

// ---- publish in dependency order; a failure skips only its dependents ----
const provenance = !!process.env.GITHUB_ACTIONS && !dry && process.env.NPM_CONFIG_PROVENANCE !== "false";
const otp = dry ? undefined : process.env.NPM_OTP;
// Interactive manual publish: inherit stdio so npm can show the passkey auth link and read ENTER. Otherwise stay quiet (CI, dry run, OTP env).
const interactive = !dry && !otp && !ci && process.stdin.isTTY;

async function publish(p: ReleasePackage): Promise<Outcome> {
  const pkg = p as Pkg;
  if (existing.has(pkg.name)) return { status: "exists" };
  const tag = pkg.version.includes("-") ? (pkg.version.split("-")[1]!.split(".")[0] || "next") : "latest";
  const args = [pkg.tgz, "--access", "public", "--tag", tag, ...(dry ? ["--dry-run"] : []), ...(provenance ? ["--provenance"] : []), ...(otp ? [`--otp=${otp}`] : [])];
  const detail = `--tag ${tag}${provenance ? " (provenance)" : ""}`;
  console.log(`release: ${dry ? "npm publish --dry-run" : "npm publish"} ${id(pkg)} ${detail}`);
  if (interactive) {
    const code = await Bun.spawn(["npm", "publish", ...args], { stdio: ["inherit", "inherit", "inherit"] }).exited;
    if (code !== 0) {
      fail(`${id(pkg)}: npm publish failed (exit ${code})`);
      return { status: "failed", detail: `npm publish exited with ${code}` };
    }
  } else {
    const res = await $`npm publish ${args}`.nothrow().quiet();
    if (res.exitCode !== 0) {
      // Show npm's error (ENEEDAUTH / E403 / E404 = trusted publisher not configured or mismatched; see RELEASING.md).
      const log = `${res.stderr}${res.stdout}`.trim();
      fail(`${id(pkg)}: npm publish failed\n${log}`);
      const code = /npm (?:error|ERR!) code (\S+)/.exec(log)?.[1];
      return { status: "failed", detail: `npm publish failed${code ? ` (${code})` : ""}` };
    }
  }
  return { status: "published", detail };
}

const results = await runPublish(packages, publish);
const label = dry ? "dry run ok" : "published";
console.log(`\n${summaryTable(results, label)}`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### npm ${dry ? "publish dry run" : "publish"}\n\n${summaryMarkdown(results, label)}\n`);
// Written even after a failure: it lists what this run really published.
if (!dry) await output("published", results.filter((r) => r.status === "published").map(id).sort());

if (!allSucceeded(results)) {
  const failed = results.filter((r) => r.status === "failed").length;
  const skipped = results.filter((r) => r.status === "skipped").length;
  fail(
    `release: ${failed} package(s) failed and ${skipped} were skipped; no tags or GitHub Release. Fix the cause (RELEASING.md) and ` +
      `use "Re-run failed jobs": versions already on npm are skipped.`,
  );
  process.exit(1);
}
console.log(dry ? "release: dry run, nothing was published" : `release: published ${results.filter((r) => r.status === "published").length} package(s)`);
