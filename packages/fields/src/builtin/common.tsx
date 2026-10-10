"use client";
import { useState } from "react";
import { fieldRules, useFieldErrors, validate, type FieldRules } from "../shell";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyField = { type: string; label?: string; [k: string]: any };

export interface BuiltinFieldProps<F extends AnyField = AnyField, V = unknown> {
  field: F;
  name: string;
  id?: string | undefined;
  value: V;
  onChange: (value: V) => void;
  readOnly?: boolean | undefined;
  /** Visually disabled (sunken). Also set by `metadata.pagekit.disabled`. */
  disabled?: boolean | undefined;
  /** Force an error message (galleries, server validation). */
  error?: string | null | undefined;
}

export const controlId = (p: { id?: string | undefined; name: string }) => p.id ?? `pk-f-${p.name.replace(/[^\w-]/g, "-")}`;

/**
 * Validation display: invalid non-empty values show immediately; "Required" only after the field was touched
 * (blurred), so a fresh panel isn't a wall of red.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useFieldState(p: BuiltinFieldProps<any, any>) {
  const rules: FieldRules = fieldRules(p.field);
  const [touched, setTouched] = useState(false);
  const raw = validate(p.value, rules);
  const empty = p.value === undefined || p.value === null || p.value === "";
  const external = useFieldErrors();
  const id = controlId(p);
  const forced = p.error !== undefined ? p.error : external && id in external ? external[id] : external && "*" in external ? external["*"] : undefined;
  const error = forced !== undefined ? forced : raw && (!empty || touched) ? raw : null;
  const disabled = !!(p.disabled || rules.disabled);
  return { rules, error, disabled, readOnly: !!p.readOnly, onBlur: () => setTouched(true), id };
}
