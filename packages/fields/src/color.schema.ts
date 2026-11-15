import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface ColorOptions {
  /** Custom swatches (hex) shown under the site tokens. */
  swatches?: string[];
  /** Offer the site colour tokens (`token:primary` → `var(--pagekit-color-primary)`). Default true. */
  tokens?: boolean | string[];
  /** Alpha slider (8-digit hex). */
  alpha?: boolean;
}

export const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
export const TOKEN = /^token:[a-z][a-z0-9-]*$/;

export const colorValue = z.string().regex(HEX).or(z.string().regex(TOKEN)).or(z.literal(""));

export const colorFieldSchema = defineFieldSchema<string, ColorOptions>({
  type: "color",
  label: "Color",
  defaultValue: "",
  options: z.object({ swatches: z.array(z.string()).optional(), tokens: z.union([z.boolean(), z.array(z.string())]).optional(), alpha: z.boolean().optional() }),
  value: colorValue,
  layout: "inline",
});
