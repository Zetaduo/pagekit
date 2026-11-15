import { FONT_FAMILIES, FONT_SIZES, FONT_WEIGHTS, LETTER_SPACINGS, LINE_HEIGHTS, TYPE_PRESETS } from "@pagekitjs/core/values";
import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface TypographyOptions {
  hide?: Array<"preset" | "family" | "size" | "weight" | "lineHeight" | "letterSpacing" | "style">;
  sample?: string;
}

export const typographyValue = z.object({
  preset: z.enum(Object.keys(TYPE_PRESETS) as [keyof typeof TYPE_PRESETS]).optional(),
  family: z.enum(FONT_FAMILIES).optional(),
  size: z.enum(FONT_SIZES).optional(),
  weight: z.union(FONT_WEIGHTS.map((w) => z.literal(w)) as unknown as [z.ZodLiteral<300>, z.ZodLiteral<400>]).optional(),
  lineHeight: z.enum(LINE_HEIGHTS).optional(),
  letterSpacing: z.enum(LETTER_SPACINGS).optional(),
  italic: z.boolean().optional(),
  uppercase: z.boolean().optional(),
}).nullable();

export const typographyFieldSchema = defineFieldSchema({
  type: "typography",
  label: "Typography",
  defaultValue: null,
  options: z.object({
    hide: z.array(z.enum(["preset", "family", "size", "weight", "lineHeight", "letterSpacing", "style"])).optional(),
    sample: z.string().optional(),
  }),
  value: typographyValue,
});
