"use client";
import { defineField, isSafeHref, linkProps, type FieldRenderProps, type LinkValue } from "@pagekitjs/core";
import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import { cx, helperClass, iconButtonClass, inputClass, PillToggle, Popover } from "./ui";

export { isSafeHref, linkProps, type LinkValue };
export interface LinkOptions {
  /** Internal pages offered as suggestions (the Transport-backed page picker lands with the editor shell, Phase 3). */
  pages?: { title: string; path: string }[];
  /** Show the anchor / rel / title section (default true). */
  advanced?: boolean;
}
const REL = ["nofollow", "sponsored", "ugc"] as const;

const SAFE = /^(https?:|mailto:|tel:|\/|#)/i;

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
  const [more, setMore] = useState(!!(value?.anchor || value?.rel || value?.title));
  const set = (patch: Partial<LinkValue>) => {
    const next: LinkValue = { ...v, ...patch };
    for (const k of ["anchor", "rel", "title"] as const) if (!next[k]) delete next[k];
    onChange(next.href || next.anchor ? next : null);
  };
  const rels = new Set((v.rel ?? "").split(/\s+/).filter(Boolean));
  const toggleRel = (r: string, on: boolean) => { if (on) rels.add(r); else rels.delete(r); set({ rel: [...rels].join(" ") }); };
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
      {field.advanced === false ? null : (
        <>
          <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)}
            className="flex items-center gap-1 self-start text-ui-helper font-medium text-ui-secondary hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" className={cx("transition-transform duration-120", more && "rotate-90")}><path d="M6 4l4 4-4 4" /></svg>
            Advanced
          </button>
          {more ? (
            <div className="flex flex-col gap-2 border-l border-ui-divider pl-3" data-pk-link-advanced="">
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 font-ui-mono text-ui-body text-ui-tertiary">#</span>
                <input aria-label={`${field.label ?? name}: anchor`} className={cx(inputClass, "pl-5 font-ui-mono")} placeholder="section-id" value={(v.anchor ?? "").replace(/^#/, "")} readOnly={readOnly}
                  onChange={(e) => set({ anchor: e.currentTarget.value.trim().replace(/^#/, "").replace(/[^\w-]/g, "-") })} />
              </div>
              <input aria-label={`${field.label ?? name}: title`} className={inputClass} placeholder="Tooltip / accessible title" value={v.title ?? ""} readOnly={readOnly} onChange={(e) => set({ title: e.currentTarget.value })} />
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {REL.map((r) => (
                  <span key={r} className="flex items-center gap-1.5 text-ui-helper text-ui-secondary">
                    <PillToggle label={`rel ${r}`} checked={rels.has(r)} disabled={readOnly} onChange={(on) => toggleRel(r, on)} />{r}
                  </span>
                ))}
              </div>
              {v.target === "_blank" ? <span className={helperClass}>New-tab links get rel="noopener noreferrer".</span> : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export const linkValue = z.object({
  href: z.string().regex(SAFE, "unsafe link").or(z.literal("")),
  target: z.enum(["_self", "_blank"]).optional(),
  anchor: z.string().regex(/^[\w-]+$/).optional(),
  rel: z.string().regex(/^[a-z ]*$/).optional(),
  title: z.string().max(200).optional(),
}).nullable();

export const linkField = defineField<LinkValue | null, LinkOptions>({
  type: "link",
  label: "Link",
  defaultValue: null,
  options: z.object({ pages: z.array(z.object({ title: z.string(), path: z.string() })).optional(), advanced: z.boolean().optional() }),
  value: linkValue,
  render: LinkInput,
});
