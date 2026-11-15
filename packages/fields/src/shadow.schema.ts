import { SHADOW_TOKENS } from "@pagekitjs/core/values";
import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";
import { colorValue } from "./color.schema";

export interface ShadowOptions {
  /** Allow custom layers besides the tokens (default true). */
  custom?: boolean;
}

const layer = z.object({
  x: z.number(),
  y: z.number(),
  blur: z.number().min(0),
  spread: z.number(),
  color: colorValue,
  inset: z.boolean().optional(),
});

export const shadowValue = z.union([z.enum(SHADOW_TOKENS), z.object({ layers: z.array(layer).max(4) })]).nullable();

export const shadowFieldSchema = defineFieldSchema({
  type: "shadow",
  label: "Shadow",
  defaultValue: null,
  options: z.object({ custom: z.boolean().optional() }),
  value: shadowValue,
});
