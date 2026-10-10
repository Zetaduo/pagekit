"use client";
import type { RevisionInfo } from "@pagekit/persistence";
import { Modal } from "@pagekit/fields";
import { History as HistoryIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { migratePage } from "@pagekit/core";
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

  return (
    <>
      <IconButton label={t["pagekit.history.open"]} onClick={() => setOpen(true)}><HistoryIcon size={16} strokeWidth={1.5} /></IconButton>
      <Modal open={open} onClose={() => setOpen(false)} title={t["pagekit.history.title"]} container={container} width={480}>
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
                    <Button variant="outline" disabled={busy !== null} onClick={() => void restore(r.revision)} aria-label={`${t["pagekit.history.restore"]} r${r.revision}`}>
                      {busy === r.revision ? "…" : t["pagekit.history.restore"]}
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
          {cursor ? <div className="px-4 py-2"><Button variant="ghost" onClick={() => void load(cursor)}>{t["pagekit.history.more"]}</Button></div> : null}
        </div>
      </Modal>
    </>
  );
}
