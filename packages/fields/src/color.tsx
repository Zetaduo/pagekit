"use client";
import { defineField, type FieldRenderProps } from "@pagekit/core";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { cx, monoInputClass, Popover } from "./ui";

export interface ColorOptions {
  /** Swatches shown first in the picker (site tokens or hex). */
  swatches?: string[];
  alpha?: boolean;
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
export const normalizeHex = (raw: string): string | null => {
  const v = raw.trim().replace(/^#?/, "#").toLowerCase();
  return HEX.test(v) ? v : null;
};
const DEFAULT_SWATCHES = ["#111827", "#6b7280", "#ffffff", "#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"];

export function ColorInput({ field, name, id, value, onChange, readOnly, ctx }: FieldRenderProps<string, ColorOptions>) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const autoId = useId();
  const label = field.label ?? name;
  const current = value || "";
  const text = draft ?? current.replace(/^#/, "");
  const commit = (raw: string) => {
    const hex = normalizeHex(raw);
    if (hex) onChange(hex);
    setDraft(null);
  };
  const swatches = field.swatches?.length ? field.swatches : DEFAULT_SWATCHES;
  return (
    <div className="flex items-center gap-2" data-pk-field="color">
      <button
        ref={anchor}
        type="button"
        aria-label={`${label}: choose colour`}
        aria-expanded={open}
        disabled={readOnly}
        onClick={() => setOpen((o) => !o)}
        className="size-[18px] shrink-0 rounded-ui-xs border border-ui-divider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent"
        style={{ background: current || "transparent" }}
      />
      <div className="relative min-w-0 flex-1">
        <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 font-ui-mono text-ui-body text-ui-tertiary">#</span>
        <input
          id={id ?? autoId}
          aria-label={label}
          className={cx(monoInputClass, "pl-5 uppercase", draft !== null && !normalizeHex(draft) && "border-ui-danger")}
          value={text}
          readOnly={readOnly}
          maxLength={8}
          spellCheck={false}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget.value)}
        />
      </div>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={ctx.portalContainer} label={`${label} picker`}>
        <div className="grid grid-cols-8 gap-1.5">
          {swatches.map((s) => (
            <button
              key={s}
              type="button"
              title={s}
              aria-label={s}
              aria-pressed={s.toLowerCase() === current.toLowerCase()}
              onClick={() => { onChange(s); setOpen(false); }}
              className="size-6 rounded-ui-xs border border-ui-divider aria-pressed:ring-2 aria-pressed:ring-ui-accent"
              style={{ background: s }}
            />
          ))}
        </div>
        <input
          type="color"
          aria-label={`${label}: custom colour`}
          className="mt-3 h-8 w-full cursor-pointer rounded-ui-sm border border-ui-border-input bg-ui-panel"
          value={normalizeHex(current)?.slice(0, 7) ?? "#000000"}
          onChange={(e) => onChange(e.currentTarget.value)}
        />
      </Popover>
    </div>
  );
}

export const colorField = defineField<string, ColorOptions>({
  type: "color",
  label: "Color",
  defaultValue: "",
  options: z.object({ swatches: z.array(z.string()).optional(), alpha: z.boolean().optional() }),
  value: z.string().regex(HEX).or(z.literal("")),
  render: ColorInput,
});
