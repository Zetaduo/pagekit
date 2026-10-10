"use client";
import { Search, X } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { FieldShell, useFieldPortal } from "../shell";
import { cx, Modal } from "../ui";
import { useFieldState, type AnyField, type BuiltinFieldProps } from "./common";
import { controlClass } from "./text";

type ExternalDef = AnyField & {
  type: "external";
  placeholder?: string;
  fetchList?: (p: { query: string; filters: Record<string, unknown> }) => Promise<unknown[] | null>;
  adaptor?: { name?: string; fetchList: (params?: object) => Promise<unknown[] | null> };
  adaptorParams?: object;
  mapProp?: (v: unknown) => unknown;
  mapRow?: (v: unknown) => Record<string, ReactNode>;
  getItemSummary?: (v: never, i?: number) => ReactNode;
  showSearch?: boolean;
};

const rowCells = (f: ExternalDef, item: unknown): Record<string, ReactNode> => {
  if (f.mapRow) return f.mapRow(item);
  if (item && typeof item === "object") {
    return Object.fromEntries(Object.entries(item as Record<string, unknown>).filter(([, v]) => ["string", "number"].includes(typeof v)).slice(0, 4).map(([k, v]) => [k, String(v)]));
  }
  return { value: String(item) };
};

/**
 * External field: read-only summary row + "Choose…" opening a modal picker (search, list, select), in the scoped
 * portal (DESIGN.md §6). Supports `fetchList` and the legacy `adaptor` API, `mapProp`, `mapRow`, `getItemSummary`.
 */
export function ExternalField(p: BuiltinFieldProps<ExternalDef>) {
  const s = useFieldState(p);
  const container = useFieldPortal();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<unknown[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const locked = s.readOnly || s.disabled;
  const title = `Choose ${(p.field.label ?? p.name).toLowerCase()}`;

  const load = useCallback(async (q: string) => {
    setError(null);
    try {
      const r = p.field.fetchList ? await p.field.fetchList({ query: q, filters: {} }) : await p.field.adaptor?.fetchList(p.field.adaptorParams);
      setItems(r ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t load items");
      setItems([]);
    }
  }, [p.field]);
  useEffect(() => {
    if (!open) return;
    setItems(null);
    const t = setTimeout(() => void load(query), query ? 250 : 0);
    return () => clearTimeout(t);
  }, [open, query, load]);

  const has = p.value !== undefined && p.value !== null && p.value !== "";
  const summary = has ? (p.field.getItemSummary?.(p.value as never) ?? (typeof p.value === "object" ? ((p.value as Record<string, unknown>).title as ReactNode) ?? ((p.value as Record<string, unknown>).name as ReactNode) ?? "Selected" : String(p.value))) : null;
  const rows = (items ?? []).map((it) => ({ it, cells: rowCells(p.field, it) }));
  const cols = rows[0] ? Object.keys(rows[0].cells) : [];

  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly}>
      <div
        data-disabled={s.disabled || undefined}
        data-readonly={s.readOnly || undefined}
        aria-invalid={s.error ? true : undefined}
        className={cx(controlClass, "flex h-(--pagekit-ui-control-h) items-center gap-1 pr-1 pl-2 hover:border-ui-border-input data-disabled:bg-ui-sunken data-readonly:border-transparent data-readonly:bg-ui-subtle")}
      >
        <span className={cx("min-w-0 flex-1 truncate", !has && "text-ui-tertiary")}>{has ? summary : (p.field.placeholder ?? "Nothing selected")}</span>
        {has && !locked ? (
          <button type="button" aria-label={`Clear ${p.field.label ?? p.name}`} onClick={() => p.onChange(undefined)} className="inline-flex size-6 items-center justify-center rounded-ui-xs text-ui-tertiary hover:bg-ui-subtle hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
            <X size={14} strokeWidth={1.5} />
          </button>
        ) : null}
        {locked ? null : (
          <button id={s.id} type="button" onClick={() => setOpen(true)} onBlur={s.onBlur} aria-haspopup="dialog" aria-label={title}
            className="h-6 shrink-0 rounded-ui-xs border border-ui-border-input bg-ui-panel px-2 text-ui-label font-medium text-ui-text hover:border-ui-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
            Choose…
          </button>
        )}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={title} container={container}>
        {p.field.showSearch ? (
          <div className="border-b border-ui-divider p-3">
            <label className="relative block">
              <Search size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ui-tertiary" />
              <input type="search" aria-label="Search" placeholder="Search" value={query} onChange={(e) => setQuery(e.currentTarget.value)} className={cx(controlClass, "h-8 pr-2 pl-8")} />
            </label>
          </div>
        ) : null}
        {items === null ? <p className="p-4 text-ui-tertiary" role="status">Loading…</p> : null}
        {error ? <p className="p-4 text-ui-danger" role="alert">{error}</p> : null}
        {items && !error && rows.length === 0 ? <p className="p-4 text-ui-tertiary">No results</p> : null}
        {rows.length ? (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>{cols.map((c) => <th key={c} scope="col" className="sticky top-0 border-b border-ui-divider bg-ui-raised px-4 py-2 text-ui-label font-medium tracking-(--pagekit-ui-tracking-section) text-ui-secondary uppercase">{c}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map(({ it, cells }, i) => (
                <tr key={i} tabIndex={0} aria-label={`Select ${String(Object.values(cells)[0] ?? i + 1)}`}
                  onClick={() => { p.onChange(p.field.mapProp ? p.field.mapProp(it) : it); setOpen(false); }}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); p.onChange(p.field.mapProp ? p.field.mapProp(it) : it); setOpen(false); } }}
                  className="cursor-pointer border-b border-ui-divider last:border-b-0 hover:bg-ui-subtle focus-visible:bg-ui-accent-soft focus-visible:outline-none">
                  {cols.map((c) => <td key={c} className="px-4 py-2 text-ui-body text-ui-text">{cells[c]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Modal>
    </FieldShell>
  );
}
