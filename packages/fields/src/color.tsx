"use client";
import { COLOR_TOKENS, colorCss, defineField, type FieldRenderProps } from "@pagekitjs/core";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { Slider } from "./builtin/number";
import { cx, helperClass, iconButtonClass, Popover } from "./ui";

export interface ColorOptions {
  /** Custom swatches (hex) shown under the site tokens. */
  swatches?: string[];
  /** Offer the site colour tokens (`token:primary` → `var(--pagekit-color-primary)`). Default true. */
  tokens?: boolean | string[];
  /** Alpha slider (8-digit hex). */
  alpha?: boolean;
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const TOKEN = /^token:[a-z][a-z0-9-]*$/;
export const normalizeHex = (raw: string): string | null => {
  const v = raw.trim().replace(/^#?/, "#").toLowerCase();
  return HEX.test(v) ? v : null;
};
/** #rgb/#rgba → #rrggbb/#rrggbbaa. */
const long = (h: string) => (h.length <= 5 ? `#${h.slice(1).split("").map((c) => c + c).join("")}` : h);
const alphaOf = (h: string) => (long(h).length === 9 ? Math.round((parseInt(long(h).slice(7), 16) / 255) * 100) : 100);
const withAlpha = (h: string, pct: number) => {
  const base = long(h).slice(0, 7);
  return pct >= 100 ? base : `${base}${Math.round((pct / 100) * 255).toString(16).padStart(2, "0")}`;
};
const DEFAULT_SWATCHES = ["#111827", "#6b7280", "#ffffff", "#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"];
const tokenLabel = (t: string) => t.replace(/-fg$/, " text").replace(/^./, (c) => c.toUpperCase());
/** Checkerboard behind translucent swatches. */
const CHECKER = "repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%) 50% / 8px 8px";

export function ColorInput({ field, name, id, value, onChange, readOnly, ctx }: FieldRenderProps<string, ColorOptions>) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const autoId = useId();
  const label = field.label ?? name;
  const current = value || "";
  const isToken = TOKEN.test(current);
  const hex = isToken ? "" : current;
  const text = draft ?? (isToken ? "" : hex.replace(/^#/, ""));
  const commit = (raw: string) => {
    if (raw.trim() === "") { if (draft !== null && !isToken) onChange(""); setDraft(null); return; }
    const h = normalizeHex(raw);
    if (h) onChange(h);
    setDraft(null);
  };
  const tokens = field.tokens === false ? [] : Array.isArray(field.tokens) ? field.tokens : COLOR_TOKENS;
  const swatches = field.swatches?.length ? field.swatches : DEFAULT_SWATCHES;
  const css = colorCss(current);
  // Fields v2 colour row: one filled well holding the swatch, the hex (or a token chip) and the alpha readout.
  return (
    <div data-pk-field="color" data-pk-color-row=""
      className={cx("group/color flex h-(--pagekit-ui-control-h) min-w-0 items-center gap-1.5 rounded-ui-sm border border-transparent bg-ui-sunken pr-2 pl-1 transition-colors duration-120 focus-within:border-ui-accent focus-within:ring-2 focus-within:ring-ui-accent/25",
        readOnly ? "opacity-60" : "hover:border-ui-border-input", draft !== null && draft !== "" && !normalizeHex(draft) && "border-ui-danger")}>
      <button ref={anchor} type="button" aria-label={`${label}: choose colour`} aria-expanded={open} disabled={readOnly} onClick={() => setOpen((o) => !o)}
        className="relative size-5 shrink-0 overflow-hidden rounded-ui-xs shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:cursor-not-allowed"
        style={{ background: CHECKER }}>
        <span className="absolute inset-0" style={{ background: css ?? "transparent" }} />
      </button>
      {isToken ? (
        <div className="flex min-w-0 flex-1 items-center justify-between gap-1">
          <span className="inline-flex min-w-0 items-center gap-1 truncate rounded-ui-xs bg-ui-accent-soft px-1.5 py-px text-ui-label font-medium text-ui-accent-text" data-pk-color-token="">{tokenLabel(current.slice(6))}</span>
          {!readOnly ? <button type="button" className={cx(iconButtonClass, "size-5")} aria-label={`${label}: detach token`} title="Detach (use a custom colour)" onClick={() => onChange("")}>×</button> : null}
        </div>
      ) : (
        <div className="relative flex min-w-0 flex-1 items-center">
          <span className="pointer-events-none font-ui-mono text-ui-body text-ui-tertiary">#</span>
          <input id={id ?? autoId} aria-label={label} aria-invalid={draft !== null && draft !== "" && !normalizeHex(draft) ? true : undefined}
            className="h-full w-full min-w-0 border-0 bg-transparent pl-0.5 font-ui-mono text-ui-body text-ui-text uppercase placeholder:text-ui-tertiary placeholder:normal-case focus:outline-none"
            value={text} readOnly={readOnly} maxLength={8} spellCheck={false} placeholder="none"
            onChange={(e) => setDraft(e.currentTarget.value)} onBlur={(e) => commit(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget.value)} />
        </div>
      )}
      {field.alpha && hex ? (
        <span className="shrink-0 border-l border-ui-divider pl-2 text-right font-ui-mono text-ui-label text-ui-secondary tabular-nums" data-pk-color-alpha="">{alphaOf(hex)}%</span>
      ) : null}
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={ctx.portalContainer} label={`${label} picker`}>
        {tokens.length ? (
          <>
            <p className={cx(helperClass, "mb-1.5")}>Site tokens</p>
            <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Site tokens">
              {tokens.map((t) => {
                const v = `token:${t}`;
                return (
                  <button key={t} type="button" title={tokenLabel(t)} aria-label={`Token ${tokenLabel(t)}`} aria-pressed={v === current}
                    onClick={() => { onChange(v); setOpen(false); }}
                    className="size-7 rounded-ui-sm border border-ui-divider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent aria-pressed:ring-2 aria-pressed:ring-ui-accent"
                    style={{ background: `var(--pagekit-color-${t}, transparent)` }} />
                );
              })}
            </div>
          </>
        ) : null}
        <p className={cx(helperClass, "mt-3 mb-1.5", !tokens.length && "mt-0")}>Swatches</p>
        <div className="grid grid-cols-8 gap-1.5">
          {swatches.map((s) => (
            <button key={s} type="button" title={s} aria-label={s} aria-pressed={s.toLowerCase() === current.toLowerCase()}
              onClick={() => { onChange(s); setOpen(false); }}
              className="size-6 rounded-ui-xs border border-ui-divider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent aria-pressed:ring-2 aria-pressed:ring-ui-accent"
              style={{ background: s }} />
          ))}
        </div>
        <input type="color" aria-label={`${label}: custom colour`} className="mt-3 h-8 w-full cursor-pointer rounded-ui-sm border border-ui-border-input bg-ui-panel"
          value={hex ? long(hex).slice(0, 7) : "#000000"} onChange={(e) => onChange(field.alpha && hex ? withAlpha(e.currentTarget.value, alphaOf(hex)) : e.currentTarget.value)} />
        {field.alpha ? (
          <div className="mt-3 flex items-center gap-2">
            <span className={cx(helperClass, "w-10")}>Alpha</span>
            <Slider min={0} max={100} label={`${label}: alpha`} disabled={!hex} value={hex ? alphaOf(hex) : 100} onChange={(n) => hex && onChange(withAlpha(hex, n))} />
            <span className="w-9 text-right font-ui-mono text-ui-label text-ui-secondary tabular-nums">{hex ? alphaOf(hex) : 100}%</span>
          </div>
        ) : null}
      </Popover>
    </div>
  );
}

export const colorValue = z.string().regex(HEX).or(z.string().regex(TOKEN)).or(z.literal(""));
export const colorField = defineField<string, ColorOptions>({
  type: "color",
  label: "Color",
  defaultValue: "",
  options: z.object({ swatches: z.array(z.string()).optional(), tokens: z.union([z.boolean(), z.array(z.string())]).optional(), alpha: z.boolean().optional() }),
  value: colorValue,
  layout: "inline",
  render: ColorInput,
});
