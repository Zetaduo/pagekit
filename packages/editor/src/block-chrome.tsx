"use client";
import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { PAGEKIT_SCOPE_CLASS } from "@pagekitjs/core";
import { ArrowDown, ArrowUp, GripVertical, Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useEditor, useEditorTheme } from "./context";
import { ComponentIcon } from "./shell/ComponentIcon";
import { hasInsertPicker, INSERT_PICKER_EVENT, selectorFor } from "./context-menu/CanvasContextMenu";
import { ROOT_ZONE, zoneItems } from "./context-menu/actions";

/**
 * Selected-block chrome (#16, DESIGN.md §5 "Block chrome"): the outline states, the label tab (top-left),
 * the floating toolbar (top centre) and the reorder rail (left edge). Puck renders these inside the canvas
 * iframe, outside any pagekit-owned element, so each piece brings its own `.pagekit__root` scope.
 */

const usePuck = createUsePuck();
/** Gap kept between chrome and the canvas viewport edges. */
const EDGE = 4;

const cssEscape = (v: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(v) : v.replace(/["\\]/g, "\\$&"));
const stop = (e: SyntheticEvent) => e.stopPropagation();

function Scope({ children }: { children: ReactNode }) {
  const theme = useEditorTheme();
  return <div className={PAGEKIT_SCOPE_CLASS} data-theme={theme} style={{ display: "contents" }}>{children}</div>;
}

/** Ids of the selected block's ancestors (for the nested-selection context outline). */
function useSelectedAncestors(): ReadonlySet<string> {
  const selectedId = usePuck((s) => s.selectedItem?.props.id as string | undefined);
  const getPuck = useGetPuck();
  const ref = useRef<{ id: string | undefined; set: Set<string> }>({ id: undefined, set: new Set() });
  if (ref.current.id !== selectedId) {
    const set = new Set<string>();
    const puck = getPuck();
    let cur = selectedId ? puck.getParentById(selectedId) : undefined;
    for (let i = 0; cur && i < 64; i++) {
      const id = cur.props?.id as string | undefined;
      if (!id || id === "root") break;
      set.add(id);
      cur = puck.getParentById(id);
    }
    ref.current = { id: selectedId, set };
  }
  return ref.current.set;
}

/** Measures the block overlay against the canvas viewport so the tab and rail flip or move inside at the edges. */
function useEdges(ref: React.RefObject<HTMLElement | null>, on: boolean) {
  const [edges, setEdges] = useState({ top: false, left: false, right: false });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const win = el.ownerDocument.defaultView;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const top = r.top + (win?.scrollY ?? 0) < 24; // no room for the tab above the block (page top)
      const left = r.left < 36; // no room for the rail left of the block
      const right = r.right > (win?.innerWidth ?? Infinity) - 36; // nor right of it
      setEdges((e) => (e.top === top && e.left === left && e.right === right ? e : { top, left, right }));
    };
    fit();
    win?.addEventListener("resize", fit);
    const ro = win && "ResizeObserver" in win ? new win.ResizeObserver(fit) : null;
    ro?.observe(el);
    return () => { win?.removeEventListener("resize", fit); ro?.disconnect(); };
  });
  return edges;
}

function ReorderRail({ componentId, side, below }: { componentId: string; side: "outside-left" | "outside-right" | "inside"; below: boolean }) {
  const { strings: t } = useEditor();
  const getPuck = useGetPuck();
  const puck = getPuck();
  const sel = selectorFor(puck, componentId);
  const item = puck.getItemById(componentId);
  if (!sel || !item) return null;
  const zone = sel.zone ?? ROOT_ZONE;
  const count = zoneItems(puck.appState.data, zone, puck.getItemById).length;
  const canDrag = puck.getPermissions({ item }).drag !== false;
  const move = (to: number) => {
    const { dispatch } = getPuck();
    dispatch({ type: "reorder", sourceIndex: sel.index, destinationIndex: to, destinationZone: zone });
    // Puck clears the selection on the same click (outside the block); re-select after it.
    const reselect = () => getPuck().dispatch({ type: "setUi", ui: { itemSelector: { index: to, zone } }, recordHistory: false });
    reselect();
    setTimeout(reselect, 0);
  };
  const btn = "flex size-6 items-center justify-center rounded-ui-full text-ui-secondary hover:bg-ui-subtle hover:text-ui-text disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent";
  return (
    <div
      role="group"
      aria-label={t["pagekit.chrome.reorder"]}
      data-pk-reorder=""
      data-pk-side={side}
      onPointerDown={stop}
      onClick={stop}
      className="pk-chrome-in pointer-events-auto absolute flex flex-col items-center gap-0.5 rounded-ui-full border border-ui-divider bg-ui-raised p-0.5 font-ui-sans shadow-ui-popover"
      // Outside the left edge, vertically centred; inside (top-left, under the tab) when the canvas edge is too close.
      style={side === "inside" ? { left: EDGE, top: below ? 28 : EDGE } : side === "outside-left" ? { right: "calc(100% + 6px)", top: "50%", translate: "0 -50%" } : { left: "calc(100% + 6px)", top: "50%", translate: "0 -50%" }}
    >
      <button type="button" className={btn} aria-label={t["pagekit.menu.moveUp"]} title={t["pagekit.menu.moveUp"]} disabled={!canDrag || sel.index === 0} onClick={() => move(sel.index - 1)}>
        <ArrowUp size={14} strokeWidth={1.75} aria-hidden />
      </button>
      <span aria-hidden className="flex h-4 items-center text-ui-tertiary"><GripVertical size={12} strokeWidth={1.75} /></span>
      <button type="button" className={btn} aria-label={t["pagekit.menu.moveDown"]} title={t["pagekit.menu.moveDown"]} disabled={!canDrag || sel.index >= count - 1} onClick={() => move(sel.index + 1)}>
        <ArrowDown size={14} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}

/** `overrides.componentOverlay`: outline states + label tab + reorder rail. */
export function BlockOverlay({ children, hover, isSelected, componentId, componentType }: { children: ReactNode; hover: boolean; isSelected: boolean; componentId: string; componentType: string }) {
  const { kit } = useEditor();
  const ancestors = useSelectedAncestors();
  const ref = useRef<HTMLDivElement>(null);
  const edges = useEdges(ref, isSelected);
  const meta = kit.meta(componentType);
  const label = meta?.label ?? componentType;
  const getPuck = useGetPuck();
  const parent = isSelected ? getPuck().getParentById(componentId) : undefined;
  const parentId = parent?.props?.id && parent.props.id !== "root" ? String(parent.props.id) : undefined;
  const state = isSelected ? "selected" : ancestors.has(componentId) ? "ancestor" : hover ? "hover" : "idle";
  return (
    <Scope>
      <div ref={ref} data-pk-block-overlay={state} data-pk-block-id={componentId} className="pk-block-overlay">
        {children}
        {isSelected ? (
          <>
            <div
              data-pk-block-tab=""
              data-pk-inside={edges.top || undefined}
              aria-hidden
              className="pk-chrome-in absolute left-0 flex h-5 max-w-[min(100%,14rem)] items-center gap-1 bg-ui-accent-strong px-1.5 font-ui-sans text-[11px] leading-none font-medium text-ui-on-accent"
              style={edges.top ? { top: 0, borderBottomRightRadius: "var(--pagekit-ui-radius-xs)" } : { bottom: "100%", borderTopLeftRadius: "var(--pagekit-ui-radius-xs)", borderTopRightRadius: "var(--pagekit-ui-radius-xs)" }}
            >
              <ComponentIcon name={meta?.icon} size={12} />
              <span className="truncate">{label}</span>
            </div>
            {parentId ? (
              // Nested selection: Puck draws no overlay for the parent, so outline its element directly (canvas doc).
              <style data-pk-parent-outline="">{`[data-puck-component="${cssEscape(parentId)}"]{outline:1px dashed color-mix(in srgb,var(--pagekit-ui-accent,#7c5cff) 45%,transparent);outline-offset:-1px}`}</style>
            ) : null}
            <ReorderRail componentId={componentId} side={!edges.left ? "outside-left" : !edges.right ? "outside-right" : "inside"} below={edges.top} />
          </>
        ) : null}
      </div>
    </Scope>
  );
}

/**
 * `overrides.actionBar`: the floating toolbar pill, centred on the block's top edge (CSS moves Puck's actions
 * container). Insert after (+), select parent, duplicate, delete. Measured each render: it moves inside the block
 * when the block touches the page top, steps right of the label tab on narrow blocks, and is clamped to the canvas.
 */
export function ActionBar({ label, children, parentAction }: { label?: string; children: ReactNode; parentAction: ReactNode }) {
  const { strings: t } = useEditor();
  const getPuck = useGetPuck();
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const win = el.ownerDocument.defaultView;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const x0 = r.left - shift.x;
      const y0 = r.top - shift.y;
      const vw = win?.innerWidth ?? Infinity;
      const overlay = el.closest("[data-puck-overlay]");
      const tab = overlay?.querySelector("[data-pk-block-tab]")?.getBoundingClientRect();
      const block = overlay?.querySelector("[data-pk-block-overlay]")?.getBoundingClientRect();
      let x = 0;
      // Never collide with the label tab: step right of it.
      if (tab && x0 < tab.right + 6 && x0 + r.width > tab.left) x = tab.right + 6 - x0;
      // Clamp to the canvas viewport.
      if (x0 + x + r.width > vw - EDGE) x = vw - EDGE - r.width - x0;
      if (x0 + x < EDGE) x = EDGE - x0;
      // Straddling the top edge would leave the page: sit inside the block instead.
      let y = 0;
      const docTop = y0 + (win?.scrollY ?? 0);
      if (block && docTop < EDGE) y = block.top + 6 - y0 + (tab && tab.top >= block.top - 1 ? tab.height : 0);
      if (Math.abs(x - shift.x) > 0.5 || Math.abs(y - shift.y) > 0.5) setShift({ x, y });
    };
    fit();
    win?.addEventListener("resize", fit);
    return () => win?.removeEventListener("resize", fit);
  });
  const insertAfter = (e: React.MouseEvent<HTMLButtonElement>) => {
    const puck = getPuck();
    const sel = puck.appState.ui.itemSelector;
    if (!sel) return;
    const r = e.currentTarget.getBoundingClientRect();
    window.dispatchEvent(new CustomEvent(INSERT_PICKER_EVENT, { detail: { zone: sel.zone ?? ROOT_ZONE, index: sel.index + 1, x: r.left, y: r.bottom + 4, doc: e.currentTarget.ownerDocument } }));
  };
  const canInsert = hasInsertPicker() && getPuck().getPermissions({}).insert !== false;
  return (
    <Scope>
      <div
        ref={ref}
        style={shift.x || shift.y ? { transform: `translate(${shift.x}px, ${shift.y}px)` } : undefined}
        data-pk-action-bar=""
        data-pk-inside={shift.y ? "" : undefined}
        role="toolbar"
        aria-label={label ? `${label} ${t["pagekit.chrome.actions"]}` : t["pagekit.menu.block"]}
        className="pk-chrome-in flex h-7 items-center gap-0.5 rounded-ui-full border border-ui-divider bg-ui-raised px-1 font-ui-sans text-ui-secondary shadow-ui-popover"
      >
        {canInsert ? (
          <button type="button" data-pk-action-insert="" aria-label={t["pagekit.chrome.insertAfter"]} title={t["pagekit.chrome.insertAfter"]} onClick={insertAfter} className="pk-chrome-action">
            <Plus size={14} strokeWidth={1.75} aria-hidden />
          </button>
        ) : null}
        {parentAction ? <span className="flex items-center" data-pk-action-parent="">{parentAction}</span> : null}
        <span className="flex items-center gap-0.5">{children}</span>
      </div>
    </Scope>
  );
}
