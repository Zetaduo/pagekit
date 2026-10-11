"use client";
import { createUsePuck, Puck } from "@puckeditor/core";
import { Layers, Palette, PanelLeftClose, PlusSquare } from "lucide-react";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useEditor } from "../context";
import { useControllerState } from "../persistence/hooks";
import { useUiState } from "../ui-state";
import { CanvasContextMenu } from "../context-menu/CanvasContextMenu";
import { Canvas } from "./Canvas";
import { Header } from "./Header";
import { InsertPanel } from "./InsertPanel";
import { Inspector } from "./Inspector";
import { Button, cx, IconButton, Tabs } from "./ui";

// Lazy: the Theme tab (schema, presets, contrast) loads on first open (Phase 7 size work).
const ThemePanel = lazy(() => import("../theme/ThemePanel").then((m) => ({ default: m.ThemePanel })));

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
const NARROW = "(max-width: 839.98px)";
const isNarrow = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(NARROW).matches;

export function EditorLayout() {
  const { strings: t, slots, contextMenu } = useEditor();
  const isPreview = usePuck((s) => s.appState.ui.previewMode === "interactive");
  const [leftTab, setLeftTab] = useUiState<string>("left.tab", "insert");
  const [leftOpen, setLeftOpen] = useUiState("left.open", true);
  // Below 840px the left panel is an overlay over the canvas, opened from the rail; separate from the desktop toggle.
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  useEffect(() => {
    if (!overlayOpen && !inspectorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setOverlayOpen(false);
      setInspectorOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlayOpen, inspectorOpen]);
  // Leaving the narrow range closes the overlay (the desktop panel takes over).
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(NARROW);
    const on = () => !mq.matches && setOverlayOpen(false);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  const tabs: Array<{ id: string; label: string; icon: ReactNode; render: () => ReactNode }> = [
    { id: "insert", label: t["pagekit.tabs.insert"], icon: <PlusSquare size={16} strokeWidth={1.5} />, render: () => <InsertPanel /> },
    { id: "layers", label: t["pagekit.tabs.layers"], icon: <Layers size={16} strokeWidth={1.5} />, render: () => <div className="pk-scroll min-h-0 flex-1 overflow-y-auto p-2" data-pk-panel="layers"><Puck.Outline /></div> },
    { id: "theme", label: t["pagekit.tabs.theme"], icon: <Palette size={16} strokeWidth={1.5} />, render: () => <Suspense fallback={<div className="p-4 text-ui-helper text-ui-tertiary" role="status">…</div>}><ThemePanel /></Suspense> },
    ...(slots.leftTabs ?? []),
  ];
  const active = tabs.find((x) => x.id === leftTab) ?? tabs[0]!;
  // Clicking the active rail tab collapses the panel, like an IDE rail (overlay below 840px).
  const onRail = (id: string) => {
    if (isNarrow()) {
      if (id === leftTab && overlayOpen) setOverlayOpen(false);
      else { setLeftTab(id); setOverlayOpen(true); }
      return;
    }
    if (id === leftTab && leftOpen) setLeftOpen(false);
    else { setLeftTab(id); setLeftOpen(true); }
  };
  const collapse = () => (isNarrow() ? setOverlayOpen(false) : setLeftOpen(false));
  const railActive = (id: string) => leftTab === id && (isNarrow() ? overlayOpen : leftOpen);

  return (
    <div className="flex h-full min-h-0 flex-col bg-ui-canvas font-ui-sans text-ui-body text-ui-text" data-pk-shell="">
      <Header inspectorOpen={inspectorOpen} onToggleInspector={() => setInspectorOpen((o) => !o)} />
      <ConflictBar />
      <div className="relative flex min-h-0 flex-1">
        {isPreview ? null : (
          <>
            <nav aria-label="Panels" className={cx("relative z-40 flex w-(--pagekit-ui-rail-w) shrink-0 flex-col items-center gap-1 border-r border-ui-divider bg-ui-panel py-2", leftOpen && "min-[840px]:hidden!")} data-pk-rail="">
              {tabs.map((x) => (
                <IconButton key={x.id} label={x.label} active={railActive(x.id)} aria-expanded={railActive(x.id)} aria-controls="pk-left-panel" onClick={() => onRail(x.id)}>{x.icon}</IconButton>
              ))}
            </nav>
            <aside
              id="pk-left-panel"
              aria-label={active.label}
              data-pk-left=""
              data-open={overlayOpen || undefined}
              className={cx(
                "flex w-(--pagekit-ui-left-w) shrink-0 flex-col border-r border-ui-divider bg-ui-panel",
                !leftOpen && "min-[840px]:hidden!",
                "max-[839.98px]:absolute max-[839.98px]:inset-y-0 max-[839.98px]:left-(--pagekit-ui-rail-w) max-[839.98px]:z-40 max-[839.98px]:shadow-ui-popover max-[839.98px]:not-data-open:hidden! motion-safe:max-[839.98px]:animate-[pk-slide-in_180ms_ease-out]",
              )}
            >
              <div className="flex items-center">
                <div className="min-w-0 flex-1">
                  <Tabs label="Left panel" value={leftTab} onChange={setLeftTab} items={tabs.map((x) => ({ value: x.id, label: x.label }))} />
                </div>
                <IconButton label={t["pagekit.action.collapse"]} className="mr-1" onClick={collapse}><PanelLeftClose size={16} strokeWidth={1.5} /></IconButton>
              </div>
              <div id={`pk-tabpanel-${active.id}`} role="tabpanel" aria-labelledby={`pk-tab-${active.id}`} className="flex min-h-0 flex-1 flex-col">
                {active.render()}
              </div>
            </aside>
            {overlayOpen || inspectorOpen ? (
              <div aria-hidden data-pk-backdrop="" onClick={() => { setOverlayOpen(false); setInspectorOpen(false); }}
                className={cx("absolute inset-0 z-30 bg-(--pagekit-ui-backdrop)", overlayOpen ? "min-[840px]:hidden!" : "min-[1100px]:hidden!")} />
            ) : null}
          </>
        )}
        <Canvas />
        {isPreview || contextMenu === false ? null : <CanvasContextMenu build={contextMenu} />}
        {isPreview ? null : (
          <aside
            aria-label={t["pagekit.tabs.properties"]}
            data-pk-right=""
            data-open={inspectorOpen || undefined}
            className="flex w-(--pagekit-ui-right-w) shrink-0 flex-col border-l border-ui-divider bg-ui-panel max-[1099.98px]:absolute max-[1099.98px]:inset-y-0 max-[1099.98px]:right-0 max-[1099.98px]:z-40 max-[1099.98px]:shadow-ui-popover max-[1099.98px]:not-data-open:hidden!"
          >
            <Inspector />
          </aside>
        )}
      </div>
    </div>
  );
}
