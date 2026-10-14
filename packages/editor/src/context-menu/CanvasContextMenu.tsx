"use client";
import { useGetPuck, type ComponentData, type PuckApi } from "@puckeditor/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { VirtualAnchor } from "@pagekitjs/fields";
import { useEditor } from "../context";
import { usePortalContainer } from "../portal";
import { matchComponent } from "../shell/InsertPanel";
import { allowedIn, clipboard, cloneWithNewIds, newId, ROOT_ZONE, zoneItems } from "./actions";
import { ContextMenu, menuItemClass, menuKeyNav, pointAnchor, type ContextMenuEntry } from "./ContextMenu";

/** Window event that opens the block menu for the selected block at `detail: { x, y }` (the inspector's ⋯). */
export const BLOCK_MENU_EVENT = "pagekit:block-menu";
/**
 * Window event that opens the insert picker for `detail: { zone, index, x, y, doc }` (the block toolbar's +).
 * `x`/`y` are client coordinates in `doc` (the canvas iframe document or the editor document).
 */
export const INSERT_PICKER_EVENT = "pagekit:insert-picker";
let pickerHosts = 0;
/** Whether a canvas context menu is mounted to answer INSERT_PICKER_EVENT (hosts can disable it). */
export const hasInsertPicker = (): boolean => pickerHosts > 0;

/**
 * Puck's getSelectorForId throws (reading `contentIds` of undefined) for ids it has no zone index for,
 * e.g. the root, or the parent Puck reports for a top-level block. Treat those as "no selector".
 */
export function selectorFor(puck: PuckApi, id: string | undefined): { index: number; zone: string } | undefined {
  if (!id || id === "root") return undefined;
  try {
    return puck.getSelectorForId(id) ?? undefined;
  } catch {
    return undefined;
  }
}

/** What was right-clicked, handed to the host's `contextMenu` prop. */
export interface ContextMenuContext {
  /** A block, or an empty drop area (slot, column, the page). */
  kind: "block" | "zone";
  /** Zone compound of the block's parent zone, or of the drop area itself. */
  zone: string;
  /** The block's index in `zone`; for a drop area, the insertion index (its item count). */
  index: number;
  /** The block (kind "block"). */
  item?: ComponentData;
  /** Puck's API at the time the menu opened (dispatch, getItemById, history…). */
  puck: PuckApi;
  /** Closes the menu. */
  close: () => void;
}
/** Host hook: receives the default entries and returns the entries to show (add, remove, reorder). */
export type ContextMenuBuilder = (ctx: ContextMenuContext, defaults: ContextMenuEntry[]) => ContextMenuEntry[];

interface Target { kind: "block" | "zone"; zone: string; index: number; id?: string; at: VirtualAnchor }

const isEditable = (el: Element | null) => !!el && ((el as HTMLElement).isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
/** Puck's inline text fields (contenteditable inside blocks). They still get the block menu. */
const isInlineText = (el: Element | null) => !!el?.closest("[data-puck-overlay-portal]") && (el as HTMLElement).isContentEditable;
/** Native menu for real form controls, and for inline text while the user has text selected in it. */
function wantsNativeMenu(el: Element | null, doc: Document): boolean {
  if (!isEditable(el)) return false;
  if (!isInlineText(el)) return true;
  const sel = doc.getSelection();
  return !!sel && !sel.isCollapsed && !!el && el.contains(sel.anchorNode);
}

/** Converts a rect/point from a canvas iframe's viewport to the parent viewport (Puck may scale the frame). */
function toParent(doc: Document, x: number, y: number): { x: number; y: number } {
  const frame = doc.defaultView?.frameElement as HTMLElement | null | undefined;
  if (!frame || doc === document) return { x, y };
  const r = frame.getBoundingClientRect();
  const scale = frame.offsetWidth ? r.width / frame.offsetWidth : 1;
  return { x: r.left + x * scale, y: r.top + y * scale };
}

/** Finds the block or drop area under `el` (the innermost one wins). */
function hitTest(el: Element | null, puck: PuckApi): Omit<Target, "at"> | null {
  if (!el) return null;
  const comp = el.closest<HTMLElement>("[data-puck-component]");
  const zoneEl = el.closest<HTMLElement>("[data-puck-dropzone]");
  // The drop area is the target when it's nested inside the block (an empty slot of that block) or there's no block.
  if (zoneEl && (!comp || comp.contains(zoneEl))) {
    const zone = zoneEl.getAttribute("data-puck-dropzone")!;
    return { kind: "zone", zone, index: zoneItems(puck.appState.data, zone, puck.getItemById).length };
  }
  const id = comp?.getAttribute("data-puck-component");
  const sel = selectorFor(puck, id ?? undefined);
  return id && sel ? { kind: "block", id, zone: sel.zone, index: sel.index } : null;
}

/** Keeps the list of documents the canvas lives in: the iframe's (re-attached when it reloads) or ours. */
function useCanvasDocuments(): Document[] {
  const [docs, setDocs] = useState<Document[]>([]);
  useEffect(() => {
    if (typeof document === "undefined") return;
    let frame: HTMLIFrameElement | null = null;
    const sync = () => {
      const f = document.querySelector<HTMLIFrameElement>("[data-pk-canvas] iframe");
      if (f !== frame) { frame?.removeEventListener("load", sync); frame = f; f?.addEventListener("load", sync); }
      const d = f?.contentDocument;
      setDocs((prev) => {
        const next = d ? [document, d] : [document];
        return prev.length === next.length && prev.every((x, i) => x === next[i]) ? prev : next;
      });
    };
    sync();
    const mo = new MutationObserver(sync);
    const root = document.querySelector("[data-pk-canvas]") ?? document.body;
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); frame?.removeEventListener("load", sync); };
  }, []);
  return docs;
}

function InsertPicker({ names, onPick, onBack }: { names: string[]; onPick: (n: string) => void; onBack: () => void }) {
  const { kit, strings: t } = useEditor();
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const ta = useRef({ buf: "", at: 0 });
  const shown = names.filter((n) => matchComponent(kit.meta(n) ?? { name: n, label: n, keywords: [] }, q));
  return (
    <div ref={ref} data-pk-insert-picker="" onKeyDown={(e) => {
      if (e.key === "Escape" && q) { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setQ(""); return; }
      if (e.key === "ArrowLeft" && (e.target as HTMLElement).tagName !== "INPUT") { e.preventDefault(); onBack(); return; }
      menuKeyNav(e, ref.current, ta.current);
    }}>
      <input
        type="search"
        // The picker replaces the focused menu, so focus must follow into it.
        autoFocus
        aria-label={t["pagekit.menu.search"]}
        placeholder={t["pagekit.menu.search"]}
        value={q}
        onChange={(e) => setQ(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && shown[0]) { e.preventDefault(); onPick(shown[0]); }
        }}
        className="mb-1 h-7 w-full rounded-ui-sm border border-ui-border-input bg-ui-panel px-2 text-ui-body text-ui-text placeholder:text-ui-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent"
      />
      <div className="max-h-64 overflow-y-auto">
        {shown.length === 0 ? <p className="px-2 py-1.5 text-ui-helper text-ui-tertiary">{t["pagekit.insert.empty"]}</p> : null}
        {shown.map((n) => (
          <button key={n} type="button" role="menuitem" tabIndex={-1} data-pk-menu-item={`insert:${n}`} className={`${menuItemClass} text-ui-text`} onClick={() => onPick(n)}>
            <span className="min-w-0 flex-1 truncate">{kit.meta(n)?.label ?? n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Canvas context menu (#17): right-click, Shift+F10 or the Menu key on blocks and empty drop areas, inside the
 * canvas iframe (or the inline canvas). Every action is a Puck dispatch, so undo/redo and permissions apply.
 */
export function CanvasContextMenu({ build }: { build?: ContextMenuBuilder | undefined }) {
  const { strings: t, kit } = useEditor();
  const getPuck = useGetPuck();
  const container = usePortalContainer();
  const docs = useCanvasDocuments();
  const [target, setTarget] = useState<Target | null>(null);
  const [picker, setPicker] = useState<{ zone: string; index: number } | null>(null);
  const restore = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setTarget(null);
    setPicker(null);
    const el = restore.current;
    restore.current = null;
    if (el?.isConnected) el.focus({ preventScroll: true });
  }, []);

  const openAt = useCallback((hit: Omit<Target, "at">, x: number, y: number, from: Document) => {
    const puck = getPuck();
    if (puck.appState.ui.previewMode === "interactive") return false;
    restore.current = (from.activeElement as HTMLElement | null) ?? null;
    if (hit.kind === "block") puck.dispatch({ type: "setUi", ui: { itemSelector: { index: hit.index, zone: hit.zone } }, recordHistory: false });
    const p = toParent(from, x, y);
    setPicker(null);
    setTarget({ ...hit, at: pointAnchor(p.x, p.y) });
    return true;
  }, [getPuck]);

  // The block toolbar's + opens the insert picker straight away (INSERT_PICKER_EVENT).
  useEffect(() => {
    pickerHosts += 1;
    const onPick = (e: Event) => {
      const { zone, index, x, y, doc } = (e as CustomEvent<{ zone: string; index: number; x: number; y: number; doc?: Document }>).detail;
      const from = doc ?? document;
      restore.current = (from.activeElement as HTMLElement | null) ?? null;
      const p = toParent(from, x, y);
      setTarget({ kind: "zone", zone, index, at: pointAnchor(p.x, p.y) });
      setPicker({ zone, index });
    };
    window.addEventListener(INSERT_PICKER_EVENT, onPick);
    return () => { pickerHosts -= 1; window.removeEventListener(INSERT_PICKER_EVENT, onPick); };
  }, []);

  // The inspector's ⋯ button opens the block menu for the selected block at the button (BLOCK_MENU_EVENT).
  useEffect(() => {
    const onOpen = (e: Event) => {
      const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
      const puck = getPuck();
      const sel = puck.appState.ui.itemSelector;
      const item = puck.selectedItem;
      if (!sel || !item) return;
      openAt({ kind: "block", id: item.props.id, zone: sel.zone ?? ROOT_ZONE, index: sel.index }, x, y, document);
    };
    window.addEventListener(BLOCK_MENU_EVENT, onOpen);
    return () => window.removeEventListener(BLOCK_MENU_EVENT, onOpen);
  }, [getPuck, openAt]);

  useEffect(() => {
    const offs: Array<() => void> = [];
    for (const doc of docs) {
      const inCanvas = (el: Element | null) => doc !== document || !!el?.closest("[data-pk-canvas]");
      const onMenu = (e: MouseEvent) => {
        const el = e.target as Element | null;
        if (!inCanvas(el) || wantsNativeMenu(el, doc) || e.defaultPrevented) return;
        const hit = hitTest(el, getPuck());
        if (hit && openAt(hit, e.clientX, e.clientY, doc)) e.preventDefault();
      };
      const onKey = (e: KeyboardEvent) => {
        if (!((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu")) return;
        const active = doc.activeElement;
        if (isEditable(active) && !isInlineText(active)) return;
        // In the editor document only from the canvas or the page body (not from panels, which have their own UIs).
        if (doc === document && active && active !== document.body && !active.closest("[data-pk-canvas]")) return;
        const puck = getPuck();
        const sel = puck.appState.ui.itemSelector;
        const item = puck.selectedItem;
        if (!sel || !item) return;
        const frameDoc = docs.find((d) => d !== document) ?? document;
        const el = frameDoc.querySelector(`[data-puck-component="${CSS.escape(item.props.id)}"]`);
        const r = el?.getBoundingClientRect();
        if (openAt({ kind: "block", id: item.props.id, zone: sel.zone ?? ROOT_ZONE, index: sel.index }, r ? r.left + 8 : 16, r ? r.top + 8 : 16, frameDoc)) e.preventDefault();
      };
      // Popover only sees the editor document; a click inside the canvas iframe closes the menu here.
      const onDown = () => { if (doc !== document) setTarget((t0) => (t0 ? null : t0)); };
      doc.addEventListener("contextmenu", onMenu);
      doc.addEventListener("keydown", onKey, true);
      doc.addEventListener("pointerdown", onDown, true);
      offs.push(() => { doc.removeEventListener("contextmenu", onMenu); doc.removeEventListener("keydown", onKey, true); doc.removeEventListener("pointerdown", onDown, true); });
    }
    return () => offs.forEach((f) => f());
  }, [docs, getPuck, openAt]);

  const entries = useMemo<ContextMenuEntry[]>(() => {
    if (!target) return [];
    const puck = getPuck();
    const { dispatch, getItemById } = puck;
    const clip = clipboard.get();
    const allowed = allowedIn(puck.config, target.zone, getItemById);
    // Selection changes after an action don't get their own history entry (one undo per action).
    const select = (index: number, zone: string) => dispatch({ type: "setUi", ui: { itemSelector: { index, zone } }, recordHistory: false });
    const pasteAt = (zone: string, index: number) => {
      if (!clip) return;
      const item = cloneWithNewIds(clip, newId(clip.type));
      dispatch({ type: "insert", componentType: item.type, destinationIndex: index, destinationZone: zone, id: item.props.id, recordHistory: false });
      dispatch({ type: "replace", destinationIndex: index, destinationZone: zone, data: item });
      select(index, zone);
    };
    const pick = (zone: string, index: number) => ({ keepOpen: true, onSelect: () => setPicker({ zone, index }) });
    const canInsertHere = allowed.length > 0 && puck.getPermissions({}).insert !== false;
    const canPasteHere = !!clip && canInsertHere && allowed.includes(clip.type);
    if (target.kind === "zone") {
      return [
        { id: "insert", label: t["pagekit.menu.insertHere"], disabled: !canInsertHere, ...pick(target.zone, target.index) },
        { id: "paste", label: t["pagekit.menu.paste"], disabled: !canPasteHere, onSelect: () => pasteAt(target.zone, target.index) },
      ];
    }
    const item = target.id ? getItemById(target.id) : undefined;
    if (!item) return [];
    const perms = puck.getPermissions({ item });
    const count = zoneItems(puck.appState.data, target.zone, getItemById).length;
    const parent = puck.getParentById(item.props.id);
    const parentSel = selectorFor(puck, parent?.props?.id);
    const { zone, index } = target;
    return [
      { id: "select-parent", label: t["pagekit.menu.selectParent"], disabled: !parentSel, onSelect: () => parentSel && select(parentSel.index, parentSel.zone) },
      "separator",
      { id: "duplicate", label: t["pagekit.menu.duplicate"], disabled: perms.duplicate === false || perms.insert === false, onSelect: () => { dispatch({ type: "duplicate", sourceIndex: index, sourceZone: zone }); select(index + 1, zone); } },
      { id: "copy", label: t["pagekit.menu.copy"], onSelect: () => clipboard.set(item) },
      { id: "paste-after", label: t["pagekit.menu.pasteAfter"], disabled: !canPasteHere, onSelect: () => pasteAt(zone, index + 1) },
      {
        id: "paste-props", label: t["pagekit.menu.pasteProps"], disabled: !clip || clip.type !== item.type || perms.edit === false,
        onSelect: () => {
          if (!clip) return;
          const next = cloneWithNewIds(clip, item.props.id);
          dispatch({ type: "replace", destinationIndex: index, destinationZone: zone, data: next });
        },
      },
      "separator",
      { id: "insert-before", label: t["pagekit.menu.insertBefore"], disabled: !canInsertHere, ...pick(zone, index) },
      { id: "insert-after", label: t["pagekit.menu.insertAfter"], disabled: !canInsertHere, ...pick(zone, index + 1) },
      "separator",
      { id: "move-up", label: t["pagekit.menu.moveUp"], disabled: index === 0 || perms.drag === false, onSelect: () => { dispatch({ type: "reorder", sourceIndex: index, destinationIndex: index - 1, destinationZone: zone }); select(index - 1, zone); } },
      { id: "move-down", label: t["pagekit.menu.moveDown"], disabled: index >= count - 1 || perms.drag === false, onSelect: () => { dispatch({ type: "reorder", sourceIndex: index, destinationIndex: index + 1, destinationZone: zone }); select(index + 1, zone); } },
      "separator",
      { id: "delete", label: t["pagekit.menu.delete"], danger: true, disabled: perms.delete === false, onSelect: () => { dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false }); dispatch({ type: "remove", index, zone }); } },
    ];
  }, [target, getPuck, t]);

  const shown = useMemo(() => {
    if (!target || !build) return entries;
    const puck = getPuck();
    const item = target.id ? puck.getItemById(target.id) : undefined;
    return build({ kind: target.kind, zone: target.zone, index: target.index, ...(item ? { item } : {}), puck, close }, entries);
  }, [build, entries, target, getPuck, close]);

  const pickerNames = useMemo(() => {
    if (!picker) return [];
    const puck = getPuck();
    const allowed = new Set(allowedIn(puck.config, picker.zone, puck.getItemById));
    return Object.keys(kit.editorConfig.components).filter((n) => allowed.has(n));
  }, [picker, getPuck, kit]);

  return (
    <ContextMenu
      open={!!target}
      onClose={close}
      at={target?.at ?? null}
      container={container}
      label={picker ? t["pagekit.menu.insertTitle"] : target?.kind === "zone" ? t["pagekit.menu.zone"] : t["pagekit.menu.block"]}
      items={shown}
    >
      {picker ? (
        <InsertPicker
          names={pickerNames}
          onBack={() => setPicker(null)}
          onPick={(name) => {
            const { dispatch } = getPuck();
            const p = picker;
            close();
            dispatch({ type: "insert", componentType: name, destinationIndex: p.index, destinationZone: p.zone });
            dispatch({ type: "setUi", ui: { itemSelector: { index: p.index, zone: p.zone } }, recordHistory: false });
          }}
        />
      ) : undefined}
    </ContextMenu>
  );
}
