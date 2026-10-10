"use client";
import { useStore } from "@nanostores/react";
import { map, type MapStore } from "nanostores";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

/**
 * Persisted editor UI state (#19): which panels, tabs and categories are open. Built on a nanostores `map`
 * with a tiny storage adapter (no `@nanostores/persistent`: we need one JSON blob per editor, versioned,
 * with host-swappable storage). Never holds document data, selection or scroll position.
 */

/** Anything shaped like `localStorage`. Hosts can pass their own (per-user server storage, sessionStorage…). */
export interface UiStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface UiStateOptions {
  /** Namespaces the stored state, so several editors on one origin don't collide. Default "default". */
  id?: string;
  /** Storage backend. Default: `localStorage` in the browser. `null` disables persistence (memory only). */
  storage?: UiStorage | null;
  /** Initial values, applied under anything already stored. */
  initial?: Record<string, unknown>;
  /** Called after every change with the full state (e.g. to sync to a server). */
  onChange?(state: Record<string, unknown>): void;
}

export interface UiStore {
  readonly key: string;
  readonly $state: MapStore<Record<string, unknown>>;
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
  /** Drop every stored value (back to the defaults). */
  reset(): void;
  destroy(): void;
}

export const UI_STATE_VERSION = 1;
export const uiStorageKey = (id = "default") => `pagekit:ui:${id}`;

function defaultStorage(): UiStorage | null {
  try {
    return typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
  } catch {
    return null; // e.g. Safari private mode / sandboxed iframe
  }
}

function read(storage: UiStorage | null, key: string): Record<string, unknown> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { v?: unknown; s?: unknown };
    if (parsed?.v !== UI_STATE_VERSION || !parsed.s || typeof parsed.s !== "object" || Array.isArray(parsed.s)) return {};
    return parsed.s as Record<string, unknown>;
  } catch {
    return {}; // corrupt JSON is ignored
  }
}

/** Same JS shape as the default (so a stale or hand-edited value can't break a component). */
export function sameShape(value: unknown, fallback: unknown): boolean {
  if (value === undefined) return false;
  if (fallback === null || fallback === undefined) return true;
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (typeof fallback === "object") return !!value && typeof value === "object" && !Array.isArray(value);
  return typeof value === typeof fallback;
}

export function createUiStore(opts: UiStateOptions = {}): UiStore {
  const key = uiStorageKey(opts.id);
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage;
  const $state = map<Record<string, unknown>>({ ...opts.initial, ...read(storage, key) });
  const write = (s: Record<string, unknown>) => {
    try {
      storage?.setItem(key, JSON.stringify({ v: UI_STATE_VERSION, s }));
    } catch {
      /* quota / disabled storage: keep working in memory */
    }
    opts.onChange?.(s);
  };
  const unlisten = $state.listen(write);
  return {
    key,
    $state,
    get: (k, fallback) => {
      const v = $state.get()[k];
      return sameShape(v, fallback) ? (v as typeof fallback) : fallback;
    },
    set: (k, v) => $state.setKey(k, v),
    reset: () => {
      unlisten();
      $state.set({ ...opts.initial });
      try {
        storage?.removeItem?.(key);
      } catch {
        /* ignore */
      }
      $state.listen(write);
    },
    destroy: unlisten,
  };
}

const Ctx = createContext<UiStore | null>(null);
let fallbackStore: UiStore | null = null;

export function UiStateProvider({ store, children }: { store: UiStore; children: ReactNode }) {
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useUiStore(): UiStore {
  const s = useContext(Ctx);
  if (s) return s;
  // Outside <PageEditor> (isolated component tests): an in-memory store.
  return (fallbackStore ??= createUiStore({ storage: null }));
}

/** `useState`-like hook backed by the editor's persisted UI store. Only re-renders when `key` changes. */
export function useUiState<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void] {
  const store = useUiStore();
  const keys = useMemo(() => [key], [key]);
  const state = useStore(store.$state, { keys });
  const raw = state[key];
  const value = (sameShape(raw, fallback) ? raw : fallback) as T;
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = store.get(key, fallback);
      store.set(key, typeof next === "function" ? (next as (p: T) => T)(prev) : next);
    },
    [store, key],
  );
  return [value, set];
}
