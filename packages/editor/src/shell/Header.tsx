"use client";
import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { ChevronLeft, Eye, EyeOff, Monitor, PanelRight, Redo2, Smartphone, Sparkles, Tablet, Undo2 } from "lucide-react";
import { useEditor } from "../context";
import { useControllerState } from "../persistence/hooks";
import { statusLabel } from "../strings";
import { useMotionPreview, motionPreview } from "../motion-preview";
import { RevisionHistory } from "./RevisionHistory";
import { Button, cx, IconButton, Segmented } from "./ui";

const usePuck = createUsePuck();
const ICONS = { Smartphone, Tablet, Monitor } as const;

function ViewportSwitcher() {
  const { viewports, strings: t } = useEditor();
  const dispatch = usePuck((s) => s.dispatch);
  const current = usePuck((s) => s.appState.ui.viewports.current);
  const idx = Math.max(0, viewports.findIndex((v) => v.width === current.width));
  return (
    <div className="flex items-center gap-2">
      <Segmented
        label={t["pagekit.viewport"]}
        value={idx}
        onChange={(i) => {
          const v = viewports[i]!;
          dispatch({ type: "setUi", ui: (ui) => ({ ...ui, viewports: { ...ui.viewports, current: { width: v.width, height: v.height ?? "auto" } } }) });
        }}
        items={viewports.map((v, i) => {
          const Icon = typeof v.icon === "string" ? ICONS[v.icon as keyof typeof ICONS] : undefined;
          return { value: i, label: v.label, icon: Icon ? <Icon size={16} strokeWidth={1.5} aria-hidden /> : (v.icon as React.ReactNode) ?? undefined };
        })}
      />
      <span className="hidden font-ui-mono text-ui-helper text-ui-tertiary min-[900px]:inline" data-pk-viewport-size="">
        {current.width === "100%" ? "100%" : `${current.width}`} × {current.height === "auto" ? "auto" : current.height}
      </span>
    </div>
  );
}

function History() {
  const { strings: t } = useEditor();
  const back = usePuck((s) => s.history.back);
  const forward = usePuck((s) => s.history.forward);
  const hasPast = usePuck((s) => s.history.hasPast);
  const hasFuture = usePuck((s) => s.history.hasFuture);
  return (
    <>
      <IconButton label={t["pagekit.action.undo"]} disabled={!hasPast} onClick={() => back()}><Undo2 size={16} strokeWidth={1.5} /></IconButton>
      <IconButton label={t["pagekit.action.redo"]} disabled={!hasFuture} onClick={() => forward()}><Redo2 size={16} strokeWidth={1.5} /></IconButton>
    </>
  );
}

function PreviewToggle() {
  const { strings: t } = useEditor();
  const isPreview = usePuck((s) => s.appState.ui.previewMode === "interactive");
  const dispatch = usePuck((s) => s.dispatch);
  const label = isPreview ? t["pagekit.action.edit"] : t["pagekit.action.preview"];
  // Icon only (#18): the string stays the accessible name and tooltip (IconButton sets aria-label + title).
  return (
    <IconButton label={label} active={isPreview} data-pk-preview-toggle=""
      onClick={() => dispatch({ type: "setUi", ui: (ui) => ({ ...ui, previewMode: isPreview ? "edit" : "interactive" }) })}>
      {isPreview ? <EyeOff size={16} strokeWidth={1.5} aria-hidden /> : <Eye size={16} strokeWidth={1.5} aria-hidden />}
    </IconButton>
  );
}

function MotionToggle() {
  const { strings: t } = useEditor();
  const on = useMotionPreview();
  return (
    <IconButton label={t["pagekit.action.motion"]} active={on} aria-pressed={on} data-pk-motion-toggle="" onClick={() => motionPreview.set(!on)}>
      <Sparkles size={16} strokeWidth={1.5} aria-hidden />
    </IconButton>
  );
}

function PublishButton() {
  const { controller, strings: t, permissions } = useEditor();
  const s = useControllerState(controller);
  // useGetPuck reads the latest data at click time, so the header doesn't re-render per keystroke.
  const getPuck = useGetPuck();
  if (!controller || permissions.publish === false) return null;
  const busy = s.publishStatus === "publishing";
  return (
    <Button
      variant="accent"
      disabled={busy || s.saveStatus === "conflict" || s.phase !== "ready"}
      onClick={() => {
        controller.setData(getPuck().appState.data);
        void controller.publish().catch(() => {});
      }}
    >
      {busy ? t["pagekit.action.publishing"] : t["pagekit.action.publish"]}
    </Button>
  );
}

export function SaveStatusText() {
  const { controller, strings: t } = useEditor();
  const s = useControllerState(controller);
  if (!controller) return null;
  const label = s.publishStatus === "published" && s.saveStatus === "saved" ? t["pagekit.action.published"] : statusLabel(s.saveStatus, t);
  return (
    <span aria-live="polite" data-pk-save-status={s.saveStatus}
      className={cx("truncate text-ui-label", s.saveStatus === "pending" ? "text-ui-warning" : s.saveStatus === "error" || s.saveStatus === "conflict" ? "text-ui-danger" : "text-ui-tertiary")}>
      {label}
      {s.saveStatus === "error" ? (
        <button type="button" className="ml-2 font-medium text-ui-accent-text underline-offset-2 hover:underline" onClick={() => void controller.flush().catch(() => {})}>{t["pagekit.action.retry"]}</button>
      ) : null}
    </span>
  );
}

/** Top toolbar (ported from the legacy EditorHeader): no router; `onExit` and header slots instead. */
export function Header({ onToggleInspector, inspectorOpen }: { onToggleInspector: () => void; inspectorOpen: boolean }) {
  const { slots, onExit, controller, strings: t } = useEditor();
  const s = useControllerState(controller);
  const title = s.meta?.title;
  const slug = s.meta?.slug;
  return (
    <header className="grid h-(--pagekit-ui-toolbar-h) shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-ui-divider bg-ui-panel px-2" data-pk-header="">
      <div className="flex min-w-0 items-center gap-2">
        {onExit ? <IconButton label={t["pagekit.action.exit"]} onClick={onExit}><ChevronLeft size={16} strokeWidth={1.5} /></IconButton> : null}
        {slots.headerStart}
        {title !== undefined ? (
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-ui-title font-medium text-ui-text" data-pk-page-title="">{title || "Untitled"}</span>
            {slug ? <span className="hidden truncate font-ui-mono text-ui-helper text-ui-tertiary min-[1100px]:inline">/{String(slug).replace(/^\//, "")}</span> : null}
          </div>
        ) : null}
        <SaveStatusText />
      </div>
      <ViewportSwitcher />
      <div className="flex items-center justify-end gap-1">
        <History />
        <RevisionHistory />
        <IconButton label={t["pagekit.action.inspector"]} active={inspectorOpen} onClick={onToggleInspector} className="min-[1100px]:hidden!"><PanelRight size={16} strokeWidth={1.5} /></IconButton>
        <span className="mx-1 h-5 w-px bg-ui-divider" aria-hidden />
        <MotionToggle />
        <PreviewToggle />
        {slots.headerEnd}
        <PublishButton />
      </div>
    </header>
  );
}
