"use client";
import { defineField, SPACE_KEYS, spacingStyle, type FieldRenderProps, type SpaceSide, type SpacingSides, type SpacingValue } from "@pagekitjs/core";
import { useRef, useState } from "react";
import { Link2, Unlink2 } from "lucide-react";
import { z } from "zod";
import { cx } from "./ui";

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
type Side = (typeof SIDES)[number];
type Ring = "margin" | "padding";
/** Display value: token steps are 4px units, shown as px numbers like the reference ("24", "Auto"). */
const show = (k: SpaceSide) => (k === "auto" ? "Auto" : String(Number(k) * 4));

/** One side value: a transparent native select (keyboard + screen readers), centred mono text. */
function SideValue({ ring, side, value, steps, onChange, disabled }: { ring: Ring; side: Side; value: SpaceSide; steps: readonly SpaceSide[]; onChange: (v: SpaceSide) => void; disabled?: boolean | undefined }) {
  return (
    <select aria-label={`${ring} ${side}`} title={value === "auto" ? "auto" : `${show(value)}px`} disabled={disabled} value={value} data-pk-side={`${ring}-${side}`}
      onChange={(e) => onChange(e.currentTarget.value as SpaceSide)}
      className={cx(
        "h-6 min-w-9 cursor-pointer appearance-none rounded-ui-xs border border-transparent bg-transparent px-1 text-center font-ui-mono text-ui-label tabular-nums hover:border-ui-border-input hover:bg-ui-sunken focus-visible:border-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/30 disabled:cursor-not-allowed disabled:hover:border-transparent disabled:hover:bg-transparent",
        value === "auto" ? "font-ui-sans text-ui-secondary" : value === "0" ? "text-ui-tertiary" : "text-ui-text",
      )}>
      {steps.map((k) => <option key={k} value={k}>{show(k)}</option>)}
    </select>
  );
}

/** Edge handle dot: drag outward (away from the centre) to step the side up, inward to step down. */
function Handle({ ring, side, value, steps, onChange, disabled }: { ring: Ring; side: Side; value: SpaceSide; steps: readonly SpaceSide[]; onChange: (v: SpaceSide) => void; disabled?: boolean | undefined }) {
  const drag = useRef<{ x: number; y: number; i: number } | null>(null);
  const pos = { top: "top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize", bottom: "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 cursor-ns-resize", left: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize", right: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize" }[side];
  return (
    <span
      aria-hidden
      data-pk-handle={`${ring}-${side}`}
      className={cx("absolute z-10 size-[7px] rounded-[2px] border bg-ui-panel", ring === "padding" ? "border-ui-accent" : "border-ui-border-input", disabled ? "hidden" : pos)}
      onPointerDown={(e) => {
        e.preventDefault();
        drag.current = { x: e.clientX, y: e.clientY, i: Math.max(0, steps.indexOf(value)) };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const delta = side === "top" ? d.y - e.clientY : side === "bottom" ? e.clientY - d.y : side === "left" ? d.x - e.clientX : e.clientX - d.x;
        const i = Math.max(0, Math.min(steps.length - 1, d.i + Math.trunc(delta / 8)));
        if (steps[i] !== value) onChange(steps[i]!);
      }}
      onPointerUp={() => { drag.current = null; }}
    />
  );
}

const linkedOf = (s?: SpacingSides) => !!s && SIDES.every((k) => s[k] === s.top);

/**
 * Box-model spacing editor (fields v2, DESIGN.md §6): an outer dashed margin box around an inner solid padding
 * box, a value on every side (px; margins offer Auto), edge handles that scrub a side by dragging, and a centre
 * link toggle that makes every side of a ring follow the one you edit. The stored value is unchanged (token steps).
 */
export function SpacingInput({ field, name, value, onChange, readOnly }: FieldRenderProps<SpacingValue | null, SpacingOptions>) {
  const rings = field.rings ?? ["margin", "padding"];
  const v = value ?? {};
  // Linking is UI state seeded from the value: start linked when every present ring has equal sides.
  const [manual, setManual] = useState<boolean | null>(null);
  const present = rings.filter((r) => v[r]);
  const linked = manual ?? (present.length > 0 && present.every((r) => linkedOf(v[r])));
  const base = (field.steps?.length ? SPACE_KEYS.filter((k) => field.steps!.includes(k)) : SPACE_KEYS) as readonly SpaceSide[];
  const steps = (ring: Ring): readonly SpaceSide[] => (ring === "margin" && field.auto !== false ? [...base, "auto"] : base);
  const setSide = (ring: Ring, side: Side, k: SpaceSide) => {
    const cur = v[ring] ?? ZERO;
    const next = linked ? { top: k, right: k, bottom: k, left: k } : { ...cur, [side]: k };
    onChange({ ...v, [ring]: next });
  };
  const toggle = () => {
    const on = !linked;
    setManual(on);
    if (!on) return;
    const next = { ...v };
    for (const r of rings) { const s = v[r]; if (s && !linkedOf(s)) next[r] = { top: s.top, right: s.top, bottom: s.top, left: s.top }; }
    onChange(next);
  };
  const label = field.label ?? name;
  const sideProps = (ring: Ring, side: Side) => ({ ring, side, value: (v[ring] ?? ZERO)[side], steps: steps(ring), disabled: readOnly, onChange: (k: SpaceSide) => setSide(ring, side, k) });
  const link = (
    <button type="button" aria-pressed={linked} aria-label={`Link ${rings.join(" and ")} sides`} title={linked ? "Sides linked" : "Link sides"} disabled={readOnly} onClick={toggle} data-pk-spacing-link=""
      className={cx("grid size-7 place-items-center rounded-ui-sm transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent focus-visible:ring-offset-1 focus-visible:ring-offset-ui-panel disabled:cursor-not-allowed disabled:opacity-50",
        linked ? "bg-ui-accent-strong text-ui-on-accent" : "border border-ui-border-input text-ui-secondary hover:text-ui-text")}>
      {linked ? <Link2 size={14} strokeWidth={2} aria-hidden /> : <Unlink2 size={14} strokeWidth={2} aria-hidden />}
    </button>
  );
  const box = (ring: Ring, inner: React.ReactNode, nested = false) => (
    <div data-pk-spacing-ring={ring}
      className={cx("relative grid items-center justify-items-center",
        ring === "margin" ? "grid-cols-[3.25rem_1fr_3.25rem] grid-rows-[2rem_1fr_2rem] rounded-ui-md border border-dashed border-ui-border-input" : "w-full grid-cols-[2.75rem_1fr_2.75rem] grid-rows-[1.875rem_1fr_1.875rem] rounded-ui-sm border border-ui-accent bg-ui-accent-soft/40")}>
      <span aria-hidden className="pointer-events-none absolute top-1.5 left-2 text-[9px] leading-3 font-medium tracking-wider text-ui-tertiary uppercase">{ring}</span>
      {SIDES.map((sd) => <Handle key={sd} {...sideProps(ring, sd)} />)}
      <div className="col-start-2 row-start-1"><SideValue {...sideProps(ring, "top")} /></div>
      <div className="col-start-1 row-start-2"><SideValue {...sideProps(ring, "left")} /></div>
      <div className={cx("col-start-2 row-start-2 grid w-full", nested ? "justify-items-stretch" : "place-items-center")}>{inner}</div>
      <div className="col-start-3 row-start-2"><SideValue {...sideProps(ring, "right")} /></div>
      <div className="col-start-2 row-start-3"><SideValue {...sideProps(ring, "bottom")} /></div>
    </div>
  );
  return (
    <div data-pk-field="spacing" data-pk-spacing="v2" role="group" aria-label={label}>
      {rings.includes("margin") ? (rings.includes("padding") ? box("margin", box("padding", link), true) : box("margin", link)) : box("padding", link)}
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
