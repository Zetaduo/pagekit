"use client";
import { defineField, type FieldRenderProps } from "@pagekitjs/core";
import { lazy, Suspense } from "react";
import { z } from "zod";
import { helperClass } from "./ui";

export const CODE_LANGUAGES = ["plaintext", "html", "css", "javascript", "typescript", "json", "markdown", "shell"] as const;
export interface CodeOptions {
  language?: (typeof CODE_LANGUAGES)[number];
  /** Visible rows (default 8). */
  rows?: number;
  maxLength?: number;
}

// The editor (line numbers, tab indent) is split out and loaded on first use.
const CodeEditor = lazy(() => import("./code-editor"));

export function CodeInput(p: FieldRenderProps<string, CodeOptions>) {
  const rows = p.field.rows ?? 8;
  return (
    <div data-pk-field="code">
      <Suspense fallback={<div className="rounded-ui-sm border border-ui-border-input bg-ui-subtle" style={{ height: rows * 18 + 34 }}><span className={helperClass}>Loading editor…</span></div>}>
        <CodeEditor {...p} />
      </Suspense>
    </div>
  );
}

export const codeField = defineField<string, CodeOptions>({
  type: "code",
  label: "Code",
  defaultValue: "",
  options: z.object({ language: z.enum(CODE_LANGUAGES).optional(), rows: z.number().int().min(2).max(40).optional(), maxLength: z.number().int().positive().optional() }),
  value: z.string(),
  render: CodeInput,
});
