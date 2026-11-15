import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";
import { colorValue } from "./color.schema";

export interface GradientOptions {
  /** Max colour stops (default 5). */
  maxStops?: number;
}

export const gradientValue = z.object({
  kind: z.enum(["linear", "radial"]),
  angle: z.number().min(0).max(360),
  stops: z.array(z.object({ color: colorValue, at: z.number().min(0).max(100) })).min(2).max(8),
}).nullable();

export const gradientFieldSchema = defineFieldSchema({
  type: "gradient",
  label: "Gradient",
  defaultValue: null,
  options: z.object({ maxStops: z.number().int().min(2).max(8).optional() }),
  value: gradientValue,
});
