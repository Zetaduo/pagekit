import type { Data } from "@puckeditor/core";
import type { PageEnvelope, PageMeta } from "@pagekitjs/core";
import { ConflictError, type Transport } from "@pagekitjs/persistence";

/** Draft autosave status. Kept separate from publish status (legacy EditorHeader lesson). */
export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error" | "conflict";
export type PublishStatus = "idle" | "publishing" | "published" | "error";

export interface ControllerState {
  phase: "loading" | "ready" | "error";
  page: PageEnvelope | null;
  data: Data | null;
  meta: PageMeta | null;
  /** Server revision the next save is based on. */
  revision: number;
  saveStatus: SaveStatus;
  publishStatus: PublishStatus;
  /** Bumped when data is replaced from the server (reload after conflict): the editor remounts Puck. */
  dataVersion: number;
  lastSavedAt?: string;
  publishedAt?: string;
  error?: string;
}

export interface PersistenceControllerOptions {
  transport: Transport;
  pageId: string;
  /** Autosave debounce (ms). Default 1200. */
  debounceMs?: number;
  /** Disable autosave (explicit `flush()` / publish only). */
  autosave?: boolean;
  onError?: (e: unknown) => void;
  /** Applied to every loaded page (migrate-on-read: `(p) => migratePage(p, kit)`). */
  prepare?: (page: PageEnvelope) => PageEnvelope;
  /** Component versions the editor's data conforms to (kit.versions), sent with every save. */
  components?: Record<string, number>;
}

export interface PersistenceController {
  getState(): ControllerState;
  subscribe(fn: () => void): () => void;
  load(): Promise<void>;
  /** From Puck `onChange`. No-op if nothing changed since the last save. */
  setData(data: Data): void;
  setMeta(patch: Partial<PageMeta>): void;
  /** Save now (waits for an in-flight save first). Resolves when the draft on the server matches local state. */
  flush(): Promise<void>;
  /** Flush pending edits, then publish. */
  publish(): Promise<void>;
  /** After a conflict: discard local edits and load the server version… */
  reload(): Promise<void>;
  /** …or keep local edits and save them on top of the server's latest revision. */
  overwrite(): Promise<void>;
  /** Replace the editor content (restore a revision): remounts Puck and autosaves as a new draft revision. */
  replace(data: Data, meta?: PageMeta): void;
  isDirty(): boolean;
  dispose(): void;
}

const snapshot = (data: Data | null, meta: PageMeta | null) => JSON.stringify([data, meta]);
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Framework-agnostic autosave state machine over the `Transport` contract (roadmap §14, §11.2):
 * debounced, strictly serialised saves (one request in flight; edits during a save are saved right after),
 * revision-based optimistic concurrency with an explicit conflict state, and publish that flushes first.
 */
export function createPersistenceController(o: PersistenceControllerOptions): PersistenceController {
  const debounceMs = o.debounceMs ?? 1200;
  const autosave = o.autosave !== false;
  let state: ControllerState = { phase: "loading", page: null, data: null, meta: null, revision: 0, saveStatus: "idle", publishStatus: "idle", dataVersion: 0 };
  const subs = new Set<() => void>();
  let saved = snapshot(null, null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inFlight: Promise<void> | null = null;
  let disposed = false;

  const set = (patch: Partial<ControllerState>) => {
    state = { ...state, ...patch };
    for (const fn of subs) fn();
  };
  const dirty = () => state.data !== null && snapshot(state.data, state.meta) !== saved;
  const clearTimer = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
  };
  const schedule = () => {
    clearTimer();
    if (!autosave || state.saveStatus === "conflict" || disposed) return;
    timer = setTimeout(() => void flush().catch(() => {}), debounceMs);
  };
  const adopt = (raw: PageEnvelope, bump: boolean) => {
    const page = o.prepare ? o.prepare(raw) : raw;
    saved = snapshot(page.draft, page.meta);
    set({
      phase: "ready", page, data: page.draft, meta: page.meta, revision: page.revision, saveStatus: "idle",
      dataVersion: state.dataVersion + (bump ? 1 : 0), lastSavedAt: page.updatedAt,
      ...(page.published ? { publishedAt: page.published.at } : {}),
    });
  };

  const saveOnce = async (): Promise<void> => {
    const data = state.data!;
    const meta = state.meta!;
    const snap = snapshot(data, meta);
    set({ saveStatus: "saving" });
    try {
      const r = await o.transport.saveDraft(o.pageId, { data, meta, revision: state.revision, ...(o.components ? { components: o.components } : {}) });
      saved = snap;
      set({ revision: r.revision, lastSavedAt: r.updatedAt, saveStatus: dirty() ? "pending" : "saved" });
    } catch (e) {
      if (ConflictError.is(e)) {
        clearTimer();
        set({ saveStatus: "conflict", error: e.message });
      } else {
        set({ saveStatus: "error", error: message(e) });
        o.onError?.(e);
      }
      throw e;
    }
  };

  async function flush(): Promise<void> {
    clearTimer();
    while (inFlight) await inFlight.catch(() => {});
    if (state.phase !== "ready" || state.saveStatus === "conflict" || !dirty()) return;
    inFlight = saveOnce().finally(() => {
      inFlight = null;
    });
    await inFlight;
    // Edits that arrived during the save are saved right after (serialised, never concurrent).
    if (dirty()) await flush();
  }

  const change = (data: Data | null, meta: PageMeta | null) => {
    if (state.phase !== "ready") return;
    set({ data, meta });
    if (!dirty()) return;
    // A new edit after publishing means the draft has unpublished changes again ("Published" → "Draft saved").
    if (state.publishStatus === "published") set({ publishStatus: "idle" });
    if (state.saveStatus !== "saving" && state.saveStatus !== "conflict") set({ saveStatus: "pending" });
    schedule();
  };

  return {
    getState: () => state,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    async load() {
      set({ phase: "loading" });
      try {
        adopt(await o.transport.load(o.pageId), true);
      } catch (e) {
        set({ phase: "error", error: message(e) });
        o.onError?.(e);
      }
    },
    setData: (data) => change(data, state.meta),
    setMeta: (patch) => change(state.data, { ...state.meta!, ...patch }),
    flush,
    async publish() {
      await flush();
      if (state.saveStatus === "conflict") throw new ConflictError();
      set({ publishStatus: "publishing" });
      try {
        const r = await o.transport.publish(o.pageId, { revision: state.revision, ...(o.components ? { components: o.components } : {}) });
        set({ revision: r.revision, publishStatus: "published", publishedAt: r.publishedAt });
      } catch (e) {
        if (ConflictError.is(e)) set({ saveStatus: "conflict", publishStatus: "idle", error: e.message });
        else set({ publishStatus: "error", error: message(e) });
        o.onError?.(e);
        throw e;
      }
    },
    async reload() {
      clearTimer();
      adopt(await o.transport.load(o.pageId), true);
    },
    async overwrite() {
      const server = await o.transport.load(o.pageId);
      set({ revision: server.revision, saveStatus: "pending", page: server });
      await flush();
    },
    replace(data, meta) {
      if (state.phase !== "ready") return;
      change(data, meta ?? state.meta);
      set({ dataVersion: state.dataVersion + 1 });
    },
    isDirty: dirty,
    dispose() {
      disposed = true;
      clearTimer();
      subs.clear();
    },
  };
}
