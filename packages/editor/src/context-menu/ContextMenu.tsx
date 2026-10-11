"use client";
import { Popover, type VirtualAnchor } from "@pagekitjs/fields";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../shell/ui";

export interface ContextMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Destructive styling (Delete). */
  danger?: boolean;
  /** A hint shown on the right (e.g. "⌫"). */
  shortcut?: string;
  icon?: ReactNode;
  /** Keep the menu open after selecting (e.g. it switches the menu to a picker). */
  keepOpen?: boolean;
}
export type ContextMenuEntry = ContextMenuItem | "separator";

/** Pointer-positioned anchor in the PARENT document's viewport coordinates. */
export function pointAnchor(x: number, y: number): VirtualAnchor {
  return { getBoundingClientRect: () => ({ x, y, left: x, top: y, right: x, bottom: y, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect };
}

const ITEM = "[role=menuitem]:not([aria-disabled=true])";

/** Moves focus between menuitems: arrows, Home/End and typeahead (first letter). Shared with the picker. */
export function menuKeyNav(e: KeyboardEvent<HTMLElement>, root: HTMLElement | null, typeahead: { buf: string; at: number }) {
  if (!root) return;
  const items = Array.from(root.querySelectorAll<HTMLElement>(ITEM));
  const i = items.indexOf(root.ownerDocument.activeElement as HTMLElement);
  const go = (n: number) => { e.preventDefault(); items[(n + items.length) % items.length]?.focus(); };
  if (e.key === "ArrowDown") go(i + 1);
  else if (e.key === "ArrowUp") go(i < 0 ? items.length - 1 : i - 1);
  else if (e.key === "Home") go(0);
  else if (e.key === "End") go(items.length - 1);
  else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && (e.target as HTMLElement).tagName !== "INPUT") {
    const now = Date.now();
    typeahead.buf = now - typeahead.at < 600 ? typeahead.buf + e.key.toLowerCase() : e.key.toLowerCase();
    typeahead.at = now;
    const order = [...items.slice(i + 1), ...items.slice(0, i + 1)];
    const hit = order.find((el) => (el.textContent ?? "").trim().toLowerCase().startsWith(typeahead.buf));
    if (hit) { e.preventDefault(); hit.focus(); }
  }
}

export const menuItemClass =
  "flex h-7 w-full cursor-default items-center gap-2 rounded-ui-sm px-2 text-left text-ui-body outline-none select-none hover:bg-ui-subtle focus:bg-ui-accent-soft aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";

/**
 * Generic context menu (#17): ARIA `menu`/`menuitem`, rendered by the shared collision-aware Popover into the
 * scoped portal container at a virtual (pointer) anchor. Focus moves to the first item on open.
 */
export function ContextMenu({
  open, onClose, at, container, label, items, children,
}: {
  open: boolean;
  onClose: () => void;
  at: VirtualAnchor | null;
  container: HTMLElement | null;
  label: string;
  items: ContextMenuEntry[];
  /** Replaces the item list (e.g. the insert picker). */
  children?: ReactNode;
}) {
  const anchor = useRef<VirtualAnchor | null>(null);
  anchor.current = at;
  const list = useRef<HTMLDivElement>(null);
  const ta = useRef({ buf: "", at: 0 });
  const [, force] = useState(0);
  useEffect(() => {
    if (!open) return;
    // Wait a frame for the popover to mount and position, then focus the first item (or the picker input).
    const id = requestAnimationFrame(() => {
      const root = list.current;
      (root?.querySelector<HTMLElement>("input") ?? root?.querySelector<HTMLElement>(ITEM))?.focus();
      force((n) => n + 1);
    });
    return () => cancelAnimationFrame(id);
  }, [open, at, children === undefined]);
  return (
    <Popover open={open && !!at} onClose={onClose} anchor={anchor} container={container} label={label} role="menu" width="auto" className="min-w-48 max-w-72 p-1">
      <div
        ref={list}
        data-pk-context-menu=""
        onKeyDown={(e) => {
          if (e.key === "Tab") { e.preventDefault(); onClose(); return; }
          menuKeyNav(e, list.current, ta.current);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {children ?? items.map((it, i) =>
          it === "separator" ? (
            i === 0 || items[i - 1] === "separator" ? null : <div key={`sep-${i}`} role="separator" className="my-1 h-px bg-ui-divider" />
          ) : (
            <button
              key={it.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              data-pk-menu-item={it.id}
              aria-disabled={it.disabled || undefined}
              className={cx(menuItemClass, it.danger ? "text-ui-danger" : "text-ui-text")}
              onClick={() => {
                if (it.disabled) return;
                if (!it.keepOpen) onClose();
                it.onSelect();
              }}
            >
              {it.icon ? <span aria-hidden className="text-ui-secondary">{it.icon}</span> : null}
              <span className="min-w-0 flex-1 truncate">{it.label}</span>
              {it.shortcut ? <span aria-hidden className="font-ui-mono text-ui-helper text-ui-tertiary">{it.shortcut}</span> : null}
            </button>
          ),
        )}
      </div>
    </Popover>
  );
}
