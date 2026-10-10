"use client";
import { createContext, useContext, type ReactNode } from "react";
import { cx } from "./ui";

/**
 * Humanise a prop name for a label when the field has none:
 * "fontPair" → "Font pair", "paddingY" → "Padding Y", "cta_text" → "Cta text", "items[0].title" → "Title",
 * "CTAText" → "CTA text", "maxWidth2" → "Max width 2".
 */
export function humanize(name: string): string {
  const last = name.split(/[.\]]/).filter((s) => s && !/^\[?\d+$/.test(s.replace("[", ""))).pop()?.replace(/\[.*$/, "") ?? name;
  const words = last
    .replace(/[_-]+/g, " ")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return name;
  return words
    .map((w, i) => (/^[A-Z\d]{2,}$/.test(w) || /^[A-Z]$/.test(w) ? w : i === 0 ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()))
    .join(" ");
}

/** Field validation rules carried by compiled manifests (`metadata.pagekit`) or set directly. */
export interface FieldRules {
  required?: boolean;
  pattern?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  description?: string;
  unit?: string;
  disabled?: boolean;
  placeholder?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fieldRules(field: any): FieldRules {
  return { ...(field?.metadata?.pagekit ?? {}), ...(field?.min !== undefined ? { min: field.min } : {}), ...(field?.max !== undefined ? { max: field.max } : {}) };
}

/** First failing rule as a message, or null. Empty optional values never fail. */
export function validate(value: unknown, r: FieldRules): string | null {
  const empty = value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
  if (empty) return r.required ? "Required" : null;
  if (typeof value === "string") {
    if (r.maxLength !== undefined && value.length > r.maxLength) return `Max ${r.maxLength} characters`;
    if (r.pattern) {
      try {
        if (!new RegExp(r.pattern).test(value)) return "Invalid format";
      } catch {
        /* bad pattern: ignore */
      }
    }
  }
  if (typeof value === "number") {
    if (r.min !== undefined && value < r.min) return `Min ${r.min}`;
    if (r.max !== undefined && value > r.max) return `Max ${r.max}`;
  }
  return null;
}

export interface FieldShellProps {
  label?: string | undefined;
  name: string;
  /** id of the control the label points at (omit for groups: the label becomes a legend-like heading). */
  htmlFor?: string | undefined;
  description?: string | undefined;
  required?: boolean | undefined;
  error?: string | null | undefined;
  readOnly?: boolean | undefined;
  /** Right-aligned extras in the label row (counter, link toggle…). */
  aside?: ReactNode;
  /** Group fields (array/object) render the label as a heading and don't use <label>. */
  group?: boolean;
  children: ReactNode;
  /** Pointer handlers on the label (number scrub). */
  labelProps?: React.HTMLAttributes<HTMLElement>;
}

/**
 * The pagekit field frame (DESIGN.md §6): label above (12/500 secondary, humanised from the prop name when the
 * field has no label), 6px gap, control, then description (11px tertiary) or error (11px danger).
 */
export function FieldShell({ label, name, htmlFor, description, required, error, readOnly, aside, group, children, labelProps }: FieldShellProps) {
  const text = label ?? humanize(name);
  const Label = group || !htmlFor ? "div" : "label";
  const msgId = htmlFor ? `${htmlFor}-msg` : undefined;
  return (
    <div className="flex flex-col gap-(--pagekit-ui-label-gap)" data-pk-field={name} data-error={error ? "" : undefined} data-readonly={readOnly ? "" : undefined}>
      <div className="flex min-h-4 items-center justify-between gap-2">
        <Label
          {...(Label === "label" ? { htmlFor } : { id: htmlFor ? `${htmlFor}-label` : undefined })}
          {...labelProps}
          className={cx("truncate text-ui-label font-medium text-ui-secondary", labelProps?.className)}
        >
          {text}
          {required ? <span aria-hidden className="ml-0.5 text-ui-danger">*</span> : null}
        </Label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={msgId} role="alert" className="text-ui-helper text-ui-danger">{error}</p>
      ) : description ? (
        <p id={msgId} className="text-ui-helper text-ui-tertiary">{description}</p>
      ) : null}
    </div>
  );
}

/** How array/object fields render their sub-fields. The editor supplies Puck's AutoField; galleries/tests a direct renderer. */
export type SubFieldRenderer = (p: { field: Record<string, unknown> & { type: string }; name: string; id: string; value: unknown; onChange: (v: unknown) => void; readOnly?: boolean }) => ReactNode;
const SubFieldContext = createContext<SubFieldRenderer | null>(null);
export const SubFieldProvider = SubFieldContext.Provider;
export function useSubField(): SubFieldRenderer {
  const r = useContext(SubFieldContext);
  if (!r) throw new Error("pagekit: array/object fields need a <SubFieldProvider> (the editor provides one)");
  return r;
}

/** Portal container for built-in field overlays (select list, external picker). */
const PortalContext = createContext<HTMLElement | null>(null);
export const FieldPortalProvider = PortalContext.Provider;
export const useFieldPortal = () => useContext(PortalContext);

/** Externally computed errors by control id ("*" = any field in the subtree) (e.g. the editor's Page tab with localised messages); wins over built-in rules. */
const ErrorsContext = createContext<Record<string, string | null> | null>(null);
export const FieldErrorsProvider = ErrorsContext.Provider;
export const useFieldErrors = () => useContext(ErrorsContext);

/** Prop path for fields rendered through a renderer that drops `name` (Puck's public AutoField). */
const NameContext = createContext<string | null>(null);
export const FieldNameProvider = NameContext.Provider;
export const useFieldName = () => useContext(NameContext);
