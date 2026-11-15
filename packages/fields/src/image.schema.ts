import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface ImageOptions {
  dimensions?: boolean;
  focal?: boolean;
  placeholder?: boolean;
  accept?: "image" | "video" | "both";
}

export const imageValue = z.object({
  src: z.string().min(1),
  alt: z.string().optional(),
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
  focal: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
  mediaId: z.string().optional(),
}).nullable();

export const imageFieldSchema = defineFieldSchema({
  type: "image",
  label: "Image",
  defaultValue: null,
  options: z.object({
    dimensions: z.boolean().optional(),
    focal: z.boolean().optional(),
    placeholder: z.boolean().optional(),
    accept: z.enum(["image", "video", "both"]).optional(),
  }),
  value: imageValue,
});
