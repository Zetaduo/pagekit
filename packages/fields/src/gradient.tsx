"use client";
import { defineField, gradientCss, type FieldRenderProps, type GradientValue } from "@pagekitjs/core";
import { useState } from "react";
import { z } from "zod";
import { ColorInput, colorValue } from "./color";
import { cx, helperClass, iconButtonClass, monoInputClass, Segmented } from "./ui";
import { SelectField } from "./builtin";

export { gradientCss, type GradientValue };
export interface GradientOptions { /** Max colour stops (default 5). */ maxStops?: number }

const DEFAULT: GradientValue = { kind: "linear", angle: 135, stops: [{ color: "token:primary", at: 0 }, { color: "token:accent", at: 100 }] };
const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function GradientInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<GradientValue | null, GradientOptions>) {
  const g = value ?? null;
  const [sel, setSel] = useState(0);
  const label = field.label ?? name;
  const max = field.maxStops ?? 5;
  if (!g) {
    return (
      <div data-pk-field="gradient">
        <button type="button" disabled={readOnly} onClick={() => onChange(DEFAULT)}
          className="flex h-8 w-full items-center justify-center rounded-ui-sm border border-dashed border-ui-border-input text-ui-body font-medium text-ui-secondary hover:border-ui-tertiary hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
          Add gradient
        </button>
      </div>
    );
  }
  const stops = g.stops;
  const set = (patch: Partial<GradientValue>) => onChange({ ...g, ...patch });
  const setStop = (i: number, patch: Partial<GradientValue["stops"][number]>) => set({ stops: stops.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const cur = stops[Math.min(sel, stops.length - 1)]!;
  const curIdx = Math.min(sel, stops.length - 1);
  return (
    <div className="flex flex-col gap-2" data-pk-field="gradient" role="group" aria-label={label}>
      <div className="relative h-8 rounded-ui-sm border border-ui-divider" style={{ background: gradientCss({ ...g, kind: "linear", angle: 90 }) }} data-pk-gradient-bar="">
        {stops.map((s, i) => (
          <button key={i} type="button" aria-label={`Stop ${i + 1} at ${s.at}%`} aria-pressed={i === curIdx} onClick={() => setSel(i)}
            className="absolute top-full size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border-2 border-ui-panel bg-ui-text shadow-ui-popover aria-pressed:bg-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent"
            style={{ left: `${s.at}%` }} />
        ))}
      </div>
      <div className="mt-1 flex items-center gap-2">
        <Segmented size="sm" label={`${label}: type`} value={g.kind} disabled={readOnly} onChange={(kind) => set({ kind })} options={[{ value: "linear", label: "Linear" }, { value: "radial", label: "Radial" }]} />
        {g.kind === "linear" ? (
          <div role="group" aria-label={`${label}: angle`}>
            <SelectField
              field={{ type: "select", options: ANGLES.map((a) => ({ value: a, label: `${a}°` })) }}
              name={`${name}.angle`}
              value={g.angle}
              readOnly={readOnly}
              onChange={(angle) => set({ angle: Number(angle) })}
            />
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 rounded-ui-sm border border-ui-divider p-2">
        <div className="flex items-center justify-between">
          <span className={helperClass}>Stop {curIdx + 1} of {stops.length}</span>
          <div className="flex items-center">
            <button type="button" className={cx(iconButtonClass, "size-6")} aria-label="Add stop" disabled={readOnly || stops.length >= max}
              onClick={() => { const at = Math.round((cur.at + (stops[curIdx + 1]?.at ?? 100)) / 2); set({ stops: [...stops.slice(0, curIdx + 1), { color: cur.color, at }, ...stops.slice(curIdx + 1)] }); setSel(curIdx + 1); }}>+</button>
            <button type="button" className={cx(iconButtonClass, "size-6")} aria-label="Remove stop" disabled={readOnly || stops.length <= 2}
              onClick={() => { set({ stops: stops.filter((_, j) => j !== curIdx) }); setSel(Math.max(0, curIdx - 1)); }}>−</button>
          </div>
        </div>
        <ColorInput field={{ type: "color", label: `Stop ${curIdx + 1} colour` }} name={`${name}.stops.${curIdx}.color`} value={cur.color} readOnly={readOnly} ctx={ctx} onChange={(color) => setStop(curIdx, { color })} />
        <label className="flex items-center gap-2">
          <span className={cx(helperClass, "w-14")}>Position</span>
          <input type="range" min={0} max={100} value={cur.at} disabled={readOnly} aria-label={`Stop ${curIdx + 1} position`} onChange={(e) => setStop(curIdx, { at: Number(e.currentTarget.value) })} className="flex-1 accent-(--pagekit-ui-accent)" />
          <span className="w-9 text-right font-ui-mono text-ui-helper text-ui-secondary">{cur.at}%</span>
        </label>
      </div>
      {!readOnly ? <button type="button" onClick={() => onChange(null)} className="self-start text-ui-helper font-medium text-ui-secondary hover:text-ui-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">Remove gradient</button> : null}
    </div>
  );
}

export const gradientValue = z.object({
  kind: z.enum(["linear", "radial"]),
  angle: z.number().min(0).max(360),
  stops: z.array(z.object({ color: colorValue, at: z.number().min(0).max(100) })).min(2).max(8),
}).nullable();
export const gradientField = defineField<GradientValue | null, GradientOptions>({
  type: "gradient",
  label: "Gradient",
  defaultValue: null,
  options: z.object({ maxStops: z.number().int().min(2).max(8).optional() }),
  value: gradientValue,
  render: GradientInput,
});
