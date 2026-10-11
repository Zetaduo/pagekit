"use client";
import { safeLinkItems, type LinkItem, type LinkProvider } from "@pagekitjs/core";
import { useEffect, useRef, useState } from "react";
import { helperClass, inputClass, Segmented } from "./ui";

/** Lazy chunk of the link field (#36): the provider tabs, async search and grouped results. */
const providerFor = (all: readonly LinkProvider[], id: string | undefined) => all.find((p) => p.id === id);
const SAFE_THUMB = /^(https?:|\/|data:image\/)/i;

/** Async provider search: debounced, cancelled on change (AbortSignal), cursor-paged ("Load more"). */
function useLinkSearch(provider: LinkProvider | undefined, query: string, enabled: boolean) {
  const [state, setState] = useState<{ items: LinkItem[]; cursor?: string | undefined; loading: boolean; error: boolean }>({ items: [], loading: false, error: false });
  const ctrl = useRef<AbortController | null>(null);
  const run = (cursor: string | undefined, append: boolean) => {
    if (!provider) return;
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState((s) => ({ ...s, loading: true, error: false, ...(append ? {} : { items: [], cursor: undefined }) }));
    provider.search({ query, signal: c.signal, ...(cursor ? { cursor } : {}) }).then(
      (r) => { if (!c.signal.aborted) setState((s) => ({ items: [...(append ? s.items : []), ...safeLinkItems(r.items ?? [])], cursor: r.cursor, loading: false, error: false })); },
      () => { if (!c.signal.aborted) setState((s) => ({ ...s, loading: false, error: true })); },
    );
  };
  useEffect(() => {
    if (!enabled || !provider) return;
    const t = setTimeout(() => run(undefined, false), query ? 200 : 0);
    return () => { clearTimeout(t); ctrl.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, provider, query]);
  return { ...state, more: () => { if (state.cursor) run(state.cursor, true); } };
}

const groupItems = (items: readonly LinkItem[]) => {
  const groups = new Map<string, LinkItem[]>();
  for (const i of items) { const g = i.group ?? ""; groups.set(g, [...(groups.get(g) ?? []), i]); }
  return [...groups];
};

/** The grouped link picker body (#36): a tab per provider, async search, grouped results, Load more. */
export default function LinkPickerPanel({ providers, initial, onPick }: {
  providers: readonly LinkProvider[];
  initial: string | undefined;
  onPick: (item: LinkItem) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<string>(providerFor(providers, initial)?.id ?? providers[0]!.id);
  const [q, setQ] = useState("");
  const provider = providerFor(providers, tab) ?? providers[0];
  const r = useLinkSearch(provider, q, true);
  const options = () => [...(list.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
  const onListKey = (e: React.KeyboardEvent) => {
    const all = options();
    const i = all.indexOf(e.target as HTMLElement);
    if (e.key === "ArrowDown") { e.preventDefault(); all[Math.min(i + 1, all.length - 1)]?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) search.current?.focus(); else all[i - 1]?.focus(); }
  };
  const name = provider?.label ?? "links";
  return (
        <div data-pk-link-picker="" data-pk-provider={provider?.id} className="flex flex-col gap-2">
          {providers.length > 1 ? (
            <Segmented size="sm" label="Link source" value={tab} onChange={(t) => { setTab(t); setQ(""); }}
              options={providers.map((p) => ({ value: p.id, label: p.label }))} />
          ) : null}
          <input ref={search} autoFocus aria-label={`Search ${name}`} className={inputClass} placeholder={`Search ${name.toLowerCase()}`} value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
            onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); options()[0]?.focus(); } }} />
          <div ref={list} role="listbox" aria-label={name} aria-busy={r.loading || undefined} className="pk-scroll -mx-1 max-h-64 overflow-y-auto px-1" onKeyDown={onListKey}>
            {groupItems(r.items).map(([g, items]) => (
              <div key={g || "_"} role="group" aria-label={g || name} data-pk-link-group={g || undefined}>
                {g ? <div aria-hidden className="px-2 pt-2 pb-1 text-[10px] font-semibold tracking-wide text-ui-tertiary uppercase">{g}</div> : null}
                {items.map((i) => (
                  <button key={`${i.ref.provider}:${i.ref.id}`} type="button" role="option" aria-selected={false}
                    onClick={() => onPick(i)}
                    className="flex w-full items-center gap-2 rounded-ui-sm px-2 py-1.5 text-left hover:bg-ui-subtle focus-visible:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
                    {i.thumb && SAFE_THUMB.test(i.thumb) ? <img src={i.thumb} alt="" className="size-7 shrink-0 rounded-ui-xs bg-ui-sunken object-cover" /> : null}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-ui-body text-ui-text">{i.title}</span>
                      <span className="truncate font-ui-mono text-ui-helper text-ui-tertiary">{i.subtitle ?? i.href}</span>
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          {r.loading ? <p className={helperClass}>Loading…</p> : null}
          {!r.loading && !r.error && r.items.length === 0 ? <p className={helperClass}>{q ? "No results" : "Nothing here yet"}</p> : null}
          {r.error ? <p role="alert" className="text-ui-helper text-ui-danger">Couldn’t load {name.toLowerCase()}</p> : null}
          {r.cursor && !r.loading ? <button type="button" onClick={r.more} className="self-start text-ui-helper font-medium text-ui-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">Load more</button> : null}
          <p className={helperClass}>Or type any URL in the field.</p>
        </div>
  );
}
