"use client";
import { DEFAULT_THEME, type Theme, type ThemeMode } from "@pagekitjs/core";
import type { Transport } from "@pagekitjs/persistence";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type ThemeSaveStatus = "idle" | "loading" | "saving" | "saved" | "error" | "conflict" | "local";

export interface SiteThemeState {
  theme: Theme;
  /** The last saved theme (per-token reset targets "saved", the preset reset targets the preset). */
  saved: Theme;
  status: ThemeSaveStatus;
  error?: string;
  /** Replace the whole theme (import, preset) or update it. Autosaves (debounced) when the transport supports it. */
  setTheme: (next: Theme | ((t: Theme) => Theme)) => void;
  /** Reload from the server (after a conflict). */
  reload: () => void;
  persistent: boolean;
  /** Colour set the canvas previews while the Theme tab is open (null = the page's own). */
  previewMode: ThemeMode | null;
  setPreviewMode: (m: ThemeMode | null) => void;
}

const Ctx = createContext<SiteThemeState | null>(null);
export const SiteThemeProvider = Ctx.Provider;
export const useSiteTheme = (): SiteThemeState => {
  const v = useContext(Ctx);
  if (!v) throw new Error("pagekit: useSiteTheme outside <PageEditor>");
  return v;
};
export const useOptionalSiteTheme = () => useContext(Ctx);

/** Theme state machine: load via `transport.getTheme`, debounced serialised `saveTheme` with revision concurrency. */
export function useSiteThemeState(opts: { transport?: Transport | undefined; initial?: Theme | undefined; onChange?: ((t: Theme) => void) | undefined; debounceMs?: number }): SiteThemeState {
  const { transport } = opts;
  const persistent = !!(transport?.getTheme && transport.saveTheme);
  const [theme, setThemeState] = useState<Theme>(opts.initial ?? DEFAULT_THEME);
  const [saved, setSaved] = useState<Theme>(opts.initial ?? DEFAULT_THEME);
  const [status, setStatus] = useState<ThemeSaveStatus>(persistent ? "loading" : "local");
  const [error, setError] = useState<string>();
  const rev = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(theme);
  const chain = useRef(Promise.resolve());
  const onChange = useRef(opts.onChange);
  onChange.current = opts.onChange;
  const [loadKey, setLoadKey] = useState(0);
  const [previewMode, setPreviewMode] = useState<ThemeMode | null>(null);

  useEffect(() => {
    if (!persistent) return;
    let live = true;
    setStatus("loading");
    transport!.getTheme!().then(
      (t) => {
        if (!live) return;
        rev.current = t?.revision ?? 0;
        if (t) { setThemeState(t.theme); setSaved(t.theme); latest.current = t.theme; }
        setStatus("idle");
      },
      (e: unknown) => live && (setStatus("error"), setError(String((e as Error)?.message ?? e))),
    );
    return () => { live = false; };
  }, [transport, persistent, loadKey]);

  const flush = useCallback(() => {
    if (!persistent) return;
    chain.current = chain.current.then(async () => {
      const t = latest.current;
      setStatus("saving");
      try {
        const r = await transport!.saveTheme!(t, rev.current);
        rev.current = r.revision;
        setSaved(r.theme);
        setStatus(latest.current === t ? "saved" : "saving");
      } catch (e) {
        const conflict = (e as { code?: string })?.code === "conflict";
        setStatus(conflict ? "conflict" : "error");
        setError(String((e as Error)?.message ?? e));
      }
    });
  }, [persistent, transport]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const setTheme = useCallback((next: Theme | ((t: Theme) => Theme)) => {
    const t = typeof next === "function" ? next(latest.current) : next;
    latest.current = t;
    setThemeState(t);
    onChange.current?.(t);
    if (!persistent) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, opts.debounceMs ?? 600);
  }, [flush, persistent, opts.debounceMs]);

  return { theme, saved, status, ...(error ? { error } : {}), setTheme, reload: () => setLoadKey((k) => k + 1), persistent, previewMode, setPreviewMode };
}
