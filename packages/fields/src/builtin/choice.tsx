"use client";
import { Check, ChevronDown } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { FieldShell, humanize, rowLayout, useFieldPortal } from "../shell";
import { allIcons, segmentIcon } from "../segment-icons";
import { cx, PillToggle, Popover, segCellClass, segTrackClass } from "../ui";
import { useFieldState, type BuiltinFieldProps } from "./common";
import { controlClass } from "./text";

type Option = { label: string; value: unknown; icon?: string };
type ChoiceDef = { type: "select" | "radio"; label?: string; options: Option[] };

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Select: a button + listbox popover in the scoped portal (DESIGN.md §6), full keyboard support. */
export function SelectField(p: BuiltinFieldProps<ChoiceDef & { type: "select" }>) {
  const s = useFieldState(p);
  const container = useFieldPortal();
  const anchor = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const options = p.field.options ?? [];
  const selected = options.findIndex((o) => same(o.value, p.value));
  const [active, setActive] = useState(Math.max(0, selected));
  const locked = s.readOnly || s.disabled;
  const typed = useRef({ q: "", t: 0 });

  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    p.onChange(o.value);
    setOpen(false);
    anchor.current?.focus();
  };
  const show = () => {
    if (locked) return;
    setActive(Math.max(0, selected));
    setOpen(true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (locked) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
    else if (e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { q: (now - typed.current.t < 600 ? typed.current.q : "") + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.q));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} layout={rowLayout(s.rules, "inline")} width={s.rules.width}>
      <button
        ref={anchor}
        id={s.id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-invalid={s.error ? true : undefined}
        aria-readonly={s.readOnly || undefined}
        disabled={s.disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        onBlur={s.onBlur}
        data-readonly={s.readOnly || undefined}
        className={cx(
          controlClass,
          "flex h-(--pagekit-ui-control-h) items-center justify-between gap-2 px-2 text-left data-readonly:border-transparent data-readonly:bg-transparent",
          open && "border-ui-accent ring-2 ring-ui-accent/25",
        )}
      >
        <span className={cx("truncate", selected < 0 && "text-ui-tertiary")}>{selected >= 0 ? options[selected]!.label : "Select…"}</span>
        {s.readOnly ? null : <ChevronDown size={14} strokeWidth={1.5} aria-hidden className={cx("shrink-0 text-ui-tertiary transition-transform duration-120", open && "rotate-180")} />}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={container} label={`${p.field.label ?? p.name} options`} width={anchor.current?.offsetWidth ?? 264}>
        <ul id={listId} role="listbox" aria-labelledby={s.id} className="-m-2 max-h-64 overflow-y-auto" onKeyDown={onKey}>
          {options.map((o, i) => (
            <li
              key={String(i)}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === selected}
              data-active={i === active || undefined}
              onPointerMove={() => setActive(i)}
              onClick={() => choose(i)}
              className="flex h-7 cursor-default items-center justify-between gap-2 rounded-ui-xs px-2 text-ui-body text-ui-text data-active:bg-ui-subtle aria-selected:font-medium"
            >
              <span className="truncate">{o.label}</span>
              {i === selected ? <Check size={14} strokeWidth={2} aria-hidden className="text-ui-accent-text" /> : null}
            </li>
          ))}
        </ul>
      </Popover>
    </FieldShell>
  );
}

/**
 * Radio (fields v2):
 * - exactly two boolean options (the manifest `toggle` sugar compiles to On/Off): a toggle switch in an inline row;
 * - up to 4 short options: a segmented control (sunken track, filled active cell). Options with an `icon` (or
 *   well-known values such as left/center/right) render icon-only cells, named by their label;
 * - otherwise a vertical radio list.
 * Arrow keys move and select (roving tabindex), per the WAI-ARIA radio group pattern.
 */
export function RadioField(p: BuiltinFieldProps<ChoiceDef & { type: "radio" }>) {
  const s = useFieldState(p);
  const options = p.field.options ?? [];
  const selected = options.findIndex((o) => same(o.value, p.value));
  const locked = s.readOnly || s.disabled;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const isSwitch = options.length === 2 && options.some((o) => o.value === true) && options.some((o) => o.value === false);
  const icons = !isSwitch && options.length <= 6 && allIcons(options);
  const segmented = icons || (options.length <= 4 && options.every((o) => o.label.length <= 12));
  if (isSwitch) {
    const on = p.value === true;
    return (
      <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} layout={rowLayout(s.rules, "inline")}>
        <span className="flex h-(--pagekit-ui-control-h) items-center">
          <PillToggle id={s.id} label={p.field.label ?? humanize(p.name)} checked={on} disabled={locked} onChange={(v) => { p.onChange(v); s.onBlur(); }} />
        </span>
      </FieldShell>
    );
  }
  const move = (e: KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d || locked) return;
    e.preventDefault();
    const n = (i + d + options.length) % options.length;
    p.onChange(options[n]!.value);
    refs.current[n]?.focus();
  };
  return (
    <FieldShell label={p.field.label} name={p.name} htmlFor={s.id} group description={s.rules.description} required={s.rules.required} error={s.error} readOnly={s.readOnly} layout={segmented ? rowLayout(s.rules, "inline") : "stacked"}>
      <div
        role="radiogroup"
        aria-labelledby={`${s.id}-label`}
        aria-invalid={s.error ? true : undefined}
        aria-disabled={s.disabled || undefined}
        data-disabled={s.disabled || undefined}
        data-pk-segmented={segmented ? (icons ? "icon" : "text") : undefined}
        className={segmented ? cx(segTrackClass, "h-(--pagekit-ui-segmented-h)", s.error && "ring-1 ring-ui-danger") : "flex flex-col gap-1"}
      >
        {options.map((o, i) => {
          const on = i === selected;
          return (
            <button
              key={String(i)}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={icons ? o.label : undefined}
              title={icons ? o.label : undefined}
              tabIndex={on || (selected < 0 && i === 0) ? 0 : -1}
              disabled={s.disabled}
              onClick={() => !locked && p.onChange(o.value)}
              onKeyDown={(e) => move(e, i)}
              onBlur={s.onBlur}
              className={
                segmented
                  ? cx(segCellClass, "text-ui-label", icons && "aria-checked:text-ui-accent-text!")
                  : "group flex h-7 items-center gap-2 rounded-ui-xs px-1 text-left text-ui-body text-ui-text hover:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:cursor-not-allowed disabled:text-ui-tertiary"
              }
            >
              {segmented ? (
                icons ? segmentIcon(o, true) : o.label
              ) : (
                <>
                  <span aria-hidden className="grid size-4 place-items-center rounded-ui-full border border-ui-border-input bg-ui-panel group-hover:border-ui-tertiary group-aria-checked:border-ui-accent">
                    <span className="size-2 rounded-ui-full bg-ui-accent opacity-0 group-aria-checked:opacity-100" />
                  </span>
                  {o.label}
                </>
              )}
            </button>
          );
        })}
      </div>
    </FieldShell>
  );
}
