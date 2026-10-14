"use client";
import { defineField, isSafeHref, linkProps, pagePath, pagesLinkProvider, type FieldRenderProps, type LinkItem, type LinkProvider, type LinkValue } from "@pagekitjs/core";
import { lazy, Suspense, useId, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { cx, helperClass, iconButtonClass, inputClass, PillToggle, Popover } from "./ui";

export { isSafeHref, linkProps, type LinkValue };
export interface LinkOptions {
  /** Internal pages offered as suggestions (the Transport-backed page picker lands with the editor shell, Phase 3). */
  pages?: { title: string; path: string }[];
  /** Show the anchor / rel / title section (default true). */
  advanced?: boolean;
  /** Link provider ids offered by the picker, in order (default: all the editor's providers). */
  providers?: string[];
}
const REL = ["nofollow", "sponsored", "ugc"] as const;

const SAFE = /^(https?:|mailto:|tel:|\/|#)/i;

export { pagePath };

const LinkPickerPanel = lazy(() => import("./link-picker"));

/** The link picker trigger + popover; the body is a lazy chunk (size budget). */
function LinkPicker({ providers, initial, onPick, container, label }: {
  providers: readonly LinkProvider[];
  initial: string | undefined;
  onPick: (item: LinkItem) => void;
  container: HTMLElement | null;
  label: string;
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button ref={anchor} type="button" aria-label={`${label}: choose link`} aria-haspopup="dialog" aria-expanded={open} data-pk-link-open="" className={iconButtonClass} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2.75 4h10.5M2.75 8h10.5M2.75 12h6.5" /></svg>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={container} label={`${label}: link sources`} width={300}>
        {open ? (
          <Suspense fallback={<p className={helperClass}>Loading…</p>}>
            <LinkPickerPanel providers={providers} initial={initial} onPick={(i) => { onPick(i); setOpen(false); }} />
          </Suspense>
        ) : null}
      </Popover>
    </>
  );
}

export function LinkInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<LinkValue | null, LinkOptions>) {
  const id = useId();
  const listPages = ctx.transport?.listPages;
  const allProviders = ctx.transport?.links;
  const providers = useMemo(() => {
    const all = allProviders?.length ? allProviders : listPages ? [pagesLinkProvider(listPages)] : [];
    return field.providers ? field.providers.map((pid) => all.find((p) => p.id === pid)).filter((p): p is LinkProvider => !!p) : all;
  }, [allProviders, listPages, field.providers]);
  const v = value ?? { href: "" };
  const [more, setMore] = useState(!!(value?.anchor || value?.rel || value?.title));
  const set = (patch: Partial<LinkValue>) => {
    const next: LinkValue = { ...v, ...patch };
    for (const k of ["anchor", "rel", "title", "ref"] as const) if (!next[k]) delete next[k];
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
        onChange={(e) => set({ href: e.currentTarget.value.trim(), ref: undefined })}
      />
      {providers.length && !readOnly ? <LinkPicker providers={providers} initial={v.ref?.provider} container={ctx.portalContainer} label={field.label ?? name} onPick={(i) => set({ href: i.href, ref: i.ref })} /> : null}
      </div>
      {v.ref ? (
        <div className="flex items-center justify-between gap-2" data-pk-link-ref={v.ref.provider}>
          <span className={cx(helperClass, "truncate")}>Linked to {providers.find((p) => p.id === v.ref?.provider)?.label ?? v.ref.provider}</span>
          {!readOnly ? <button type="button" onClick={() => set({ ref: undefined })} aria-label={`${field.label ?? name}: unlink from ${v.ref.provider}`} className="text-ui-helper font-medium text-ui-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">Unlink</button> : null}
        </div>
      ) : null}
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
  ref: z.object({ provider: z.string().min(1), id: z.string().min(1) }).optional(),
}).nullable();

export const linkField = defineField<LinkValue | null, LinkOptions>({
  type: "link",
  label: "Link",
  defaultValue: null,
  options: z.object({ pages: z.array(z.object({ title: z.string(), path: z.string() })).optional(), advanced: z.boolean().optional(), providers: z.array(z.string()).optional() }),
  value: linkValue,
  render: LinkInput,
});
