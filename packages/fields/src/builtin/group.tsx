"use client";
import { ChevronRight, Copy, GripVertical, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { FieldShell, humanize as humanizeLocal, useFieldPortal, useSubField } from "../shell";
import { cx, Popover } from "../ui";
import { controlId, useFieldState, type AnyField, type BuiltinFieldProps } from "./common";

type ArrayDef = AnyField & {
  type: "array";
  arrayFields: Record<string, AnyField>;
  defaultItemProps?: Record<string, unknown> | ((index: number) => Record<string, unknown>);
  getItemSummary?: (item: Record<string, unknown>, index?: number) => ReactNode;
  min?: number;
  max?: number;
};
type ObjectDef = AnyField & { type: "object"; objectFields: Record<string, AnyField> };

let seq = 0;
const newKey = () => `pk-item-${++seq}`;

function SubFields({ fields, value, onChange, base, readOnly }: { fields: Record<string, AnyField>; value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void; base: string; readOnly?: boolean }) {
  const render = useSubField();
  return (
    <div className="flex flex-col gap-3">
      {Object.entries(fields).map(([k, f]) => (
        <div key={k}>
          {render({ field: f.label ? f : { ...f, label: humanizeLocal(k) }, name: `${base}.${k}`, id: `${controlId({ name: base })}-${k}`, value: value?.[k], onChange: (v) => onChange({ ...value, [k]: v }), readOnly: readOnly || f.readOnly })}
        </div>
      ))}
    </div>
  );
}

function ItemMenu({ label, onDuplicate, onDelete, canAdd, canRemove }: { label: string; onDuplicate: () => void; onDelete: () => void; canAdd: boolean; canRemove: boolean }) {
  const container = useFieldPortal();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const item = "flex h-8 w-full items-center gap-2 rounded-ui-xs px-2 text-left text-ui-body text-ui-text hover:bg-ui-subtle focus-visible:bg-ui-subtle focus-visible:outline-none disabled:text-ui-tertiary disabled:hover:bg-transparent";
  return (
    <>
      <button ref={anchor} type="button" aria-label={`${label} actions`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-ui-xs text-ui-tertiary hover:bg-ui-subtle hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
        <MoreHorizontal size={16} strokeWidth={1.5} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={container} label={`${label} actions`} width={160}>
        <div role="menu" className="-m-2 flex flex-col">
          <button role="menuitem" type="button" autoFocus disabled={!canAdd} className={item} onClick={() => { onDuplicate(); setOpen(false); }}><Copy size={14} aria-hidden />Duplicate</button>
          <button role="menuitem" type="button" disabled={!canRemove} className={cx(item, "text-ui-danger")} onClick={() => { onDelete(); setOpen(false); }}><Trash2 size={14} aria-hidden />Delete</button>
        </div>
      </Popover>
    </>
  );
}

/**
 * Array (list) field (DESIGN.md §6): rows in a 1px divider container with grip, summary and a kebab menu
 * (duplicate, delete); rows expand to edit their sub-fields; "Add item" ghost button. Reorder by dragging the
 * grip or with Alt+↑/↓. Honors min/max item counts and defaultItemProps.
 */
export function ArrayField(p: BuiltinFieldProps<ArrayDef, Array<Record<string, unknown>> | undefined | null>) {
  const s = useFieldState(p);
  const items = Array.isArray(p.value) ? p.value : [];
  const keys = useRef<string[]>([]);
  while (keys.current.length < items.length) keys.current.push(newKey());
  keys.current.length = items.length;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const locked = s.readOnly || s.disabled;
  const canAdd = !locked && (p.field.max === undefined || items.length < p.field.max);
  const canRemove = !locked && (p.field.min === undefined || items.length > p.field.min);
  const label = p.field.label ?? p.name;

  const set = (next: Array<Record<string, unknown>>) => p.onChange(next);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it!);
    const k = [...keys.current];
    const [kk] = k.splice(from, 1);
    k.splice(to, 0, kk!);
    keys.current = k;
    set(next);
  };
  const add = () => {
    const d = typeof p.field.defaultItemProps === "function" ? p.field.defaultItemProps(items.length) : (p.field.defaultItemProps ?? {});
    const key = newKey();
    keys.current = [...keys.current, key];
    set([...items, { ...d }]);
    setOpenKey(key);
  };
  const summary = (it: Record<string, unknown>, i: number): ReactNode => {
    const s2 = p.field.getItemSummary?.(it, i);
    return s2 === undefined || s2 === null || s2 === "" ? `Item ${i + 1}` : s2;
  };
  const onRowKey = (e: KeyboardEvent, i: number) => {
    if (!e.altKey || locked) return;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const to = i + (e.key === "ArrowUp" ? -1 : 1);
      move(i, to);
      requestAnimationFrame(() => (document.querySelector(`[data-pk-array-row="${s.id}-${to}"] [data-pk-row-toggle]`) as HTMLElement | null)?.focus());
    }
  };

  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} group description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly}
      aside={<span className="font-ui-mono text-ui-helper text-ui-tertiary tabular-nums">{items.length}{p.field.max !== undefined ? `/${p.field.max}` : ""}</span>}>
      <div role={items.length ? "list" : "group"} aria-labelledby={`${s.id}-label`} data-disabled={s.disabled || undefined} className={cx("overflow-hidden rounded-ui-sm border border-ui-divider bg-ui-panel data-disabled:bg-ui-sunken", s.error && "border-ui-danger", items.length === 0 && "border-dashed")}>
        {items.length === 0 ? <p className="px-3 py-2.5 text-ui-body text-ui-tertiary">No items yet</p> : null}
        {items.map((it, i) => {
          const key = keys.current[i]!;
          const open = openKey === key;
          return (
            <div
              key={key}
              role="listitem"
              data-pk-array-row={`${s.id}-${i}`}
              data-drag-over={dragOver === i && dragFrom !== null && dragFrom !== i ? "" : undefined}
              className={cx("border-b border-ui-divider last:border-b-0 data-drag-over:shadow-[inset_0_2px_0_var(--pagekit-ui-accent)]", dragFrom === i && "opacity-50")}
              onDragOver={(e: DragEvent) => { if (dragFrom !== null) { e.preventDefault(); setDragOver(i); } }}
              onDrop={(e: DragEvent) => { e.preventDefault(); if (dragFrom !== null) move(dragFrom, i); setDragFrom(null); setDragOver(null); }}
            >
              <div className={cx("group flex h-9 items-center gap-1 pr-1 pl-1", open ? "bg-ui-subtle" : "hover:bg-ui-subtle")}>
                <span
                  draggable={!locked}
                  aria-hidden
                  onDragStart={(e: DragEvent) => { setDragFrom(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); }}
                  onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                  className={cx("inline-flex h-6 w-5 shrink-0 items-center justify-center text-ui-tertiary", locked ? "opacity-40" : "cursor-grab hover:text-ui-text")}
                >
                  <GripVertical size={14} strokeWidth={1.5} />
                </span>
                <button
                  type="button"
                  data-pk-row-toggle=""
                  aria-expanded={open}
                  aria-label={`${typeof summary(it, i) === "string" ? summary(it, i) : `Item ${i + 1}`}. Alt+Arrow keys to reorder`}
                  onClick={() => setOpenKey(open ? null : key)}
                  onKeyDown={(e) => onRowKey(e, i)}
                  className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-ui-xs px-1 text-left text-ui-body text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent"
                >
                  <ChevronRight size={14} strokeWidth={1.5} aria-hidden className={cx("shrink-0 text-ui-tertiary transition-transform duration-120", open && "rotate-90")} />
                  <span className="truncate">{summary(it, i)}</span>
                </button>
                {locked ? null : <ItemMenu label={`Item ${i + 1}`} canAdd={canAdd} canRemove={canRemove} onDuplicate={() => { const k = newKey(); const nk = [...keys.current]; nk.splice(i + 1, 0, k); keys.current = nk; const n = [...items]; n.splice(i + 1, 0, structuredClone(it)); set(n); }} onDelete={() => { keys.current = keys.current.filter((_, j) => j !== i); set(items.filter((_, j) => j !== i)); }} />}
              </div>
              {open ? (
                <div className="border-t border-ui-divider px-3 py-3">
                  <SubFields fields={p.field.arrayFields} value={it} base={`${p.name}[${i}]`} readOnly={locked} onChange={(v) => set(items.map((x, j) => (j === i ? v : x)))} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {locked ? null : (
        <button type="button" disabled={!canAdd} onClick={add} onBlur={s.onBlur}
          className="inline-flex h-8 items-center gap-1.5 self-start rounded-ui-sm px-2 text-ui-body font-medium text-ui-secondary hover:bg-ui-subtle hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:cursor-not-allowed disabled:opacity-50">
          <Plus size={14} strokeWidth={1.75} aria-hidden />Add item
        </button>
      )}
      <span className="sr-only" aria-live="polite">{label}: {items.length} items</span>
    </FieldShell>
  );
}

/** Object field: collapsible group with an indented 1px left rule (DESIGN.md §6). */
export function ObjectField(p: BuiltinFieldProps<ObjectDef, Record<string, unknown> | undefined | null>) {
  const s = useFieldState(p);
  const [open, setOpen] = useState(true);
  return (
    <div className="flex flex-col gap-(--pagekit-ui-label-gap)" data-pk-field={p.name} data-error={s.error ? "" : undefined}>
      <button type="button" id={s.id} aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="-mx-1 flex h-6 items-center gap-1 self-start rounded-ui-xs px-1 text-ui-label font-medium text-ui-secondary hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
        <ChevronRight size={14} strokeWidth={1.5} aria-hidden className={cx("transition-transform duration-120", open && "rotate-90")} />
        {p.field.label ?? humanizeLocal(p.name)}
      </button>
      {open ? (
        <div role="group" aria-labelledby={s.id} className={cx("ml-1.5 border-l border-ui-divider pl-3", s.disabled && "opacity-60")}>
          <SubFields fields={p.field.objectFields} value={p.value ?? {}} base={p.name} readOnly={s.readOnly || s.disabled} onChange={(v) => p.onChange(v)} />
        </div>
      ) : null}
      {s.rules.description ? <p className="text-ui-helper text-ui-tertiary">{s.rules.description}</p> : null}
    </div>
  );
}
