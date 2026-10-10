import { z } from "zod";
import type { PageEnvelope } from "@pagekitjs/core";
import { ValidationError } from "./errors";

/** Puck Data, structurally (props are validated per field by the kit, not here). */
export const DataSchema = z.looseObject({
  root: z.looseObject({ props: z.record(z.string(), z.unknown()).optional() }),
  content: z.array(z.looseObject({ type: z.string(), props: z.record(z.string(), z.unknown()) })),
  zones: z.record(z.string(), z.array(z.unknown())).optional(),
});

export const SLUG_RE = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$|^$/;
export const PageMetaSchema = z.looseObject({
  title: z.string().min(1).max(300),
  slug: z.string().max(300).regex(SLUG_RE, "lowercase letters, digits, dashes; segments separated by /"),
  seo: z.record(z.string(), z.unknown()).optional(),
});

export const PageEnvelopeSchema = z.object({
  id: z.string().min(1),
  schemaVersion: z.literal(1),
  puck: z.string(),
  components: z.record(z.string(), z.number().int()),
  meta: PageMetaSchema,
  draft: DataSchema,
  published: z.object({ data: DataSchema, meta: PageMetaSchema, at: z.string(), by: z.string().optional(), revision: z.number().int(), components: z.record(z.string(), z.number().int()).optional() }).optional(),
  revision: z.number().int().min(1),
  updatedAt: z.string(),
  updatedBy: z.string().optional(),
});

export const NewPageSchema = z.object({
  title: PageMetaSchema.shape.title,
  slug: PageMetaSchema.shape.slug,
  template: z.string().optional(),
  data: DataSchema.optional(),
});
export const DraftInputSchema = z.object({
  data: DataSchema,
  meta: PageMetaSchema.partial().optional(),
  revision: z.number().int().min(1),
  components: z.record(z.string(), z.number().int()).optional(),
});
export const PublishInputSchema = DraftInputSchema.partial({ data: true });

/** Parse or throw a ValidationError with flattened issues. */
export function parseOrThrow<T>(schema: z.ZodType<T>, value: unknown, what: string): T {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  const issues = r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
  throw new ValidationError(`Invalid ${what}: ${issues.map((i) => `${i.path || "(root)"}: ${i.message}`).join("; ")}`, issues);
}

/** Host-side check of a stored envelope (e.g. after reading a DB row). */
export const isPageEnvelope = (v: unknown): v is PageEnvelope => PageEnvelopeSchema.safeParse(v).success;
