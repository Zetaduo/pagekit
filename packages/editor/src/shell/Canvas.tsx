"use client";
import { createUsePuck, Puck } from "@puckeditor/core";
import { lazy, Suspense } from "react";
import { useEditor } from "../context";

const usePuck = createUsePuck();
const HostPreview = lazy(() => import("../preview/HostPreview").then((m) => ({ default: m.HostPreview })));

/**
 * Canvas (ported from the legacy CanvasStage): sizes Puck.Preview to the current viewport inside a device
 * frame on the canvas surround. Viewports come from props; the initial `ui` turns Puck's own controls off,
 * so there's no effect loop forcing `controlsVisible:false`.
 */
export function Canvas() {
  const width = usePuck((s) => s.appState.ui.viewports.current.width);
  const isPreview = usePuck((s) => s.appState.ui.previewMode === "interactive");
  const hostPreview = useEditor().hostPreview;
  const full = width === "100%";
  return (
    <div className="relative flex pk-scroll scrollbar min-h-0 min-w-0 flex-1 overflow-auto bg-ui-canvas" data-pk-canvas="">
      <div className={full ? "flex min-h-full w-full p-4" : "mx-auto flex min-h-full p-6"} style={full ? undefined : { width: Number(width) + 48 }}>
        <div
          data-pk-device=""
          data-preview={isPreview || undefined}
          className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-none bg-ui-panel shadow-[0_0_0_1px_var(--pagekit-ui-divider)]"
        >
          {hostPreview === "invalid" ? (
            <div role="status" data-pk-host-preview-error="" className="flex flex-1 items-center justify-center p-6 text-center text-ui-body text-ui-secondary">
              Preview URL must be an absolute http(s) URL, and its origin must match the allowed origin.
            </div>
          ) : hostPreview ? (
            <Suspense fallback={<div role="status" className="flex flex-1 items-center justify-center text-ui-helper text-ui-tertiary">…</div>}>
              <HostPreview src={hostPreview.src} origin={hostPreview.origin} />
            </Suspense>
          ) : (
            <Puck.Preview />
          )}
        </div>
      </div>
    </div>
  );
}
