"use client";
import type { Config } from "@puckeditor/core";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useUiState } from "./ui-state";

/** Default inspector section order (fields v2). Sections not listed here follow in first-seen order. */
export const SECTION_ORDER = ["Content", "Layout", "Size", "Spacing", "Typography", "Background", "Border", "Effects"] as const;

type AnyField = { type?: string; label?: string; metadata?: { pagekit?: Record<string, unknown> } & Record<string, unknown> } & Record<string, unknown>;

/**
 * Section for a field without an explicit `section` (manifest key or `metadata.pagekit.section`): inferred from
 * its type and prop name, so existing blocks get sensible groups without changes.
 */
export function inferSection(name: string, field: AnyField): string {
  const n = name.toLowerCase();
  const t = field.type ?? "";
  if (t === "spacing" || /padding|margin|gap|spacing|^space/.test(n)) return "Spacing";
  if (t === "typography" || /typography|font|letter|lineheight|textalign|weight|tracking/.test(n)) return "Typography";
  if (t === "shadow" || /shadow|opacity|blur|effect|animation|transition|elevation|filter/.test(n)) return "Effects";
  if (/border|radius|rounded|outline/.test(n)) return "Border";
  if (t === "color" || t === "gradient" || /colou?r|background|^bg|gradient|tone|overlay/.test(n)) return "Background";
  if (/width|height|aspect|ratio|^size$|fullwidth|^min|^max/.test(n)) return "Size";
  if (/^align|justify|direction|columns|^cols|display|wrap|layout|stack|reverse|position|overflow|^span/.test(n)) return "Layout";
  return "Content";
}

export interface FieldSectionInfo { title: string; start: boolean; first: boolean }

/** Reads the section annotation `withSections` put on a top-level field. */
export function sectionOf(field: unknown): FieldSectionInfo | undefined {
  return (field as AnyField | undefined)?.metadata?.pagekit?.__section as FieldSectionInfo | undefined;
}

function sectionFields(fields: Record<string, AnyField> | undefined): Record<string, AnyField> | undefined {
  if (!fields) return fields;
  const entries = Object.entries(fields).filter(([, f]) => f && typeof f === "object");
  const titles = entries.map(([k, f]) => (typeof f.metadata?.pagekit?.section === "string" ? (f.metadata.pagekit.section as string) : inferSection(k, f)));
  const rank = (s: string) => {
    const i = (SECTION_ORDER as readonly string[]).indexOf(s);
    return i >= 0 ? i : SECTION_ORDER.length + titles.indexOf(s);
  };
  // Stable sort by section rank (field order is kept inside a section). Slots render nothing in the inspector.
  const order = entries.map((e, i) => ({ e, i, s: titles[i]! })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i);
  const out: Record<string, AnyField> = {};
  let prev: string | null = null;
  let first = true;
  for (const { e: [k, f], s } of order) {
    if (f.type === "slot") { out[k] = f; continue; }
    const start = s !== prev;
    out[k] = { ...f, metadata: { ...f.metadata, pagekit: { ...f.metadata?.pagekit, __section: { title: s, start, first: start && first } satisfies FieldSectionInfo } } };
    if (start) first = false;
    prev = s;
  }
  return out;
}

/**
 * Groups every component's (and the root's) fields into inspector sections: reorders them by section and marks
 * the first field of each, which renders the collapsible section header. Stored data is untouched.
 */
export function withSections(config: Config): Config {
  const components = Object.fromEntries(
    Object.entries(config.components).map(([name, c]) => [name, c.fields ? { ...c, fields: sectionFields(c.fields as Record<string, AnyField>) } : c]),
  );
  const root = config.root?.fields ? { ...config.root, fields: sectionFields(config.root.fields as Record<string, AnyField>) } : config.root;
  return { ...config, components, ...(root ? { root } : {}) } as Config;
}

/**
 * Wraps a top-level field override: the first field of a section renders the caret header, and fields of a
 * collapsed section render nothing. Collapse state is persisted per section title in the UI state store (#19).
 */
export function SectionScope({ field, children }: { field: unknown; children: ReactNode }) {
  const info = sectionOf(field);
  if (!info) return <>{children}</>;
  return <SectionScopeInner info={info}>{children}</SectionScopeInner>;
}

function SectionScopeInner({ info, children }: { info: FieldSectionInfo; children: ReactNode }) {
  const [open, setOpen] = useUiState<boolean>(`inspector.section.${info.title}`, true);
  return (
    <>
      {info.start ? (
        <button type="button" aria-expanded={open} data-pk-section-header={info.title} data-first={info.first || undefined} onClick={() => setOpen(!open)}
          className="-mx-4 flex h-(--pagekit-ui-section-h) w-[calc(100%+2rem)] items-center gap-1.5 border-t border-ui-divider px-4 text-left text-ui-body font-medium text-ui-text hover:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent focus-visible:ring-inset data-first:border-t-0">
          <ChevronDown size={14} strokeWidth={2} aria-hidden className={open ? "text-ui-tertiary transition-transform duration-120" : "-rotate-90 text-ui-tertiary transition-transform duration-120"} />
          {info.title}
        </button>
      ) : null}
      {open ? <div className={info.start ? "pt-1" : undefined}>{children}</div> : <span hidden data-pk-section-collapsed="" />}
    </>
  );
}
