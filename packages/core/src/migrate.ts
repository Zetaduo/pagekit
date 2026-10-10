import type { Config, Data } from "@puckeditor/core";
// The RSC entry is the server-safe build (no dnd-kit/DOM globals at import time); `migrate` is pure.
import { migrate as puckMigrate } from "@puckeditor/core/rsc";
import { PUCK_DATA_VERSION, type PageEnvelope } from "./envelope";
import type { Pagekit } from "./kit";
import { eachNode, mapNodes, type Node } from "./tree";

/* eslint-disable @typescript-eslint/no-explicit-any -- page data is dynamic */
type AnyRecord = Record<string, any>;

export interface MigrationReport {
  /** Something changed (data, versions, envelope fields). */
  changed: boolean;
  /** Envelope upgraded from this schemaVersion (0 = pre-envelope payload). */
  envelopeFrom?: number;
  /** Puck-level migration ran (legacy root props, dynamic zones). */
  puck: boolean;
  /** `{ Hero: { from: 1, to: 3, nodes: 2 } }` per migrated component (draft + published). */
  components: Record<string, { from: number; to: number; nodes: number }>;
  /** Component types the kit doesn't know (left in place; see `MissingComponent` / resolvePage `missing`). */
  missing: string[];
}

export interface MigrateOptions {
  /** Puck `migrate` options (e.g. `migrateDynamicZonesForComponent` for DropZone → slot). */
  puck?: Parameters<typeof puckMigrate>[2];
}

const stable = (v: unknown) => JSON.stringify(v);

/** Envelope format upgrades: index = from-version. Only v1 exists; this is where v1 → v2 will go. */
const ENVELOPE_UPGRADES: Record<number, (p: AnyRecord) => AnyRecord> = {};

function upgradeEnvelope(page: AnyRecord): { page: PageEnvelope; from?: number } {
  let p = page;
  let from: number | undefined;
  let v = typeof p.schemaVersion === "number" ? p.schemaVersion : 0;
  if (v === 0) {
    from = 0;
    p = { components: {}, puck: "0.0.0", revision: 1, updatedAt: new Date(0).toISOString(), ...p, schemaVersion: 1 };
    v = 1;
  }
  while (ENVELOPE_UPGRADES[v]) {
    from ??= v;
    p = ENVELOPE_UPGRADES[v]!(p);
    v++;
  }
  if (v !== 1) throw new Error(`pagekit: unsupported envelope schemaVersion ${String(page.schemaVersion)}`);
  return { page: p as PageEnvelope, ...(from !== undefined ? { from } : {}) };
}

/** Apply per-component prop migrations from `versions` up to the kit's versions. */
function migrateComponents(data: Data, kit: Pagekit, versions: Record<string, number>, report: MigrationReport): Data {
  return mapNodes(data as AnyRecord, (node: Node) => {
    const to = kit.versions[node.type];
    if (to === undefined) {
      if (!report.missing.includes(node.type)) report.missing.push(node.type);
      return node;
    }
    const from = versions[node.type] ?? 1;
    if (from >= to) return node;
    const steps = kit.migrations[node.type] ?? {};
    let props: AnyRecord = node.props;
    for (let v = from + 1; v <= to; v++) {
      const step = steps[v];
      if (step) props = { ...step({ ...props }), id: props.id };
    }
    const r = (report.components[node.type] ??= { from, to, nodes: 0 });
    r.from = Math.min(r.from, from);
    r.nodes++;
    return props === node.props ? node : { ...node, props };
  }) as Data;
}

function migrateData(data: Data, kit: Pagekit, versions: Record<string, number>, report: MigrationReport, opts: MigrateOptions): Data {
  let d = data;
  const root = (d as AnyRecord).root;
  const needsPuck = !!(d as AnyRecord).zones || opts.puck !== undefined || !root || !("props" in root);
  if (needsPuck) {
    const before = stable(d);
    d = puckMigrate(d, kit.renderConfig as Config, opts.puck);
    if (stable(d) !== before) report.puck = true;
  }
  return migrateComponents(d, kit, versions, report);
}

/**
 * Bring a stored page up to date with the kit (roadmap §12): envelope format, Puck data model, then component prop
 * migrations for the draft AND the published snapshot (each from its own recorded versions). Pure and idempotent:
 * a migrated page migrates to itself. Unknown component types are kept and reported in `missing`.
 */
export function migratePageWithReport(input: PageEnvelope | AnyRecord, kit: Pagekit, opts: MigrateOptions = {}): { page: PageEnvelope; report: MigrationReport } {
  const { page, from } = upgradeEnvelope(input as AnyRecord);
  const report: MigrationReport = { changed: false, puck: false, components: {}, missing: [], ...(from !== undefined ? { envelopeFrom: from } : {}) };
  const draft = migrateData(page.draft, kit, page.components ?? {}, report, opts);
  const published = page.published
    ? { ...page.published, data: migrateData(page.published.data, kit, page.published.components ?? page.components ?? {}, report, opts), components: { ...kit.versions } }
    : undefined;
  const next: PageEnvelope = {
    ...page,
    draft,
    components: { ...kit.versions },
    puck: PUCK_DATA_VERSION,
    ...(published ? { published } : {}),
  };
  report.changed = stable(next) !== stable(input);
  return { page: report.changed ? next : (input as PageEnvelope), report };
}

export function migratePage(page: PageEnvelope | AnyRecord, kit: Pagekit, opts?: MigrateOptions): PageEnvelope {
  return migratePageWithReport(page, kit, opts).page;
}

/** Migrate bare Puck data whose component versions are known (e.g. clipboard, templates). */
export function migrateTree(data: Data, kit: Pagekit, versions: Record<string, number> = {}, opts: MigrateOptions = {}): { data: Data; report: MigrationReport } {
  const report: MigrationReport = { changed: false, puck: false, components: {}, missing: [] };
  const out = migrateData(data, kit, versions, report, opts);
  report.changed = stable(out) !== stable(data);
  return { data: out, report };
}

/** Component types used in `data` that the config doesn't define. */
export function findMissingComponents(data: Data, components: Record<string, unknown>): string[] {
  const out = new Set<string>();
  eachNode(data as AnyRecord, (n) => { if (!(n.type in components)) out.add(n.type); });
  return [...out];
}

/** Remove nodes of unknown types (production rendering). Calls `onMissing` once per type. */
export function dropMissingComponents(data: Data, components: Record<string, unknown>, onMissing?: (type: string) => void): Data {
  const seen = new Set<string>();
  return mapNodes(data as AnyRecord, (n) => {
    if (n.type in components) return n;
    if (!seen.has(n.type)) { seen.add(n.type); onMissing?.(n.type); }
    return null;
  }) as Data;
}
