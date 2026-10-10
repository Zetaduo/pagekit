"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

export const cx = (...p: Array<string | false | null | undefined>) => p.filter(Boolean).join(" ");

/** DESIGN.md §6 control classes (editor UI tokens only). Literal strings so Tailwind sees them. */
export const inputClass =
  "h-8 w-full min-w-0 rounded-ui-sm border border-ui-border-input bg-ui-panel px-2 text-ui-body text-ui-text placeholder:text-ui-tertiary hover:border-ui-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:bg-ui-sunken read-only:border-transparent read-only:bg-ui-subtle";
export const monoInputClass = cx(inputClass, "font-ui-mono");
export const iconButtonClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-ui-sm text-ui-secondary hover:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:opacity-50";
export const helperClass = "text-ui-helper text-ui-tertiary";

/**
 * Popover rendered INTO the scoped portal container (`ctx.portalContainer`), never document.body.
 * Without a container (tests, raw Puck) it renders inline next to the anchor, which keeps it scoped too.
 */
export function Popover({
  open, onClose, anchor, container, children, label, width = 264,
}: {
  open: boolean;
  onClose: () => void;
  anchor: RefObject<HTMLElement | null>;
  container: HTMLElement | null;
  children: ReactNode;
  label: string;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !container || !anchor.current) return;
    const place = () => {
      const r = anchor.current!.getBoundingClientRect();
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      setPos({ top: r.bottom + 4, left });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, container, anchor, width]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor.current?.contains(t)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        anchor.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose, anchor]);

  if (!open) return null;
  const body = (
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      data-pk-popover=""
      className="z-50 rounded-ui-md border border-ui-divider bg-ui-raised p-3 font-ui-sans text-ui-body text-ui-text shadow-ui-popover"
      style={container ? { position: "fixed", top: pos?.top ?? -9999, left: pos?.left ?? -9999, width } : { position: "absolute", marginTop: 4, width }}
    >
      {children}
    </div>
  );
  return container ? createPortal(body, container) : <div className="relative">{body}</div>;
}

export function Labeled({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-ui-label font-medium text-ui-secondary">{label}</label>
      {children}
    </div>
  );
}

export function PillToggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-4 w-7 shrink-0 rounded-ui-full transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent",
        checked ? "bg-ui-accent" : "bg-ui-sunken",
      )}
    >
      <span className={cx("absolute top-0.5 size-3 rounded-ui-full bg-white transition-transform duration-120 motion-reduce:transition-none", checked ? "translate-x-3.5" : "translate-x-0.5")} />
    </button>
  );
}
