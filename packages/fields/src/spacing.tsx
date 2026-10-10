"use client";
import { defineField, SPACE_KEYS, spacingStyle, type FieldRenderProps, type SpaceSide, type SpacingSides, type SpacingValue } from "@pagekitjs/core";
import { useState } from "react";
import { z } from "zod";
import { cx, PillToggle } from "./ui";

export { SPACE_KEYS, spacingStyle, type SpacingSides, type SpacingValue };
export type { SpaceKey, SpaceSide } from "@pagekitjs/core";
export interface SpacingOptions {
  rings?: ("margin" | "padding")[];
  /** Restrict the token steps offered. */
  steps?: string[];
  /** Offer `auto` for margins (centering). Default true. */
  auto?: boolean;
}

const ZERO: SpacingSides = { top: "0", right: "0", bottom: "0", left: "0" };
const SIDES = ["top", "right", "bottom", "left"] as const;
type Ring = "margin" | "padding";
const px = (k: SpaceSide) => (k === "auto" ? "auto" : `${Number(k) * 4}px`);

function SideSelect({ ring, side, value, steps, onChange, disabled }: { ring: Ring; side: string; value: SpaceSide; steps: readonly SpaceSide[]; onChange: (v: SpaceSide) => void; disabled?: boolean }) {
  return (
    <select aria-label={`${ring} ${side}`} title={px(value)} disabled={disabled} value={value} onChange={(e) => onChange(e.currentTarget.value as SpaceSide)}
      className="h-6 w-12 appearance-none rounded-ui-xs border border-transparent bg-transparent text-center font-ui-mono text-ui-helper text-ui-text hover:border-ui-border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:text-ui-tertiary">
      {steps.map((k) => <option key={k} value={k}>{k === "auto" ? "auto" : k}</option>)}
    </select>
  );
}

const linkedOf = (s?: SpacingSides) => !!s && SIDES.every((k) => s[k] === s.top);

/** DESIGN.md §6 spacing box: margin ring around a padding ring, one token select per side, link toggle per ring. */
export function SpacingInput({ field, name, value, onChange, readOnly }: FieldRenderProps<SpacingValue | null, SpacingOptions>) {
  const rings = field.rings ?? ["margin", "padding"];
  const v = value ?? {};
  // Linking is UI state seeded from the value: equal sides start linked.
  const [manual, setManual] = useState<Partial<Record<Ring, boolean>>>({});
  const linked: Record<Ring, boolean> = { margin: manual.margin ?? linkedOf(v.margin), padding: manual.padding ?? linkedOf(v.padding) };
  const base = (field.steps?.length ? SPACE_KEYS.filter((k) => field.steps!.includes(k)) : SPACE_KEYS) as readonly SpaceSide[];
  const steps = (ring: Ring): readonly SpaceSide[] => (ring === "margin" && field.auto !== false ? [...base, "auto"] : base);
  const setSide = (ring: Ring, side: (typeof SIDES)[number], k: SpaceSide) => {
    const cur = v[ring] ?? ZERO;
    const next = linked[ring] ? { top: k, right: k, bottom: k, left: k } : { ...cur, [side]: k };
    onChange({ ...v, [ring]: next });
  };
  const toggle = (ring: Ring, on: boolean) => {
    setManual((l) => ({ ...l, [ring]: on }));
    const s = v[ring];
    if (on && s && !linkedOf(s)) onChange({ ...v, [ring]: { top: s.top, right: s.top, bottom: s.top, left: s.top } });
  };
  const box = (ring: Ring, children?: React.ReactNode) => {
    const s = v[ring] ?? ZERO;
    return (
      <div data-pk-spacing-ring={ring} className={cx("relative grid grid-cols-[3rem_1fr_3rem] grid-rows-[1.75rem_1fr_1.75rem] items-center justify-items-center rounded-ui-sm border",
        ring === "margin" ? "border-dashed border-ui-border-input bg-ui-subtle" : "border-ui-divider bg-ui-panel")}>
        <span className="absolute top-1 left-1.5 text-[10px] font-medium tracking-wide text-ui-secondary uppercase">{ring}</span>
        <span className="absolute top-1 right-1"><PillToggle label={`Link ${ring}`} checked={linked[ring]} disabled={readOnly} onChange={(on) => toggle(ring, on)} /></span>
        <div className="col-start-2 row-start-1"><SideSelect ring={ring} side="top" value={s.top} steps={steps(ring)} disabled={readOnly} onChange={(k) => setSide(ring, "top", k)} /></div>
        <div className="col-start-1 row-start-2"><SideSelect ring={ring} side="left" value={s.left} steps={steps(ring)} disabled={readOnly} onChange={(k) => setSide(ring, "left", k)} /></div>
        <div className="col-start-2 row-start-2 w-full p-1">{children}</div>
        <div className="col-start-3 row-start-2"><SideSelect ring={ring} side="right" value={s.right} steps={steps(ring)} disabled={readOnly} onChange={(k) => setSide(ring, "right", k)} /></div>
        <div className="col-start-2 row-start-3"><SideSelect ring={ring} side="bottom" value={s.bottom} steps={steps(ring)} disabled={readOnly} onChange={(k) => setSide(ring, "bottom", k)} /></div>
      </div>
    );
  };
  const center = <div className="h-6 rounded-ui-xs bg-ui-accent-soft" aria-hidden />;
  return (
    <div data-pk-field="spacing" role="group" aria-label={field.label ?? name}>
      {rings.includes("margin") ? box("margin", rings.includes("padding") ? box("padding", center) : center) : box("padding", center)}
    </div>
  );
}

const side = z.enum([...SPACE_KEYS, "auto"]);
const sides = z.object({ top: side, right: side, bottom: side, left: side });
export const spacingValue = z.object({ margin: sides.optional(), padding: sides.optional() }).nullable();
export const spacingField = defineField<SpacingValue | null, SpacingOptions>({
  type: "spacing",
  label: "Spacing",
  defaultValue: null,
  options: z.object({ rings: z.array(z.enum(["margin", "padding"])).min(1).optional(), steps: z.array(z.string()).optional(), auto: z.boolean().optional() }),
  value: spacingValue,
  render: SpacingInput,
});
