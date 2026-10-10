"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FieldShell } from "../shell";
import { cx } from "../ui";
import { useFieldState, type BuiltinFieldProps } from "./common";
import { controlClass, editableClass } from "./text";

type NumberFieldDef = { type: "number"; label?: string; min?: number; max?: number; step?: number; placeholder?: string };

const clamp = (n: number, min?: number, max?: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
const round = (n: number, step: number) => {
  const d = (String(step).split(".")[1] ?? "").length;
  return Number(n.toFixed(d));
};

/**
 * Number with an optional mono unit suffix (`metadata.pagekit.unit`), ↑/↓ = ±step (Shift ×10), and
 * drag-to-scrub on the label (DESIGN.md §6). Typing keeps a local draft so "1." or "-" aren't clobbered.
 */
export function NumberField(p: BuiltinFieldProps<NumberFieldDef, number | undefined | null>) {
  const s = useFieldState(p);
  const step = p.field.step ?? 1;
  const [draft, setDraft] = useState<string>(p.value === undefined || p.value === null ? "" : String(p.value));
  useEffect(() => {
    setDraft((d) => (Number(d) === p.value && d !== "" ? d : p.value === undefined || p.value === null ? "" : String(p.value)));
  }, [p.value]);
  const commit = (n: number | undefined) => p.onChange(n === undefined ? (undefined as never) : round(clamp(n, p.field.min, p.field.max), step));
  const locked = s.readOnly || s.disabled;
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (locked || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const base = typeof p.value === "number" ? p.value : 0;
    commit(base + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
  };
  const scrub = useRef<{ x: number; v: number } | null>(null);
  const labelProps = locked
    ? {}
    : {
        className: "cursor-ew-resize select-none",
        title: "Drag to adjust",
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
          scrub.current = { x: e.clientX, v: typeof p.value === "number" ? p.value : 0 };
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        },
        onPointerMove: (e: PointerEvent<HTMLElement>) => {
          if (!scrub.current) return;
          const dx = Math.round((e.clientX - scrub.current.x) / 2);
          if (dx) commit(scrub.current.v + dx * step * (e.shiftKey ? 10 : 1));
        },
        onPointerUp: () => (scrub.current = null),
      };
  const unit = s.rules.unit;
  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} labelProps={labelProps}>
      <div className="relative">
        <input
          id={s.id}
          type="text"
          inputMode="decimal"
          role="spinbutton"
          aria-valuenow={typeof p.value === "number" ? p.value : undefined}
          aria-valuemin={p.field.min}
          aria-valuemax={p.field.max}
          className={cx(controlClass, editableClass, "h-(--pagekit-ui-control-h) px-2 font-ui-mono tabular-nums", unit && "pr-10")}
          value={draft}
          placeholder={p.field.placeholder ?? s.rules.placeholder}
          readOnly={s.readOnly}
          disabled={s.disabled}
          aria-invalid={s.error ? true : undefined}
          aria-describedby={s.error || s.rules.description ? `${s.id}-msg` : undefined}
          onKeyDown={onKey}
          onBlur={() => {
            s.onBlur();
            setDraft(p.value === undefined || p.value === null ? "" : String(p.value));
          }}
          onChange={(e) => {
            const t = e.currentTarget.value;
            setDraft(t);
            if (t.trim() === "") return commit(undefined);
            const n = Number(t);
            if (Number.isFinite(n)) p.onChange(n);
          }}
        />
        {unit ? <span aria-hidden className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 font-ui-mono text-ui-helper text-ui-tertiary uppercase">{unit}</span> : null}
      </div>
    </FieldShell>
  );
}
