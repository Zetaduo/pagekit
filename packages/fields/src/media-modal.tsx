"use client";
import type { MediaAdapter, MediaItem } from "@pagekitjs/core";
import { File as FileIcon, Film, Link2, Search, Trash2, Upload, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { FocalPicker } from "./image";
import type { MediaPickOptions, MediaSource } from "./media";
import { cx, helperClass, iconButtonClass, inputClass, Labeled, Modal } from "./ui";

/*
 * Media library modal (#22). Lazy chunk: loaded the first time a picker opens.
 * Tabs: Library (search, grid, load more, details pane with alt/focal/delete), Upload (pick or drop, per-file
 * progress + cancel), From link (URL + preview), plus host-supplied sources. Files can be dropped anywhere in
 * the dialog. Selection resolves `pick()`.
 */

const btn = "inline-flex h-8 items-center justify-center gap-1.5 rounded-ui-sm px-3 text-ui-body font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:opacity-50";
const primary = cx(btn, "bg-ui-primary text-ui-on-primary hover:opacity-90");
const outline = cx(btn, "border border-ui-border-input bg-ui-panel text-ui-text hover:border-ui-tertiary");

const kb = (n?: number) => (n === undefined ? "" : n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const accepts = (accept: string[] | undefined, item: MediaItem) =>
  !accept?.length || accept.some((a) => (a.endsWith("/") ? (item.mime ?? `${item.type}/`).startsWith(a) || `${item.type}/` === a : item.mime === a || a === `${item.type}/*`));
const fileMatches = (accept: string[], file: File) => {
  const t = file.type || "";
  return !accept.length || accept.some((a) => (a.endsWith("/") ? t.startsWith(a) : a.endsWith("/*") ? t.startsWith(a.slice(0, -1)) : t === a));
};
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");
const dragHasFiles = (dt: DataTransfer | null) => {
  const types = dt ? Array.from(dt.types) : [];
  return types.includes("Files") || types.includes("application/x-moz-file");
};

interface UploadRow { key: string; name: string; progress: number; status: "uploading" | "done" | "error" | "cancelled"; error?: string; abort: AbortController }

export interface MediaModalProps {
  open: boolean;
  media: MediaAdapter;
  container: HTMLElement | null;
  options: MediaPickOptions;
  sources?: MediaSource[];
  onClose(): void;
  onSelect(items: MediaItem[]): void;
}

export default function MediaModal({ open, media, container, options, sources = [], onClose, onSelect }: MediaModalProps) {
  const id = useId();
  const accept = options.accept ?? ["image/"];
  const tabs: Array<{ id: string; label: string; icon?: ReactNode }> = [
    { id: "library", label: "Library" },
    ...(media.upload ? [{ id: "upload", label: "Upload", icon: <Upload size={14} strokeWidth={1.5} aria-hidden /> }] : []),
    ...(media.addFromUrl ? [{ id: "link", label: "From link", icon: <Link2 size={14} strokeWidth={1.5} aria-hidden /> }] : []),
    ...sources.map((s) => ({ id: `src:${s.id}`, label: s.label, icon: s.icon })),
  ];
  const [tab, setTab] = useState("library");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const req = useRef(0);

  const load = useCallback(async (more = false) => {
    const n = ++req.current;
    setLoading(true);
    setError(null);
    try {
      const type = accept.length === 1 && accept[0] === "image/" ? "image" : accept.length === 1 && accept[0] === "video/" ? "video" : undefined;
      const p = await media.list({ ...(search ? { search } : {}), ...(type ? { type } : {}), ...(more && cursor ? { cursor } : {}), limit: 40 });
      if (n !== req.current) return;
      setItems((cur) => (more ? [...cur, ...p.items] : p.items));
      setCursor(p.cursor);
    } catch (e) {
      if (n === req.current) setError(errText(e));
    } finally {
      if (n === req.current) setLoading(false);
    }
  }, [media, search, cursor, accept.join(",")]);

  // (Re)load on open and when the search settles.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => void load(false), search ? 200 : 0);
    return () => clearTimeout(t);
  }, [open, search, media]);
  useEffect(() => { if (!open) { setSelected([]); setTab("library"); setSearch(""); } }, [open]);

  const visible = items.filter((i) => accepts(accept, i));
  const current = visible.find((i) => i.id === selected.at(-1));
  const toggle = (it: MediaItem) => setSelected((s) => (options.multiple ? (s.includes(it.id) ? s.filter((x) => x !== it.id) : [...s, it.id]) : [it.id]));
  const patchItem = (next: MediaItem) => setItems((cur) => cur.map((i) => (i.id === next.id ? next : i)));
  const added = (it: MediaItem) => {
    setItems((cur) => [it, ...cur.filter((i) => i.id !== it.id)]);
    setSelected((s) => (options.multiple ? [...s, it.id] : [it.id]));
  };
  const chosen = visible.filter((i) => selected.includes(i.id));
  const missingAlt = options.requireAlt && chosen.some((i) => i.type === "image" && !i.alt?.trim());
  const confirm = () => { if (chosen.length && !missingAlt) onSelect(chosen); };

  // Upload tab
  const [uploads, setUploads] = useState<UploadRow[]>([]);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const setRow = (key: string, patch: Partial<UploadRow>) => setUploads((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const uploadFiles = async (files: File[]) => {
    if (!media.upload || !files.length) return;
    setTab("upload");
    const results: Array<MediaItem | null> = new Array(files.length).fill(null);
    await Promise.all(files.map(async (file, i) => {
      const key = `${Date.now()}-${i}-${file.name}`;
      const abort = new AbortController();
      if (!fileMatches(accept, file)) {
        const error = `Unsupported file type "${file.type || "unknown"}"`;
        setUploads((rows) => [{ key, name: file.name, progress: 1, status: "error", error, abort }, ...rows]);
        setStatus(`${file.name} failed`);
        return;
      }
      setUploads((rows) => [{ key, name: file.name, progress: 0, status: "uploading", abort }, ...rows]);
      setStatus(`Uploading ${file.name}`);
      try {
        const it = await media.upload!(file, { signal: abort.signal, onProgress: (p) => setRow(key, { progress: p }) });
        setRow(key, { status: "done", progress: 1 });
        setStatus(`${file.name} uploaded`);
        added(it);
        results[i] = it;
      } catch (e) {
        const cancelled = (e as { name?: string })?.name === "AbortError";
        setRow(key, { status: cancelled ? "cancelled" : "error", ...(cancelled ? {} : { error: errText(e) }) });
        setStatus(cancelled ? `${file.name} cancelled` : `${file.name} failed`);
      }
    }));
    const done = results.filter((it): it is MediaItem => !!it);
    if (done.length) {
      const ids = done.map((it) => it.id);
      setSelected((s) => (options.multiple ? [...new Set([...s, ...ids])] : [ids[ids.length - 1]!]));
    }
    if (done.length === files.length) setTab("library");
  };

  const onDragEnter = (e: React.DragEvent) => {
    if (!media.upload || !dragHasFiles(e.dataTransfer)) return;
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(true);
  };
  const onDragOver = (e: React.DragEvent) => {
    if (!media.upload || !dragHasFiles(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
  };
  const onDrop = (e: React.DragEvent) => {
    if (!media.upload) return;
    e.preventDefault();
    setDrag(false);
    void uploadFiles(Array.from(e.dataTransfer.files ?? []));
  };

  // Link tab
  const [url, setUrl] = useState("");
  const [linkAlt, setLinkAlt] = useState("");
  const [linkErr, setLinkErr] = useState<string | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const addLink = async () => {
    if (!media.addFromUrl || !url.trim()) return;
    setLinkBusy(true);
    setLinkErr(null);
    try {
      added(await media.addFromUrl(url.trim(), linkAlt ? { alt: linkAlt } : {}));
      setUrl("");
      setLinkAlt("");
      setTab("library");
    } catch (e) {
      setLinkErr(errText(e));
    } finally {
      setLinkBusy(false);
    }
  };

  const source = sources.find((s) => `src:${s.id}` === tab);
  const footer = (
    <>
      <span className={cx(helperClass, "mr-auto self-center")} data-pk-media-count="">
        {missingAlt ? "Add alt text to the selected image" : chosen.length ? `${chosen.length} selected` : ""}
      </span>
      <button type="button" className={outline} onClick={onClose}>Cancel</button>
      <button type="button" className={primary} disabled={!chosen.length || !!missingAlt} onClick={confirm} data-pk-media-select="">
        {options.multiple ? "Insert" : "Select"}
      </button>
    </>
  );

  return (
    <Modal open={open} onClose={onClose} title={options.title ?? "Media library"} container={container} width={1040} footer={footer}>
      <div className="relative flex h-[min(640px,calc(80vh-6.5rem))] min-h-0 flex-col" data-pk-media-modal=""
        onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
        {drag ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-ui-accent bg-ui-accent-soft/95 px-6 text-center" data-pk-media-overlay="" aria-hidden>
            <Upload size={28} strokeWidth={1.5} />
            <p className="text-ui-body font-medium text-ui-text">Drop to upload</p>
            <p className="text-ui-helper text-ui-secondary">{accept.map((a) => a.replace(/\/$/, "")).join(", ")}</p>
          </div>
        ) : null}
        <div role="tablist" aria-label="Media sources" className="flex h-10 shrink-0 items-end gap-4 border-b border-ui-divider px-4">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" id={`${id}-tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`${id}-panel`} tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!d) return;
                const n = tabs[(tabs.findIndex((x) => x.id === tab) + d + tabs.length) % tabs.length]!;
                setTab(n.id);
                (e.currentTarget.parentElement?.querySelector(`#${CSS.escape(`${id}-tab-${n.id}`)}`) as HTMLElement | null)?.focus();
              }}
              className="-mb-px inline-flex h-10 items-center gap-1.5 border-b-2 border-transparent text-ui-body font-medium text-ui-secondary hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent aria-selected:border-ui-accent aria-selected:text-ui-text">
              {t.icon}{t.label}
            </button>
          ))}
        </div>
        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`} className="flex min-h-0 flex-1">
          {tab === "library" ? (
            <>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="p-3">
                  <label className="relative block">
                    <Search size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ui-tertiary" />
                    <input type="search" aria-label="Search media" placeholder="Search media" value={search} onChange={(e) => setSearch(e.currentTarget.value)} className={cx(inputClass, "pl-8")} />
                  </label>
                </div>
                <div className="pk-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3">
                  {error ? <p role="alert" className="py-6 text-center text-ui-body text-ui-danger">{error} <button type="button" className="font-medium underline" onClick={() => void load(false)}>Retry</button></p> : null}
                  {!error && !loading && visible.length === 0 ? (
                    <p className="py-10 text-center text-ui-body text-ui-tertiary" data-pk-media-empty="">{search ? "No media match" : media.upload ? "No media yet. Upload a file to get started." : "No media yet."}</p>
                  ) : null}
                  <div role="listbox" aria-label="Media" aria-multiselectable={options.multiple || undefined} className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2"
                    onKeyDown={(e) => {
                      const els = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[role=option]"));
                      const i = els.indexOf(document.activeElement as HTMLElement);
                      if (i < 0) return;
                      const cols = getComputedStyle(e.currentTarget).gridTemplateColumns.split(" ").length || 1;
                      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
                      if (d) { e.preventDefault(); els[Math.max(0, Math.min(els.length - 1, i + d))]?.focus(); }
                      else if (e.key === "Enter" && !e.repeat) { e.preventDefault(); if (selected.includes(visible[i]!.id) && !options.multiple) confirm(); else toggle(visible[i]!); }
                      else if (e.key === " ") { e.preventDefault(); toggle(visible[i]!); }
                    }}>
                    {visible.map((it, i) => {
                      const on = selected.includes(it.id);
                      return (
                        <div key={it.id} role="option" aria-selected={on} tabIndex={(current ? current.id === it.id : i === 0) ? 0 : -1} data-pk-media-item={it.id}
                          aria-label={it.alt || it.name || it.src}
                          onClick={() => toggle(it)} onDoubleClick={() => { if (!options.multiple) onSelect([it]); }}
                          className={cx("group relative flex aspect-square cursor-pointer flex-col overflow-hidden rounded-ui-md border bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent",
                            on ? "border-ui-accent ring-2 ring-ui-accent/40" : "border-ui-divider hover:border-ui-border-input")}>
                          {it.type === "image" ? <img src={it.thumb ?? it.src} alt="" loading="lazy" className="min-h-0 flex-1 object-cover" style={it.focal ? { objectPosition: `${it.focal.x * 100}% ${it.focal.y * 100}%` } : undefined} />
                            : <span className="flex flex-1 items-center justify-center text-ui-secondary">{it.type === "video" ? <Film size={24} strokeWidth={1.5} aria-hidden /> : <FileIcon size={24} strokeWidth={1.5} aria-hidden />}</span>}
                          <span className="truncate border-t border-ui-divider bg-ui-panel px-2 py-1 text-ui-helper text-ui-secondary">{it.name ?? it.alt ?? it.src}</span>
                          {on ? <span aria-hidden className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-ui-full bg-ui-primary text-[11px] font-semibold text-ui-on-primary">{options.multiple ? selected.indexOf(it.id) + 1 : "✓"}</span> : null}
                        </div>
                      );
                    })}
                  </div>
                  {loading ? <p role="status" className="py-4 text-center text-ui-helper text-ui-tertiary">Loading…</p> : null}
                  {cursor && !loading ? <div className="flex justify-center pt-3"><button type="button" className={outline} onClick={() => void load(true)}>Load more</button></div> : null}
                </div>
              </div>
              {current ? <Details key={current.id} item={current} media={media} onPatched={patchItem} focal={options.focal !== false}
                onRemoved={() => { setItems((cur) => cur.filter((i) => i.id !== current.id)); setSelected((s) => s.filter((x) => x !== current.id)); }} /> : null}
            </>
          ) : tab === "upload" ? (
            <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
              <input ref={fileRef} type="file" hidden multiple accept={accept.map((a) => (a.endsWith("/") ? `${a}*` : a)).join(",")} aria-label="Choose files"
                onChange={(e) => { const f = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ""; void uploadFiles(f); }} />
              <div data-pk-media-drop="" data-drag={drag || undefined}
                className="flex flex-1 flex-col items-center justify-center gap-2 rounded-ui-lg border-2 border-dashed border-ui-border-input bg-ui-subtle p-6 text-center data-drag:border-ui-accent data-drag:bg-ui-accent-soft">
                <Upload size={24} strokeWidth={1.5} aria-hidden className="text-ui-secondary" />
                <p className="text-ui-body text-ui-text">Drop files here, or</p>
                <button type="button" className={outline} onClick={() => fileRef.current?.click()}>Choose files</button>
                <p className="text-ui-helper text-ui-secondary">{accept.map((a) => a.replace(/\/$/, "")).join(", ")}{media.capabilities?.maxBytes ? ` · up to ${kb(media.capabilities.maxBytes)}` : ""}</p>
              </div>
              {uploads.length ? (
                <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto pk-scroll" aria-label="Uploads">
                  {uploads.map((u) => (
                    <li key={u.key} className="flex items-center gap-3 rounded-ui-sm border border-ui-divider px-3 py-2" data-pk-upload={u.status}>
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2"><span className="truncate text-ui-body">{u.name}</span>
                          <span className={cx(helperClass, u.status === "error" && "text-ui-danger")}>{u.status === "uploading" ? `${Math.round(u.progress * 100)}%` : u.status === "done" ? "Done" : u.status === "cancelled" ? "Cancelled" : u.error}</span></div>
                        <div role="progressbar" aria-label={`${u.name} upload`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(u.progress * 100)} className="mt-1.5 h-1 overflow-hidden rounded-ui-full bg-ui-subtle">
                          <div className={cx("h-full rounded-ui-full transition-[width] duration-120", u.status === "error" ? "bg-ui-danger" : "bg-ui-accent")} style={{ width: `${u.progress * 100}%` }} />
                        </div>
                      </div>
                      {u.status === "uploading" ? <button type="button" className={iconButtonClass} aria-label={`Cancel ${u.name}`} onClick={() => u.abort.abort()}><X size={14} aria-hidden /></button> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : tab === "link" ? (
            <div className="flex min-w-0 flex-1 gap-4 p-4">
              <form className="flex w-80 shrink-0 flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void addLink(); }}>
                <Labeled label="URL" htmlFor={`${id}-url`}><input id={`${id}-url`} className={inputClass} placeholder="https://…" value={url} onChange={(e) => setUrl(e.currentTarget.value)} /></Labeled>
                <Labeled label="Alt text" htmlFor={`${id}-lalt`}><input id={`${id}-lalt`} className={inputClass} placeholder="Describe the image" value={linkAlt} onChange={(e) => setLinkAlt(e.currentTarget.value)} /></Labeled>
                {linkErr ? <p role="alert" className="text-ui-helper text-ui-danger">{linkErr}</p> : null}
                <button type="submit" className={cx(primary, "self-start")} disabled={!url.trim() || linkBusy}>{linkBusy ? "Adding…" : "Add to library"}</button>
              </form>
              <div className="flex min-w-0 flex-1 items-center justify-center overflow-hidden rounded-ui-md border border-ui-divider bg-ui-subtle">
                {/^https?:\/\//i.test(url.trim()) ? <img src={url.trim()} alt="Preview" className="max-h-full max-w-full object-contain" /> : <span className="text-ui-helper text-ui-secondary">Preview</span>}
              </div>
            </div>
          ) : source ? (
            <div className="min-w-0 flex-1 overflow-y-auto pk-scroll">{source.render({ select: (its) => onSelect(its), add: added, close: onClose, options })}</div>
          ) : null}
        </div>
        <div aria-live="polite" className="sr-only" data-pk-media-status="">{status}</div>
      </div>
    </Modal>
  );
}

function Details({ item, media, onPatched, onRemoved, focal }: { item: MediaItem; media: MediaAdapter; onPatched(i: MediaItem): void; onRemoved(): void; focal: boolean }) {
  const id = useId();
  const [alt, setAlt] = useState(item.alt ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const save = async (patch: Parameters<NonNullable<MediaAdapter["update"]>>[1]) => {
    // Optimistic: reflect locally right away, persist when the adapter supports it.
    onPatched({ ...item, ...patch, ...(patch.focal === null ? { focal: undefined } : {}) } as MediaItem);
    if (!media.update) return;
    try { onPatched(await media.update(item.id, patch)); setErr(null); } catch (e) { setErr(errText(e)); }
  };
  return (
    <aside aria-label="Media details" className="pk-scroll flex w-64 shrink-0 flex-col gap-3 overflow-y-auto border-l border-ui-divider p-3" data-pk-media-details="">
      {item.type === "image" && focal ? (
        <FocalPicker src={item.src} alt={item.alt ?? ""} focal={item.focal} label={item.name ?? "Image"} onChange={(f) => void save({ focal: f })} />
      ) : item.type === "image" ? <img src={item.src} alt={item.alt ?? ""} className="aspect-video rounded-ui-sm object-cover" /> : null}
      <div className="min-w-0">
        <p className="truncate text-ui-body font-medium" title={item.name}>{item.name ?? item.src}</p>
        <p className={helperClass}>{[item.width && item.height ? `${item.width} × ${item.height}` : "", kb(item.bytes), item.mime ?? ""].filter(Boolean).join(" · ")}</p>
      </div>
      {item.type === "image" ? (
        <Labeled label="Alt text" htmlFor={`${id}-alt`}>
          <input id={`${id}-alt`} className={inputClass} value={alt} placeholder="Describe the image" onChange={(e) => setAlt(e.currentTarget.value)}
            onBlur={() => alt !== (item.alt ?? "") && void save({ alt })} onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()} />
        </Labeled>
      ) : null}
      {err ? <p role="alert" className="text-ui-helper text-ui-danger">{err}</p> : null}
      {media.remove ? (
        confirmDel ? (
          <div className="mt-auto flex gap-2">
            <button type="button" className={cx(btn, "flex-1 bg-ui-danger text-white")} onClick={async () => { try { await media.remove!(item.id); onRemoved(); } catch (e) { setErr(errText(e)); setConfirmDel(false); } }}>Delete</button>
            <button type="button" className={cx(outline, "flex-1")} onClick={() => setConfirmDel(false)}>Keep</button>
          </div>
        ) : (
          <button type="button" className={cx(outline, "mt-auto text-ui-danger")} onClick={() => setConfirmDel(true)}><Trash2 size={14} aria-hidden />Delete from library</button>
        )
      ) : null}
    </aside>
  );
}
