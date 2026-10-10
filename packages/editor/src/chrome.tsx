"use client";
import type { Plugin } from "@puckeditor/core";
import { PAGEKIT_SCOPE_CLASS } from "@pagekitjs/core";
import { humanize } from "@pagekitjs/fields";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useEditorTheme } from "./context";

/**
 * Puck renders the action bar inside the canvas iframe, outside any pagekit-owned element, so the override
 * brings its own `.pagekit__root` scope (with the editor theme) for our scoped CSS and tokens to apply.
 */
function ActionBar({ label, children, parentAction }: { label?: string; children: ReactNode; parentAction: ReactNode }) {
  const theme = useEditorTheme();
  // Puck right-aligns the bar to the block; for blocks near the canvas's left edge it would overflow out of the
  // iframe (clipping the parent button). Shift it back inside the viewport.
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const left = r.left - shift;
      const vw = el.ownerDocument.defaultView?.innerWidth ?? Infinity;
      const next = left < 4 ? Math.min(4 - left, Math.max(0, vw - 4 - (r.right - shift))) : 0;
      if (Math.abs(next - shift) > 0.5) setShift(next);
    };
    fit();
    const win = el.ownerDocument.defaultView;
    win?.addEventListener("resize", fit);
    return () => win?.removeEventListener("resize", fit);
  });
  return (
    <div className={PAGEKIT_SCOPE_CLASS} data-theme={theme} style={{ display: "contents" }}>
      <div
        ref={ref}
        style={shift ? { transform: `translateX(${shift}px)` } : undefined}
        data-pk-action-bar=""
        role="toolbar"
        aria-label={label ? `${label} actions` : "Block actions"}
        className="flex h-8 items-center gap-0.5 rounded-ui-md bg-ui-primary px-1 font-ui-sans text-ui-on-primary shadow-ui-popover"
      >
        {parentAction ? <span className="flex items-center" data-pk-action-parent="">{parentAction}</span> : null}
        {label ? <span className="max-w-40 truncate px-1.5 text-ui-label font-medium">{label}</span> : null}
        {label ? <span aria-hidden className="mx-0.5 h-4 w-px bg-current opacity-20" /> : null}
        <span className="flex items-center gap-0.5">{children}</span>
      </div>
    </div>
  );
}

/** Puck's FieldLabel (used by its remaining UIs and our Page tab) in DESIGN.md label style; humanises raw names. */
function FieldLabel({ children, icon, label, el = "label", readOnly, className }: { children?: ReactNode; icon?: ReactNode; label: string; el?: "label" | "div"; readOnly?: boolean; className?: string }) {
  const El = el;
  const text = /^[a-z][a-zA-Z0-9_]*$/.test(label) ? humanize(label) : label;
  return (
    <El className={["flex flex-col gap-(--pagekit-ui-label-gap)", className].filter(Boolean).join(" ")} data-pk-field-label="" data-readonly={readOnly || undefined}>
      <span className="flex items-center gap-1.5 text-ui-label font-medium text-ui-secondary">
        {icon ? <span aria-hidden className="text-ui-tertiary">{icon}</span> : null}
        {text}
      </span>
      {children}
    </El>
  );
}

/** Wraps Puck's field list: DESIGN.md panel padding 16, 12px between rows. */
function Fields({ children, isLoading }: { children: ReactNode; isLoading: boolean }) {
  return (
    <div data-pk-fields="" aria-busy={isLoading || undefined} className="relative flex flex-col">
      {children}
      {isLoading ? <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 animate-pulse bg-ui-accent" /> : null}
    </div>
  );
}

export function createChromePlugin(): Plugin {
  return { name: "pagekit-chrome", overrides: { actionBar: ActionBar, fieldLabel: FieldLabel, fields: Fields } as Plugin["overrides"] };
}
