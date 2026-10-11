import type { ComponentType } from "react";
import type { PagekitComponent } from "./define";
import { RESERVED_FIELD_TYPES, type FieldRegistry } from "./fields";
import { ComponentManifest, type ComponentManifestInput } from "./manifest";
import { compact, mapValues, omit, pascalCase, template, titleCase } from "./utils";

/* eslint-disable @typescript-eslint/no-explicit-any -- manifests and Puck field shapes are dynamic by design */
type AnyRecord = Record<string, any>;
export type Condition = Record<string, string | number | boolean | unknown[]>;
export type HookModule = Record<string, unknown>;

export interface CompileContext {
  fields: FieldRegistry;
  /** Reusable field groups referenced with `{ $preset: name }` (manifest field syntax). */
  presets?: Record<string, AnyRecord>;
  /** `"ignore"`: leave unregistered custom field types as-is (render-only registries that don't import field UIs). */
  unknownFieldTypes?: "error" | "ignore";
}

export class ManifestCompileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ManifestCompileError";
  }
}
const fail = (msg: string): never => {
  throw new ManifestCompileError(`pagekit: ${msg}`);
};

/** Keys that are pagekit-only and must not reach Puck. */
const PAGEKIT_KEYS = ["default", "required", "visibleWhen", "description", "pattern", "maxLength", "readOnly", "itemSummary", "defaultItem", "fields", "section", "layout", "width"];

function ref(hooks: HookModule, value: unknown, where: string): ((...a: any[]) => any) | undefined {
  if (value === undefined) return undefined;
  const name = String(value).replace(/^hooks#/, "");
  const fn = hooks[name];
  if (typeof fn !== "function") fail(`${where}: "${String(value)}" does not reference a function exported from hooks.ts`);
  return fn as (...a: any[]) => any;
}

function collectDefaults(fields: AnyRecord = {}): AnyRecord {
  const out: AnyRecord = {};
  for (const [k, f] of Object.entries(fields)) if (f && typeof f === "object" && "default" in f) out[k] = f.default;
  return out;
}

interface FieldsResult {
  fields: AnyRecord;
  defaults: AnyRecord;
  conditions: Record<string, Condition>;
}

/**
 * Compile manifest-syntax fields (already validated by the Zod schema) into Puck fields.
 * Used for component manifests and for `pageMeta`.
 */
export function compileFields(manifestFields: AnyRecord, ctx: CompileContext, hooks: HookModule = {}, where = "fields"): FieldsResult {
  const defaults: AnyRecord = {};
  const conditions: Record<string, Condition> = {};

  const toPuck = (name: string, f: AnyRecord, path: string[]): AnyRecord => {
    const at = `${where}.${[...path, name].join(".")}`;
    if ("$preset" in f) {
      const preset = ctx.presets?.[f.$preset as string] ?? fail(`${at}: unknown preset "${String(f.$preset)}"`);
      const { $preset: _p, ...overrides } = f;
      return toPuck(name, { ...preset, ...overrides }, path);
    }
    if (f.default !== undefined && path.length === 0) defaults[name] = f.default;
    if (f.visibleWhen) {
      if (path.includes("[]")) fail(`${at}: visibleWhen is not supported inside array items`);
      conditions[[...path, name].join(".")] = f.visibleWhen as Condition;
    }
    const meta = compact({ required: f.required, description: f.description, readOnly: f.readOnly, pattern: f.pattern, maxLength: f.maxLength, section: f.section, layout: f.layout, width: f.width });
    const base = compact({
      label: (f.label as string | undefined) ?? titleCase(name),
      ai: f.ai,
      metadata: Object.keys(meta).length ? { pagekit: meta } : undefined,
    });
    switch (f.type) {
      case "toggle":
        return { ...base, type: "radio", options: [{ label: "On", value: true }, { label: "Off", value: false }] };
      case "select":
      case "radio":
        return { ...base, type: f.type, options: f.options };
      case "array":
        return compact({
          ...base,
          type: "array",
          min: f.min,
          max: f.max,
          arrayFields: mapValues(f.fields as AnyRecord, (sf, k) => toPuck(k, sf, [...path, name, "[]"])),
          defaultItemProps: f.defaultItem ?? collectDefaults(f.fields),
          getItemSummary: f.itemSummary ? template(f.itemSummary as string) : undefined,
        });
      case "object":
        return { ...base, type: "object", objectFields: mapValues(f.fields as AnyRecord, (sf, k) => toPuck(k, sf, [...path, name])) };
      case "external":
        return compact({
          ...base,
          type: "external",
          fetchList: ref(hooks, f.fetchList, at),
          mapProp: ref(hooks, f.mapProp, at),
          mapRow: ref(hooks, f.mapRow, at),
          getItemSummary: ref(hooks, f.getItemSummary, at),
          showSearch: f.showSearch,
          placeholder: f.placeholder,
        });
      case "text":
      case "textarea":
      case "richtext":
      case "number":
      case "slot":
        return { ...base, ...omit(f, [...PAGEKIT_KEYS, "label", "ai"]) };
      default:
        if (ctx.unknownFieldTypes === "ignore" && !ctx.fields.has(String(f.type))) return { ...omit(f, PAGEKIT_KEYS), ...base };
        return ctx.fields.compile({ ...omit(f, PAGEKIT_KEYS), ...base }, at);
    }
  };

  const fields = mapValues(manifestFields, (f, k) => toPuck(k, f as AnyRecord, []));
  return { fields, defaults, conditions };
}

const get = (obj: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as AnyRecord)[k] : undefined), obj);

/** Every key must match; an array condition means "one of". Keys are prop paths from the component root. */
export function matchesCondition(props: AnyRecord, cond: Condition): boolean {
  return Object.entries(cond).every(([k, expected]) => {
    const v = get(props, k);
    return Array.isArray(expected) ? expected.includes(v) : v === expected;
  });
}

function setVisible(fields: AnyRecord, path: string[], visible: boolean): AnyRecord {
  const [head, ...rest] = path;
  if (!head || !fields[head]) return fields;
  const f = fields[head];
  const next = rest.length ? { ...f, objectFields: setVisible(f.objectFields ?? {}, rest, visible) } : { ...f, visible };
  return { ...fields, [head]: next };
}

/** `visibleWhen` → Puck `resolveFields`, then the user's own `resolveFields` (if any). */
export function composeResolveFields(conditions: Record<string, Condition>, user?: (...a: any[]) => any) {
  return async (data: AnyRecord, params: AnyRecord) => {
    let fields: AnyRecord = params.fields;
    for (const [path, cond] of Object.entries(conditions)) fields = setVisible(fields, path.split("."), matchesCondition(data.props ?? {}, cond));
    return user ? user(data, { ...params, fields }) : fields;
  };
}

/** Compile a (validated or raw) manifest + React component (+ optional hooks.ts module) into a PagekitComponent. */
export function compileManifest(
  manifest: ComponentManifest | ComponentManifestInput,
  Component: ComponentType<any>,
  hooks: HookModule = {},
  ctx: CompileContext,
  opts: { folder?: string } = {},
): PagekitComponent {
  const parsed = ComponentManifest.safeParse(manifest);
  if (!parsed.success) {
    fail(`invalid manifest${opts.folder ? ` in ${opts.folder}` : ""}: ${parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ")}`);
  }
  const m = parsed.data!;
  const name = m.name ?? (opts.folder ? pascalCase(opts.folder) : fail("manifest has no name and no folder to derive it from"));
  const h = hooks;
  const { fields, defaults, conditions } = compileFields(m.fields as AnyRecord, ctx, h, name);
  const userResolveFields = ref(h, m.hooks?.resolveFields ?? (typeof h.resolveFields === "function" ? "hooks#resolveFields" : undefined), `${name}.hooks`);
  const resolveData = ref(h, m.hooks?.resolveData ?? (typeof h.resolveData === "function" ? "hooks#resolveData" : undefined), `${name}.hooks`);
  const resolvePermissions = ref(h, m.hooks?.resolvePermissions ?? (typeof h.resolvePermissions === "function" ? "hooks#resolvePermissions" : undefined), `${name}.hooks`);
  const resolveFields = Object.keys(conditions).length || userResolveFields ? composeResolveFields(conditions, userResolveFields) : undefined;

  return compact({
    name,
    label: m.label ?? titleCase(name),
    category: m.category,
    icon: m.icon,
    keywords: m.keywords,
    description: m.description,
    version: m.version,
    migrations: (h.migrations as PagekitComponent["migrations"]) ?? undefined,
    inline: m.inline,
    permissions: m.permissions,
    fields,
    defaultProps: defaults,
    // Call, don't pass: keeps the component a plain function call (Puck RSC guidance).
    render: (props: AnyRecord) => <Component {...props} />,
    resolveData,
    resolveFields,
    resolvePermissions,
    ...(m.ai ? { ai: m.ai } : {}),
  }) as unknown as PagekitComponent;
}

/**
 * Validate custom field types used in code-first (`defineComponent`) fields and apply the registry's mode
 * (native keeps them, fallback turns them into `type: "custom"`). Recurses into array/object fields.
 */
export function applyFieldMode(fields: AnyRecord | undefined, reg: FieldRegistry, where: string, unknown: "error" | "ignore" = "error"): AnyRecord | undefined {
  if (!fields) return fields;
  return mapValues(fields, (f: AnyRecord, k) => {
    const at = `${where}.${k}`;
    if (f.type === "array" && f.arrayFields) return { ...f, arrayFields: applyFieldMode(f.arrayFields, reg, `${at}[]`, unknown) };
    if (f.type === "object" && f.objectFields) return { ...f, objectFields: applyFieldMode(f.objectFields, reg, at, unknown) };
    if (typeof f.type === "string" && !RESERVED_FIELD_TYPES.has(f.type)) {
      if (unknown === "ignore" && !reg.has(f.type)) return f;
      return reg.compile(f, at);
    }
    return f;
  });
}
