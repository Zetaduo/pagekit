/**
 * Field schema helpers. No React: editor inputs live on `defineField` in `fields.tsx`.
 * `@pagekitjs/core/schema` re-exports this module so a render host can load it without the editor.
 */
import type { FieldTransformFn } from "@puckeditor/core";
import type { ComponentType } from "react";
import type { StandardSchemaV1 } from "./standard";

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
  // Loose on purpose: the real props type lives next to the editor (`FieldRenderProps` in fields.tsx).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render: ComponentType<any>;
  /** Editor-only canvas transform (Puck `fieldTransforms[type]`). */
  canvasTransform?: FieldTransformFn<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/** Schema only. Pair with an editor `render` via `defineField` or `createPagekit({ fields: { color: ColorInput } })`. */
export function defineFieldSchema<V, O = Record<string, unknown>>(schema: FieldSchema<V, O>): FieldSchema<V, O> {
  if (!schema.type) throw new Error("pagekit: field schema without a type");
  return schema;
}

/** Drop the editor input, leaving the value schema, options and `serverTransform`. */
export function fieldSchema<V, O>(field: FieldSchema<V, O> & Partial<FieldImplementation<V, O>>): FieldSchema<V, O> {
  const { render: _render, canvasTransform: _canvas, ...schema } = field;
  return schema;
}
