/**
 * Minimal Standard Schema v1 types (https://standardschema.dev). zod v4, valibot and arktype implement it,
 * so field options/values can be validated without depending on a specific library.
 */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly "~standard": {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (value: unknown) => StandardResult<Output> | Promise<StandardResult<Output>>;
    readonly types?: { readonly input: Input; readonly output: Output } | undefined;
  };
}
export type StandardResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<{ readonly message: string; readonly path?: ReadonlyArray<PropertyKey | { key: PropertyKey }> }> };

export type InferOutput<S> = S extends StandardSchemaV1<unknown, infer O> ? O : never;

export class SchemaValidationError extends Error {
  constructor(
    message: string,
    public readonly issues: ReadonlyArray<{ message: string; path: string }>,
  ) {
    super(message);
    this.name = "SchemaValidationError";
  }
}

/** Synchronously validate with a Standard Schema. Async schemas are rejected (manifests compile synchronously). */
export function parseStandard<O>(schema: StandardSchemaV1<unknown, O>, value: unknown, where = "value"): O {
  const r = schema["~standard"].validate(value);
  if (r instanceof Promise) throw new Error(`pagekit: async schemas are not supported (${where})`);
  if (r.issues) {
    const issues = r.issues.map((i) => ({
      message: i.message,
      path: (i.path ?? []).map((p) => String(typeof p === "object" ? p.key : p)).join("."),
    }));
    throw new SchemaValidationError(
      `pagekit: invalid ${where}: ${issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; ")}`,
      issues,
    );
  }
  return r.value;
}

export function isStandardSchema(v: unknown): v is StandardSchemaV1 {
  return typeof v === "object" && v !== null && "~standard" in v;
}
