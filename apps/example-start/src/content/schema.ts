import { defineComponentSchema, defineFieldSchema } from "@pagekitjs/core";
import { z } from "zod";

/**
 * Shared content contract for the admin app. The public site does not import this module.
 * It reads the same fields and defaults from `GET /schema`.
 */
export const ratingSchema = defineFieldSchema<number>({
  type: "rating",
  label: "Rating",
  defaultValue: 3,
  value: z.number().int().min(0).max(5),
});

export const calloutSchema = defineComponentSchema({
  name: "Callout",
  label: "Callout",
  category: "content",
  icon: "message-square",
  keywords: ["note", "aside", "rating"],
  description: "A short note with a rating. Each host supplies its own render.",
  version: 1,
  fields: {
    title: { type: "text" },
    body: { type: "textarea" },
    tone: {
      type: "select",
      options: [
        { label: "Info", value: "info" },
        { label: "Warning", value: "warning" },
      ],
    },
    rating: { type: "rating", label: "Rating" },
  },
  defaultProps: {
    title: "Note",
    body: "Rendered by the host that owns this page.",
    tone: "info",
    rating: 4,
  },
});
