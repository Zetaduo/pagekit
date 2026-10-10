"use client";
import { Puck, type Data } from "@puckeditor/core";
import { PAGEKIT_SCOPE_CLASS, type Pagekit } from "@pagekit/core";
import type { Transport } from "@pagekit/persistence";
import { useMemo } from "react";
import { createFieldTypesPlugin } from "./field-types";
import { PagekitPortalProvider } from "./portal";

export interface PageEditorProps {
  kit: Pagekit;
  transport?: Transport;
  pageId?: string;
  initialData?: Data;
  theme?: "light" | "dark";
  onExit?: () => void;
}

const EMPTY: Data = { root: { props: {} }, content: [] };

/**
 * Placeholder editor. The ported shell (EditorLayout, BlocksPanel, InspectorPanel, CanvasStage, EditorHeader)
 * and the persistence controller arrive in Phase 3. See docs/reference/legacy-shell.
 */
export function PageEditor({ kit, initialData, theme = "light" }: PageEditorProps) {
  // Native custom field types need editor-only React context, so the editor (not core) adds this plugin.
  const plugins = useMemo(() => [createFieldTypesPlugin(kit.fields), ...kit.plugins], [kit]);
  return (
    <div className={PAGEKIT_SCOPE_CLASS} data-theme={theme}>
      <PagekitPortalProvider theme={theme}>
        <div className="flex h-full min-h-0 flex-col bg-ui-canvas text-ui-text font-ui-sans text-ui-body">
          <Puck config={kit.editorConfig} data={initialData ?? EMPTY} plugins={plugins} />
        </div>
      </PagekitPortalProvider>
    </div>
  );
}
