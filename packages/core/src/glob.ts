/**
 * Zero-tooling discovery (roadmap §6 option B): the HOST writes the `import.meta.glob` / `require.context` call
 * (bundlers only transform those in host source), and these plain functions pair the results by folder.
 *
 * ```ts
 * export const registry = registryFromGlob({
 *   components: import.meta.glob("./blocks/* /index.tsx", { eager: true }),
 *   manifests:  import.meta.glob("./blocks/* /component.{json,ts}", { eager: true }),
 *   hooks:      import.meta.glob("./blocks/* /hooks.ts", { eager: true }),
 *   fields:     import.meta.glob("./fields/* /index.tsx", { eager: true }),
 * });
 * ```
 */
import type { ComponentType } from "react";
import type { PagekitComponent } from "./define";
import type { AnyFieldDef } from "./fields";
import type { ManifestSource, PagekitRegistry } from "./kit";
import { parseManifest } from "./manifest";

/* eslint-disable @typescript-eslint/no-explicit-any -- module records are untyped bundler output */
type ModuleRecord = Record<string, unknown>;

export interface GlobInput {
  /** `blocks/<folder>/index.tsx` modules. Default export: the React component (manifest folders) or a `defineComponent` result (code-first). */
  components: ModuleRecord;
  /** `blocks/<folder>/component.{json,ts,yaml}` modules (or `import: "default"` values). YAML needs `parse` (e.g. `?raw` + yaml.parse). */
  manifests?: ModuleRecord;
  /** `blocks/<folder>/hooks.ts` modules. */
  hooks?: ModuleRecord;
  /** `fields/<type>/index.tsx` modules. Default export (or `field`): a `defineField` result. */
  fields?: ModuleRecord;
  /** Turns a raw string module (`?raw` YAML) into an object. Not needed for JSON/TS manifests. */
  parse?: (raw: string, path: string) => unknown;
}

export class GlobRegistryError extends Error {
  constructor(public readonly problems: string[]) {
    super(`pagekit: ${problems.length} discovery problem(s)\n${problems.join("\n")}`);
    this.name = "GlobRegistryError";
  }
}

/** `./src/blocks/hero/index.tsx` → `hero`. */
export const folderOf = (p: string): string => {
  const parts = p.replace(/\\/g, "/").split("/");
  return parts[parts.length - 2] ?? p;
};
const ignored = (p: string) => /(^|\/)_/.test(folderOf(p)) || /\.stories\./.test(p);
const unwrap = (m: unknown): unknown => (m && typeof m === "object" && "default" in (m as object) ? (m as { default: unknown }).default : m);
const isComponentConfig = (v: unknown): v is PagekitComponent => !!v && typeof v === "object" && typeof (v as { render?: unknown }).render === "function";
const isFieldDef = (v: unknown): v is AnyFieldDef => !!v && typeof v === "object" && typeof (v as { type?: unknown }).type === "string" && "render" in (v as object);

export function registryFromGlob(input: GlobInput): PagekitRegistry & { components: PagekitComponent[]; manifests: ManifestSource[]; fields: AnyFieldDef[] } {
  const problems: string[] = [];
  const byFolder = (rec: ModuleRecord | undefined) => {
    const out = new Map<string, { path: string; mod: unknown }>();
    for (const [p, mod] of Object.entries(rec ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
      if (ignored(p)) continue;
      const f = folderOf(p);
      if (out.has(f)) problems.push(`${f}: more than one file matched (${out.get(f)!.path}, ${p}); keep exactly one`);
      else out.set(f, { path: p, mod });
    }
    return out;
  };
  const comps = byFolder(input.components);
  const manifests = byFolder(input.manifests);
  const hooks = byFolder(input.hooks);

  const components: PagekitComponent[] = [];
  const sources: ManifestSource[] = [];
  for (const [folder, { path, mod }] of comps) {
    const def = unwrap(mod);
    const m = manifests.get(folder);
    if (!m) {
      if (isComponentConfig(def)) components.push(def);
      else problems.push(`${path}: no manifest next to it and the default export is not a defineComponent() config`);
      continue;
    }
    if (typeof def !== "function" && !(def && typeof def === "object" && "$$typeof" in (def as object))) {
      problems.push(`${path}: default export must be the React component`);
      continue;
    }
    let raw = unwrap(m.mod);
    if (typeof raw === "string") {
      if (!input.parse) { problems.push(`${m.path}: got a raw string; pass \`parse\` (e.g. yaml.parse) for YAML manifests`); continue; }
      try { raw = input.parse(raw, m.path); } catch (e) { problems.push(`${m.path}: parse error: ${(e as Error).message}`); continue; }
    }
    const r = parseManifest(raw ?? {});
    if (!r.success) {
      for (const i of r.issues) problems.push(`${m.path}: ${i.path || "(root)"}: ${i.message}`);
      continue;
    }
    const h = hooks.get(folder)?.mod as Record<string, unknown> | undefined;
    sources.push({ manifest: r.data, component: def as ComponentType<any>, folder, ...(h ? { hooks: h } : {}) });
  }
  for (const [folder, { path }] of manifests) if (!comps.has(folder)) problems.push(`${path}: manifest without an index.tsx next to it`);

  const fields: AnyFieldDef[] = [];
  for (const [p, mod] of Object.entries(input.fields ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    if (ignored(p)) continue;
    const def = unwrap(mod) ?? (mod as { field?: unknown }).field;
    const f = isFieldDef(def) ? def : isFieldDef((mod as { field?: unknown }).field) ? ((mod as { field: AnyFieldDef }).field) : null;
    if (!f) { problems.push(`${p}: default export must be a defineField() definition`); continue; }
    fields.push(f);
  }
  if (problems.length) throw new GlobRegistryError(problems);
  return { components, manifests: sources, fields };
}

/** Webpack's `require.context` result (callable + keys()). */
export interface RequireContext {
  keys(): string[];
  (id: string): unknown;
}

/** `registryFromGlob` for webpack hosts: `registryFromContext({ components: require.context("./blocks", true, /index\.tsx$/) , … })`. */
export function registryFromContext(input: { components: RequireContext; manifests?: RequireContext; hooks?: RequireContext; fields?: RequireContext; parse?: GlobInput["parse"] }) {
  const rec = (c?: RequireContext): ModuleRecord | undefined => (c ? Object.fromEntries(c.keys().map((k) => [k, c(k)])) : undefined);
  return registryFromGlob({
    components: rec(input.components)!,
    ...(input.manifests ? { manifests: rec(input.manifests)! } : {}),
    ...(input.hooks ? { hooks: rec(input.hooks)! } : {}),
    ...(input.fields ? { fields: rec(input.fields)! } : {}),
    ...(input.parse ? { parse: input.parse } : {}),
  });
}
