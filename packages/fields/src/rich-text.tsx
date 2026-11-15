"use client";
import { defineField, type FieldRenderProps, type RichTextValue } from "@pagekitjs/core";
import { lazy, Suspense } from "react";
import { richTextFieldSchema, richTextValue, type RichTextOptions } from "./rich-text.schema";
import { helperClass } from "./ui";

export type { RichTextValue, RichTextOptions };
export { richTextValue };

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

/**
 * `rich-text` field (#29): Tiptap editor with a fields-v2 toolbar. Stores ProseMirror JSON; legacy plain strings
 * (e.g. a former `textarea`) are accepted as-is, render unchanged, and become a document on the first edit.
 * Render with `renderRichText` / `<RichText>` from `@pagekitjs/core` (server-safe, sanitised).
 */
export const richTextField = defineField<RichTextValue, RichTextOptions>({ ...richTextFieldSchema, render: RichTextInput } as never);
