"use client";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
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
