import { z } from "zod";
import { flattenIssues, type FlatIssue } from "./issues";

const titleCase = (v: string): string =>
  v.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const Option = z.union([
  z.string().transform((v) => ({ label: titleCase(v), value: v })),
  z.object({ label: z.string(), value: z.union([z.string(), z.number(), z.boolean(), z.null()]), icon: z.string().optional() }),
]);
const HookRef = z.string().regex(/^hooks#[A-Za-z_$][\w$]*$/);
const Condition = z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.unknown())]));

const Base = z.object({
  label: z.string().optional(),
  description: z.string().optional(),
  default: z.unknown().optional(),
  required: z.boolean().optional(),
  visibleWhen: Condition.optional(),
  readOnly: z.boolean().optional(),
  /** Inspector section this field is grouped under (e.g. "Layout", "Spacing"). Default: inferred from the name/type. */
  section: z.string().optional(),
  /** Row layout: label left of the control ("inline") or above it ("stacked"). Default: per control. */
  layout: z.enum(["inline", "stacked"]).optional(),
  /** "half": shares a row with the next half-width field (W/H, Min/Max pairs). */
  width: z.enum(["full", "half"]).optional(),
  ai: z
    .object({ instructions: z.string(), exclude: z.boolean(), required: z.boolean(), stream: z.boolean() })
    .partial()
    .optional(),
});

export const BUILTIN_FIELD_TYPES = [
  "text", "textarea", "richtext", "number", "select", "radio", "toggle", "array", "object", "slot", "external",
] as const;
export type BuiltinFieldType = (typeof BUILTIN_FIELD_TYPES)[number];

// Recursive schema: explicit type annotation required for z.lazy.
export const BuiltinFieldManifest: z.ZodType<Record<string, unknown>, unknown> = z.lazy(() =>
    z.discriminatedUnion("type", [
      Base.extend({ type: z.literal("text"), placeholder: z.string().optional(), contentEditable: z.boolean().optional(), pattern: z.string().optional(), maxLength: z.number().optional() }),
      Base.extend({ type: z.literal("textarea"), placeholder: z.string().optional(), contentEditable: z.boolean().optional() }),
      Base.extend({ type: z.literal("richtext"), contentEditable: z.boolean().optional(), initialHeight: z.union([z.number(), z.string()]).optional() }),
      Base.extend({ type: z.literal("number"), min: z.number().optional(), max: z.number().optional(), step: z.number().optional() }),
      Base.extend({ type: z.literal("select"), options: z.array(Option).min(1) }),
      Base.extend({ type: z.literal("radio"), options: z.array(Option).min(1) }),
      Base.extend({ type: z.literal("toggle") }),
      Base.extend({ type: z.literal("array"), fields: z.record(z.string(), FieldManifest), min: z.number().optional(), max: z.number().optional(), itemSummary: z.string().optional(), defaultItem: z.record(z.string(), z.unknown()).optional() }),
      Base.extend({ type: z.literal("object"), fields: z.record(z.string(), FieldManifest) }),
      Base.extend({ type: z.literal("slot"), allow: z.array(z.string()).optional(), disallow: z.array(z.string()).optional(), minEmptyHeight: z.union([z.number(), z.string()]).optional() }),
      Base.extend({ type: z.literal("external"), fetchList: HookRef, mapProp: HookRef.optional(), mapRow: HookRef.optional(), getItemSummary: HookRef.optional(), showSearch: z.boolean().optional(), placeholder: z.string().optional() }),
    ]),
);

export const FieldManifest: z.ZodType<Record<string, unknown>, unknown> = z.lazy(() =>
  z.union([
    BuiltinFieldManifest,
    // Custom field types; validated in a second pass against the field's own options schema.
    Base.extend({
      type: z
        .string()
        .regex(/^[a-z][\w-]*$/)
        .refine((t) => !(BUILTIN_FIELD_TYPES as readonly string[]).includes(t), "reserved built-in field type"),
    }).loose(),
    z.object({ $preset: z.string() }).loose(),
  ]),
);

export const ComponentManifest = z.strictObject({
  $schema: z.string().optional(),
  schemaVersion: z.literal(1).default(1),
  name: z.string().regex(/^[A-Z][A-Za-z0-9]*$/).optional(),
  label: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  icon: z.string().optional(),
  keywords: z.array(z.string()).default([]),
  version: z.number().int().positive().default(1),
  inline: z.boolean().optional(),
  permissions: z.record(z.string(), z.boolean()).optional(),
  ai: z.object({ instructions: z.string(), exclude: z.boolean() }).partial().optional(),
  fields: z.record(z.string(), FieldManifest).default({}),
  hooks: z.object({ resolveData: HookRef, resolveFields: HookRef, resolvePermissions: HookRef }).partial().optional(),
});
export type ComponentManifest = z.infer<typeof ComponentManifest>;
export type ComponentManifestInput = z.input<typeof ComponentManifest>;

/** Identity helper for `component.ts` manifests. */
export function defineManifest(manifest: ComponentManifestInput): ComponentManifestInput {
  return manifest;
}

export type ManifestResult =
  | { success: true; data: ComponentManifest }
  | { success: false; issues: Array<{ path: string; message: string }> };

const RESERVED = "reserved built-in field type";
/**
 * A built-in field with bad options fails every union branch, and zod reports the custom-type branch ("reserved
 * built-in field type"). Re-validate such fields against the built-in schema to report the real problem.
 */
function explainBuiltins(input: unknown, issues: FlatIssue[]): FlatIssue[] {
  return issues.flatMap((i) => {
    if (i.message !== RESERVED || !i.path.endsWith(".type")) return [i];
    const at = i.path.slice(0, -".type".length);
    const value = at.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], input);
    const r = BuiltinFieldManifest.safeParse(value);
    return r.success ? [i] : flattenIssues(r.error.issues as never, at);
  });
}

/** Validate an already-parsed (YAML/JSON) manifest object. */
export function parseManifest(input: unknown): ManifestResult {
  const r = ComponentManifest.safeParse(input);
  if (r.success) return { success: true, data: r.data };
  return {
    success: false,
    issues: explainBuiltins(input, flattenIssues(r.error.issues as never)),
  };
}

/** JSON Schema for IDE autocomplete in component.yaml / component.json. */
export const componentJsonSchema = z.toJSONSchema(ComponentManifest, {
  target: "draft-2020-12",
  io: "input",
  unrepresentable: "any",
});
