"use client";
import { defineField, type FieldRenderProps } from "@pagekitjs/core";
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic.mjs"; // explicit file: lucide-react has no exports map, so the bare subpath fails in Node ESM
import { useMemo, useRef, useState } from "react";
import { z } from "zod";
import { cx, helperClass, iconButtonClass, inputClass, Popover } from "./ui";

export interface IconOptions { /** Restrict the picker to these lucide names. */ icons?: string[] }
const MAX = 96;

export function IconInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<string, IconOptions>) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const label = field.label ?? name;
  const grid = useRef<HTMLDivElement>(null);
  const COLS = 8;
  const focusAt = (i: number) => grid.current?.querySelectorAll<HTMLButtonElement>("[role=option]")[i]?.focus();
  const onGridKey = (e: React.KeyboardEvent) => {
    const opts = Array.from(grid.current?.querySelectorAll<HTMLButtonElement>("[role=option]") ?? []);
    const i = opts.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS, Home: -i, End: opts.length - 1 - i }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    focusAt(Math.max(0, Math.min(opts.length - 1, i + d)));
  };
  const all = (field.icons?.length ? field.icons : iconNames) as readonly string[];
  const results = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/\s+/g, "-");
    return (s ? all.filter((n) => n.includes(s)) : all).slice(0, MAX);
  }, [q, all]);
  return (
    <div className="flex items-center gap-2" data-pk-field="icon">
      <button ref={anchor} type="button" aria-label={`${label}: choose icon`} aria-expanded={open} disabled={readOnly} onClick={() => setOpen((o) => !o)}
        className={cx(inputClass, "flex items-center gap-2 text-left")}>
        {value ? <DynamicIcon name={value as IconName} size={16} aria-hidden /> : null}
        <span className={cx("truncate", !value && "text-ui-secondary")}>{value || "None"}</span>
      </button>
      {value && !readOnly ? (
        <button type="button" aria-label={`${label}: clear`} className={iconButtonClass} onClick={() => onChange("")}>×</button>
      ) : null}
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={ctx.portalContainer} label={`${label} picker`} width={296}>
        <input autoFocus aria-label="Search icons" className={inputClass} placeholder="Search icons" value={q} onChange={(e) => setQ(e.currentTarget.value)}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); focusAt(Math.max(0, results.indexOf(value))); } else if (e.key === "Enter" && results[0]) { e.preventDefault(); onChange(results[0]); setOpen(false); } }} />
        <div ref={grid} onKeyDown={onGridKey} role="listbox" aria-label="Icons" className="mt-2 grid max-h-64 grid-cols-8 gap-1 overflow-y-auto">
          {results.map((n) => (
            <button key={n} type="button" role="option" tabIndex={-1} title={n} aria-label={n} aria-selected={n === value}
              onClick={() => { onChange(n); setOpen(false); }}
              className="flex size-8 items-center justify-center rounded-ui-sm text-ui-secondary hover:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent aria-selected:bg-ui-accent-soft aria-selected:text-ui-accent-text">
              <DynamicIcon name={n as IconName} size={16} aria-hidden />
            </button>
          ))}
        </div>
        {results.length === 0 ? <p className={cx(helperClass, "mt-2")}>No icons match “{q}”</p> : null}
        {results.length === MAX ? <p className={cx(helperClass, "mt-2")}>Showing the first {MAX}; refine the search</p> : null}
      </Popover>
    </div>
  );
}

export const iconField = defineField<string, IconOptions>({
  type: "icon",
  label: "Icon",
  defaultValue: "",
  options: z.object({ icons: z.array(z.string()).optional() }),
  value: z.string(),
  layout: "inline",
  render: IconInput,
});
