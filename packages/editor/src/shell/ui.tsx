"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const cx = (...p: Array<string | false | null | undefined>) => p.filter(Boolean).join(" ");

/** DESIGN.md §6 buttons: 32px, radius sm. */
type Variant = "primary" | "accent" | "outline" | "ghost";
const variant: Record<Variant, string> = {
  primary: "bg-ui-primary text-ui-on-primary hover:opacity-90",
  accent: "bg-ui-accent-strong text-ui-on-accent hover:opacity-90",
  outline: "border border-ui-border-input bg-ui-panel text-ui-text hover:border-ui-tertiary",
  ghost: "text-ui-secondary hover:bg-ui-subtle hover:text-ui-text",
};
export function Button({ variant: v = "outline", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-ui-sm px-3 text-ui-body font-medium transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:cursor-not-allowed disabled:opacity-50",
        variant[v],
        className,
      )}
    />
  );
}

export function IconButton({ label, active, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      {...p}
      className={cx(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-ui-sm text-ui-secondary transition-colors duration-120 hover:bg-ui-subtle hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:opacity-40 aria-pressed:bg-ui-accent-soft aria-pressed:text-ui-accent-text",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** 40px underline tabs (DESIGN.md §6 Tabs). */
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: Array<{ value: T; label: string }>; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex h-(--pagekit-ui-tabbar-h) shrink-0 items-stretch gap-4 border-b border-ui-divider px-4">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="tab"
          id={`pk-tab-${it.value}`}
          aria-selected={value === it.value}
          aria-controls={value === it.value ? `pk-tabpanel-${it.value}` : undefined}
          onClick={() => onChange(it.value)}
          className="relative text-ui-body font-medium text-ui-secondary transition-colors duration-120 hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent aria-selected:text-ui-text aria-selected:after:absolute aria-selected:after:inset-x-0 aria-selected:after:bottom-0 aria-selected:after:h-0.5 aria-selected:after:bg-ui-primary"
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** 28px segmented control (DESIGN.md §6). */
export function Segmented<T extends string | number>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: Array<{ value: T; label: string; icon?: ReactNode }>; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex h-(--pagekit-ui-segmented-h) items-stretch gap-0.5 rounded-ui-md bg-ui-subtle p-0.5">
      {items.map((it) => (
        <button
          key={String(it.value)}
          type="button"
          role="radio"
          aria-checked={value === it.value}
          aria-label={it.label}
          title={it.label}
          onClick={() => onChange(it.value)}
          className="inline-flex min-w-7 items-center justify-center gap-1 rounded-ui-sm px-1.5 text-ui-label font-medium text-ui-secondary hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent aria-checked:bg-ui-panel aria-checked:text-ui-text aria-checked:shadow-[0_0_0_1px_var(--pagekit-ui-divider)]"
        >
          {it.icon ?? it.label}
        </button>
      ))}
    </div>
  );
}

export function SectionHeader({ children, open, onToggle, count }: { children: ReactNode; open: boolean; onToggle: () => void; count?: number }) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle}
      className="flex h-8 w-full items-center justify-between px-4 text-ui-label font-medium tracking-(--pagekit-ui-tracking-section) text-ui-secondary uppercase hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
      <span>{children}{count !== undefined ? <span className="ml-1.5 text-ui-tertiary">{count}</span> : null}</span>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden className={cx("transition-transform duration-120", open ? "rotate-0" : "-rotate-90")}><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
    </button>
  );
}
