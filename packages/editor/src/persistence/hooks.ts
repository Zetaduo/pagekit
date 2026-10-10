"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPersistenceController, type ControllerState, type PersistenceController, type PersistenceControllerOptions } from "./controller";

/** Create (once per transport/pageId) and load a controller; flushes and disposes on unmount. */
export function usePersistenceController(o: PersistenceControllerOptions | null): PersistenceController | null {
  const [controller, setController] = useState<PersistenceController | null>(null);
  const transport = o?.transport;
  const pageId = o?.pageId;
  useEffect(() => {
    if (!o) return;
    const c = createPersistenceController(o);
    setController(c);
    void c.load();
    // Warn before leaving with unsaved edits, and try to save them.
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!c.isDirty()) return;
      void c.flush().catch(() => {});
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      void c.flush().catch(() => {}).finally(() => c.dispose());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recreate only when the target page changes
  }, [transport, pageId]);
  return controller;
}

const IDLE: ControllerState = { phase: "ready", page: null, data: null, meta: null, revision: 0, saveStatus: "idle", publishStatus: "idle", dataVersion: 0 };

export function useControllerState(c: PersistenceController | null): ControllerState {
  return useSyncExternalStore(
    (fn) => (c ? c.subscribe(fn) : () => {}),
    () => (c ? c.getState() : IDLE),
    () => (c ? c.getState() : IDLE),
  );
}
