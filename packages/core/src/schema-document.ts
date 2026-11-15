/**
 * JSON schema document shared over `GET /schema` (issue #70). Functions (migrations, renders) are dropped:
 * pages carry type + version, and validation / migrations on each host catch drift. Copying is expected.
 */
import { z } from "zod";
import type { ComponentDataBinding } from "./define";
import type { FieldRegistry } from "./fields";
import { flattenIssues } from "./issues";
import type { StandardSchemaV1 } from "./standard";

export interface SchemaComponentDocument {
  name: string;
  label: string;
  category?: string;
  icon?: string;
  keywords: string[];
  description?: string;
  version: number;
  defaultProps?: Record<string, unknown>;
  /** Field config with functions removed. */
  fields: Record<string, unknown>;
  data?: { key: string; args?: string[]; into?: string };
}

export interface SchemaFieldDocument {
  type: string;
  label?: string;
  layout?: "inline" | "stacked";
  defaultValue?: unknown;
  /** JSON Schema of the stored value, when the field schema is zod. */
  value?: unknown;
  /** JSON Schema of the field options, when they are zod. */
  options?: unknown;
}

export interface SchemaDocument {
  schemaVersion: 1;
  components: SchemaComponentDocument[];
  fields: SchemaFieldDocument[];
}

const dataBinding = z.object({
  key: z.string(),
  args: z.array(z.string()).optional(),
  into: z.string().optional(),
});

export const SchemaDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  components: z.array(z.object({
    name: z.string(),
    label: z.string(),
    category: z.string().optional(),
    icon: z.string().optional(),
    keywords: z.array(z.string()),
    description: z.string().optional(),
    version: z.number(),
    defaultProps: z.record(z.string(), z.unknown()).optional(),
    fields: z.record(z.string(), z.unknown()),
    data: dataBinding.optional(),
  })),
  fields: z.array(z.object({
    type: z.string(),
    label: z.string().optional(),
    layout: z.enum(["inline", "stacked"]).optional(),
    defaultValue: z.unknown().optional(),
    value: z.unknown().optional(),
    options: z.unknown().optional(),
  })),
});

export function parseSchemaDocument(input: unknown): SchemaDocument {
  const r = SchemaDocumentSchema.safeParse(input);
  if (r.success) return r.data;
  const issues = flattenIssues(r.error.issues as never);
  throw new Error(`pagekit: invalid schema document: ${issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; ")}`);
}

/** Walk a kit and produce the document `GET /schema` serves. */
export function exportSchema(input: { components: Record<string, unknown>; versions: Record<string, number>; fields: FieldRegistry }): SchemaDocument {
  const components = Object.entries(input.components).map(([name, raw]) => {
    const c = (raw ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const pagekit = (c.metadata?.pagekit ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const doc: SchemaComponentDocument = {
      name,
      label: typeof c.label === "string" ? c.label : name,
      keywords: Array.isArray(pagekit.keywords) ? pagekit.keywords.filter((k: unknown) => typeof k === "string") : [],
      version: input.versions[name] ?? (typeof pagekit.version === "number" ? pagekit.version : 1),
      fields: (jsonSafe(c.fields) as Record<string, unknown> | undefined) ?? {},
    };
    if (typeof pagekit.category === "string") doc.category = pagekit.category;
    if (typeof pagekit.icon === "string") doc.icon = pagekit.icon;
    if (typeof pagekit.description === "string") doc.description = pagekit.description;
    const defaults = jsonSafe(c.defaultProps);
    if (defaults && typeof defaults === "object" && !Array.isArray(defaults)) doc.defaultProps = defaults as Record<string, unknown>;
    const binding = bindingOf(pagekit.data);
    if (binding) doc.data = binding;
    return doc;
  });
  const fields = input.fields.all().map((f) => {
    const out: SchemaFieldDocument = { type: f.type };
    if (f.label) out.label = f.label;
    if (f.layout) out.layout = f.layout;
    if (f.defaultValue !== undefined) {
      const d = jsonSafe(f.defaultValue);
      if (d !== undefined) out.defaultValue = d;
    }
    const value = jsonSchemaOf(f.value);
    if (value !== undefined) out.value = value;
    const options = jsonSchemaOf(f.options);
    if (options !== undefined) out.options = options;
    return out;
  });
  return { schemaVersion: 1, components, fields };
}

function bindingOf(v: unknown): SchemaComponentDocument["data"] | undefined {
  if (!v || typeof v !== "object" || typeof (v as ComponentDataBinding).key !== "string") return undefined;
  const b = v as ComponentDataBinding;
  return { key: b.key, ...(b.args ? { args: [...b.args] } : {}), ...(b.into ? { into: b.into } : {}) };
}

function jsonSchemaOf(schema: unknown): unknown {
  if (!schema || typeof schema !== "object" || !("~standard" in schema)) return undefined;
  const vendor = (schema as StandardSchemaV1)["~standard"]?.vendor;
  if (vendor !== "zod") return undefined;
  try {
    return z.toJSONSchema(schema as never, { target: "draft-2020-12" });
  } catch {
    return undefined;
  }
}

/** Drop functions, symbols and non-finite numbers so the document round-trips through JSON. */
export function jsonSafe(value: unknown, depth = 0): unknown {
  if (depth > 40 || value === undefined) return undefined;
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") return undefined;
  if (Array.isArray(value)) return value.map((v) => jsonSafe(v, depth + 1)).filter((v) => v !== undefined);
  if (typeof value === "object") {
    if ("~standard" in value) return undefined;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      const next = jsonSafe(v, depth + 1);
      if (next !== undefined) out[k] = next;
    }
    return out;
  }
  return undefined;
}
