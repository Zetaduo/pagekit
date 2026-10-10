import type { PageEnvelope } from "@pagekitjs/core";
import { inlineAssetStore, type InlineAssetOptions } from "./assets";
import type { AssetStore, SiteTheme, Transport } from "./contracts";
import { ConflictError } from "./errors";
import { memoryStorage, transportFromStorage } from "./memory";

export interface LocalStorageTransportOptions {
  key?: string;
  /** Pages to create when the key is empty (first visit). */
  seed?: PageEnvelope[];
  /** Upload handling. Default: inline data URLs (max 2 MB). `null` disables uploads. */
  assets?: AssetStore | InlineAssetOptions | null;
  /** Injected for tests; defaults to window.localStorage. */
  storage?: Pick<globalThis.Storage, "getItem" | "setItem">;
}

/**
 * Single-browser Transport persisted to localStorage (prototypes, the playground). Every write is flushed
 * synchronously after the in-memory storage accepts it, so revision/conflict semantics are the memory adapter's.
 */
export function localStorageTransport(opts: LocalStorageTransportOptions = {}): Transport {
  const key = opts.key ?? "pagekit:pages";
  const ls = opts.storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
  const read = (): PageEnvelope[] | null => {
    if (!ls) return null;
    try {
      const raw = ls.getItem(key);
      return raw ? (JSON.parse(raw) as PageEnvelope[]) : null;
    } catch {
      return null;
    }
  };
  const storage = memoryStorage(read() ?? opts.seed ?? []);
  const assets = opts.assets === null ? undefined : opts.assets && "upload" in opts.assets ? opts.assets : inlineAssetStore(opts.assets ?? {});
  const inner = transportFromStorage(storage, assets ? { assets } : {});
  const flush = async (): Promise<void> => {
    if (!ls) return;
    const { items } = await storage.list({ limit: Number.MAX_SAFE_INTEGER });
    const pages = await Promise.all(items.map((i) => storage.get(i.id)));
    ls.setItem(key, JSON.stringify(pages.filter(Boolean)));
  };
  void flush();
  let memTheme: SiteTheme | null = null;
  return {
    ...inner,
    async saveDraft(id, input) { const r = await inner.saveDraft(id, input); await flush(); return r; },
    // Site theme under its own key (`<key>:theme`).
    async getTheme() {
      if (!ls) return memTheme;
      try { const raw = ls.getItem(`${key}:theme`); return raw ? (JSON.parse(raw) as SiteTheme) : null; } catch { return null; }
    },
    async saveTheme(theme, revision) {
      const cur = await this.getTheme!();
      if ((cur?.revision ?? 0) !== revision) throw new ConflictError(`Theme revision is ${cur?.revision ?? 0}, not ${revision}`);
      const next: SiteTheme = { theme, revision: revision + 1, updatedAt: new Date().toISOString() };
      if (ls) ls.setItem(`${key}:theme`, JSON.stringify(next));
      else memTheme = next;
      return next;
    },
    async publish(id, input) { const r = await inner.publish(id, input); await flush(); return r; },
    async create(input) { const r = await inner.create!(input); await flush(); return r; },
  };
}
