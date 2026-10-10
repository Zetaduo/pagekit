"use client";
import { createUsePuck, Puck } from "@puckeditor/core";
import { Layers, PanelLeftClose, PlusSquare } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useEditor } from "../context";
import { useControllerState } from "../persistence/hooks";
import { Canvas } from "./Canvas";
import { Header } from "./Header";
import { InsertPanel } from "./InsertPanel";
import { Inspector } from "./Inspector";
import { Button, cx, IconButton, Tabs } from "./ui";

const usePuck = createUsePuck();

function ConflictBar() {
  const { controller, strings: t } = useEditor();
  const s = useControllerState(controller);
  if (!controller || s.saveStatus !== "conflict") return null;
  return (
    <div role="alert" data-pk-conflict="" className="flex shrink-0 items-center gap-3 border-b border-ui-divider bg-ui-accent-soft px-4 py-2 text-ui-body text-ui-text">
      <span className="min-w-0 flex-1">{t["pagekit.conflict.message"]}</span>
      <Button variant="outline" onClick={() => void controller.reload()}>{t["pagekit.conflict.reload"]}</Button>
      <Button variant="primary" onClick={() => void controller.overwrite().catch(() => {})}>{t["pagekit.conflict.overwrite"]}</Button>
    </div>
  );
}

/**
 * The editor shell (ported from the legacy EditorShell, DESIGN.md §5): 48px toolbar; left panel 260px
 * (Insert | Layers + user tabs) collapsing to a 56px rail; fluid canvas; right panel 296px (Properties | Page).
 * Width folding is separate from the user's toggles: below 840px the left panel is a rail, below 1100px the
 * right panel becomes an overlay drawer toggled from the toolbar. Preview mode hides both panels.
 */
export function EditorLayout() {
  const { strings: t, slots } = useEditor();
  const isPreview = usePuck((s) => s.appState.ui.previewMode === "interactive");
  const [leftTab, setLeftTab] = useState<string>("insert");
  const [leftOpen, setLeftOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const tabs: Array<{ id: string; label: string; icon: ReactNode; render: () => ReactNode }> = [
    { id: "insert", label: t["pagekit.tabs.insert"], icon: <PlusSquare size={16} strokeWidth={1.5} />, render: () => <InsertPanel /> },
    { id: "layers", label: t["pagekit.tabs.layers"], icon: <Layers size={16} strokeWidth={1.5} />, render: () => <div className="min-h-0 flex-1 overflow-y-auto p-2" data-pk-panel="layers"><Puck.Outline /></div> },
    ...(slots.leftTabs ?? []),
  ];
  const active = tabs.find((x) => x.id === leftTab) ?? tabs[0]!;
  // Clicking the active rail tab collapses the panel, like an IDE rail.
  const onRail = (id: string) => (id === leftTab && leftOpen ? setLeftOpen(false) : (setLeftTab(id), setLeftOpen(true)));

  return (
    <div className="flex h-full min-h-0 flex-col bg-ui-canvas font-ui-sans text-ui-body text-ui-text" data-pk-shell="">
      <Header inspectorOpen={inspectorOpen} onToggleInspector={() => setInspectorOpen((o) => !o)} />
      <ConflictBar />
      <div className="relative flex min-h-0 flex-1">
        {isPreview ? null : (
          <>
            <nav aria-label="Panels" className={cx("flex w-(--pagekit-ui-rail-w) shrink-0 flex-col items-center gap-1 border-r border-ui-divider bg-ui-panel py-2", leftOpen && "min-[840px]:hidden!")} data-pk-rail="">
              {tabs.map((x) => (
                <IconButton key={x.id} label={x.label} active={leftOpen && leftTab === x.id} onClick={() => onRail(x.id)}>{x.icon}</IconButton>
              ))}
            </nav>
            {leftOpen ? (
              <aside aria-label={active.label} data-pk-left="" className="flex w-(--pagekit-ui-left-w) shrink-0 flex-col border-r border-ui-divider bg-ui-panel max-[839.98px]:hidden!">
                <div className="flex items-center">
                  <div className="min-w-0 flex-1">
                    <Tabs label="Left panel" value={leftTab} onChange={setLeftTab} items={tabs.map((x) => ({ value: x.id, label: x.label }))} />
                  </div>
                  <IconButton label={t["pagekit.action.collapse"]} className="mr-1" onClick={() => setLeftOpen(false)}><PanelLeftClose size={16} strokeWidth={1.5} /></IconButton>
                </div>
                {active.render()}
              </aside>
            ) : null}
          </>
        )}
        <Canvas />
        {isPreview ? null : (
          <aside
            aria-label={t["pagekit.tabs.properties"]}
            data-pk-right=""
            data-open={inspectorOpen || undefined}
            className="flex w-(--pagekit-ui-right-w) shrink-0 flex-col border-l border-ui-divider bg-ui-panel max-[1099.98px]:absolute max-[1099.98px]:inset-y-0 max-[1099.98px]:right-0 max-[1099.98px]:z-20 max-[1099.98px]:shadow-ui-popover max-[1099.98px]:not-data-open:hidden!"
          >
            <Inspector />
          </aside>
        )}
      </div>
    </div>
  );
}
