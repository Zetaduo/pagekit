"use client";
import { AutoField, FieldLabel, type Field } from "@puckeditor/core";
import type { PageMeta } from "@pagekit/core";
import { useEditor } from "../context";
import { useControllerState } from "../persistence/hooks";

/* eslint-disable @typescript-eslint/no-explicit-any -- compiled pageMeta fields are Puck field shapes */
const DEFAULT_FIELDS: Record<string, any> = {
  title: { type: "text", label: "Title", metadata: { pagekit: { required: true } } },
  slug: { type: "text", label: "Slug", metadata: { pagekit: { required: true, pattern: "^[a-z0-9-/]*$" } } },
};

export function validateMetaField(f: any, value: unknown): "required" | "pattern" | null {
  const rules = f?.metadata?.pagekit ?? {};
  const empty = value === undefined || value === null || value === "";
  if (rules.required && empty) return "required";
  if (rules.pattern && typeof value === "string" && value && !new RegExp(rules.pattern).test(value)) return "pattern";
  return null;
}

/**
 * Schema-driven Page tab: `kit.pageMeta` (manifest field syntax, compiled by createPagekit) rendered with Puck's
 * AutoField, bound to the controller's envelope `meta`. Saved with drafts (separate from Puck data).
 */
export function PageSettings() {
  const { kit, controller, strings: t } = useEditor();
  const s = useControllerState(controller);
  const fields: Record<string, any> = Object.keys(kit.pageMeta.fields).length ? { ...DEFAULT_FIELDS, ...kit.pageMeta.fields } : DEFAULT_FIELDS;
  if (!controller || !s.meta) return <p className="p-4 text-ui-body text-ui-tertiary">{t["pagekit.load.loading"]}</p>;
  const meta = s.meta as PageMeta & Record<string, unknown>;
  return (
    <form className="flex flex-col gap-4 p-4" onSubmit={(e) => { e.preventDefault(); void controller.flush().catch(() => {}); }} aria-label={t["pagekit.page.title"]}>
      {Object.entries(fields).map(([name, f]) => {
        const value = meta[name] ?? kit.pageMeta.defaults[name];
        const err = validateMetaField(f, value);
        return (
          <div key={name} data-pk-meta-field={name}>
            <FieldLabel label={f.label ?? name} el="div">
              <AutoField field={f as Field} value={value} id={`pk-meta-${name}`} onChange={(v: unknown) => controller.setMeta({ [name]: v } as Partial<PageMeta>)} />
            </FieldLabel>
            {err ? <p role="alert" className="mt-1 text-ui-helper text-ui-danger">{err === "required" ? t["pagekit.field.required"] : t["pagekit.field.pattern"]}</p> : null}
            {f.metadata?.pagekit?.description ? <p className="mt-1 text-ui-helper text-ui-tertiary">{f.metadata.pagekit.description}</p> : null}
          </div>
        );
      })}
    </form>
  );
}
