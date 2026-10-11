"use client";
import type { Plugin } from "@puckeditor/core";
import { humanize } from "@pagekitjs/fields";
import type { ReactNode } from "react";
import { ActionBar, BlockOverlay } from "./block-chrome";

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
  return { name: "pagekit-chrome", overrides: { actionBar: ActionBar, componentOverlay: BlockOverlay, fieldLabel: FieldLabel, fields: Fields } as Plugin["overrides"] };
}
