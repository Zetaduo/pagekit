import type { PageEnvelope } from "@pagekit/core";
import type { Transport } from "./contracts";
import { memoryStorage, transportFromStorage } from "./memory";

/** Single-browser prototype Transport persisted to window.localStorage. Placeholder implementation. */
export function localStorageTransport(opts: { key?: string } = {}): Transport {
  const key = opts.key ?? "pagekit:pages";
  const read = (): PageEnvelope[] => {
    if (typeof localStorage === "undefined") return [];
    try { return JSON.parse(localStorage.getItem(key) ?? "[]") as PageEnvelope[]; } catch { return []; }
  };
  const storage = memoryStorage(read());
  const inner = transportFromStorage(storage);
  const flush = async (): Promise<void> => {
    if (typeof localStorage === "undefined") return;
    const { items } = await storage.list({ limit: Number.MAX_SAFE_INTEGER });
    const pages = await Promise.all(items.map((i) => storage.get(i.id)));
    localStorage.setItem(key, JSON.stringify(pages.filter(Boolean)));
  };
  return {
    ...inner,
    async saveDraft(id, input) { const r = await inner.saveDraft(id, input); await flush(); return r; },
    async publish(id, input) { const r = await inner.publish(id, input); await flush(); return r; },
  };
}
