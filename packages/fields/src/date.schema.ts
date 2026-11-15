import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface DateOptions {
  /** Date + time (stored as ISO 8601 with offset) instead of a calendar date (`YYYY-MM-DD`). */
  time?: boolean;
  min?: string;
  max?: string;
  /** Locale for the preview line (default: the browser's). */
  locale?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export const dateFieldSchema = defineFieldSchema<string, DateOptions>({
  type: "date",
  label: "Date",
  defaultValue: "",
  options: z.object({ time: z.boolean().optional(), min: z.string().optional(), max: z.string().optional(), locale: z.string().optional() }),
  value: z.string().regex(DATE).or(z.string().regex(DATETIME)).or(z.literal("")),
  layout: "inline",
});
