"use client";
import { defineField, SHADOW_TOKENS, shadowCss, type FieldRenderProps, type ShadowLayer, type ShadowValue } from "@pagekitjs/core";
import { z } from "zod";
import { ColorInput, colorValue } from "./color";
import { cx, helperClass, monoInputClass, PillToggle, Segmented } from "./ui";

export { shadowCss, type ShadowValue };
export interface ShadowOptions { /** Allow custom layers besides the tokens (default true). */ custom?: boolean }

const LAYER: ShadowLayer = { x: 0, y: 4, blur: 12, spread: 0, color: "#0000001f" };
const NUMS = [["x", "X"], ["y", "Y"], ["blur", "Blur"], ["spread", "Spread"]] as const;

export function ShadowInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<ShadowValue | null, ShadowOptions>) {
  const label = field.label ?? name;
  const custom = value && typeof value === "object" ? value : null;
  const mode: string = custom ? "custom" : typeof value === "string" ? value : "none";
  const layer = custom?.layers[0] ?? LAYER;
  const setLayer = (patch: Partial<ShadowLayer>) => onChange({ layers: [{ ...layer, ...patch }] });
  const opts = [...SHADOW_TOKENS.map((t) => ({ value: t as string, label: t === "none" ? "None" : t.toUpperCase() })), ...(field.custom === false ? [] : [{ value: "custom", label: "Custom" }])];
  return (
    <div className="flex flex-col gap-2" data-pk-field="shadow" role="group" aria-label={label}>
      <div className="flex h-16 items-center justify-center rounded-ui-sm bg-ui-subtle" aria-hidden>
        <div className="h-8 w-16 rounded-ui-sm bg-ui-panel" data-pk-shadow-preview="" style={{ boxShadow: shadowCss(value ?? "none") }} />
      </div>
      <Segmented size="sm" label={`${label}: preset`} value={mode} disabled={readOnly} options={opts}
        onChange={(m) => onChange(m === "custom" ? { layers: [layer] } : (m as ShadowValue))} />
      {custom ? (
        <div className="flex flex-col gap-2 rounded-ui-sm border border-ui-divider p-2">
          <div className="grid grid-cols-4 gap-1.5">
            {NUMS.map(([k, l]) => (
              <label key={k} className="flex flex-col gap-1">
                <span className={helperClass}>{l}</span>
                <input inputMode="numeric" aria-label={`${label}: ${l}`} className={cx(monoInputClass, "h-7 px-1.5 text-center")} readOnly={readOnly} value={layer[k]}
                  onChange={(e) => { const n = Number(e.currentTarget.value); if (Number.isFinite(n)) setLayer({ [k]: Math.max(k === "blur" ? 0 : -200, Math.min(200, Math.round(n))) }); }} />
              </label>
            ))}
          </div>
          <ColorInput field={{ type: "color", label: `${label} colour`, alpha: true }} name={`${name}.color`} value={layer.color} readOnly={readOnly} ctx={ctx} onChange={(color) => setLayer({ color })} />
          <span className="flex items-center gap-2 text-ui-helper text-ui-secondary"><PillToggle label={`${label}: inset`} checked={!!layer.inset} disabled={readOnly} onChange={(inset) => setLayer({ inset })} />Inset</span>
        </div>
      ) : null}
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
