"use client";
import { createUsePuck, Puck } from "@puckeditor/core";
import { useEditor } from "../context";

const usePuck = createUsePuck();

/**
 * Canvas (ported from the legacy CanvasStage): sizes Puck.Preview to the current viewport inside a device
 * frame on the canvas surround. Viewports come from props; the initial `ui` turns Puck's own controls off,
 * so there's no effect loop forcing `controlsVisible:false`.
 */
export function Canvas() {
  const width = usePuck((s) => s.appState.ui.viewports.current.width);
  const isPreview = usePuck((s) => s.appState.ui.previewMode === "interactive");
  const full = width === "100%";
  return (
    <div className="relative flex pk-scroll scrollbar min-h-0 min-w-0 flex-1 overflow-auto bg-ui-canvas" data-pk-canvas="">
      <div className={full ? "flex min-h-full w-full p-4" : "mx-auto flex min-h-full p-6"} style={full ? undefined : { width: Number(width) + 48 }}>
        <div
          data-pk-device=""
          data-preview={isPreview || undefined}
          className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-none bg-ui-panel shadow-[0_0_0_1px_var(--pagekit-ui-divider)]"
        >
          <Puck.Preview />
        </div>
      </div>
    </div>
  );
}
