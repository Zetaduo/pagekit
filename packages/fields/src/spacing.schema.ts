import { SPACE_KEYS } from "@pagekitjs/core/values";
import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface SpacingOptions {
  rings?: Array<"margin" | "padding">;
  steps?: string[];
  auto?: boolean;
}

const side = z.enum([...SPACE_KEYS, "auto"]);
const sides = z.object({ top: side, right: side, bottom: side, left: side });
export const spacingValue = z.object({ margin: sides.optional(), padding: sides.optional() }).nullable();

export const spacingFieldSchema = defineFieldSchema({
  type: "spacing",
  label: "Spacing",
  defaultValue: null,
  options: z.object({
    rings: z.array(z.enum(["margin", "padding"])).min(1).optional(),
    steps: z.array(z.string()).optional(),
    auto: z.boolean().optional(),
  }),
  value: spacingValue,
});
