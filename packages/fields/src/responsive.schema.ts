import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface ResponsiveOptions {
  field: { type: string; [key: string]: unknown };
  breakpoints?: Array<"sm" | "md" | "lg">;
}

export const responsiveFieldSchema = defineFieldSchema({
  type: "responsive",
  label: "Responsive",
  defaultValue: null,
  options: z.object({ field: z.looseObject({ type: z.string() }), breakpoints: z.array(z.enum(["sm", "md", "lg"])).optional() }) as never,
  value: z.object({ base: z.unknown(), sm: z.unknown().optional(), md: z.unknown().optional(), lg: z.unknown().optional() }).nullable() as never,
});
