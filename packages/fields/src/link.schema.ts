import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface LinkOptions {
  /** Internal pages offered as suggestions. */
  pages?: { title: string; path: string }[];
  /** Show the anchor / rel / title section (default true). */
  advanced?: boolean;
  /** Link provider ids offered by the picker, in order (default: all the editor's providers). */
  providers?: string[];
}

const SAFE = /^(https?:|mailto:|tel:|\/|#)/i;

export const linkValue = z.object({
  href: z.string().regex(SAFE, "unsafe link").or(z.literal("")),
  target: z.enum(["_self", "_blank"]).optional(),
  anchor: z.string().regex(/^[\w-]+$/).optional(),
  rel: z.string().regex(/^[a-z ]*$/).optional(),
  title: z.string().max(200).optional(),
  ref: z.object({ provider: z.string().min(1), id: z.string().min(1) }).optional(),
}).nullable();

export const linkFieldSchema = defineFieldSchema({
  type: "link",
  label: "Link",
  defaultValue: null,
  options: z.object({
    pages: z.array(z.object({ title: z.string(), path: z.string() })).optional(),
    advanced: z.boolean().optional(),
    providers: z.array(z.string()).optional(),
  }),
  value: linkValue,
});
