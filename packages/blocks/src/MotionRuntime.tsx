"use client";
import { useEffect, useRef } from "react";

/** Elements that need JS in browsers WITHOUT native scroll timelines. */
export const FALLBACK_SELECTOR = '[data-pk-trigger="in-view"],[data-pk-trigger="scroll"],[data-pk-parallax]';
const started = new WeakSet<Document>();

/**
 * Motion detector (#27), rendered once by `PagekitRoot` (custom roots should render it too). Renders a hidden
 * marker, so server and client HTML match. On mount it loads NOTHING when the browser supports
 * `animation-timeline: view()` and no element opted into springs, or when the user prefers reduced motion.
 * Otherwise it lazily imports the island (`motion-runtime.js`).
 */
export function MotionRuntime() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const doc = ref.current?.ownerDocument;
    const win = doc?.defaultView;
    if (!doc || !win || started.has(doc)) return;
    started.add(doc);
    if (win.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const fallback = !win.CSS?.supports?.("animation-timeline: view()") && !!doc.querySelector(FALLBACK_SELECTOR);
    const spring = !!doc.querySelector("[data-pk-spring]");
    if (fallback || spring) void import("./motion-runtime").then((m) => m.startMotion(doc, { fallback, spring }));
  }, []);
  return <span ref={ref} hidden data-pk-motion-runtime="" />;
}
