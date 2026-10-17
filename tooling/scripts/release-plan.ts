// Pure release planning for release.ts: publish order, failure propagation and the summary table. No I/O here, so it's
// unit-tested in test/release-plan.test.ts.

/** A public workspace package as release.ts sees it. `deps` are the names of OTHER workspace packages it needs on npm. */
export interface ReleasePackage {
  name: string;
  version: string;
  deps: string[];
}

/** Dependency fields that make a workspace package need another one on npm first. devDependencies don't ship. */
export const RELEASE_DEP_FIELDS = ["dependencies", "peerDependencies", "optionalDependencies"] as const;

export type Manifest = Partial<Record<(typeof RELEASE_DEP_FIELDS)[number], Record<string, string> | null | undefined>>;

/** Names from `manifests` (dependencies/peer/optional) that are in `workspace`, deduplicated and sorted, never `self`. */
export function workspaceDeps(self: string, workspace: ReadonlySet<string>, ...manifests: (Manifest | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const m of manifests)
    for (const field of RELEASE_DEP_FIELDS)
      for (const dep of Object.keys(m?.[field] ?? {})) if (dep !== self && workspace.has(dep)) out.add(dep);
  return [...out].sort();
}

export class DependencyCycleError extends Error {
  constructor(readonly cycle: string[]) {
    super(`release: dependency cycle between workspace packages: ${cycle.join(" -> ")}`);
    this.name = "DependencyCycleError";
  }
}

/**
 * Topological publish order: every package comes after the workspace packages it depends on. Ties are broken by name,
 * so the order is deterministic. Deps that aren't in `packages` (private or unknown) are ignored. Throws
 * DependencyCycleError naming the cycle.
 */
export function publishOrder(packages: readonly ReleasePackage[]): ReleasePackage[] {
  const byName = new Map(packages.map((p) => [p.name, p]));
  if (byName.size !== packages.length) throw new Error("release: duplicate package names");
  const deps = new Map(packages.map((p) => [p.name, [...new Set(p.deps)].filter((d) => d !== p.name && byName.has(d))]));
  for (const p of packages) if (p.deps.includes(p.name)) throw new DependencyCycleError([p.name, p.name]);

  const remaining = new Map([...deps].map(([n, d]) => [n, d.length]));
  const dependents = new Map<string, string[]>(packages.map((p) => [p.name, []]));
  for (const [n, d] of deps) for (const dep of d) dependents.get(dep)!.push(n);

  const order: ReleasePackage[] = [];
  const ready = [...remaining].filter(([, c]) => c === 0).map(([n]) => n);
  while (ready.length) {
    ready.sort();
    const next = ready.shift()!;
    order.push(byName.get(next)!);
    for (const d of dependents.get(next)!) {
      const c = remaining.get(d)! - 1;
      remaining.set(d, c);
      if (c === 0) ready.push(d);
    }
  }
  if (order.length < packages.length) throw new DependencyCycleError(findCycle([...remaining].filter(([, c]) => c > 0).map(([n]) => n), deps));
  return order;
}

/** One cycle among the `stuck` nodes (each has at least one stuck dependency), closed: [a, b, a]. */
function findCycle(stuck: string[], deps: Map<string, string[]>): string[] {
  const left = new Set(stuck);
  const path: string[] = [];
  let at = stuck.sort()[0]!;
  while (!path.includes(at)) {
    path.push(at);
    at = deps.get(at)!.filter((d) => left.has(d)).sort()[0]!;
  }
  return [...path.slice(path.indexOf(at)), at];
}

export type Outcome =
  | { status: "published"; detail?: string } // includes `npm publish --dry-run` successes
  | { status: "exists"; detail?: string } // version already on npm
  | { status: "failed"; detail: string };

export type Result = (Outcome | { status: "skipped"; detail: string }) & { name: string; version: string };

/**
 * Publish `packages` in dependency order with `publish`, which never throws for an npm failure (it returns
 * `failed`). A failed package doesn't stop the run: packages that don't depend on it are still published, and its
 * dependents (direct or through another skipped package) are skipped with the failed package(s) as the reason.
 */
export async function runPublish(packages: readonly ReleasePackage[], publish: (pkg: ReleasePackage) => Promise<Outcome>): Promise<Result[]> {
  const order = publishOrder(packages);
  // name → failed package(s) it is blocked by (empty when it is fine).
  const blockedBy = new Map<string, string[]>();
  const results: Result[] = [];
  for (const pkg of order) {
    const causes = [...new Set(pkg.deps.flatMap((d) => blockedBy.get(d) ?? []))].sort();
    if (causes.length) {
      blockedBy.set(pkg.name, causes);
      results.push({ name: pkg.name, version: pkg.version, status: "skipped", detail: `skipped because ${causes.join(", ")} failed` });
      continue;
    }
    let outcome: Outcome;
    try {
      outcome = await publish(pkg);
    } catch (e) {
      outcome = { status: "failed", detail: e instanceof Error ? e.message : String(e) };
    }
    blockedBy.set(pkg.name, outcome.status === "failed" ? [pkg.name] : []);
    results.push({ name: pkg.name, version: pkg.version, ...outcome });
  }
  return results;
}

/** True only when nothing failed or was skipped: `changeset tag` and the GitHub Release may follow. */
export const allSucceeded = (results: readonly Result[]) => results.every((r) => r.status === "published" || r.status === "exists");

const LABEL: Record<Result["status"], string> = {
  published: "published",
  exists: "already on npm",
  failed: "FAILED",
  skipped: "skipped",
};

/** Plain-text summary table (publish order) plus a totals line. `publishedLabel` renames "published" (e.g. for --dry-run). */
export function summaryTable(results: readonly Result[], publishedLabel = LABEL.published): string {
  const label = (s: Result["status"]) => (s === "published" ? publishedLabel : LABEL[s]);
  const rows = results.map((r) => [r.name, r.version, label(r.status), firstLine(r.detail)]);
  const head = ["package", "version", "result", "detail"];
  const width = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(width[i]!)).join("  ").trimEnd();
  const count = (s: Result["status"]) => results.filter((r) => r.status === s).length;
  const totals = (["published", "exists", "failed", "skipped"] as const).map((s) => `${count(s)} ${label(s).toLowerCase()}`).join(", ");
  return [line(head), line(width.map((w) => "-".repeat(w))), ...rows.map(line), "", `release: ${totals}`].join("\n");
}

/** The same table as GitHub-flavoured Markdown, for $GITHUB_STEP_SUMMARY. */
export function summaryMarkdown(results: readonly Result[], publishedLabel = LABEL.published): string {
  const label = (s: Result["status"]) => (s === "published" ? publishedLabel : LABEL[s]);
  const esc = (s: string) => s.replaceAll("|", "\\|");
  return [
    "| package | version | result | detail |",
    "|---|---|---|---|",
    ...results.map((r) => `| \`${r.name}\` | ${r.version} | ${label(r.status)} | ${esc(firstLine(r.detail))} |`),
  ].join("\n");
}

const firstLine = (s: string | undefined) => (s ?? "").split("\n").find((l) => l.trim())?.trim() ?? "";

/** `a >= b` for plain x.y.z versions (prerelease/build suffixes ignored). */
export function versionAtLeast(version: string, min: string): boolean {
  const parse = (v: string) => v.trim().replace(/^v/, "").split(/[-+]/)[0]!.split(".").map((n) => Number.parseInt(n, 10) || 0);
  const a = parse(version);
  const b = parse(min);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return true;
}
