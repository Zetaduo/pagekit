"use client";
import { createUsePuck, Puck } from "@puckeditor/core";
import { useState } from "react";
import { useUiState } from "../ui-state";
import { useEditor } from "../context";
import { ComponentIcon } from "./ComponentIcon";
import { PageSettings } from "./PageSettings";
import { IconButton, Tabs } from "./ui";
import { MoreHorizontal } from "lucide-react";
import { BLOCK_MENU_EVENT } from "../context-menu/CanvasContextMenu";

const usePuck = createUsePuck();
type Tab = "properties" | "page";

/**
 * Right panel (ported from the legacy InspectorPanel): Properties | Page. Selecting a block flips to
 * Properties via state derived during render (no effect, no flash); both panes stay mounted so local form
 * state survives tab switches.
 */
export function Inspector() {
  const { kit, strings: t, contextMenu } = useEditor();
  const selected = usePuck((s) => s.selectedItem);
  const [tab, setTab] = useUiState<Tab>("inspector.tab", "properties");
  const [prevId, setPrevId] = useState<string | null>(null);
  const id = (selected?.props as { id?: string } | undefined)?.id ?? null;
  if (id !== prevId) {
    setPrevId(id);
    if (id && tab !== "properties") setTab("properties");
  }
  const meta = selected ? kit.meta(selected.type as string) : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-pk-inspector="">
      <Tabs label="Inspector" value={tab} onChange={setTab} items={[{ value: "properties", label: t["pagekit.tabs.properties"] }, { value: "page", label: t["pagekit.tabs.page"] }]} />
      <div id="pk-tabpanel-properties" role="tabpanel" aria-labelledby="pk-tab-properties" hidden={tab !== "properties"} className="pk-scroll min-h-0 flex-1 overflow-y-auto">
        {selected ? (
          // Fields v2 block title row: icon, name, ⋯ (opens the block menu: duplicate, copy, move, delete…).
          <div className="flex h-11 items-center gap-2 border-b border-ui-divider pr-2 pl-4" data-pk-block-title="">
            <span className="text-ui-secondary"><ComponentIcon name={meta?.icon} /></span>
            <h2 className="min-w-0 flex-1 truncate text-ui-title font-medium text-ui-text" title={meta?.description}>{meta?.label ?? String(selected.type)}</h2>
            {contextMenu === false ? null : (
              <IconButton label={t["pagekit.menu.block"]} aria-haspopup="menu" data-pk-block-more=""
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  window.dispatchEvent(new CustomEvent(BLOCK_MENU_EVENT, { detail: { x: r.right - 4, y: r.bottom + 2 } }));
                }}>
                <MoreHorizontal size={16} strokeWidth={1.5} />
              </IconButton>
            )}
          </div>
        ) : (
          <div className="border-b border-ui-divider px-4 py-3">
            <p className="text-ui-body text-ui-tertiary">{t["pagekit.properties.empty"]}</p>
            <h2 className="mt-3 text-ui-label font-medium tracking-(--pagekit-ui-tracking-section) text-ui-secondary uppercase">{t["pagekit.properties.root"]}</h2>
          </div>
        )}
        {/* With nothing selected, Puck.Fields renders the root fields (page style). */}
        <div className="pk-fields"><Puck.Fields /></div>
      </div>
      <div id="pk-tabpanel-page" role="tabpanel" aria-labelledby="pk-tab-page" hidden={tab !== "page"} className="pk-scroll min-h-0 flex-1 overflow-y-auto">
        <PageSettings />
      </div>
    </div>
  );
}
