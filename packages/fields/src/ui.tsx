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

/**
 * Modal dialog in the scoped portal container (DESIGN.md: raised, radius xl, backdrop). Focus moves into the
 * dialog, Tab is trapped, Escape/backdrop close and focus returns to the opener.
 */
export function Modal({ open, onClose, title, container, children, footer, width = 560 }: {
  open: boolean;
  onClose: () => void;
  title: string;
  container: HTMLElement | null;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>("input, button:not([data-pk-modal-close]), [tabindex='0']")?.focus(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab" && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>("button:not(:disabled), input, [tabindex='0']"));
        if (!f.length) return;
        const first = f[0]!, last = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => { clearTimeout(t); document.removeEventListener("keydown", onKey, true); opener?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  const body = (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-(--pagekit-ui-backdrop) p-6" onPointerDown={(e) => e.target === e.currentTarget && onClose()} data-pk-modal-backdrop="">
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[80vh] w-full flex-col overflow-hidden rounded-ui-xl border border-ui-divider bg-ui-raised font-ui-sans text-ui-body text-ui-text shadow-ui-popover" style={{ maxWidth: width }}>
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-ui-divider px-4">
          <h2 className="text-ui-modal font-semibold">{title}</h2>
          <button type="button" data-pk-modal-close="" aria-label="Close" onClick={onClose} className={iconButtonClass}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="flex shrink-0 justify-end gap-2 border-t border-ui-divider px-4 py-3">{footer}</div> : null}
      </div>
    </div>
  );
  return container ? createPortal(body, container) : body;
}
