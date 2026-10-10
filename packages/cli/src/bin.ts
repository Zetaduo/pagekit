#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";
import { check, formatProblem, generate, ManifestError, validate, watch, type RunOptions } from "./generate";
import { newBlock, newField, type ManifestFormat } from "./scaffold";
import type { Pagekit } from "@pagekitjs/core";
import type { Storage } from "@pagekitjs/persistence";

const HELP = `pagekit <command> [options]

Commands:
  generate [--watch] [--check]   Discover blocks/ and fields/, validate, write the editor + render registries
  validate                       Validate manifests and cross-references (CI); writes nothing
  new block <Name> [--format yaml|json|ts]
  new field <type>
  migrate --storage <module> --kit <module> [--dry-run] [--check]
                                 Migrate every page through any Storage (prints per-page changes)
  import --legacy <dir> --storage <module> --kit <module> [--importer <module>] [--dry-run]
                                 Import legacy page payloads (importLegacyPage → migratePage → Storage)

Options:
  --config <file>   Config file (default: pagekit.config.{ts,mts,mjs,js,json})
  --blocks <dir>    Override dirs.blocks (default src/pagekit/blocks)
  --fields <dir>    Override dirs.fields (default src/pagekit/fields)
  --out <file>      Override out (default src/pagekit/pagekit.generated.ts)
  --watch           Regenerate on change (keeps the last good output on errors)
  --check           Exit 1 if the generated files are out of date
`;

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      config: { type: "string" },
      blocks: { type: "string" },
      fields: { type: "string" },
      out: { type: "string" },
      format: { type: "string" },
      watch: { type: "boolean", short: "w" },
      check: { type: "boolean" },
      storage: { type: "string" },
      kit: { type: "string" },
      legacy: { type: "string" },
      importer: { type: "string" },
      "dry-run": { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [cmd, sub, arg] = positionals;
  if (values.help || !cmd) return void console.log(HELP);
  const opts: RunOptions = {
    ...(values.config ? { config: values.config } : {}),
    overrides: {
      ...(values.out ? { out: values.out } : {}),
      dirs: { ...(values.blocks ? { blocks: values.blocks } : {}), ...(values.fields ? { fields: values.fields } : {}) },
    },
  };
  const rel = (f: string) => path.relative(process.cwd(), f);
  const warn = (w: Parameters<typeof formatProblem>[0][]) => w.forEach((p) => console.warn(`pagekit: warning: ${formatProblem(p)}`));

  if (cmd === "generate" && values.watch) {
    const w = watch({
      ...opts,
      onGenerate: (r) => {
        warn(r.warnings);
        console.log(`pagekit: ${r.blocks.length} block(s), ${r.fields.length} field(s)${r.written.length ? ` → ${r.written.map(rel).join(", ")}` : " (unchanged)"}`);
      },
      onError: (e) => console.error(e instanceof Error ? e.message : e),
    });
    await w.ready;
    console.log("pagekit: watching for changes (Ctrl+C to stop)");
    const stop = () => { w.close(); process.exit(0); };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    return;
  }
  if (cmd === "generate" && values.check) {
    const r = await check(opts);
    if (r.stale.length) {
      console.error(`pagekit: generated files are out of date: ${r.stale.map(rel).join(", ")}\nRun \`pagekit generate\`.`);
      process.exitCode = 1;
    } else console.log("pagekit: generated files are up to date");
    return;
  }
  if (cmd === "generate") {
    const r = await generate(opts);
    warn(r.warnings);
    console.log(`pagekit: ${r.blocks.length} block(s), ${r.fields.length} field(s) → ${[r.config.out, r.config.renderOut].filter(Boolean).map((f) => rel(f!)).join(", ")}${r.written.length ? "" : " (unchanged)"}`);
    return;
  }
  if (cmd === "validate") {
    const r = await validate(opts);
    warn(r.warnings);
    console.log(`pagekit: ${r.blocks.length} block(s), ${r.fields.length} field(s) valid`);
    return;
  }
  if (cmd === "migrate" || cmd === "import") {
    if (!values.storage || !values.kit) throw new Error(`pagekit ${cmd}: --storage <module> and --kit <module> are required`);
    // Loaded lazily: keeps `generate`/`validate` startup fast.
    const { describeReport, importLegacy, loadExport, migrateAll } = await import("./migrate");
    const storage = await loadExport<Storage>(values.storage, ["storage", "createStorage"]);
    const kit = await loadExport<Pagekit>(values.kit, ["kit", "renderKit"]);
    const dryRun = !!values["dry-run"] || !!values.check;
    if (cmd === "migrate") {
      const r = await migrateAll({
        storage, kit, dryRun,
        onPage: (p) => console.log(`${p.report.changed ? (p.written ? "migrated" : dryRun ? "would migrate" : "unchanged ") : "ok        "} ${p.id} /${p.slug}: ${describeReport(p.report)}`),
      });
      for (const f of r.failed) console.error(`failed ${f.id}: ${f.error}`);
      console.log(`pagekit: ${r.pages.length} page(s), ${r.changed} ${dryRun ? "need migration" : "migrated"}${r.failed.length ? `, ${r.failed.length} failed` : ""}`);
      if (r.failed.length || (values.check && r.changed)) process.exitCode = 1;
      return;
    }
    if (!values.legacy) throw new Error("pagekit import: --legacy <dir> is required");
    const importer = values.importer ? await loadExport<Record<string, unknown>>(values.importer, ["importer", "options"]) : undefined;
    const r = await importLegacy({
      storage, kit, dir: values.legacy, dryRun, ...(importer ? { importer } : {}),
      onPage: (p) => console.log(`${dryRun ? "would import" : "imported"} ${p.file} → ${p.id ?? "(dry run)"} /${p.page.meta.slug}: ${describeReport(p.report)}${p.notes.length ? `\n    ${p.notes.join("\n    ")}` : ""}`),
    });
    console.log(`pagekit: ${r.length} legacy page(s) ${dryRun ? "checked" : "imported"}`);
    return;
  }
  if (cmd === "new" && (sub === "block" || sub === "field") && arg) {
    const files = sub === "block" ? await newBlock(arg, { ...opts, ...(values.format ? { format: values.format as ManifestFormat } : {}) }) : await newField(arg, opts);
    console.log(`pagekit: created ${files.map(rel).join(", ")}`);
    return;
  }
  console.error(`Unknown command "${positionals.join(" ")}"\n\n${HELP}`);
  process.exitCode = 1;
}

main().catch((e: unknown) => {
  console.error(e instanceof ManifestError ? e.message : e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
