"use client";
import { useEffect, useRef } from "react";

const NUM = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s;

/**
 * Stats count-up island (#28). Server HTML (and the first client render) is the final value, so there is no
 * hydration mismatch and no JS means the right number. On the client it counts up from 0 when the value scrolls
 * into view, but only if it starts off-screen (no flash), motion is allowed and we're not in the editor.
 */
export function CountUp({ value, editing, duration = 1400 }: { value: string; editing: boolean; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const text = el?.firstChild;
    const win = el?.ownerDocument.defaultView;
    const m = NUM.exec(value);
    if (!el || !text || text.nodeType !== 3 || !win || editing || !m || !("IntersectionObserver" in win)) return;
    if (win.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < win.innerHeight && r.bottom > 0) return;
    const [, pre = "", num = "0", post = ""] = m;
    const target = Number(num.replace(/,/g, ""));
    const dec = (num.split(".")[1] ?? "").length;
    const fmt = (n: number) => pre + (num.includes(",") ? n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : n.toFixed(dec)) + post;
    let raf = 0;
    text.nodeValue = fmt(0);
    const io = new win.IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const t0 = win.performance.now();
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / duration);
        text.nodeValue = p < 1 ? fmt(target * (1 - (1 - p) ** 3)) : value;
        if (p < 1) raf = win.requestAnimationFrame(step);
      };
      raf = win.requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); win.cancelAnimationFrame(raf); text.nodeValue = value; };
  }, [value, editing, duration]);
  return <span ref={ref} className="tabular-nums" data-pk-countup="">{value}</span>;
}
