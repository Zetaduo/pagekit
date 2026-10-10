"use client";
import type { ReactNode } from "react";
import { FieldShell } from "../shell";
import { useFieldState, type BuiltinFieldProps } from "./common";

/**
 * Richtext keeps Puck's TipTap editor (the `children` Puck passes to field-type overrides): replacing the editor
 * engine is out of scope. We give it our frame (label, description, error) and restyle its surface and menu bar
 * through `[data-pk-richtext]` rules in styles.css (DESIGN.md control tokens).
 */
export function RichtextField(p: BuiltinFieldProps<{ type: "richtext"; label?: string }> & { children?: ReactNode }) {
  const s = useFieldState(p);
  return (
    <FieldShell label={p.field.label} name={p.name} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly}>
      <div data-pk-richtext="" data-error={s.error ? "" : undefined} data-disabled={s.disabled || undefined}>{p.children}</div>
    </FieldShell>
  );
}
