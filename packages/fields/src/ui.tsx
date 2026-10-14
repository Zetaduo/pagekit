"use client";
import { autoUpdate, flip, offset, shift, size, useFloating } from "@floating-ui/react-dom";
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

export const cx = (...p: Array<string | false | null | undefined>) => p.filter(Boolean).join(" ");

/** DESIGN.md §6 control classes (editor UI tokens only). Literal strings so Tailwind sees them. */
export const inputClass =
  "h-(--pagekit-ui-control-h) w-full min-w-0 rounded-ui-sm border border-transparent bg-ui-sunken px-2 text-ui-body text-ui-text placeholder:text-ui-tertiary hover:border-ui-border-input focus-visible:border-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/25 disabled:cursor-not-allowed disabled:opacity-50 read-only:border-transparent read-only:bg-transparent";
export const monoInputClass = cx(inputClass, "font-ui-mono");
export const iconButtonClass =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-ui-sm text-ui-secondary hover:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:opacity-50";
export const helperClass = "text-ui-helper text-ui-tertiary";

/**
 * Popover rendered INTO the scoped portal container (`ctx.portalContainer`), never document.body.
 * Without a container (tests, raw Puck) it renders inline next to the anchor, which keeps it scoped too.
 */
/** A positioning reference that isn't a DOM element (e.g. the pointer position of a context menu). */
export interface VirtualAnchor { getBoundingClientRect: () => DOMRect; contextElement?: Element }

const isElement = (a: unknown): a is HTMLElement => typeof (a as HTMLElement | null)?.contains === "function";

export function Popover({
  open, onClose, anchor, container, children, label, width = 264, role = "dialog", className, ignore,
}: {
  open: boolean;
  onClose: () => void;
  /** An element, or a virtual anchor (pointer position) for context menus. */
  anchor: RefObject<HTMLElement | VirtualAnchor | null>;
  container: HTMLElement | null;
  children: ReactNode;
  label: string;
  /** A number, or "auto" to size to the content. */
  width?: number | "auto";
  /** "menu" for menus (the children are menuitems). Default "dialog". */
  role?: "dialog" | "menu";
  /** Replaces the default padding (`p-3`). */
  className?: string;
  /** Called on outside pointerdown/Escape before closing; return true to ignore the event. */
  ignore?: (e: Event) => boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Collision-aware placement (#24): prefer below, flip above when there's no room, shift along the
  // viewport edge, and cap the height to the space left so long lists scroll instead of clipping.
  const { refs, floatingStyles, placement, isPositioned } = useFloating({
    open,
    strategy: "fixed",
    placement: "bottom-start",
    middleware: [
      offset(4),
      flip({ padding: 8, fallbackStrategy: "initialPlacement" }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableHeight, elements }) {
          elements.floating.style.maxHeight = `${Math.max(120, Math.floor(availableHeight))}px`;
        },
      }),
    ],
    whileElementsMounted: autoUpdate,
  });

  useLayoutEffect(() => {
    refs.setReference(open && container ? anchor.current : null);
  }, [open, container, anchor, refs]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      const a = anchor.current;
      if (ignore?.(e)) return;
      if (!ref.current?.contains(t) && !(isElement(a) && a.contains(t))) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        const a = anchor.current;
        if (isElement(a)) a.focus();
      }
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose, anchor, ignore]);

  if (!open) return null;
  const body = (
    <div
      ref={(el) => {
        ref.current = el;
        if (container) refs.setFloating(el);
      }}
      role={role}
      aria-label={label}
      data-pk-popover=""
      data-placement={container ? placement : undefined}
      className={cx("z-50 rounded-ui-md border border-ui-divider bg-ui-raised font-ui-sans text-ui-body text-ui-text shadow-ui-popover", className ?? "p-3")}
      style={container ? { ...floatingStyles, ...(width === "auto" ? {} : { width }), overflowY: "auto", opacity: isPositioned ? undefined : 0 } : { position: "absolute", marginTop: 4, ...(width === "auto" ? {} : { width }) }}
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

/**
 * Toggle switch (fields v2): 30×18, radius full. Off = input-border track (3:1 on the panel), on = accent track;
 * white knob slides 120ms.
 */
export function PillToggle({ checked, onChange, label, disabled, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; id?: string }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      data-pk-switch=""
      className={cx(
        "relative inline-flex h-(--pagekit-ui-toggle-h) w-(--pagekit-ui-toggle-w) shrink-0 rounded-ui-full transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent focus-visible:ring-offset-1 focus-visible:ring-offset-ui-panel disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-ui-accent" : "bg-ui-border-input",
      )}
    >
      <span className={cx("absolute top-0.5 size-3.5 rounded-ui-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-120 motion-reduce:transition-none", checked ? "translate-x-[14px]" : "translate-x-0.5")} />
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
  // Latest onClose without re-running the open effect (an inline onClose would otherwise re-trap focus,
  // bouncing it to the opener and back on every render).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const onClose = () => closeRef.current();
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
  }, [open]);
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

/** Segmented control (DESIGN.md §6, same look as the radio field) for compact in-field choices. Arrow keys move. */
/** Segmented track + cell classes (fields v2): sunken track, filled raised active cell. Shared with the radio field. */
export const segTrackClass = "flex items-stretch gap-0.5 rounded-ui-md bg-ui-sunken p-0.5 data-disabled:opacity-50";
export const segCellClass =
  "inline-flex min-w-0 flex-1 items-center justify-center truncate rounded-ui-sm px-1.5 font-medium text-ui-tertiary transition-colors duration-120 hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:cursor-not-allowed disabled:hover:text-ui-tertiary aria-checked:bg-ui-raised aria-checked:text-ui-text aria-checked:shadow-[0_1px_2px_rgb(0_0_0/0.14),0_0_0_1px_var(--pagekit-ui-divider)]";

export function Segmented<T extends string | number>({ value, options, onChange, label, disabled, size = "md" }: {
  value: T | undefined;
  options: readonly { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  label: string;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const idx = options.findIndex((o) => o.value === value);
  return (
    <div role="radiogroup" aria-label={label} data-disabled={disabled || undefined}
      className={cx(segTrackClass, size === "sm" ? "h-6" : "h-(--pagekit-ui-segmented-h)")}>
      {options.map((o, i) => (
        <button key={String(o.value)} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={i === idx}
          aria-label={o.title} title={o.title} disabled={disabled} tabIndex={i === idx || (idx < 0 && i === 0) ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            const n = (i + d + options.length) % options.length;
            onChange(options[n]!.value);
            refs.current[n]?.focus();
          }}
          className={cx(segCellClass, size === "sm" ? "text-ui-helper" : "text-ui-label")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const selectClass =
  "h-(--pagekit-ui-control-h) w-full min-w-0 appearance-none rounded-ui-sm border border-transparent bg-ui-sunken pr-7 pl-2 text-ui-body text-ui-text hover:border-ui-border-input focus-visible:border-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/25 disabled:cursor-not-allowed disabled:opacity-50";

/** Native select styled as an input, for compact sub-controls inside composite fields. */
export function MiniSelect<T extends string | number>({ value, options, onChange, label, disabled, placeholder }: {
  value: T | undefined;
  options: readonly { value: T; label: string }[];
  onChange: (v: T | undefined) => void;
  label: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="relative min-w-0">
    <select aria-label={label} disabled={disabled} className={selectClass} value={value === undefined ? "" : String(value)}
      onChange={(e) => {
        const raw = e.currentTarget.value;
        const o = options.find((x) => String(x.value) === raw);
        onChange(o?.value);
      }}>
      {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
      {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
    </select>
    <svg aria-hidden viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-ui-tertiary"><path d="M4 6l4 4 4-4" /></svg>
    </div>
  );
}

/** Compact "label · control" row used inside composite fields. */
export function SubRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[var(--pagekit-ui-label-w)_1fr] items-center gap-2">
      <span className="truncate text-ui-helper text-ui-tertiary">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
