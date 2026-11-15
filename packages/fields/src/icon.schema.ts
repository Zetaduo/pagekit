import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface IconOptions {
  /** Restrict the picker to these lucide names. */
  icons?: string[];
}

export const iconFieldSchema = defineFieldSchema<string, IconOptions>({
  type: "icon",
  label: "Icon",
  defaultValue: "",
  options: z.object({ icons: z.array(z.string()).optional() }),
  value: z.string(),
  layout: "inline",
});
