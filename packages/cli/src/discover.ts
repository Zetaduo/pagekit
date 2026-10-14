import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { LineCounter, parseDocument, isNode, type Document } from "yaml";
import { BUILTIN_FIELD_TYPES, parseManifest, type ComponentManifest } from "@pagekitjs/core/manifest";
import type { ResolvedConfig } from "./config";

export interface Problem {
  file: string;
  line?: number;
  column?: number;
  message: string;
}
const posix = (p: string) => p.split(path.sep).join("/");

export const formatProblem = (p: Problem, cwd = process.cwd()) =>
 `${posix(path.relative(cwd, p.file) || p.file)}${p.line ? `:${p.line}${p.column ? `:${p.column}` : ""}` : ""}: ${p.message}`;

export class ManifestError extends Error {
  constructor(public readonly problems: Problem[], cwd?: string) {
    super(`pagekit: ${problems.length} problem(s)\n${problems.map((p) => `  ${formatProblem(p, cwd)}`).join("\n")}`);
    this.name = "ManifestError";
  }
}

export interface DiscoveredBlock {
  folder: string;
  name: string;
  dir: string;
  index: string;
  /** null = code-first (index default-exports a defineComponent config). */
  manifestFile: string | null;
  manifestKind: "data" | "module" | null;
  /** Validated data manifest (YAML/JSON, or a TS module we could import). */
  manifest: ComponentManifest | null;
  hooks: string | null;
}
export interface DiscoveredField {
  folder: string;
  type: string;
  index: string;
}
export interface Discovery {
  blocks: DiscoveredBlock[];
  fields: DiscoveredField[];
  warnings: Problem[];
}

const MANIFESTS = ["component.yaml", "component.yml", "component.json", "component.ts", "component.mts", "component.js"];
const INDEXES = ["index.tsx", "index.ts", "index.jsx", "index.js"];
const HOOKS = ["hooks.ts", "hooks.tsx", "hooks.js"];
const pascal = (s: string) => s.replace(/(^|[-_\s]+)(\w)/g, (_m, _s: string, c: string) => c.toUpperCase());
const hasDefaultExport = (src: string) => /export\s+default\b|export\s*\{[^}]*\bas\s+default\b/.test(src);

async function folders(root: string): Promise<string[]> {
  if (!existsSync(root)) return [];
  const ents = await readdir(root, { withFileTypes: true });
  return ents.filter((e) => e.isDirectory() && !e.name.startsWith("_") && !e.name.startsWith(".")).map((e) => e.name).sort();
}
const first = (dir: string, names: string[]) => names.map((n) => path.join(dir, n)).filter(existsSync);

/** Exported names of a hooks module (static scan; good enough for `hooks#name` checks). */
export function exportedNames(src: string): Set<string> {
  const out = new Set<string>();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) out.add(m[1]!);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) for (const part of m[1]!.split(",")) {
    const name = part.trim().split(/\s+as\s+/).pop()?.trim();
    if (name) out.add(name);
  }
  return out;
}

function lineOf(doc: Document, lc: LineCounter, issuePath: string): { line?: number; column?: number } {
  const parts: Array<string | number> = issuePath ? issuePath.split(".").map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : [];
  for (let n = parts.length; n >= 0; n--) {
    const node = n === 0 ? doc.contents : doc.getIn(parts.slice(0, n), true);
    // For a missing/invalid key, point at the key's own pair when we can.
    if (isNode(node) && node.range) {
      const pos = lc.linePos(node.range[0]);
      return { line: pos.line, column: pos.col };
    }
  }
  return {};
}

/** Every `type` used in a manifest's fields (recursive), with its path. */
function fieldTypes(fields: Record<string, unknown> | undefined, base: string[] = []): Array<{ path: string[]; field: Record<string, unknown> }> {
  const out: Array<{ path: string[]; field: Record<string, unknown> }> = [];
  for (const [k, f] of Object.entries(fields ?? {})) {
    const field = f as Record<string, unknown>;
    out.push({ path: [...base, k], field });
    if (field.fields && typeof field.fields === "object") out.push(...fieldTypes(field.fields as Record<string, unknown>, [...base, k, "fields"]));
  }
  return out;
}

export async function discover(cfg: ResolvedConfig): Promise<Discovery> {
  const problems: Problem[] = [];
  const warnings: Problem[] = [];
  const blocks: DiscoveredBlock[] = [];
  const docs = new Map<string, { doc: Document; lc: LineCounter }>();

  for (const folder of await folders(cfg.blocksDir)) {
    const dir = path.join(cfg.blocksDir, folder);
    const idx = first(dir, INDEXES);
    const mans = first(dir, MANIFESTS);
    if (!idx.length) {
      if (mans.length) problems.push({ file: mans[0]!, message: "manifest without an index.tsx next to it" });
      continue;
    }
    if (idx.length > 1) problems.push({ file: dir, message: `more than one index file (${idx.map((f) => path.basename(f)).join(", ")})` });
    if (mans.length > 1) { problems.push({ file: dir, message: `multiple manifests (${mans.map((f) => path.basename(f)).join(", ")}); keep exactly one` }); continue; }
    const index = idx[0]!;
    const src = await readFile(index, "utf8");
    if (!hasDefaultExport(src)) problems.push({ file: index, message: "no default export (the component, or a defineComponent() config for code-first blocks)" });
    const hooks = first(dir, HOOKS)[0] ?? null;
    const manifestFile = mans[0] ?? null;
    let manifest: ComponentManifest | null = null;
    let kind: DiscoveredBlock["manifestKind"] = null;

    if (manifestFile && /\.(ya?ml|json)$/.test(manifestFile)) {
      kind = "data";
      const raw = await readFile(manifestFile, "utf8");
      const lc = new LineCounter();
      const doc = parseDocument(raw, { lineCounter: lc, prettyErrors: false });
      if (doc.errors.length) {
        for (const e of doc.errors) {
          const pos = lc.linePos(e.pos[0]);
          problems.push({ file: manifestFile, line: pos.line, column: pos.col, message: `parse error: ${e.message.split("\n")[0]}` });
        }
        continue;
      }
      docs.set(manifestFile, { doc, lc });
      const r = parseManifest(doc.toJS() ?? {});
      if (!r.success) {
        for (const i of r.issues) problems.push({ file: manifestFile, ...lineOf(doc, lc, i.path), message: `${i.path || "(root)"}: ${i.message}` });
        continue;
      }
      manifest = r.data;
    } else if (manifestFile) {
      kind = "module";
      // TS/JS manifests: validate when this runtime can import them (Bun, Node ≥22.18); otherwise createPagekit validates at runtime.
      try {
        const mod = (await import(`${pathToFileURL(manifestFile).href}?t=${Date.now()}`)) as { default?: unknown };
        const r = parseManifest(mod.default ?? {});
        if (!r.success) {
          for (const i of r.issues) problems.push({ file: manifestFile, message: `${i.path || "(root)"}: ${i.message}` });
          continue;
        }
        manifest = r.data;
      } catch (e) {
        warnings.push({ file: manifestFile, message: `not validated at generate time (${(e as Error).message.split("\n")[0]}); createPagekit validates it at runtime` });
      }
    }
    const name = manifest?.name ?? (manifestFile ? pascal(folder) : (/name:\s*["'`]([\w-]+)["'`]/.exec(src)?.[1] ?? pascal(folder)));
    blocks.push({ folder, name, dir, index, manifestFile, manifestKind: kind, manifest, hooks });
  }

  const fields: DiscoveredField[] = [];
  for (const folder of await folders(cfg.fieldsDir)) {
    const index = first(path.join(cfg.fieldsDir, folder), INDEXES)[0];
    if (!index) continue;
    const src = await readFile(index, "utf8");
    if (!hasDefaultExport(src)) problems.push({ file: index, message: "no default export (a defineField() definition)" });
    const declared = /type:\s*["'`]([\w-]+)["'`]/.exec(src)?.[1];
    if (declared && declared !== folder) problems.push({ file: index, message: `field type "${declared}" must match its folder name "${folder}"` });
    if (!/^[a-z][a-z0-9-]*$/.test(folder)) problems.push({ file: index, message: `field folder "${folder}" must be lowercase kebab-case (it is the field type)` });
    fields.push({ folder, type: declared ?? folder, index });
  }

  // Cross-checks.
  const seen = new Map<string, DiscoveredBlock>();
  for (const b of blocks) {
    const prev = seen.get(b.name);
    if (prev) problems.push({ file: b.manifestFile ?? b.index, message: `duplicate component name "${b.name}" (also in ${path.relative(cfg.cwd, prev.dir)})` });
    seen.set(b.name, b);
  }
  const knownTypes = new Set<string>([...BUILTIN_FIELD_TYPES, ...fields.map((f) => f.type), ...cfg.knownFieldTypes]);
  const knownComps = new Set<string>([...blocks.map((b) => b.name), ...(cfg.knownComponents ?? [])]);
  for (const b of blocks) {
    if (!b.manifest || !b.manifestFile) continue;
    const at = (p: string[]) => {
      const d = docs.get(b.manifestFile!);
      return d ? lineOf(d.doc, d.lc, ["fields", ...p].join(".")) : {};
    };
    const hookNames = b.hooks ? exportedNames(await readFile(b.hooks, "utf8")) : null;
    const checkRef = (ref: unknown, where: string[], label: string) => {
      if (typeof ref !== "string") return;
      const fn = ref.replace(/^hooks#/, "");
      if (!b.hooks) problems.push({ file: b.manifestFile!, ...at(where), message: `${label} "${ref}" but there is no hooks.ts in ${b.folder}/` });
      else if (!hookNames!.has(fn)) problems.push({ file: b.manifestFile!, ...at(where), message: `${label} "${ref}": hooks.ts has no export "${fn}"` });
    };
    for (const [k, ref] of Object.entries(b.manifest.hooks ?? {})) {
      if (typeof ref !== "string") continue;
      const fn = ref.replace(/^hooks#/, "");
      if (!b.hooks) problems.push({ file: b.manifestFile, message: `hooks.${k} "${ref}" but there is no hooks.ts in ${b.folder}/` });
      else if (!hookNames!.has(fn)) problems.push({ file: b.manifestFile, message: `hooks.${k} "${ref}": hooks.ts has no export "${fn}"` });
    }
    for (const { path: p, field } of fieldTypes(b.manifest.fields as Record<string, unknown>)) {
      const type = field.type as string | undefined;
      if (type && !knownTypes.has(type)) problems.push({ file: b.manifestFile, ...at([...p, "type"]), message: `fields.${p.join(".")}: unknown field type "${type}" (not built in, not in fields/, not in knownFieldTypes)` });
      for (const key of ["fetchList", "mapProp", "mapRow", "getItemSummary"]) checkRef(field[key], [...p, key], `fields.${p.join(".")}.${key}`);
      if (type === "slot") {
        for (const key of ["allow", "disallow"] as const) {
          for (const n of (field[key] as string[] | undefined) ?? []) {
            if (knownComps.has(n)) continue;
            const prob = { file: b.manifestFile, ...at([...p, key]), message: `fields.${p.join(".")}.${key}: unknown component "${n}"` };
            // Unknown names are errors only when the preset components are declared (knownComponents).
            (cfg.knownComponents ? problems : warnings).push(cfg.knownComponents ? prob : { ...prob, message: `${prob.message} (declare preset blocks in knownComponents to make this an error)` });
          }
        }
      }
    }
  }
  if (problems.length) throw new ManifestError(problems, cfg.cwd);
  return { blocks, fields, warnings };
}
