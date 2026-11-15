import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export const CODE_LANGUAGES = ["plaintext", "html", "css", "javascript", "typescript", "json", "markdown", "shell"] as const;

export interface CodeOptions {
  language?: (typeof CODE_LANGUAGES)[number];
  /** Visible rows (default 8). */
  rows?: number;
  maxLength?: number;
}

export const codeFieldSchema = defineFieldSchema<string, CodeOptions>({
  type: "code",
  label: "Code",
  defaultValue: "",
  options: z.object({
    language: z.enum(CODE_LANGUAGES).optional(),
    rows: z.number().int().min(2).max(40).optional(),
    maxLength: z.number().int().positive().optional(),
  }),
  value: z.string(),
});
