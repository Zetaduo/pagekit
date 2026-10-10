"use client";
import { useRef } from "react";
import { FieldShell } from "../shell";
import { cx } from "../ui";
import { useFieldState, type BuiltinFieldProps } from "./common";

/** DESIGN.md §6 control base: 32px, 1px input border, radius sm, hover tertiary border, accent focus ring. */
/** Editable text controls only: `:read-only` also matches buttons/divs, so it can't live in controlClass. */
export const editableClass = "read-only:border-transparent read-only:bg-ui-subtle read-only:hover:border-transparent";

export const controlClass =
  "w-full min-w-0 rounded-ui-sm border border-ui-border-input bg-ui-panel text-ui-body text-ui-text placeholder:text-ui-tertiary transition-colors duration-120 hover:border-ui-tertiary focus-visible:border-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/30 disabled:cursor-not-allowed disabled:border-ui-divider disabled:bg-ui-sunken disabled:text-ui-tertiary  aria-invalid:border-ui-danger aria-invalid:focus-visible:ring-ui-danger/30";

function Counter({ value, max }: { value: string; max?: number | undefined }) {
  if (max === undefined) return null;
  return <span className={cx("font-ui-mono text-ui-helper tabular-nums", value.length > max ? "text-ui-danger" : "text-ui-tertiary")}>{value.length}/{max}</span>;
}

export function TextField(p: BuiltinFieldProps<{ type: "text"; label?: string; placeholder?: string }, string | undefined | null>) {
  const s = useFieldState(p);
  const v = p.value ?? "";
  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} aside={<Counter value={v} max={s.rules.maxLength} />}>
      <input
        id={s.id}
        type="text"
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
