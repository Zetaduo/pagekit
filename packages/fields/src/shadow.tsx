"use client";
import { defineField, SHADOW_TOKENS, shadowCss, type FieldRenderProps, type ShadowLayer, type ShadowValue } from "@pagekitjs/core";
import { z } from "zod";
import { ColorInput, colorValue } from "./color";
import { ChevronRight, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { cx, iconButtonClass, monoInputClass, PillToggle, Segmented } from "./ui";

export { shadowCss, type ShadowValue };
export interface ShadowOptions { /** Allow custom layers besides the tokens (default true). */ custom?: boolean }

const LAYER: ShadowLayer = { x: 0, y: 4, blur: 12, spread: 0, color: "#0000001f" };
const NUMS = [["x", "X"], ["y", "Y"], ["blur", "Blur"], ["spread", "Spread"]] as const;
const MAX_LAYERS = 4;

/** A paired number cell with its label inside the well (X 0 · Y 8), used by the effect rows. */
function NumCell({ label, aria, value, onChange, readOnly, min }: { label: string; aria: string; value: number; onChange: (n: number) => void; readOnly?: boolean | undefined; min: number }) {
  return (
    <label className="relative block min-w-0">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-ui-label text-ui-tertiary">{label}</span>
      <input inputMode="numeric" aria-label={aria} className={cx(monoInputClass, "pr-2 pl-12 text-right")} readOnly={readOnly} value={value}
        onKeyDown={(e) => { if (readOnly || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return; e.preventDefault(); onChange(Math.max(min, Math.min(200, value + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1)))); }}
        onChange={(e) => { const n = Number(e.currentTarget.value); if (Number.isFinite(n)) onChange(Math.max(min, Math.min(200, Math.round(n)))); }} />
    </label>
  );
}

/**
 * Shadow (fields v2 effect rows): a preset segmented control (None/SM/MD/LG) and a "Box shadows" list with a "+"
 * that adds a custom layer (up to 4). Each layer is a compact row (swatch, x y blur spread summary, expand,
 * remove); expanded, it shows paired X/Y and Blur/Spread cells, the colour row and an inset switch.
 */
export function ShadowInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<ShadowValue | null, ShadowOptions>) {
  const label = field.label ?? name;
  const custom = value && typeof value === "object" ? value : null;
  const mode: string = custom ? "custom" : typeof value === "string" ? value : "none";
  const layers = custom?.layers ?? [];
  const [open, setOpen] = useState<number | null>(layers.length === 1 ? 0 : null);
  const setLayer = (i: number, patch: Partial<ShadowLayer>) => onChange({ layers: layers.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const add = () => { const next = [...layers, { ...(layers.at(-1) ?? LAYER) }]; onChange({ layers: next }); setOpen(next.length - 1); };
  const remove = (i: number) => { const next = layers.filter((_, j) => j !== i); onChange(next.length ? { layers: next } : "none"); setOpen(null); };
  const opts = SHADOW_TOKENS.map((t) => ({ value: t as string, label: t === "none" ? "None" : t.toUpperCase() }));
  return (
    <div className="flex flex-col gap-2" data-pk-field="shadow" data-pk-effects="" role="group" aria-label={label}>
      <div className="flex items-center gap-2">
        <div className="grid h-(--pagekit-ui-control-h) w-10 shrink-0 place-items-center rounded-ui-sm bg-ui-sunken" aria-hidden>
          <div className="h-3.5 w-5 rounded-ui-xs bg-ui-panel" data-pk-shadow-preview="" style={{ boxShadow: shadowCss(value ?? "none") }} />
        </div>
        <div className="min-w-0 flex-1">
          <Segmented size="md" label={`${label}: preset`} value={custom ? undefined : mode} disabled={readOnly} options={opts} onChange={(m) => onChange(m as ShadowValue)} />
        </div>
      </div>
      {field.custom === false ? null : (
        <div className="flex flex-col" data-pk-effect-list="">
          <div className="flex h-7 items-center justify-between">
            <span className="text-ui-label text-ui-secondary">Box shadows</span>
            <button type="button" className={cx(iconButtonClass, "size-6")} aria-label={`${label}: add shadow layer`} title="Add layer" disabled={readOnly || layers.length >= MAX_LAYERS} onClick={add}>
              <Plus size={14} strokeWidth={2} aria-hidden />
            </button>
          </div>
          {layers.map((layer, i) => (
            <div key={i} className="flex flex-col gap-2 border-t border-ui-divider py-1.5" data-pk-effect-row={i}>
              <div className="flex items-center gap-2">
                <button type="button" aria-expanded={open === i} aria-label={`${label}: layer ${i + 1}`} onClick={() => setOpen(open === i ? null : i)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-ui-xs py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
                  <ChevronRight size={12} strokeWidth={2} aria-hidden className={cx("shrink-0 text-ui-tertiary transition-transform duration-120", open === i && "rotate-90")} />
                  <span aria-hidden className="size-3.5 shrink-0 rounded-[3px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)]" style={{ background: layer.color }} />
                  <span className="truncate font-ui-mono text-ui-label text-ui-text tabular-nums">{layer.x} {layer.y} {layer.blur} {layer.spread}{layer.inset ? " inset" : ""}</span>
                </button>
                <button type="button" className={cx(iconButtonClass, "size-6")} aria-label={`${label}: remove layer ${i + 1}`} title="Remove" disabled={readOnly} onClick={() => remove(i)}>
                  <Minus size={14} strokeWidth={2} aria-hidden />
                </button>
              </div>
              {open === i ? (
                <div className="flex flex-col gap-2 pl-5">
                  <div className="grid grid-cols-2 gap-2">
                    {NUMS.map(([k, l]) => <NumCell key={k} label={l} aria={`${label}: ${l}`} value={layer[k]} readOnly={readOnly} min={k === "blur" ? 0 : -200} onChange={(n) => setLayer(i, { [k]: n })} />)}
                  </div>
                  <ColorInput field={{ type: "color", label: `${label} colour`, alpha: true }} name={`${name}.color`} value={layer.color} readOnly={readOnly} ctx={ctx} onChange={(color) => setLayer(i, { color })} />
                  <span className="flex items-center gap-2 text-ui-label text-ui-secondary"><PillToggle label={`${label}: inset`} checked={!!layer.inset} disabled={readOnly} onChange={(inset) => setLayer(i, { inset })} />Inset</span>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const layer = z.object({ x: z.number(), y: z.number(), blur: z.number().min(0), spread: z.number(), color: colorValue, inset: z.boolean().optional() });
export const shadowValue = z.union([z.enum(SHADOW_TOKENS), z.object({ layers: z.array(layer).max(4) })]).nullable();
export const shadowField = defineField<ShadowValue | null, ShadowOptions>({
  type: "shadow",
  label: "Shadow",
  defaultValue: null,
  options: z.object({ custom: z.boolean().optional() }),
  value: shadowValue,
  render: ShadowInput,
});
