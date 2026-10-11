"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FieldShell, humanize, rowLayout } from "../shell";
import { cx } from "../ui";
import { useFieldState, type BuiltinFieldProps } from "./common";
import { controlClass, editableClass } from "./text";

type NumberFieldDef = { type: "number"; label?: string; min?: number; max?: number; step?: number; placeholder?: string };

const clamp = (n: number, min?: number, max?: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
const round = (n: number, step: number) => {
  const d = (String(step).split(".")[1] ?? "").length;
  return Number(n.toFixed(d));
};

/** Pointer handlers that scrub a number by dragging horizontally (2px per step, Shift ×10). */
export function useScrub(value: number | undefined | null, step: number, commit: (n: number) => void, locked: boolean) {
  const scrub = useRef<{ x: number; v: number } | null>(null);
  if (locked) return {};
  return {
    title: "Drag to adjust",
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      scrub.current = { x: e.clientX, v: typeof value === "number" ? value : 0 };
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!scrub.current) return;
      const dx = Math.round((e.clientX - scrub.current.x) / 2);
      if (dx) commit(scrub.current.v + dx * step * (e.shiftKey ? 10 : 1));
    },
    onPointerUp: () => { scrub.current = null; },
  };
}

/**
 * Number (fields v2): an inline row with a mono value and optional unit suffix (`metadata.pagekit.unit`);
 * ↑/↓ = ±step (Shift ×10); drag-to-scrub on the label. `width: "half"` renders a paired cell (W / H) with the
 * label inside the input (still scrubbable); `control: "slider"` with min/max adds a slider before the value.
 * Typing keeps a local draft so "1." or "-" aren't clobbered.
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
  const scrub = useScrub(p.value, step, commit, locked);
  const layout = rowLayout(s.rules, "inline");
  const text = p.field.label ?? humanize(p.name);
  const unit = s.rules.unit;
  const slider = s.rules.control === "slider" && p.field.min !== undefined && p.field.max !== undefined;
  const labelProps = locked ? {} : { ...scrub, className: "cursor-ew-resize select-none" };
  const input = (
    <div className="relative min-w-0 flex-1">
      {layout === "bare" ? (
        <span aria-hidden {...scrub} className={cx("absolute top-1/2 left-2 -translate-y-1/2 text-ui-label text-ui-tertiary select-none", !locked && "cursor-ew-resize")}>{text}</span>
      ) : null}
      <input
        id={s.id}
        type="text"
        inputMode="decimal"
        role="spinbutton"
        aria-label={layout === "bare" ? text : undefined}
        aria-valuenow={typeof p.value === "number" ? p.value : undefined}
        aria-valuemin={p.field.min}
        aria-valuemax={p.field.max}
        className={cx(controlClass, editableClass, "h-(--pagekit-ui-control-h) px-2 font-ui-mono tabular-nums", unit && "pr-9", layout === "bare" && "pl-[calc(var(--pk-prefix,2ch)+16px)]", slider && "w-16 flex-none text-right")}
        style={layout === "bare" ? ({ "--pk-prefix": `${Math.min(8, text.length) * 0.62}em` } as React.CSSProperties) : undefined}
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
  );
  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} labelProps={labelProps} layout={layout} width={s.rules.width}>
      {slider ? (
        <div className="flex items-center gap-2">
          <Slider value={typeof p.value === "number" ? p.value : p.field.min!} min={p.field.min!} max={p.field.max!} step={step} label={text} disabled={locked} onChange={(n) => commit(n)} />
          {input}
        </div>
      ) : input}
    </FieldShell>
  );
}

/**
 * DESIGN.md §6 slider (fields v2): 4px sunken track with an accent fill and a 14px thumb. A native range input
 * underneath keeps keyboard and assistive-tech support.
 */
export function Slider({ value, min, max, step = 1, onChange, label, disabled }: { value: number; min: number; max: number; step?: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  const pct = max > min ? ((clamp(value, min, max) - min) / (max - min)) * 100 : 0;
  return (
    <div className="relative flex h-(--pagekit-ui-control-h) min-w-0 flex-1 items-center" data-pk-slider="">
      <div aria-hidden className="absolute inset-x-0 h-(--pagekit-ui-slider-track) rounded-ui-full bg-ui-sunken">
        <div className="h-full rounded-ui-full bg-ui-accent" style={{ width: `${pct}%` }} />
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        className="peer absolute inset-0 m-0 w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <div aria-hidden className="pointer-events-none absolute size-(--pagekit-ui-slider-thumb) -translate-x-1/2 rounded-ui-full border-2 border-ui-accent bg-ui-panel shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ui-accent/40 peer-disabled:opacity-50" style={{ left: `${pct}%` }} />
    </div>
  );
}
