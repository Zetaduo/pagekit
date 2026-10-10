"use client";
import { defineField, type FieldRenderProps } from "@pagekit/core";
import { useId } from "react";
import { z } from "zod";
import { cx, helperClass, inputClass, PillToggle } from "./ui";

export interface LinkValue { href: string; target?: "_self" | "_blank" }
export interface LinkOptions {
  /** Internal pages offered as suggestions (the Transport-backed page picker lands with the editor shell, Phase 3). */
  pages?: { title: string; path: string }[];
}

const SAFE = /^(https?:|mailto:|tel:|\/|#)/i;
export const isSafeHref = (href: string) => SAFE.test(href.trim());

export function LinkInput({ field, name, value, onChange, readOnly }: FieldRenderProps<LinkValue | null, LinkOptions>) {
  const id = useId();
  const v = value ?? { href: "" };
  const set = (patch: Partial<LinkValue>) => {
    const next = { ...v, ...patch };
    onChange(next.href ? next : null);
  };
  const bad = v.href !== "" && !isSafeHref(v.href);
  return (
    <div className="flex flex-col gap-2" data-pk-field="link">
      <input
        id={id}
        aria-label={field.label ?? name}
        aria-invalid={bad || undefined}
        list={field.pages?.length ? `${id}-pages` : undefined}
        className={cx(inputClass, bad && "border-ui-danger")}
        placeholder="https://… or /page"
        value={v.href}
        readOnly={readOnly}
        onChange={(e) => set({ href: e.currentTarget.value.trim() })}
      />
      {field.pages?.length ? (
        <datalist id={`${id}-pages`}>{field.pages.map((p) => <option key={p.path} value={p.path}>{p.title}</option>)}</datalist>
      ) : null}
      {bad ? <span className="text-ui-helper text-ui-danger">Use http(s), mailto, tel, / or # links</span> : null}
      <div className="flex items-center justify-between">
        <span className={helperClass}>Open in new tab</span>
        <PillToggle label="Open in new tab" checked={v.target === "_blank"} disabled={readOnly} onChange={(on) => set({ target: on ? "_blank" : "_self" })} />
      </div>
    </div>
  );
}

export const linkValue = z.object({ href: z.string().regex(SAFE, "unsafe link"), target: z.enum(["_self", "_blank"]).optional() }).nullable();

export const linkField = defineField<LinkValue | null, LinkOptions>({
  type: "link",
  label: "Link",
  defaultValue: null,
  options: z.object({ pages: z.array(z.object({ title: z.string(), path: z.string() })).optional() }),
  value: linkValue,
  render: LinkInput,
});
