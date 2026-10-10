import type { ComponentType, ReactElement } from "react";

/** Props every pagekit field UI receives (same in native and fallback mode). */
export interface FieldRenderProps<V = unknown, O = Record<string, unknown>> {
  /** The field definition as written in the Puck config (includes custom option keys). */
  field: { type: string; label?: string } & O;
  name: string;
  id?: string;
  value: V;
  onChange: (value: V) => void;
  readOnly?: boolean;
  /** Pagekit context: scoped portal container. NEVER portal to document.body. */
  ctx: FieldContext;
}

export interface FieldContext {
  portalContainer: HTMLElement | null;
}

export interface PagekitFieldDef<V = unknown, O = Record<string, unknown>> {
  /** Field type id, lowercase kebab (`color`, `image-picker`). Must not shadow a built-in. */
  type: string;
  label?: string;
  defaultValue?: V;
  /** Optional validator for per-use options (Standard Schema compatible: anything with `parse`). */
  options?: { parse: (input: unknown) => O };
  render: ComponentType<FieldRenderProps<V, O>>;
}

export function defineField<V, O = Record<string, unknown>>(def: PagekitFieldDef<V, O>): PagekitFieldDef<V, O> {
  return def;
}

/**
 * How custom field types reach Puck:
 * - `native`: field stays `{ type: "color" }`; a plugin supplies `overrides.fieldTypes.color` (Puck-documented,
 *   verified for nested array/object use in Phase 0, see docs/spikes/phase-0.md).
 * - `fallback`: each use compiles to `{ type: "custom", render }`.
 */
export type FieldMode = "native" | "fallback";

const RESERVED = new Set([
  "text", "textarea", "richtext", "number", "select", "radio", "array", "object", "slot", "external", "custom", "toggle",
]);

export interface FieldRegistry {
  readonly mode: FieldMode;
  get(type: string): PagekitFieldDef<any, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  types(): string[];
  /** Compile one use of a custom field type into a Puck field object. */
  compile(type: string, field: Record<string, unknown>, ctx?: () => FieldContext): Record<string, unknown>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createFieldRegistry(defs: PagekitFieldDef<any, any>[], opts: { mode?: FieldMode } = {}): FieldRegistry {
  const mode = opts.mode ?? "native";
  const map = new Map<string, PagekitFieldDef<any, any>>(); // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const d of defs) {
    if (!/^[a-z][\w-]*$/.test(d.type)) throw new Error(`pagekit: invalid field type id "${d.type}"`);
    if (RESERVED.has(d.type)) throw new Error(`pagekit: field type "${d.type}" shadows a built-in`);
    if (map.has(d.type)) throw new Error(`pagekit: duplicate field type "${d.type}"`);
    map.set(d.type, d);
  }
  const noCtx = (): FieldContext => ({ portalContainer: null });
  return {
    mode,
    get: (t) => map.get(t),
    types: () => [...map.keys()],
    compile(type, field, ctx = noCtx) {
      const def = map.get(type);
      if (!def) throw new Error(`pagekit: unknown field type "${type}"`);
      const { type: _t, label, ...rest } = field;
      const opts = def.options ? (def.options.parse(rest) as Record<string, unknown>) : rest;
      const base = { label: (label as string | undefined) ?? def.label, ...opts };
      if (mode === "native") return { ...base, type };
      const Render = def.render;
      return {
        ...base,
        type: "custom",
        render: (p: { field: Record<string, unknown>; name: string; id: string; value: unknown; onChange: (v: unknown) => void; readOnly?: boolean }): ReactElement => (
          <Render {...p} field={{ ...p.field, type }} ctx={ctx()} />
        ),
      };
    },
  };
}
