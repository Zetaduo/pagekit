"use client";
import { defineField, type FieldRenderProps } from "@pagekit/core";
import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import { cx, helperClass, iconButtonClass, inputClass, PillToggle, Popover } from "./ui";

export interface LinkValue { href: string; target?: "_self" | "_blank" }
export interface LinkOptions {
  /** Internal pages offered as suggestions (the Transport-backed page picker lands with the editor shell, Phase 3). */
  pages?: { title: string; path: string }[];
}

const SAFE = /^(https?:|mailto:|tel:|\/|#)/i;
export const isSafeHref = (href: string) => SAFE.test(href.trim());

/** Page path for a slug: "home" → "/home", "/a/b" stays; the slug "" or "/" maps to "/". */
export const pagePath = (slug: string) => `/${slug.replace(/^\/+/, "")}`;

function PagePicker({ list, onPick, container, label }: {
  list: NonNullable<NonNullable<FieldRenderProps["ctx"]["transport"]>["listPages"]>;
  onPick: (path: string) => void;
  container: HTMLElement | null;
  label: string;
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [pages, setPages] = useState<Array<{ id: string; title: string; slug: string }> | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = setTimeout(() => {
      list(q ? { search: q } : undefined).then((p) => live && (setPages(p), setError(false)), () => live && setError(true));
    }, q ? 200 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [open, q, list]);
  return (
    <>
      <button ref={anchor} type="button" aria-label={`${label}: choose page`} aria-expanded={open} className={iconButtonClass} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 1.75h5.5L12.25 4.5v9.75H4z" /><path d="M9.25 1.75V4.75h3" /></svg>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={container} label={`${label} pages`}>
        <input autoFocus aria-label="Search pages" className={inputClass} placeholder="Search pages" value={q} onChange={(e) => setQ(e.currentTarget.value)} />
        <ul role="listbox" aria-label="Pages" className="mt-2 max-h-56 overflow-y-auto">
          {(pages ?? []).map((p) => (
            <li key={p.id}>
              <button type="button" role="option" aria-selected={false} onClick={() => { onPick(pagePath(p.slug)); setOpen(false); }}
                className="flex w-full flex-col items-start rounded-ui-sm px-2 py-1.5 text-left hover:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
                <span className="text-ui-body text-ui-text">{p.title || p.slug}</span>
                <span className="font-ui-mono text-ui-helper text-ui-tertiary">{pagePath(p.slug)}</span>
              </button>
            </li>
          ))}
        </ul>
        {pages === null && !error ? <p className={cx(helperClass, "mt-2")}>Loading…</p> : null}
        {pages?.length === 0 ? <p className={cx(helperClass, "mt-2")}>No pages found</p> : null}
        {error ? <p role="alert" className="mt-2 text-ui-helper text-ui-danger">Couldn’t load pages</p> : null}
      </Popover>
    </>
  );
}

export function LinkInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<LinkValue | null, LinkOptions>) {
  const id = useId();
  const list = ctx.transport?.listPages;
  const v = value ?? { href: "" };
  const set = (patch: Partial<LinkValue>) => {
    const next = { ...v, ...patch };
    onChange(next.href ? next : null);
  };
  const bad = v.href !== "" && !isSafeHref(v.href);
  return (
    <div className="flex flex-col gap-2" data-pk-field="link">
      <div className="flex items-center gap-1">
      <input
        id={id}
        aria-label={field.label ?? name}
        aria-invalid={bad || undefined}
        list={field.pages?.length ? `${id}-pages` : undefined}
        className={cx(inputClass, bad && "border-ui-danger")}
        placeholder="https://… or /page"
        value={v.href}
        readOnly={readOnly}
        onChange={(e) => set({ href: e.currentTarget.value.trim() })}
      />
      {list && !readOnly ? <PagePicker list={list} container={ctx.portalContainer} label={field.label ?? name} onPick={(href) => set({ href })} /> : null}
      </div>
      {field.pages?.length ? (
        <datalist id={`${id}-pages`}>{field.pages.map((p) => <option key={p.path} value={p.path}>{p.title}</option>)}</datalist>
      ) : null}
      {bad ? <span className="text-ui-helper text-ui-danger">Use http(s), mailto, tel, / or # links</span> : null}
      <div className="flex items-center justify-between">
        <span className={helperClass}>Open in new tab</span>
        <PillToggle label="Open in new tab" checked={v.target === "_blank"} disabled={readOnly} onChange={(on) => set({ target: on ? "_blank" : "_self" })} />
      </div>
    </div>
  );
}

export const linkValue = z.object({ href: z.string().regex(SAFE, "unsafe link"), target: z.enum(["_self", "_blank"]).optional() }).nullable();

export const linkField = defineField<LinkValue | null, LinkOptions>({
  type: "link",
  label: "Link",
  defaultValue: null,
  options: z.object({ pages: z.array(z.object({ title: z.string(), path: z.string() })).optional() }),
  value: linkValue,
  render: LinkInput,
});
