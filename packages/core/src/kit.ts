import { RENDERS_SCOPE } from "./scope";
import type { ComponentConfig, Config, Plugin } from "@puckeditor/core";
import { applyFieldMode, compileFields, compileManifest, type CompileContext, type HookModule } from "./compile";
import type { ComponentType } from "react";
import type { ComponentDataBinding, PagekitComponent, PropsMigration } from "./define";
import { createFieldRegistry, fieldSchema, type AnyFieldDef, type FieldImplementation, type FieldMode, type FieldRegistry, type FieldSchema } from "./fields";
import { FieldManifest } from "./manifest";
import { compact, titleCase } from "./utils";
import { resolveAdapters, type PagekitAdapters } from "./adapters";
import { exportSchema, type SchemaDocument } from "./schema-document";
import {
  componentSchema,
  isFullComponent,
  PagekitMissingImplementationError,
  warnNoFieldRender,
  warnNoSchema,
  type ComponentImplementation,
  type ComponentSchema,
} from "./split";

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

/**
 * Shared definitions without React renders. Pair with `components` / `fields` maps.
 * A `defineComponent()` / `defineField()` value is both a schema and an implementation.
 */
export interface PagekitSchemaInput {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- props are open; same as PagekitRegistry
  components?: readonly (ComponentSchema<any> | PagekitComponent<any>)[];
  fields?: readonly (FieldSchema | AnyFieldDef)[];
}

/** Array of full components (existing) or `{ Hero: MyHero }` implementations keyed by type. */
export type ComponentInput =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- props are open; same as PagekitRegistry
  | readonly PagekitComponent<any>[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  | Readonly<Record<string, ComponentImplementation<any> | PagekitComponent<any>>>;
/** Array of full fields (existing) or `{ color: ColorInput }` editor inputs keyed by type. */
export type FieldInput = readonly AnyFieldDef[] | Readonly<Record<string, FieldImplementation | AnyFieldDef | FieldImplementation["render"]>>;

export interface CreatePagekitOptions extends Omit<PagekitRegistry, "components" | "fields"> {
  /** Applied in order; later presets and finally `registry`/`components` win on name clashes. */
  presets?: readonly PagekitRegistry[];
  registry?: PagekitRegistry;
  /**
   * Full components, or — together with `schema` or a preset — renders keyed by component name
   * (`{ Hero: MyHero }`). A function is the render. An object with `name` and `render` is a full component.
   */
  components?: ComponentInput;
  /**
   * Full field definitions, or editor inputs keyed by type (`{ color: ColorInput }`).
   * A field schema with no input still validates stored values.
   */
  fields?: FieldInput;
  /** Fields, defaults, versions and migrations without renders. See {@link PagekitSchemaInput}. */
  schema?: PagekitSchemaInput;
  /** Host adapters. Omitted keys use the defaults (safe href, pagekit tokens, no data fetch, no-op actions). */
  adapters?: Partial<PagekitAdapters>;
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
  /** Resolved host adapters (defaults filled in). */
  adapters: PagekitAdapters;
  /** JSON document served by `GET /schema`. No functions. */
  schemaDocument: SchemaDocument;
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

const META_KEYS = ["name", "category", "icon", "keywords", "description", "version", "migrations", "data"] as const;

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

interface Impl {
  render?: PagekitComponent["render"];
  resolveData?: PagekitComponent["resolveData"];
  resolveFields?: PagekitComponent["resolveFields"];
  resolvePermissions?: PagekitComponent["resolvePermissions"];
  inline?: boolean;
}

interface PendingComponent {
  schema: ComponentSchema;
  impl?: Impl;
}

function isFullField(v: unknown): v is AnyFieldDef & { render: FieldImplementation["render"] } {
  return !!v && typeof v === "object" && typeof (v as AnyFieldDef).type === "string" && typeof (v as AnyFieldDef).render === "function";
}

function implOf(c: PagekitComponent): Impl {
  const impl: Impl = {};
  if (typeof c.render === "function") impl.render = c.render;
  if (c.resolveData) impl.resolveData = c.resolveData;
  if (c.resolveFields) impl.resolveFields = c.resolveFields;
  if (c.resolvePermissions) impl.resolvePermissions = c.resolvePermissions;
  if (c.inline !== undefined) impl.inline = c.inline;
  return impl;
}

function normalizeImpl(impl: ComponentImplementation | PagekitComponent): Impl {
  if (typeof impl === "function") return { render: impl as PagekitComponent["render"] };
  if (impl && typeof impl === "object" && typeof (impl as { render?: unknown }).render === "function") {
    const o = impl as Exclude<ComponentImplementation, ComponentType<any>> & Partial<PagekitComponent>;
    const out: Impl = { render: o.render as PagekitComponent["render"] };
    if (o.resolveData) out.resolveData = o.resolveData;
    if (o.resolveFields) out.resolveFields = o.resolveFields;
    if (o.resolvePermissions) out.resolvePermissions = o.resolvePermissions;
    if (o.inline !== undefined) out.inline = o.inline;
    return out;
  }
  throw new Error("pagekit: component implementation must be a React component or { render }");
}

function materialize(entry: PendingComponent): PagekitComponent {
  const impl = entry.impl;
  return {
    ...entry.schema,
    ...(impl?.inline !== undefined ? { inline: impl.inline } : {}),
    ...(impl?.resolveData ? { resolveData: impl.resolveData } : {}),
    ...(impl?.resolveFields ? { resolveFields: impl.resolveFields } : {}),
    ...(impl?.resolvePermissions ? { resolvePermissions: impl.resolvePermissions } : {}),
    ...(impl?.render ? { render: impl.render } : {}),
  } as PagekitComponent;
}

function rememberField(map: Map<string, AnyFieldDef>, next: FieldSchema | AnyFieldDef, keepRender: boolean): void {
  const prev = map.get(next.type);
  if (isFullField(next) && !keepRender) {
    map.set(next.type, next);
    return;
  }
  const schema = fieldSchema(next);
  if (prev?.render) map.set(next.type, { ...schema, render: prev.render, ...(prev.canvasTransform ? { canvasTransform: prev.canvasTransform } : {}) });
  else map.set(next.type, { ...schema, ...(isFullField(next) ? { render: next.render, ...(next.canvasTransform ? { canvasTransform: next.canvasTransform } : {}) } : {}) });
}

/** Call `DataAdapter.load` for a schema binding, then the component's own `resolveData`. */
function withDataBinding(name: string, binding: ComponentDataBinding, user: PagekitComponent["resolveData"] | undefined, fallback: PagekitAdapters): NonNullable<PagekitComponent["resolveData"]> {
  return async (data: any, params: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const metadata = (params?.metadata ?? {}) as Record<string, unknown>;
    const adapters = (metadata.pagekitAdapters as PagekitAdapters | undefined) ?? fallback;
    const mode = metadata.pagekitMode === "draft" ? "draft" : "published";
    const signal = metadata.pagekitSignal as AbortSignal | undefined;
    let props = { ...(data?.props ?? {}) } as Record<string, unknown>;
    const args: Record<string, unknown> = {};
    for (const k of binding.args ?? []) args[k] = props[k];
    const loaded = await adapters.data.load(
      { component: name, key: binding.key, props, ...(binding.args?.length ? { args } : {}) },
      { mode, ...(signal ? { signal } : {}), metadata },
    );
    if (loaded !== undefined) props = { ...props, [binding.into ?? "data"]: loaded };
    if (!user) return { props };
    return user({ ...data, props }, params);
  };
}

/** Build a kit from presets + a registry (explicit, codegen or glob): roadmap §5.4. */
export function createPagekit(options: CreatePagekitOptions = {}): Pagekit {
  const adapters = resolveAdapters(options.adapters);
  const componentList = Array.isArray(options.components) || options.components == null ? (options.components ?? []) : [];
  const componentImpls = options.components && !Array.isArray(options.components) ? options.components : undefined;
  const fieldList = Array.isArray(options.fields) || options.fields == null ? (options.fields ?? []) : [];
  const fieldImpls = options.fields && !Array.isArray(options.fields) ? options.fields : undefined;
  const sources: PagekitRegistry[] = [
    ...(options.presets ?? []),
    ...(options.registry ? [options.registry] : []),
    { components: componentList, fields: fieldList, ...(options.fieldPresets ? { fieldPresets: options.fieldPresets } : {}) },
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
  if (options.schema?.fields) {
    const seen = new Set<string>();
    for (const f of options.schema.fields) {
      if (!f.type) throw new Error("pagekit: field schema without a type");
      if (seen.has(f.type)) throw new Error(`pagekit: duplicate field type "${f.type}" in schema`);
      seen.add(f.type);
      // A schema replaces the shared part and keeps an editor input registered earlier.
      rememberField(fieldMap, f, !isFullField(f));
    }
  }
  const extraFields: string[] = [];
  if (fieldImpls) {
    for (const [type, impl] of Object.entries(fieldImpls)) {
      if (isFullField(impl)) {
        if (impl.type !== type) throw new Error(`pagekit: fields["${type}"] is a field of type "${impl.type}". Use the same type.`);
        fieldMap.set(type, impl);
        continue;
      }
      const prev = fieldMap.get(type);
      const render = typeof impl === "function" ? impl : impl?.render;
      if (!prev) { extraFields.push(type); continue; }
      if (typeof render !== "function") throw new Error(`pagekit: field implementation for "${type}" must be a component or { render }`);
      const canvasTransform = typeof impl === "function" ? undefined : impl.canvasTransform;
      fieldMap.set(type, { ...prev, render, ...(canvasTransform ? { canvasTransform } : {}) });
    }
  }
  warnNoSchema("field", extraFields.sort());
  if (options.unknownFieldTypes !== "ignore") {
    warnNoFieldRender([...fieldMap.values()].filter((f) => typeof f.render !== "function").map((f) => f.type).sort());
  }
  const fields = createFieldRegistry([...fieldMap.values()], options.fieldMode ? { mode: options.fieldMode } : {});
  const ctx: CompileContext = { fields, presets, ...(options.unknownFieldTypes ? { unknownFieldTypes: options.unknownFieldTypes } : {}) };

  const pending = new Map<string, PendingComponent>();
  const addFull = (c: PagekitComponent) => pending.set(c.name, { schema: componentSchema(c), impl: implOf(c) });
  for (const src of sources) {
    const seen = new Set<string>();
    const compiled = (src.manifests ?? []).map((m) =>
      compileManifest(m.manifest as never, m.component, m.hooks ?? {}, ctx, m.folder ? { folder: m.folder } : {}),
    );
    for (const c of [...(src.components ?? []), ...compiled]) {
      if (!c.name) throw new Error("pagekit: component without a name");
      if (seen.has(c.name)) throw new Error(`pagekit: duplicate component name "${c.name}" in one registry`);
      seen.add(c.name);
      addFull(c);
    }
  }
  if (options.schema?.components) {
    const seen = new Set<string>();
    for (const item of options.schema.components) {
      if (!item.name) throw new Error("pagekit: component schema without a name");
      if (seen.has(item.name)) throw new Error(`pagekit: duplicate component name "${item.name}" in schema`);
      seen.add(item.name);
      if (isFullComponent(item)) addFull(item);
      else {
        const prev = pending.get(item.name);
        pending.set(item.name, { schema: item, impl: prev?.impl });
      }
    }
  }
  const extraComponents: string[] = [];
  if (componentImpls) {
    for (const [name, impl] of Object.entries(componentImpls)) {
      if (isFullComponent(impl)) {
        if (impl.name !== name) throw new Error(`pagekit: components["${name}"] is a component named "${impl.name}". Use the same name.`);
        addFull(impl);
        continue;
      }
      const prev = pending.get(name);
      if (!prev) { extraComponents.push(name); continue; }
      prev.impl = { ...prev.impl, ...normalizeImpl(impl) };
    }
  }
  for (const name of options.exclude ?? []) pending.delete(name);
  for (const [name, patch] of Object.entries(options.override ?? {})) {
    const cur = pending.get(name);
    if (!cur) throw new Error(`pagekit: override for unknown component "${name}"`);
    const merged = { ...materialize(cur), ...patch, name } as PagekitComponent;
    pending.set(name, { schema: componentSchema(merged), impl: implOf(merged) });
  }
  const missing = [...pending.entries()].filter(([, v]) => typeof v.impl?.render !== "function").map(([name]) => name).sort();
  if (missing.length) throw new PagekitMissingImplementationError(missing);
  warnNoSchema("component", extraComponents.sort());

  const compMap = new Map<string, PagekitComponent<any>>();
  for (const [name, entry] of pending) compMap.set(name, materialize(entry));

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
    if (c.data) puck.resolveData = withDataBinding(name, c.data, puck.resolveData, adapters);
    puck.metadata = { ...puck.metadata, pagekit: compact({ icon: c.icon, category: c.category, keywords: meta.keywords, description: c.description, version, data: c.data }) };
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
    adapters,
    schemaDocument: exportSchema({ components: editorComponents as Record<string, unknown>, versions, fields }),
    meta: (name) => metas[name],
  };
}
