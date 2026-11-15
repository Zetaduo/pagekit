/** Serializable action value. No React. Shared by the editor field and render hosts. */
import { z } from "zod";
import { defineFieldSchema } from "./field-schema";

export const ACTION_TYPES = ["navigate", "modal", "checkout", "custom"] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

/** Serializable action stored on a page. The host decides what it does. */
export interface ActionValue {
  type: ActionType;
  /** Host id (`"open-cart"`, a product id, …). */
  id?: string;
  /** For `navigate`: a URL. Still has to pass `isSafeHref` when the host follows it. */
  href?: string;
  payload?: Record<string, unknown>;
}

export const actionValueSchema = z.object({
  type: z.enum(ACTION_TYPES),
  id: z.string().min(1).optional(),
  href: z.string().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

/** Shared action field (value schema only). `@pagekitjs/fields` adds the editor input. */
export const actionFieldSchema = defineFieldSchema<ActionValue | null>({
  type: "action",
  label: "Action",
  defaultValue: null,
  value: actionValueSchema,
});
