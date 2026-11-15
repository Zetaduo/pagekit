import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface RichTextOptions {
  /** Heading levels offered in the toolbar (default [2, 3, 4]; [] hides headings). */
  headings?: number[];
  /** Offer image insertion through the media modal when the editor has a media adapter (default true). */
  images?: boolean;
  /** Minimum editor height in text rows (default 5). */
  rows?: number;
}

const MAX_DEPTH = 12;
/** Structural check for stored documents (the renderer's allow-list does the sanitising). */
function validNode(n: unknown, depth: number): boolean {
  if (!n || typeof n !== "object" || depth > MAX_DEPTH) return false;
  const v = n as { type?: unknown; text?: unknown; marks?: unknown; content?: unknown };
  if (typeof v.type !== "string") return false;
  if (v.text !== undefined && typeof v.text !== "string") return false;
  if (v.marks !== undefined && !(Array.isArray(v.marks) && v.marks.every((m) => m && typeof m === "object" && typeof (m as { type?: unknown }).type === "string"))) return false;
  return v.content === undefined || (Array.isArray(v.content) && v.content.every((c) => validNode(c, depth + 1)));
}

const isRichTextDoc = (v: unknown): boolean => !!v && typeof v === "object" && (v as { type?: unknown }).type === "doc";

export const richTextValue = z.union([
  z.string(),
  z.custom((v) => isRichTextDoc(v) && validNode(v, 0), "invalid rich-text document"),
]).nullable();

export const richTextFieldSchema = defineFieldSchema({
  type: "rich-text",
  label: "Rich text",
  defaultValue: "",
  options: z.object({
    headings: z.array(z.number().int().min(1).max(6)).optional(),
    images: z.boolean().optional(),
    rows: z.number().int().min(2).max(30).optional(),
  }),
  value: richTextValue,
});
