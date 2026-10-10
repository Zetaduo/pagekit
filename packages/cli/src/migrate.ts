import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { importLegacyPage, migratePageWithReport, type LegacyImportOptions, type MigrationReport, type Pagekit, type PageEnvelope } from "@pagekitjs/core";
import type { Storage } from "@pagekitjs/persistence";

/** Load `default` / a named export from a host module (TS needs Bun or Node ≥ 22.18). Functions are called. */
export async function loadExport<T>(file: string, names: string[], cwd = process.cwd()): Promise<T> {
  const abs = path.resolve(cwd, file);
  let mod: Record<string, unknown>;
  try {
    mod = (await import(pathToFileURL(abs).href)) as Record<string, unknown>;
  } catch (e) {
    const hint = /\.m?tsx?$/.test(abs) ? " (TypeScript modules need Bun or Node ≥ 22.18: `bunx pagekit …`)" : "";
    throw new Error(`pagekit: could not import ${file}${hint}: ${(e as Error).message}`);
  }
  for (const n of ["default", ...names]) {
    let v = mod[n];
    if (v === undefined) continue;
    if (typeof v === "function" && !("render" in (v as object))) v = await (v as () => unknown)();
    return v as T;
  }
  throw new Error(`pagekit: ${file} has no default export or ${names.map((n) => `"${n}"`).join("/")} export`);
}

export interface PageMigration {
  id: string;
  slug: string;
  report: MigrationReport;
  written: boolean;
}

export interface MigrateRunOptions {
  storage: Storage;
  kit: Pagekit;
  dryRun?: boolean;
  onPage?: (m: PageMigration) => void;
}

/**
 * Batch migration through the `Storage` contract (any backend): every page is migrated (`migratePageWithReport`)
 * and, unless `dryRun`, the migrated draft is saved with the kit's component versions at the page's current
 * revision (a concurrent edit makes that page fail with ConflictError and is reported, not overwritten).
 * Published snapshots stay as published; they are migrated on read by `resolvePage`/the handler.
 */
export async function migrateAll(o: MigrateRunOptions): Promise<{ pages: PageMigration[]; changed: number; failed: Array<{ id: string; error: string }> }> {
  const pages: PageMigration[] = [];
  const failed: Array<{ id: string; error: string }> = [];
  let cursor: string | undefined;
  do {
    const r = await o.storage.list({ limit: 100, ...(cursor ? { cursor } : {}) });
    for (const item of r.items) {
      const page = await o.storage.get(item.id);
      if (!page) continue;
      const { page: next, report } = migratePageWithReport(page, o.kit);
      let written = false;
      const draftChanged = JSON.stringify([next.draft, next.components]) !== JSON.stringify([page.draft, page.components]);
      if (report.changed && draftChanged && !o.dryRun) {
        try {
          await o.storage.saveDraft(page.id, { data: next.draft, components: next.components, by: "pagekit migrate" }, page.revision);
          written = true;
        } catch (e) {
          failed.push({ id: page.id, error: (e as Error).message });
        }
      }
      const m = { id: page.id, slug: page.meta.slug, report, written };
      pages.push(m);
      o.onPage?.(m);
    }
    cursor = r.cursor;
  } while (cursor);
  return { pages, changed: pages.filter((p) => p.report.changed).length, failed };
}

export function describeReport(r: MigrationReport): string {
  const parts: string[] = [];
  if (r.envelopeFrom !== undefined) parts.push(`envelope v${r.envelopeFrom}→v1`);
  if (r.puck) parts.push("puck data model");
  for (const [name, c] of Object.entries(r.components)) parts.push(`${name} v${c.from}→v${c.to} (${c.nodes} node${c.nodes > 1 ? "s" : ""})`);
  if (r.missing.length) parts.push(`missing: ${r.missing.join(", ")}`);
  return parts.length ? parts.join("; ") : r.changed ? "versions recorded" : "up to date";
}

export interface ImportRunOptions {
  storage: Storage;
  kit: Pagekit;
  /** Folder of legacy JSON payloads. */
  dir: string;
  importer?: LegacyImportOptions;
  dryRun?: boolean;
  onPage?: (p: { file: string; page: PageEnvelope; notes: string[]; report: MigrationReport; id?: string }) => void;
}

/** Import every `*.json` in `dir` via `importLegacyPage` → `migratePage` → Storage (create, save, publish if it was live). */
export async function importLegacy(o: ImportRunOptions) {
  const files = (await readdir(o.dir)).filter((f) => f.endsWith(".json")).sort();
  const out: Array<{ file: string; id?: string; slug: string; notes: string[]; report: MigrationReport }> = [];
  for (const file of files) {
    const raw = JSON.parse(await readFile(path.join(o.dir, file), "utf8")) as Record<string, unknown>;
    const { page: legacy, notes } = importLegacyPage(raw, o.importer);
    const { page, report } = migratePageWithReport(legacy, o.kit);
    let id: string | undefined;
    if (!o.dryRun) {
      const created = await o.storage.create({ title: page.meta.title, slug: page.meta.slug });
      let rev = (await o.storage.saveDraft(created.id, { data: page.draft, meta: page.meta, components: page.components, by: "pagekit import" }, created.revision)).revision;
      if (page.published) {
        // The live version is the legacy published data: save it, publish, then put the newer draft back on top.
        const pub = page.published;
        rev = (await o.storage.saveDraft(created.id, { data: pub.data, meta: pub.meta, components: page.components, by: "pagekit import" }, rev)).revision;
        rev = (await o.storage.publish(created.id, rev, "pagekit import")).revision;
        await o.storage.saveDraft(created.id, { data: page.draft, meta: page.meta, components: page.components, by: "pagekit import" }, rev);
      }
      id = created.id;
    }
    const rec = { file, ...(id ? { id } : {}), slug: page.meta.slug, notes, report };
    out.push(rec);
    o.onPage?.({ file, page, notes, report, ...(id ? { id } : {}) });
  }
  return out;
}
