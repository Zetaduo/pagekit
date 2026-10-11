/**
 * Lazy motion island (#27). Loaded only by `MotionRuntime` when needed:
 * - `fallback`: browsers without scroll timelines get IntersectionObserver reveals and a `motion` scroll() parallax;
 * - `spring`: elements with `data-pk-spring` get spring hover/tap from `motion` (opt-in in the field).
 */
import { animate, hover, press, scroll } from "motion";
import { FALLBACK_SELECTOR } from "./MotionRuntime";

const SPRING = { type: "spring", stiffness: 420, damping: 24 } as const;
const HOVER: Record<string, Record<string, number>> = { lift: { y: -4 }, grow: { scale: 1.03 }, tilt: { rotate: -1, scale: 1.02 } };
const TAP: Record<string, Record<string, number>> = { press: { scale: 0.97 }, shrink: { scale: 0.92 } };
const REST = { y: 0, scale: 1, rotate: 0 };

function bindSpring(el: HTMLElement) {
  if (el.hasAttribute("data-pk-spring-ready")) return;
  el.setAttribute("data-pk-spring-ready", "");
  const h = HOVER[el.dataset.pkHover ?? ""];
  const t = TAP[el.dataset.pkTap ?? ""];
  if (h) hover(el, () => { animate(el, h, SPRING); return () => { animate(el, REST, SPRING); }; });
  if (t) press(el, () => { animate(el, t, SPRING); return () => { animate(el, h ?? REST, SPRING); }; });
}

function bindFallback(el: HTMLElement, io: IntersectionObserver) {
  if (el.hasAttribute("data-pk-parallax")) {
    if (el.dataset.pkParallaxBound) return;
    el.dataset.pkParallaxBound = "";
    const p = Number(el.style.getPropertyValue("--pk-parallax")) || 0;
    try {
      scroll(animate(el, { y: [p * -80, p * 80] }, { ease: "linear" }), { target: el, offset: ["start end", "end start"] });
    } catch { /* leave static */ }
    return;
  }
  if (el.hasAttribute("data-pk-seen") || el.hasAttribute("data-pk-pending")) return;
  el.setAttribute("data-pk-pending", "");
  io.observe(el);
}

export function startMotion(doc: Document, opts: { fallback: boolean; spring: boolean }) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      el.removeAttribute("data-pk-pending");
      el.setAttribute("data-pk-seen", "");
      io.unobserve(el);
    }
  }, { rootMargin: "0px 0px -10% 0px" });
  const scan = (root: ParentNode) => {
    if (opts.fallback) root.querySelectorAll<HTMLElement>(FALLBACK_SELECTOR).forEach((el) => bindFallback(el, io));
    if (opts.spring) root.querySelectorAll<HTMLElement>("[data-pk-spring]").forEach(bindSpring);
  };
  scan(doc);
  // Blocks added later (client navigation, editor): bind them too.
  new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((n) => { if (n.nodeType === 1) scan(n.parentNode ?? doc); }); })
    .observe(doc.body ?? doc.documentElement, { childList: true, subtree: true });
}
