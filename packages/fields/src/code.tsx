"use client";
import { defineField, type FieldRenderProps } from "@pagekitjs/core";
import { lazy, Suspense } from "react";
import { CODE_LANGUAGES, codeFieldSchema, type CodeOptions } from "./code.schema";
import { helperClass } from "./ui";

export { CODE_LANGUAGES, type CodeOptions };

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

export const codeField = defineField<string, CodeOptions>({ ...codeFieldSchema, render: CodeInput });
