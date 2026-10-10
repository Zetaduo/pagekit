"use client";
import type { RevisionInfo, RevisionSnapshot } from "@pagekitjs/persistence";
import { Render } from "@puckeditor/core";
import { Modal } from "@pagekitjs/fields";
import { History as HistoryIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { diffPages, migratePage, type PageDiff } from "@pagekitjs/core";
import { useEditor } from "../context";
import { useControllerState } from "../persistence/hooks";
import { usePortalContainer } from "../portal";
import { Button, cx, IconButton } from "./ui";

const fmt = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

/**
 * Revision history (Transport.history/getRevision): list newest first, restore one as a new draft. Restoring
 * migrates the snapshot to the current kit, replaces the editor content and autosaves (history is never rewritten).
 */
export function RevisionHistory() {
  const { controller, transport, kit, strings: t } = useEditor();
  const s = useControllerState(controller);
  const container = usePortalContainer();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<RevisionInfo[] | null>(null);
  const [cursor, setCursor] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [compare, setCompare] = useState<{ snap: RevisionSnapshot; data: Record<string, unknown>; diff: PageDiff } | null>(null);
  const pageId = s.page?.id;
  const load = useCallback(async (more?: string) => {
    if (!transport?.history || !pageId) return;
    setError(null);
    try {
      const r = await transport.history(pageId, { limit: 30, ...(more ? { cursor: more } : {}) });
      setItems((prev) => (more && prev ? [...prev, ...r.items] : r.items));
      setCursor(r.cursor);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [transport, pageId]);
  useEffect(() => { if (open) void load(); }, [open, load, s.revision]);
  if (!controller || !transport?.history || !transport.getRevision) return null;

  const restore = async (rev: number) => {
    if (!pageId) return;
    setBusy(rev);
    try {
      const snap = await transport.getRevision!(pageId, rev);
      const page = migratePage({ id: pageId, schemaVersion: 1, puck: "", components: snap.components, meta: snap.meta, draft: snap.data, revision: snap.revision, updatedAt: snap.at }, kit);
      controller.replace(page.draft, page.meta);
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const openCompare = async (rev: number) => {
    if (!pageId) return;
    setBusy(rev);
    try {
      const snap = await transport.getRevision!(pageId, rev);
      const page = migratePage({ id: pageId, schemaVersion: 1, puck: "", components: snap.components, meta: snap.meta, draft: snap.data, revision: snap.revision, updatedAt: snap.at }, kit);
      const data = page.draft as unknown as Record<string, unknown>;
      // "Changes since": revision → current draft.
      setCompare({ snap, data, diff: diffPages(data, (s.data ?? {}) as Record<string, unknown>, { before: (page.meta ?? {}) as Record<string, unknown>, after: (s.meta ?? {}) as Record<string, unknown> }) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <IconButton label={t["pagekit.history.open"]} onClick={() => setOpen(true)}><HistoryIcon size={16} strokeWidth={1.5} /></IconButton>
      <Modal open={open} onClose={() => { setOpen(false); setCompare(null); }} title={compare ? `r${compare.snap.revision}` : t["pagekit.history.title"]} container={container} width={compare ? 720 : 480}>
        {compare ? <RevisionCompare compare={compare} onBack={() => setCompare(null)} onRestore={() => { void restore(compare.snap.revision); setCompare(null); }} /> : (
        <div data-pk-history="" className="flex flex-col py-1">
          {error ? <p role="alert" className="px-4 py-2 text-ui-helper text-ui-danger">{error}</p> : null}
          {items === null && !error ? <p className="px-4 py-3 text-ui-secondary">{t["pagekit.load.loading"]}</p> : null}
          <ol aria-label={t["pagekit.history.title"]} className="flex flex-col">
            {items?.map((r) => {
              const current = r.revision === s.revision;
              return (
                <li key={r.revision} data-pk-revision={r.revision} className={cx("flex items-center gap-3 px-4 py-2", current && "bg-ui-subtle")}>
                  <span className="w-10 shrink-0 font-ui-mono text-ui-helper text-ui-tertiary tabular-nums">r{r.revision}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-ui-body text-ui-text">
                      {t[`pagekit.history.kind.${r.kind}`] ?? r.kind}
                      {r.by ? <span className="text-ui-secondary"> · {r.by}</span> : null}
                    </span>
                    <span className="truncate text-ui-helper text-ui-tertiary">{fmt(r.at)} · {r.title}</span>
                  </span>
                  {current ? (
                    <span className="text-ui-helper text-ui-tertiary">{t["pagekit.history.current"]}</span>
                  ) : (
                    <span className="flex gap-1">
                    <Button variant="ghost" disabled={busy !== null} onClick={() => void openCompare(r.revision)} aria-label={`${t["pagekit.history.compare"]} r${r.revision}`}>{t["pagekit.history.compare"]}</Button>
                    <Button variant="outline" disabled={busy !== null} onClick={() => void restore(r.revision)} aria-label={`${t["pagekit.history.restore"]} r${r.revision}`}>
                      {busy === r.revision ? "…" : t["pagekit.history.restore"]}
                    </Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          {cursor ? <div className="px-4 py-2"><Button variant="ghost" onClick={() => void load(cursor)}>{t["pagekit.history.more"]}</Button></div> : null}
        </div>
        )}
      </Modal>
    </>
  );
}

/** Diff summary (revision → current draft) and a read-only render of the revision. */
function RevisionCompare({ compare, onBack, onRestore }: { compare: { snap: RevisionSnapshot; data: Record<string, unknown>; diff: PageDiff }; onBack: () => void; onRestore: () => void }) {
  const { kit, strings: t } = useEditor();
  const d = compare.diff;
  const rows: Array<[string, string, string]> = [
    ...d.added.map((c) => ["added", c.type, ""] as [string, string, string]),
    ...d.removed.map((c) => ["removed", c.type, ""] as [string, string, string]),
    ...d.changed.map((c) => ["changed", c.type, (c.props ?? []).join(", ")] as [string, string, string]),
    ...d.moved.map((c) => ["moved", c.type, ""] as [string, string, string]),
    ...(d.root.length ? [["changed", "Page", d.root.join(", ")] as [string, string, string]] : []),
    ...(d.meta.length ? [["changed", "Settings", d.meta.join(", ")] as [string, string, string]] : []),
  ];
  const tone: Record<string, string> = { added: "text-ui-success", removed: "text-ui-danger", changed: "text-ui-warning", moved: "text-ui-secondary" };
  return (
    <div data-pk-history-compare={compare.snap.revision} className="flex max-h-[70vh] flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-ui-divider px-4 py-2">
        <Button variant="ghost" onClick={onBack}>← {t["pagekit.history.back"]}</Button>
        <Button variant="outline" onClick={onRestore}>{t["pagekit.history.restore"]}</Button>
      </div>
      <section aria-label={t["pagekit.history.diffTitle"]} className="border-b border-ui-divider px-4 py-3">
        <h3 className="mb-2 text-ui-label font-medium text-ui-secondary">{t["pagekit.history.diffTitle"]}</h3>
        {d.same ? <p className="text-ui-body text-ui-secondary">{t["pagekit.history.same"]}</p> : (
          <ul data-pk-diff="" className="flex flex-col gap-1">
            {rows.map(([kind, type, detail], i) => (
              <li key={i} data-pk-diff-kind={kind} className="flex gap-2 text-ui-body">
                <span className={cx("w-16 shrink-0 font-medium", tone[kind])}>{kind}</span>
                <span className="text-ui-text">{type}</span>
                {detail ? <span className="truncate text-ui-secondary">{detail}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-label={t["pagekit.history.preview"]} className="min-h-0 flex-1 overflow-auto bg-ui-sunken p-3">
        <div data-pk-history-preview="" inert className="pointer-events-none origin-top-left overflow-hidden rounded-ui-sm bg-white shadow-ui-popover">
          <Render config={kit.renderConfig as never} data={compare.data as never} />
        </div>
      </section>
    </div>
  );
}
