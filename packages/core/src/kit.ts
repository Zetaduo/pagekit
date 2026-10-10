import { RENDERS_SCOPE } from "./scope";
import type { ComponentConfig, Config, Plugin } from "@puckeditor/core";
import { applyFieldMode, compileFields, compileManifest, type CompileContext, type HookModule } from "./compile";
import type { ComponentType } from "react";
import type { PagekitComponent, PropsMigration } from "./define";
import { createFieldRegistry, type AnyFieldDef, type FieldMode, type FieldRegistry } from "./fields";
import { FieldManifest } from "./manifest";
import { compact, titleCase } from "./utils";

/* eslint-disable @typescript-eslint/no-explicit-any -- Puck configs are dynamic maps */
type AnyRecord = Record<string, any>;

/** A set of components/fields, from a preset package, codegen (`pagekit generate`) or an explicit list. */
export interface PagekitRegistry {
  components?: readonly PagekitComponent<any>[];
  fields?: readonly AnyFieldDef[];
  /** Field-group presets usable as `{ $preset: name }` in manifests. */
  fieldPresets?: Record<string, AnyRecord>;
  /**
   * Manifest-first components (component.yaml/json/ts + index.tsx [+ hooks.ts]), compiled by createPagekit once
   * every field type is known. Produced by `pagekit generate` and `registryFromGlob`.
   */
  manifests?: readonly ManifestSource[];
}

/** One manifest-first component folder. */
export interface ManifestSource {
  manifest: unknown;
  component: ComponentType<any>;
  hooks?: HookModule;
  /** Folder name: derives the component name when the manifest has none; used in error messages. */
  folder?: string;
}

export interface CategoryOptions {
  title?: string;
  visible?: boolean;
  defaultExpanded?: boolean;
}

export interface CreatePagekitOptions extends PagekitRegistry {
  /** Applied in order; later presets and finally `registry`/`components` win on name clashes. */
  presets?: readonly PagekitRegistry[];
  registry?: PagekitRegistry;
  exclude?: readonly string[];
  override?: Record<string, Partial<PagekitComponent<any>>>;
  /** Display options per category key. Components are assigned by their own `category`. */
  categories?: Record<string, CategoryOptions>;
  root?: Config["root"];
  plugins?: readonly Plugin[];
  /** Page settings schema (manifest field syntax), stored in the envelope `meta`. */
  pageMeta?: Record<string, unknown>;
  theme?: { tokens?: Record<`--pagekit-${string}`, string> };
  fieldMode?: FieldMode;
  /**
   * `"error"` (default): a custom field type with no registered definition throws.
   * `"ignore"`: leave it as-is. For render-only kits that don't import field UIs (renderConfig drops them anyway).
   */
  unknownFieldTypes?: "error" | "ignore";
}

export interface ComponentMeta {
  name: string;
  label: string;
  icon?: string;
  category?: string;
  keywords: string[];
  description?: string;
  version: number;
}

export interface Pagekit {
  /** Full config for `<Puck>` (editor). */
  editorConfig: Config;
  /** Render-only config for `<Render>` / `resolveAllData`: no editor-only code (roadmap §10.2). */
  renderConfig: Config;
  /** User plugins. The editor adds the field-types plugin for `fields` itself (it needs editor-only React context). */
  plugins: Plugin[];
  fields: FieldRegistry;
  categories: NonNullable<Config["categories"]>;
  versions: Record<string, number>;
  migrations: Record<string, Record<number, PropsMigration>>;
  /** Compiled page settings fields (Puck field shapes) + defaults. */
  pageMeta: { fields: AnyRecord; defaults: AnyRecord };
  /**
   * `{ Component: { path: fn } }` for field `serverTransform`s, applied by `resolvePage`. Paths reach into arrays
   * and objects: `image`, `items[].image`, `media.poster`. `root` holds the root fields' transforms.
   */
  serverTransforms: Record<string, Record<string, (value: unknown) => unknown>>;
  theme: { tokens: Record<string, string> };
  meta(name: string): ComponentMeta | undefined;
}

/** Walk fields (incl. nested array/object) and report `path → serverTransform` for custom types that define one. */
function collectServerTransforms(fs: AnyRecord, reg: FieldRegistry, base: string, add: (path: string, t: (v: unknown) => unknown) => void): void {
  for (const [k, f] of Object.entries(fs)) {
    if (!f || typeof f !== "object") continue;
    const path = base ? `${base}.${k}` : k;
    if (f.type === "array") collectServerTransforms((f.arrayFields ?? f.fields ?? {}) as AnyRecord, reg, `${path}[]`, add);
    else if (f.type === "object") collectServerTransforms((f.objectFields ?? f.fields ?? {}) as AnyRecord, reg, path, add);
    else {
      const t = reg.get(f.pagekitType ?? f.type)?.serverTransform;
      if (t) add(path, t as (v: unknown) => unknown);
    }
  }
}

const META_KEYS = ["name", "category", "icon", "keywords", "description", "version", "migrations"] as const;

/** Field types whose definitions Puck needs at render time (server-components docs). */
const RENDER_FIELD_TYPES = new Set(["slot", "richtext"]);

/** Keep only fields `<Render>` needs: slot/richtext, and array/object fields that contain them. */
export function pickRenderFields(fields: AnyRecord | undefined): AnyRecord | undefined {
  if (!fields) return undefined;
  const out: AnyRecord = {};
  for (const [k, f] of Object.entries(fields)) {
    if (RENDER_FIELD_TYPES.has(f.type)) out[k] = f;
    else if (f.type === "array") {
      const sub = pickRenderFields(f.arrayFields);
      if (sub && Object.keys(sub).length) out[k] = { type: "array", arrayFields: sub };
    } else if (f.type === "object") {
      const sub = pickRenderFields(f.objectFields);
      if (sub && Object.keys(sub).length) out[k] = { type: "object", objectFields: sub };
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function toRenderComponent(c: AnyRecord): AnyRecord {
  return compact({
    render: c.render,
    label: c.label,
    defaultProps: c.defaultProps,
    resolveData: c.resolveData,
    inline: c.inline,
    metadata: c.metadata,
    [RENDERS_SCOPE]: c[RENDERS_SCOPE],
    fields: pickRenderFields(c.fields),
  });
}

/** Build a kit from presets + a registry (explicit, codegen or glob): roadmap §5.4. */
export function createPagekit(options: CreatePagekitOptions = {}): Pagekit {
  const sources: PagekitRegistry[] = [
    ...(options.presets ?? []),
    ...(options.registry ? [options.registry] : []),
    { components: options.components ?? [], fields: options.fields ?? [], ...(options.fieldPresets ? { fieldPresets: options.fieldPresets } : {}) },
  ];

  // Fields first (components may reference them). Later sources win; duplicates inside one source are errors.
  const fieldMap = new Map<string, AnyFieldDef>();
  const presets: Record<string, AnyRecord> = {};
  for (const src of sources) {
    const seen = new Set<string>();
    for (const f of src.fields ?? []) {
      if (seen.has(f.type)) throw new Error(`pagekit: duplicate field type "${f.type}" in one registry`);
      seen.add(f.type);
      fieldMap.set(f.type, f);
    }
    Object.assign(presets, src.fieldPresets);
  }
  const fields = createFieldRegistry([...fieldMap.values()], options.fieldMode ? { mode: options.fieldMode } : {});
  const ctx: CompileContext = { fields, presets, ...(options.unknownFieldTypes ? { unknownFieldTypes: options.unknownFieldTypes } : {}) };

  const compMap = new Map<string, PagekitComponent<any>>();
  for (const src of sources) {
    const seen = new Set<string>();
    const compiled = (src.manifests ?? []).map((m) =>
      compileManifest(m.manifest as never, m.component, m.hooks ?? {}, ctx, m.folder ? { folder: m.folder } : {}),
    );
    for (const c of [...(src.components ?? []), ...compiled]) {
      if (!c.name) throw new Error("pagekit: component without a name");
      if (seen.has(c.name)) throw new Error(`pagekit: duplicate component name "${c.name}" in one registry`);
      seen.add(c.name);
      compMap.set(c.name, c);
    }
  }
  for (const name of options.exclude ?? []) compMap.delete(name);
  for (const [name, patch] of Object.entries(options.override ?? {})) {
    const c = compMap.get(name);
    if (!c) throw new Error(`pagekit: override for unknown component "${name}"`);
    compMap.set(name, { ...c, ...patch, name } as PagekitComponent<any>);
  }

  const editorComponents: Record<string, ComponentConfig> = {};
  const renderComponents: Record<string, ComponentConfig> = {};
  const versions: Record<string, number> = {};
  const migrations: Pagekit["migrations"] = {};
  const metas: Record<string, ComponentMeta> = {};
  const serverTransforms: Pagekit["serverTransforms"] = {};
  const byCategory = new Map<string, string[]>();

  for (const [name, c] of compMap) {
    const puck: AnyRecord = Object.fromEntries(Object.entries(c).filter(([k]) => !(META_KEYS as readonly string[]).includes(k)));
    const version = c.version ?? 1;
    const meta: ComponentMeta = compact({
      name,
      label: (puck.label as string | undefined) ?? titleCase(name),
      icon: c.icon,
      category: c.category,
      keywords: c.keywords ?? [],
      description: c.description,
      version,
    });
    puck.label = meta.label;
    puck.fields = applyFieldMode(puck.fields, fields, name, options.unknownFieldTypes);
    puck.metadata = { ...puck.metadata, pagekit: compact({ icon: c.icon, category: c.category, keywords: meta.keywords, description: c.description, version }) };
    editorComponents[name] = puck as ComponentConfig;
    renderComponents[name] = toRenderComponent(puck) as ComponentConfig;
    versions[name] = version;
    migrations[name] = c.migrations ?? {};
    for (const k of Object.keys(migrations[name]!)) {
      const v = Number(k);
      if (!Number.isInteger(v) || v < 2 || v > version) throw new Error(`pagekit: ${name}.migrations[${k}] must target a version between 2 and ${version} (the component's version)`);
    }
    metas[name] = meta;

    collectServerTransforms((c.fields ?? {}) as AnyRecord, fields, "", (path, t) => ((serverTransforms[name] ??= {})[path] = t));
    const cat = c.category ?? "other";
    byCategory.set(cat, [...(byCategory.get(cat) ?? []), name]);
  }

  // Categories: declared order first, then categories only referenced by components; Puck's special `other` last.
  const categories: AnyRecord = {};
  const keys = [...Object.keys(options.categories ?? {}), ...byCategory.keys()].filter((k, i, a) => a.indexOf(k) === i && k !== "other");
  for (const key of keys) {
    const opts = options.categories?.[key] ?? {};
    categories[key] = compact({ title: opts.title ?? titleCase(key), components: byCategory.get(key) ?? [], visible: opts.visible, defaultExpanded: opts.defaultExpanded });
  }
  if (byCategory.has("other") || options.categories?.other) {
    const opts = options.categories?.other ?? {};
    categories.other = compact({ title: opts.title ?? "Other", components: byCategory.get("other") ?? [], visible: opts.visible, defaultExpanded: opts.defaultExpanded });
  }

  let root: AnyRecord | undefined = options.root as AnyRecord | undefined;
  if (root) {
    collectServerTransforms((root.fields ?? {}) as AnyRecord, fields, "", (path, t) => ((serverTransforms.root ??= {})[path] = t));
    root = { ...root, fields: applyFieldMode(root.fields, fields, "root", options.unknownFieldTypes) };
  }

  // pageMeta: validate with the manifest field schema, then compile.
  const pageMetaFields: AnyRecord = {};
  for (const [k, f] of Object.entries(options.pageMeta ?? {})) {
    const r = FieldManifest.safeParse(f);
    if (!r.success) throw new Error(`pagekit: invalid pageMeta.${k}: ${r.error.issues.map((i) => i.message).join("; ")}`);
    pageMetaFields[k] = r.data;
  }
  const pm = compileFields(pageMetaFields, ctx, {}, "pageMeta");

  const editorConfig: Config = compact({ components: editorComponents, root, categories }) as Config;
  const renderConfig: Config = compact({ components: renderComponents, root: root ? toRenderComponent(root) : undefined }) as Config;

  return {
    editorConfig,
    renderConfig,
    plugins: [...(options.plugins ?? [])],
    fields,
    categories,
    versions,
    migrations,
    pageMeta: { fields: pm.fields, defaults: pm.defaults },
    serverTransforms,
    theme: { tokens: { ...(options.theme?.tokens ?? {}) } },
    meta: (name) => metas[name],
  };
}
