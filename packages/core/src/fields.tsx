import type { FieldTransformFn, UiState } from "@puckeditor/core";
import type { ComponentType, ReactElement } from "react";
import type { PagekitAdapters } from "./adapters";
import type { LinkProvider } from "./links";
import type { MediaAdapter } from "./media";
import { parseStandard, type StandardSchemaV1 } from "./standard";

/** Props every pagekit field UI receives (same in native and fallback mode). */
export interface FieldRenderProps<V = unknown, O = Record<string, unknown>> {
  /** The field as written in the Puck config (includes validated custom option keys). */
  field: { type: string; label?: string; metadata?: Record<string, unknown> } & O;
  name: string;
  id?: string;
  value: V;
  onChange: (value: V, uiState?: Partial<UiState>) => void;
  readOnly?: boolean;
  /** Pagekit context: scoped portal container. NEVER portal to document.body. */
  ctx: FieldContext;
}

export interface FieldContext {
  portalContainer: HTMLElement | null;
  /**
   * The editor's Transport capabilities that field UIs may use (structural, so core doesn't depend on
   * @pagekitjs/persistence). Absent outside `<PageEditor transport>`: fields hide upload / page-picker UI.
   */
  transport?: FieldTransport;
  /** Host adapters for this editor (action lists, media, …). Absent outside `<PageEditor>`. */
  adapters?: PagekitAdapters;
  /** The editor's `metadata.placeholderImage` (see `placeholderImageSrc`): image previews with no value use it. */
  placeholderImage?: import("./values").PlaceholderImageSetting;
}

export interface FieldTransport {
  listPages?(q?: { search?: string }): Promise<Array<{ id: string; title: string; slug: string }>>;
  /** @deprecated since 0.2.0: provide `media` (a MediaAdapter). The editor wraps `uploadAsset` into one for you. */
  uploadAsset?(file: File): Promise<{ src: string; width?: number; height?: number; alt?: string }>;
  /** Media library (#21/#22). When present, image fields open the media modal. */
  media?: MediaAdapter;
  /** Link providers (#36) for the link field's picker; the editor adds "pages" over `listPages`. */
  links?: LinkProvider[];
}

/**
 * Shared field contract: value shape, options, default. No editor input.
 * A render host validates stored values from this and never loads the input UI.
 */
export interface FieldSchema<V = unknown, O = Record<string, unknown>> {
  /** Field type id, lowercase kebab (`color`, `image-picker`). Must not shadow a built-in. */
  type: string;
  label?: string;
  defaultValue?: V;
  /** Validates per-use options from manifests/code (Standard Schema: zod, valibot, arktype…). */
  options?: StandardSchemaV1<unknown, O>;
  /** Validates saved values (server side, AI schema). */
  value?: StandardSchemaV1<unknown, V>;
  /**
   * Inspector row layout (fields v2): "inline" puts the label left of a compact control (colour, icon, date);
   * "stacked" (default) puts it above (composite editors). A field's `metadata.pagekit.layout` overrides it.
   */
  layout?: "inline" | "stacked";
  /** Optional render-time normalisation, applied by `resolvePage`. */
  serverTransform?: (value: V) => unknown;
}

/** Editor input for a field schema. `defineField` is a schema plus this UI. */
export interface FieldImplementation<V = unknown, O = Record<string, unknown>> {
  render: ComponentType<FieldRenderProps<V, O>>;
  /** Editor-only canvas transform (Puck `fieldTransforms[type]`). */
  canvasTransform?: FieldTransformFn<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/** Field definition contract (roadmap §8.2): shared schema plus the editor input. */
export interface PagekitFieldDef<V = unknown, O = Record<string, unknown>> extends FieldSchema<V, O>, FieldImplementation<V, O> {}

/** Schema only. Pair with an editor `render` via `defineField` or `createPagekit({ fields: { color: ColorInput } })`. */
export function defineFieldSchema<V, O = Record<string, unknown>>(schema: FieldSchema<V, O>): FieldSchema<V, O> {
  if (!schema.type) throw new Error("pagekit: field schema without a type");
  return schema;
}

export function defineField<V, O = Record<string, unknown>>(def: PagekitFieldDef<V, O>): PagekitFieldDef<V, O> {
  return def;
}

/** Drop the editor input, leaving the value schema, options and `serverTransform`. */
export function fieldSchema<V, O>(field: FieldSchema<V, O> & Partial<FieldImplementation<V, O>>): FieldSchema<V, O> {
  const { render: _render, canvasTransform: _canvas, ...schema } = field;
  return schema;
}

/**
 * How custom field types reach Puck:
 * - `native`: field stays `{ type: "color", ...options }`; `createFieldTypesPlugin` (editor) supplies
 *   `overrides.fieldTypes.color`. Verified at top level and nested in array/object (Phase 0).
 * - `fallback`: each use compiles to `{ type: "custom", render }`.
 */
export type FieldMode = "native" | "fallback";

/** Puck's built-in field types plus pagekit sugar; custom types may not reuse these names. */
export const RESERVED_FIELD_TYPES: ReadonlySet<string> = new Set([
  "text", "textarea", "richtext", "number", "select", "radio", "array", "object", "slot", "external", "custom", "toggle",
]);

/** A field schema, with an optional editor implementation. Render hosts register schemas alone. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyFieldDef = FieldSchema<any, any> & Partial<FieldImplementation<any, any>>;

export interface FieldRegistry {
  readonly mode: FieldMode;
  get(type: string): AnyFieldDef | undefined;
  has(type: string): boolean;
  types(): string[];
  all(): AnyFieldDef[];
  /** Compile one use of a custom field type (`{ type, label?, ...options }`) into a Puck field object. */
  compile(field: Record<string, unknown>, where?: string, ctx?: () => FieldContext): Record<string, unknown>;
}

const BASE_KEYS = ["type", "label", "labelIcon", "metadata", "visible", "ai"] as const;

export function createFieldRegistry(defs: readonly AnyFieldDef[] = [], opts: { mode?: FieldMode } = {}): FieldRegistry {
  const mode = opts.mode ?? "native";
  const map = new Map<string, AnyFieldDef>();
  for (const d of defs) {
    if (!/^[a-z][\w-]*$/.test(d.type)) throw new Error(`pagekit: invalid field type id "${d.type}"`);
    if (RESERVED_FIELD_TYPES.has(d.type)) throw new Error(`pagekit: field type "${d.type}" shadows a built-in`);
    if (map.has(d.type)) throw new Error(`pagekit: duplicate field type "${d.type}"`);
    map.set(d.type, d);
  }
  const noCtx = (): FieldContext => ({ portalContainer: null });
  return {
    mode,
    get: (t) => map.get(t),
    has: (t) => map.has(t),
    types: () => [...map.keys()],
    all: () => [...map.values()],
    compile(field, where = String(field.type), ctx = noCtx) {
      const type = String(field.type);
      const def = map.get(type);
      if (!def) throw new Error(`pagekit: unknown field type "${type}" in ${where}`);
      const base: Record<string, unknown> = {};
      const rest: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(field)) {
        if (v === undefined) continue;
        ((BASE_KEYS as readonly string[]).includes(k) ? base : rest)[k] = v;
      }
      const opts = def.options ? (parseStandard(def.options, rest, `options for "${type}" in ${where}`) as Record<string, unknown>) : rest;
      const out: Record<string, unknown> = { ...base, label: base.label ?? def.label, ...opts };
      if (out.label === undefined) delete out.label;
      if (mode === "native") return { ...out, type };
      const Render = def.render;
      if (!Render) throw new Error(`pagekit: field "${type}" has no editor implementation (fieldMode is "fallback"). Pass fields: { ${type}: YourInput }.`);
      return {
        ...out,
        type: "custom",
        /** Original pagekit type, so validation/AI can find the definition after fallback compilation. */
        pagekitType: type,
        render: (p: { field: Record<string, unknown>; name: string; id: string; value: unknown; onChange: (v: unknown) => void; readOnly?: boolean }): ReactElement => (
          <Render {...p} value={p.value ?? def.defaultValue} field={{ ...p.field, type }} ctx={ctx()} />
        ),
      };
    },
  };
}
