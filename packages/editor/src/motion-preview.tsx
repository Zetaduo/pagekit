"use client";
import { createUsePuck, type Plugin } from "@puckeditor/core";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

/**
 * Motion in the canvas (#27): animations are paused (static final state) while editing, so blocks don't jank
 * under the cursor. "Play animations" in the header turns them on; Puck's interactive preview turns them on
 * too. The `animation` field's replay button (and every change to it) replays the selected block, even when paused.
 */
const usePuck = createUsePuck();
let enabled = false;
const subs = new Set<() => void>();
export const motionPreview = {
  get: () => enabled,
  set(v: boolean) { enabled = v; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export const useMotionPreview = () => useSyncExternalStore(motionPreview.subscribe, motionPreview.get, () => false);

/** Same name as `MOTION_REPLAY_EVENT` in @pagekitjs/fields (the editor doesn't import fields). */
const REPLAY = "pagekit:motion-replay";
const PLAY = "data-pk-anim-play";
const STYLE_ID = "pagekit-motion-paused";
const ANIMATED = "[data-pk-anim], [data-pk-anim-item], [data-pk-parallax], [data-pk-marquee-track]";
// Injected into the canvas document only (not compiled by prefixwrap). Elements being replayed are exempt.
const PAUSED_CSS = `:is(${ANIMATED}):not([${PLAY}], [${PLAY}] *) { animation: none !important; }`;

function replay(el: Element) {
  el.setAttribute(PLAY, "");
  const targets = [el, ...el.querySelectorAll(ANIMATED)];
  requestAnimationFrame(() => {
    for (const t of targets) for (const a of (t as HTMLElement).getAnimations?.() ?? []) {
      // Scroll-driven animations follow the scroll position; only time-based ones restart.
      if (a.timeline && !(a.timeline instanceof DocumentTimeline)) continue;
      a.cancel(); a.play();
    }
    const longest = Math.max(1200, ...targets.flatMap((t) => (t as HTMLElement).getAnimations?.() ?? []).map((a) => Number(a.effect?.getComputedTiming().endTime) || 0));
    window.setTimeout(() => el.removeAttribute(PLAY), longest + 100);
  });
}

function MotionCanvas({ children, document: doc }: { children: ReactNode; document?: Document | undefined }) {
  const on = useMotionPreview();
  const interactive = usePuck((s) => s.appState.ui.previewMode === "interactive");
  const selectedId = usePuck((s) => s.selectedItem?.props.id as string | undefined);
  const paused = !on && !interactive;
  useEffect(() => {
    if (!doc) return;
    let style = doc.getElementById(STYLE_ID);
    if (paused && !style) {
      style = doc.createElement("style");
      style.id = STYLE_ID;
      style.textContent = PAUSED_CSS;
      doc.head.append(style);
    } else if (!paused) style?.remove();
  }, [doc, paused]);
  useEffect(() => () => { doc?.getElementById(STYLE_ID)?.remove(); }, [doc]);
  useEffect(() => {
    if (!doc || !selectedId) return;
    const onReplay = () => {
      const host = doc.querySelector(`[data-puck-component="${CSS.escape(selectedId)}"]`);
      const el = host?.matches("[data-pk]") ? host : host?.querySelector("[data-pk]");
      if (el) replay(el);
    };
    window.addEventListener(REPLAY, onReplay);
    return () => window.removeEventListener(REPLAY, onReplay);
  }, [doc, selectedId]);
  return <>{children}</>;
}

export function createMotionPreviewPlugin(): Plugin {
  return {
    name: "pagekit-motion-preview",
    overrides: { iframe: ({ children, document }: { children: ReactNode; document?: Document }) => <MotionCanvas document={document}>{children}</MotionCanvas> } as Plugin["overrides"],
  };
}
