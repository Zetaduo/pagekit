/**
 * Spike (b) / CI guard: publish dry-run on a throwaway copy of the repo.
 *  1. add a changeset, `changeset version && bun install` (the lockfile refresh is REQUIRED)
 *  2. `bun pm pack` every public package and inspect the tarball's package.json:
 *     no `workspace:` / `catalog:` left, sibling ranges point at the NEW versions
 *  3. `npm publish --dry-run <tarball>`
 *  4. `turbo prune <pkg>` works with the text bun.lock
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
  await Bun.write(path.join(tmp, ".changeset/zz-pack-check.md"), `---\n"@pagekit/core": minor\n---\n\npack check\n`);
  await $`bun --bun x changeset version`.cwd(tmp).quiet();
  const after = await publicPackages(tmp);
  const newVersions = Object.fromEntries(after.map((p) => [p.pkg.name, p.pkg.version]));
  console.log("versions:", JSON.stringify(newVersions));

  // Caveat demo: pack the editor BEFORE refreshing the lockfile.
  const staleDir = path.join(tmp, ".stale"); await $`mkdir -p ${staleDir}`;
  const stale = await packAndRead(path.join(tmp, "packages/editor"), staleDir);
  const staleCore = stale.dependencies?.["@pagekit/core"];
  console.log(`stale-lock caveat: editor → @pagekit/core ${staleCore} (old ${oldVersions["@pagekit/core"]}, new ${newVersions["@pagekit/core"]})`);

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
    const dry = await $`npm publish ${tgz} --dry-run --access public --tag latest`.cwd(tmp).nothrow().quiet();
    if (dry.exitCode !== 0) fail(`${pkg.name}: npm publish --dry-run failed\n${dry.stderr}`);
    else ok(`${pkg.name}@${packed.version}: ranges rewritten, npm publish --dry-run OK`);
  }

  const prune = await $`bunx turbo prune @pagekit/editor --out-dir ${path.join(tmp, ".pruned")}`.cwd(tmp).nothrow().quiet();
  if (prune.exitCode !== 0) fail(`turbo prune failed: ${prune.stderr}`);
  else {
    const hasLock = await Bun.file(path.join(tmp, ".pruned/bun.lock")).exists();
    hasLock ? ok("turbo prune @pagekit/editor produced a pruned bun.lock") : fail("turbo prune produced no bun.lock");
  }
} finally {
  if (!keep) rmSync(tmp, { recursive: true, force: true });
}

if (failures.length) { console.error(`\ncheck-pack: ${failures.length} failure(s)`); process.exit(1); }
console.log("\ncheck-pack: OK");
