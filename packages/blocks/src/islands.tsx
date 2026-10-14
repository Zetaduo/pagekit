"use client";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./util";

/* Client islands for the extended blocks. Kept tiny: everything else renders on the server. */

/** ARIA tabs (roving tabindex, arrows/Home/End). Server HTML shows the first panel; others are `hidden`. */
export function TabsIsland({ labels, panels, variant, editing }: { labels: string[]; panels: ReactNode[]; variant: "underline" | "pills"; editing: boolean }) {
  const [active, setActive] = useState(0);
  const base = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = labels.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };
  return (
    <div>
      <div role="tablist" className={cn("flex flex-wrap gap-1", variant === "underline" ? "border-b border-pk-border" : "inline-flex rounded-pk-lg bg-pk-muted p-1")}>
        {labels.map((l, i) => (
          <button key={i} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`${base}-t${i}`} aria-controls={`${base}-p${i}`} aria-selected={i === active} tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)} onKeyDown={(e) => onKey(e, i)}
            className={cn("px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-primary",
              variant === "underline"
                ? "-mb-px h-10 border-b-2 border-transparent text-pk-muted-fg hover:text-pk-fg aria-selected:border-pk-primary aria-selected:text-pk-fg"
                : "h-9 rounded-pk-md text-pk-muted-fg hover:text-pk-fg aria-selected:bg-pk-bg aria-selected:text-pk-fg aria-selected:shadow-pk-sm")}>
            {l}
          </button>
        ))}
      </div>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" id={`${base}-p${i}`} aria-labelledby={`${base}-t${i}`} hidden={i !== active} data-editing={editing || undefined} tabIndex={0} className="pt-6 focus-visible:outline-2 focus-visible:outline-pk-primary">
          {p}
        </div>
      ))}
    </div>
  );
}

/**
 * Form submit contract (no backend): the host passes `metadata.onFormSubmit` to `<PageRender>`; without it the
 * form posts natively to `action` (if set). Resolve to show the success message; throw to show the error.
 */
export type FormSubmitHandler = (submission: { formId: string; data: Record<string, string | string[]> }) => Promise<void> | void;

export function FormIsland({ formId, action, onSubmit, editing, success, children, submitLabel, className }: {
  formId: string; action?: string | undefined; onSubmit?: FormSubmitHandler | undefined; editing: boolean; success: string; submitLabel: string; children: ReactNode; className?: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    if (editing) { e.preventDefault(); return; }
    if (!onSubmit) return; // native POST to `action`
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, string | string[]> = {};
    for (const [k, v] of fd.entries()) {
      const s = typeof v === "string" ? v : v.name;
      const cur = data[k];
      data[k] = cur === undefined ? s : Array.isArray(cur) ? [...cur, s] : [cur, s];
    }
    setState("sending");
    try {
      await onSubmit({ formId, data });
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setState("error");
    }
  };
  if (state === "done") return <div role="status" className="rounded-pk-lg border border-pk-border bg-pk-surface p-6 text-center font-medium" data-pk-form-success="">{success}</div>;
  return (
    <form className={className} method="post" action={action || undefined} onSubmit={submit} data-pk-form={formId} aria-busy={state === "sending" || undefined}>
      {children}
      {state === "error" ? <p role="alert" className="text-sm text-pk-primary">{error}</p> : null}
      <div>
        <button type="submit" disabled={state === "sending"} className="inline-flex h-10 items-center justify-center rounded-pk-md bg-pk-primary px-5 text-sm font-medium text-pk-primary-fg transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-primary disabled:opacity-60">
          {state === "sending" ? "Sending…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

/**
 * Carousel island (#28): a native scroll-snap track (works without JS: swipe/scroll), prev/next buttons and an
 * optional autoplay that pauses on hover, focus, hidden tabs, in the editor and under reduced motion.
 */
export function CarouselIsland({ children, label, autoplay, interval, editing }: { children: ReactNode; label: string; autoplay: boolean; interval: number; editing: boolean }) {
  const track = useRef<HTMLUListElement>(null);
  const paused = useRef(false);
  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const reduce = el.ownerDocument.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    const atStart = el.scrollLeft <= 4;
    const left = dir === 1 && atEnd ? -el.scrollLeft : dir === -1 && atStart ? el.scrollWidth : dir * el.clientWidth * 0.9;
    el.scrollBy({ left, behavior: reduce ? "auto" : "smooth" });
  };
  useEffect(() => {
    const el = track.current;
    const win = el?.ownerDocument.defaultView;
    if (!el || !win || !autoplay || editing || win.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = win.setInterval(() => { if (!paused.current && !el.ownerDocument.hidden) go(1); }, Math.max(2, interval) * 1000);
    return () => win.clearInterval(t);
  }, [autoplay, interval, editing]);
  const btn = "inline-flex size-10 items-center justify-center rounded-full border border-pk-border bg-pk-bg text-pk-fg transition-colors hover:bg-pk-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-primary";
  const arrow = (d: string) => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
  return (
    <div role="region" aria-roledescription="carousel" aria-label={label} data-pk-carousel=""
      onPointerEnter={() => { paused.current = true; }} onPointerLeave={() => { paused.current = false; }}
      onFocusCapture={() => { paused.current = true; }} onBlurCapture={() => { paused.current = false; }}>
      <ul ref={track} tabIndex={0} aria-label={`${label} slides`} className="-mx-1 flex snap-x snap-mandatory gap-6 overflow-x-auto px-1 pb-2 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-pk-primary [&::-webkit-scrollbar]:hidden">
        {children}
      </ul>
      <div className="mt-6 flex justify-center gap-2">
        <button type="button" className={btn} aria-label="Previous" onClick={() => go(-1)}>{arrow("M10 3.5 5.5 8l4.5 4.5")}</button>
        <button type="button" className={btn} aria-label="Next" onClick={() => go(1)}>{arrow("M6 3.5 10.5 8 6 12.5")}</button>
      </div>
    </div>
  );
}
