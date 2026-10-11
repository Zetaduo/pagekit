"use client";
import { BREAKPOINTS, defineField, toResponsive, type Breakpoint, type FieldRenderProps, type Responsive } from "@pagekitjs/core";
import { createContext, useContext, useState } from "react";
import { z } from "zod";
import { useSubField } from "./shell";
import { cx, helperClass, Segmented } from "./ui";

export interface ResponsiveOptions {
  /** The wrapped field (any type: select, number, spacing, typography…). */
  field: { type: string; label?: string } & Record<string, unknown>;
  /** Breakpoints offered (default sm, md, lg). */
  breakpoints?: Breakpoint[];
}
type Bp = "base" | Breakpoint;
const ORDER: Bp[] = ["base", "sm", "md", "lg"];

/** Value in effect at `bp`, and the breakpoint it comes from. */
function inherited<V>(r: Responsive<V>, bp: Bp): { value: V; from: Bp } {
  let from: Bp = "base";
  for (const b of ORDER.slice(1, ORDER.indexOf(bp) + 1)) if (r[b as Breakpoint] !== undefined) from = b;
  return { value: from === "base" ? r.base : r[from as Breakpoint]!, from };
}

/**
 * Makes any field per-breakpoint (mobile first, keyed by the theme breakpoints): Base always has a value, SM/MD/LG
 * override it from that width up. Unset breakpoints show the inherited value; editing creates the override.
 */
/** Breakpoint widths shown by the responsive field; the editor provides the site theme's (Phase 6c). */
const BreakpointsContext = createContext<Record<Breakpoint, number>>(BREAKPOINTS);
export const BreakpointsProvider = BreakpointsContext.Provider;

/** The inner control gets the full panel width (label above), so the breakpoint suffix in its label isn't truncated. */
function stacked(f: unknown): Record<string, unknown> {
  const meta = ((f as { metadata?: Record<string, unknown> } | undefined)?.metadata ?? {}) as Record<string, unknown>;
  const pk = (meta.pagekit ?? {}) as Record<string, unknown>;
  return { ...meta, pagekit: { ...pk, layout: "stacked" } };
}

export function ResponsiveInput({ field, name, id, value, onChange, readOnly }: FieldRenderProps<Responsive<unknown> | null, ResponsiveOptions>) {
  const widths = useContext(BreakpointsContext);
  const Sub = useSubField();
  const [bp, setBp] = useState<Bp>("base");
  const bps: Bp[] = ["base", ...(field.breakpoints ?? (["sm", "md", "lg"] as Breakpoint[]))];
  const r = toResponsive(value ?? { base: undefined as unknown });
  const own = bp === "base" ? true : r[bp] !== undefined;
  const { value: shown, from } = inherited(r, bp);
  const set = (v: unknown) => onChange(bp === "base" ? { ...r, base: v } : { ...r, [bp]: v });
  const clear = () => {
    const next = { ...r } as Responsive<unknown> & Record<string, unknown>;
    delete next[bp];
    onChange(next);
  };
  const label = field.label ?? name;
  return (
    <div className="flex flex-col gap-2" data-pk-field="responsive" data-pk-bp={bp}>
      <Segmented size="sm" label={`${label}: breakpoint`} value={bp} onChange={setBp} disabled={false}
        options={bps.map((b) => ({
          value: b,
          title: b === "base" ? "All widths" : `≥ ${widths[b as Breakpoint]}px`,
          label: (
            <span className="inline-flex items-center gap-1">
              {b === "base" ? "Base" : b.toUpperCase()}
              {b !== "base" && r[b as Breakpoint] !== undefined ? <span aria-hidden className="size-1.5 rounded-ui-full bg-ui-accent" data-pk-bp-set="" /> : null}
            </span>
          ),
        }))} />
      <div className={cx(!own && "opacity-80")}>
        <Sub field={{ ...field.field, metadata: stacked(field.field), label: bp === "base" ? `${field.field.label ?? label} · Base` : `${field.field.label ?? label} · ${bp.toUpperCase()} (≥ ${widths[bp as Breakpoint]}px)` }} name={`${name}.${bp}`} id={`${id ?? name}-${bp}`} value={shown} onChange={set} readOnly={readOnly} />
      </div>
      {bp !== "base" ? (
        <div className="flex items-center justify-between">
          <span className={helperClass}>{own ? `Overrides from ${widths[bp as Breakpoint]}px` : `Inherits from ${from === "base" ? "Base" : from.toUpperCase()}`}</span>
          {own && !readOnly ? <button type="button" onClick={clear} className="text-ui-helper font-medium text-ui-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">Clear override</button> : null}
        </div>
      ) : null}
    </div>
  );
}

export const responsiveField = defineField<Responsive<unknown> | null, ResponsiveOptions>({
  type: "responsive",
  label: "Responsive",
  defaultValue: null,
  options: z.object({ field: z.looseObject({ type: z.string() }), breakpoints: z.array(z.enum(["sm", "md", "lg"])).optional() }) as never,
  value: z.object({ base: z.unknown(), sm: z.unknown().optional(), md: z.unknown().optional(), lg: z.unknown().optional() }).nullable() as never,
  render: ResponsiveInput,
});
