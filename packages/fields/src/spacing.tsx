"use client";
import { defineField, type FieldRenderProps } from "@pagekit/core";
import { z } from "zod";
import { cx, PillToggle } from "./ui";

/** Site spacing tokens (`--pagekit-space-<key>`), see tooling/tokens/tokens.css. */
export const SPACE_KEYS = ["0", "1", "2", "3", "4", "6", "8", "12", "16", "24"] as const;
export type SpaceKey = (typeof SPACE_KEYS)[number];
export interface SpacingSides { top: SpaceKey; right: SpaceKey; bottom: SpaceKey; left: SpaceKey }
export interface SpacingValue { margin?: SpacingSides; padding?: SpacingSides }
export interface SpacingOptions { rings?: ("margin" | "padding")[] }

const ZERO: SpacingSides = { top: "0", right: "0", bottom: "0", left: "0" };
const SIDES = ["top", "right", "bottom", "left"] as const;

/** `{ padding: { top: "4", … } }` → CSS custom-property style for blocks (`var(--pagekit-space-4)`). */
export function spacingStyle(v: SpacingValue | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const ring of ["margin", "padding"] as const) {
    const s = v?.[ring];
    if (!s) continue;
    for (const side of SIDES) out[`${ring}-${side}`.replace(/-(\w)/, (_m, c: string) => c.toUpperCase())] = `var(--pagekit-space-${s[side]})`;
  }
  return out;
}

function SideSelect({ ring, side, value, onChange, disabled }: { ring: string; side: string; value: SpaceKey; onChange: (v: SpaceKey) => void; disabled?: boolean }) {
  return (
    <select aria-label={`${ring} ${side}`} disabled={disabled} value={value} onChange={(e) => onChange(e.currentTarget.value as SpaceKey)}
      className="h-6 w-11 appearance-none rounded-ui-xs border border-transparent bg-transparent text-center font-ui-mono text-ui-helper text-ui-text hover:border-ui-border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
      {SPACE_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
    </select>
  );
}

/** DESIGN.md §6 spacing box: margin ring around a padding ring, one input per side, link toggle per ring. */
export function SpacingInput({ field, name, value, onChange, readOnly }: FieldRenderProps<SpacingValue | null, SpacingOptions>) {
  const rings = field.rings ?? ["margin", "padding"];
  const v = value ?? {};
  const setSide = (ring: "margin" | "padding", side: (typeof SIDES)[number], k: SpaceKey, linked: boolean) => {
    const cur = v[ring] ?? ZERO;
    const next = linked ? { top: k, right: k, bottom: k, left: k } : { ...cur, [side]: k };
    onChange({ ...v, [ring]: next });
  };
  const isLinked = (s?: SpacingSides) => !!s && SIDES.every((k) => s[k] === s.top);
  const Ring = ({ ring, children }: { ring: "margin" | "padding"; children?: React.ReactNode }) => {
    const s = v[ring] ?? ZERO;
    const linked = isLinked(v[ring]) && v[ring] !== undefined;
    return (
      <div className={cx("relative grid grid-cols-[2.75rem_1fr_2.75rem] grid-rows-[1.75rem_1fr_1.75rem] items-center justify-items-center rounded-ui-sm border",
        ring === "margin" ? "border-dashed border-ui-border-input bg-ui-subtle" : "border-ui-divider bg-ui-panel")}>
        <span className="absolute top-1 left-1.5 text-[10px] font-medium tracking-wide text-ui-tertiary uppercase">{ring}</span>
        <span className="absolute top-0.5 right-1"><PillToggle label={`Link ${ring}`} checked={linked} disabled={readOnly} onChange={(on) => on && setSide(ring, "top", s.top, true)} /></span>
        <div className="col-start-2 row-start-1"><SideSelect ring={ring} side="top" value={s.top} disabled={readOnly} onChange={(k) => setSide(ring, "top", k, linked)} /></div>
        <div className="col-start-1 row-start-2"><SideSelect ring={ring} side="left" value={s.left} disabled={readOnly} onChange={(k) => setSide(ring, "left", k, linked)} /></div>
        <div className="col-start-2 row-start-2 w-full p-1">{children}</div>
        <div className="col-start-3 row-start-2"><SideSelect ring={ring} side="right" value={s.right} disabled={readOnly} onChange={(k) => setSide(ring, "right", k, linked)} /></div>
        <div className="col-start-2 row-start-3"><SideSelect ring={ring} side="bottom" value={s.bottom} disabled={readOnly} onChange={(k) => setSide(ring, "bottom", k, linked)} /></div>
      </div>
    );
  };
  const center = <div className="h-6 rounded-ui-xs bg-ui-accent-soft" aria-hidden />;
  return (
    <div data-pk-field="spacing" role="group" aria-label={field.label ?? name}>
      {rings.includes("margin") ? (
        <Ring ring="margin">{rings.includes("padding") ? <Ring ring="padding">{center}</Ring> : center}</Ring>
      ) : (
        <Ring ring="padding">{center}</Ring>
      )}
    </div>
  );
}

const sides = z.object({ top: z.enum(SPACE_KEYS), right: z.enum(SPACE_KEYS), bottom: z.enum(SPACE_KEYS), left: z.enum(SPACE_KEYS) });
export const spacingField = defineField<SpacingValue | null, SpacingOptions>({
  type: "spacing",
  label: "Spacing",
  defaultValue: null,
  options: z.object({ rings: z.array(z.enum(["margin", "padding"])).min(1).optional() }),
  value: z.object({ margin: sides.optional(), padding: sides.optional() }).nullable(),
  render: SpacingInput,
});
