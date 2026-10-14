"use client";
import { defineField, isRichTextDoc, type FieldRenderProps, type RichTextNode, type RichTextValue } from "@pagekitjs/core";
import { lazy, Suspense } from "react";
import { z } from "zod";
import { helperClass } from "./ui";

export type { RichTextValue };
export interface RichTextOptions {
  /** Heading levels offered in the toolbar (default [2, 3, 4]; [] hides headings). */
  headings?: number[];
  /** Offer image insertion through the media modal when the editor has a media adapter (default true). */
  images?: boolean;
  /** Minimum editor height in text rows (default 5). */
  rows?: number;
}

// Tiptap and the toolbar are a lazy chunk, loaded on first render of the field (size budget).
const RichTextEditor = lazy(() => import("./rich-text-editor"));

export function RichTextInput(p: FieldRenderProps<RichTextValue, RichTextOptions>) {
  const rows = p.field.rows ?? 5;
  return (
    <div data-pk-field="rich-text">
      <Suspense fallback={<div className="rounded-ui-sm bg-ui-sunken p-2" style={{ minHeight: rows * 20 + 46 }}><span className={helperClass}>Loading editor…</span></div>}>
        <RichTextEditor {...p} />
      </Suspense>
    </div>
  );
}

const MAX_DEPTH = 12;
/** Structural check for stored documents (the renderer's allow-list does the sanitising). */
function validNode(n: unknown, depth: number): boolean {
  if (!n || typeof n !== "object" || depth > MAX_DEPTH) return false;
  const v = n as RichTextNode;
  if (typeof v.type !== "string") return false;
  if (v.text !== undefined && typeof v.text !== "string") return false;
  if (v.marks !== undefined && !(Array.isArray(v.marks) && v.marks.every((m) => m && typeof m.type === "string"))) return false;
  return v.content === undefined || (Array.isArray(v.content) && v.content.every((c) => validNode(c, depth + 1)));
}
export const richTextValue = z.union([
  z.string(),
  z.custom<Exclude<RichTextValue, string | null | undefined>>((v) => isRichTextDoc(v) && validNode(v, 0), "invalid rich-text document"),
]).nullable();

/**
 * `rich-text` field (#29): Tiptap editor with a fields-v2 toolbar. Stores ProseMirror JSON; legacy plain strings
 * (e.g. a former `textarea`) are accepted as-is, render unchanged, and become a document on the first edit.
 * Render with `renderRichText` / `<RichText>` from `@pagekitjs/core` (server-safe, sanitised).
 */
export const richTextField = defineField<RichTextValue, RichTextOptions>({
  type: "rich-text",
  label: "Rich text",
  defaultValue: "",
  options: z.object({
    headings: z.array(z.number().int().min(1).max(6)).optional(),
    images: z.boolean().optional(),
    rows: z.number().int().min(2).max(30).optional(),
  }),
  value: richTextValue,
  render: RichTextInput,
});
