/**
 * Spike (b) / CI guard: publish dry-run on a throwaway copy of the repo.
 *  1. add a changeset, `changeset version && bun install` (the lockfile refresh is REQUIRED)
 *  2. `bun pm pack` every public package and inspect the tarball's package.json:
 *     no `workspace:` / `catalog:` left, sibling ranges point at the NEW versions
 *  3. `npm publish --dry-run <tarball>`
 *  4. publint (strict) + are-the-types-wrong on every tarball
 *  5. canary: install ALL tarballs into a fresh npm project and a fresh Bun project and run a smoke script
 *  6. `turbo prune <pkg>` works with the text bun.lock
 * Also demonstrates the stale-lockfile caveat (pack BEFORE `bun install` keeps old sibling versions).
 * Usage: bun tooling/scripts/check-pack.ts [--keep]   (run after `bun run build` so tarballs contain dist/)
 */
import { $ } from "bun";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const repo = path.resolve(import.meta.dirname, "../..");
const tmp = mkdtempSync(path.join(tmpdir(), "pagekit-pack-"));
const keep = process.argv.includes("--keep");
const failures: string[] = [];
const fail = (m: string) => { failures.push(m); console.error(`  ✗ ${m}`); };
const ok = (m: string) => console.log(`  ✓ ${m}`);

type Pkg = { name: string; version: string; private?: boolean; dependencies?: Record<string, string>; peerDependencies?: Record<string, string>; devDependencies?: Record<string, string> };
const bin = (name: string) => path.join(repo, "node_modules/.bin", name);
const tarballs: string[] = [];
const readPkg = async (f: string): Promise<Pkg> => Bun.file(f).json();
const publicPackages = async (root: string) => {
  const out: Array<{ dir: string; pkg: Pkg }> = [];
  for (const d of readdirSync(path.join(root, "packages"))) {
    const pkg = await readPkg(path.join(root, "packages", d, "package.json"));
    if (!pkg.private) out.push({ dir: path.join(root, "packages", d), pkg });
  }
  return out;
};

async function packAndRead(dir: string, dest: string): Promise<Pkg> {
  const before = new Set(readdirSync(dest));
  await $`bun pm pack --destination ${dest} --quiet`.cwd(dir).quiet();
  const tgz = readdirSync(dest).find((f) => f.endsWith(".tgz") && !before.has(f));
  if (!tgz) throw new Error(`no tarball produced for ${dir}`);
  const json = await $`tar -xOzf ${path.join(dest, tgz)} package/package.json`.text();
  return Object.assign(JSON.parse(json) as Pkg, { __tgz: path.join(dest, tgz) });
}

try {
  console.log(`check-pack: copying repo to ${tmp}`);
  const skip = new Set(["node_modules", ".turbo", ".git", ".release"]);
  cpSync(repo, tmp, { recursive: true, filter: (src) => !skip.has(path.basename(src)) });
  await $`bun install --frozen-lockfile`.cwd(tmp).quiet();

  const before = await publicPackages(tmp);
  const oldVersions = Object.fromEntries(before.map((p) => [p.pkg.name, p.pkg.version]));
  await Bun.write(path.join(tmp, ".changeset/zz-pack-check.md"), `---\n"@pagekitjs/core": minor\n---\n\npack check\n`);
  await $`bun --bun x changeset version`.cwd(tmp).quiet();
  const after = await publicPackages(tmp);
  const newVersions = Object.fromEntries(after.map((p) => [p.pkg.name, p.pkg.version]));
  console.log("versions:", JSON.stringify(newVersions));

  // Caveat demo: pack the editor BEFORE refreshing the lockfile.
  const staleDir = path.join(tmp, ".stale"); await $`mkdir -p ${staleDir}`;
  const stale = await packAndRead(path.join(tmp, "packages/editor"), staleDir);
  const staleCore = stale.dependencies?.["@pagekitjs/core"];
  console.log(`stale-lock caveat: editor → @pagekitjs/core ${staleCore} (old ${oldVersions["@pagekitjs/core"]}, new ${newVersions["@pagekitjs/core"]})`);

  await $`bun install`.cwd(tmp).quiet();
  const dest = path.join(tmp, ".release"); await $`mkdir -p ${dest}`;
  console.log("packing:");
  for (const { dir, pkg } of after) {
    const packed = await packAndRead(dir, dest);
    const sections = { ...packed.dependencies, ...packed.peerDependencies, ...packed.devDependencies };
    const leftovers = Object.entries(sections).filter(([, v]) => /^(workspace|catalog):/.test(v));
    if (leftovers.length) fail(`${pkg.name}: unresolved ranges ${JSON.stringify(leftovers)}`);
    for (const [dep, range] of Object.entries(packed.dependencies ?? {})) {
      if (dep in newVersions && !range.includes(newVersions[dep]!)) fail(`${pkg.name}: ${dep}@${range} does not match new version ${newVersions[dep]}`);
    }
    if (packed.peerDependencies?.["@puckeditor/core"] && packed.peerDependencies["@puckeditor/core"] !== "^0.23.0") {
      fail(`${pkg.name}: unexpected Puck peer ${packed.peerDependencies["@puckeditor/core"]}`);
    }
    if (packed.dependencies?.["@puckeditor/core"] || packed.dependencies?.react) fail(`${pkg.name}: Puck/React must be peers`);
    const tgz = (packed as Pkg & { __tgz: string }).__tgz;
    tarballs.push(tgz);
    const lint = await $`${bin("publint")} run ${tgz} --strict --level warning`.nothrow().quiet();
    if (lint.exitCode !== 0) fail(`${pkg.name}: publint\n${lint.stdout}${lint.stderr}`);
    // Dual (ESM+CJS) packages must resolve under node16 from both sides; ESM-only UI/CLI packages use the esm-only profile.
    const dual = JSON.stringify((packed as Pkg & { exports?: unknown }).exports ?? {}).includes('"require"');
    const cssEntries = Object.keys(((packed as Pkg & { exports?: Record<string, unknown> }).exports ?? {})).filter((k) => k.endsWith(".css"));
    const exclude = cssEntries.length ? ["--exclude-entrypoints", ...cssEntries] : [];
    const attw = await $`${bin("attw")} ${tgz} --profile ${dual ? "node16" : "esm-only"} --format table-flipped ${exclude}`.nothrow().quiet();
    if (attw.exitCode !== 0) fail(`${pkg.name}: are-the-types-wrong (${dual ? "node16" : "esm-only"})\n${attw.stdout}${attw.stderr}`);
    // A package this changeset doesn't bump is already on npm at its current version, so a publish dry-run would
    // always fail with "cannot publish over the previously published version". release.ts skips such packages too.
    const unchanged = packed.version === oldVersions[pkg.name];
    const dry = unchanged ? undefined : await $`npm publish ${tgz} --dry-run --access public --tag latest`.cwd(tmp).nothrow().quiet();
    if (dry && dry.exitCode !== 0) fail(`${pkg.name}: npm publish --dry-run failed\n${dry.stderr}`);
    else ok(`${pkg.name}@${packed.version}: ranges rewritten, publint + attw clean${unchanged ? " (version unchanged, publish dry-run skipped)" : ", npm publish --dry-run OK"}`);
  }

  // Canary installs: fresh consumer projects outside the workspace, installing ONLY the tarballs + peers.
  // No "^" here: on Windows npm/bun are .cmd batch files and refuse arguments containing cmd.exe special characters.
  // "@0.23" / "@19" resolve to the same ranges as "^0.23.0" / "^19".
  const peers = ["@puckeditor/core@0.23", "react@19", "react-dom@19"];
  const smoke = path.join(repo, "tooling/scripts/canary/smoke.mjs");
  for (const pm of ["npm", "bun"] as const) {
    const dir = path.join(tmp, `.canary-${pm}`);
    await $`mkdir -p ${dir}`;
    // npm resolves sibling tarballs passed together on the command line (file: deps + overrides trip
    // "Invalid comparator" in npm 10). Bun resolves each tarball's deps against the registry unless every
    // @pagekitjs/* name is mapped to its tarball in dependencies + overrides.
    const local: Record<string, string> = {};
    for (const t of tarballs) {
      const name = JSON.parse(await $`tar -xOzf ${t} package/package.json`.text()).name as string;
      local[name] = `file:${t}`;
    }
    await Bun.write(
      path.join(dir, "package.json"),
      JSON.stringify({ name: `canary-${pm}`, private: true, type: "module", ...(pm === "bun" ? { dependencies: local, overrides: local } : {}) }, null, 2),
    );
    await Bun.write(path.join(dir, "smoke.mjs"), Bun.file(smoke));
    const install = pm === "npm"
      ? await $`npm install --no-audit --no-fund ${tarballs} ${peers}`.cwd(dir).nothrow().quiet()
      : await $`bun add ${peers}`.cwd(dir).nothrow().quiet();
    if (install.exitCode !== 0) { fail(`canary (${pm}): install failed\n${install.stderr}`); continue; }
    const run = pm === "npm" ? await $`node smoke.mjs`.cwd(dir).nothrow().quiet() : await $`bun smoke.mjs`.cwd(dir).nothrow().quiet();
    if (run.exitCode !== 0) fail(`canary (${pm}): smoke failed\n${run.stdout}${run.stderr}`);
    else ok(`canary (${pm}): ${run.stdout.toString().trim()}`);
  }

  const prune = await $`bunx turbo prune @pagekitjs/editor --out-dir ${path.join(tmp, ".pruned")}`.cwd(tmp).nothrow().quiet();
  if (prune.exitCode !== 0) fail(`turbo prune failed: ${prune.stderr}`);
  else {
    const hasLock = await Bun.file(path.join(tmp, ".pruned/bun.lock")).exists();
    hasLock ? ok("turbo prune @pagekitjs/editor produced a pruned bun.lock") : fail("turbo prune produced no bun.lock");
  }
} finally {
  if (!keep) rmSync(tmp, { recursive: true, force: true });
}

if (failures.length) { console.error(`\ncheck-pack: ${failures.length} failure(s)`); process.exit(1); }
console.log("\ncheck-pack: OK");