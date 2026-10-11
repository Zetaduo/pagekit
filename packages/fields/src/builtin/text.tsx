"use client";
import { useRef } from "react";
import { FieldShell, humanize, rowLayout } from "../shell";
import { cx } from "../ui";
import { useFieldState, type BuiltinFieldProps } from "./common";

/** Editable text controls only: `:read-only` also matches buttons/divs, so it can't live in controlClass. */
export const editableClass = "read-only:border-transparent read-only:bg-transparent read-only:hover:border-transparent";

/**
 * DESIGN.md §6 control base (fields v2): 28px filled well (`sunken`) with a transparent 1px border that shows the
 * input border on hover and the accent on focus, radius sm, dense 13px text.
 */
export const controlClass =
  "w-full min-w-0 rounded-ui-sm border border-transparent bg-ui-sunken text-ui-body text-ui-text placeholder:text-ui-tertiary transition-colors duration-120 hover:border-ui-border-input focus-visible:border-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/25 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-transparent aria-invalid:border-ui-danger aria-invalid:focus-visible:ring-ui-danger/30";

function Counter({ value, max }: { value: string; max?: number | undefined }) {
  if (max === undefined) return null;
  return <span className={cx("font-ui-mono text-ui-helper tabular-nums", value.length > max ? "text-ui-danger" : "text-ui-tertiary")}>{value.length}/{max}</span>;
}

export function TextField(p: BuiltinFieldProps<{ type: "text"; label?: string; placeholder?: string }, string | undefined | null>) {
  const s = useFieldState(p);
  const v = p.value ?? "";
  // Inline row by default; a character counter needs the stacked label row.
  const layout = rowLayout(s.rules, s.rules.maxLength !== undefined ? "stacked" : "inline");
  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} layout={layout} width={s.rules.width} aside={layout === "stacked" ? <Counter value={v} max={s.rules.maxLength} /> : undefined}>
      <input
        id={s.id}
        type="text"
        aria-label={layout === "bare" ? (p.field.label ?? humanize(p.name)) : undefined}
        className={cx(controlClass, editableClass, "h-(--pagekit-ui-control-h) px-2")}
        value={v}
        placeholder={p.field.placeholder ?? s.rules.placeholder}
        readOnly={s.readOnly}
        disabled={s.disabled}
        aria-invalid={s.error ? true : undefined}
        aria-describedby={s.error || s.rules.description ? `${s.id}-msg` : undefined}
        onBlur={s.onBlur}
        onChange={(e) => p.onChange(e.currentTarget.value)}
      />
    </FieldShell>
  );
}

export function TextareaField(p: BuiltinFieldProps<{ type: "textarea"; label?: string; placeholder?: string }, string | undefined | null>) {
  const s = useFieldState(p);
  const v = p.value ?? "";
  const ref = useRef<HTMLTextAreaElement>(null);
  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} aside={<Counter value={v} max={s.rules.maxLength} />}>
      <textarea
        ref={ref}
        id={s.id}
        rows={3}
        className={cx(controlClass, editableClass, "min-h-[76px] resize-y px-2 py-1.5 leading-[18px]")}
        value={v}
        placeholder={p.field.placeholder ?? s.rules.placeholder}
        readOnly={s.readOnly}
        disabled={s.disabled}
        aria-invalid={s.error ? true : undefined}
        aria-describedby={s.error || s.rules.description ? `${s.id}-msg` : undefined}
        onBlur={s.onBlur}
        onChange={(e) => p.onChange(e.currentTarget.value)}
      />
    </FieldShell>
  );
}
