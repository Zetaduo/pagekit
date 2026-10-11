"use client";
import { createUsePuck, Drawer } from "@puckeditor/core";
import { GripVertical, LayoutGrid, List, Search } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useUiState } from "../ui-state";
import { useEditor } from "../context";
import { ComponentIcon } from "./ComponentIcon";
import { cx, SectionHeader, Segmented } from "./ui";

const usePuck = createUsePuck();

interface Group { key: string; title: string; names: string[]; defaultExpanded: boolean }

/** Matches label, name, keywords and description (manifest metadata via `kit.meta`). */
export function matchComponent(meta: { name: string; label: string; keywords: string[]; description?: string | undefined }, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [meta.label, meta.name, meta.description ?? "", ...meta.keywords].some((v) => v.toLowerCase().includes(s));
}

/**
 * Insert panel (ported from the legacy BlocksPanel): grouped by `kit.categories`, honouring Puck's special
 * `other` key and `defaultExpanded`, searchable by keywords/description, keyboard navigable
 * (↑/↓ move, Enter inserts at the end of the page). Rows are Puck Drawer items, so drag-to-canvas works.
 */
/** Rendered column count of the grid that contains `el` (container-query driven: 2, or 3 when wider). */
function columnsOf(el: HTMLElement): number {
  const g = el.closest("[data-pk-insert-items]");
  if (!g || typeof getComputedStyle !== "function") return 1;
  const cols = getComputedStyle(g).gridTemplateColumns.split(" ").filter(Boolean).length;
  return cols || 2;
}

export function InsertPanel() {
  const { kit, strings: t, permissions } = useEditor();
  const dispatch = usePuck((s) => s.dispatch);
  const contentLength = usePuck((s) => s.appState.data.content.length);
  const [q, setQ] = useState("");
  const [collapsed, setCollapsed] = useUiState<Record<string, boolean>>("insert.collapsed", {});
  const [view, setView] = useUiState<"list" | "grid">("insert.view", "list");
  const grid = view === "grid";
  const list = useRef<HTMLDivElement>(null);

  const groups = useMemo<Group[]>(() => {
    const out: Group[] = [];
    for (const [key, c] of Object.entries(kit.categories)) {
      if (c.visible === false) continue;
      const names = (c.components ?? []).filter((n) => kit.editorConfig.components[n]);
      out.push({ key, title: c.title ?? key, names, defaultExpanded: c.defaultExpanded !== false });
    }
    // Components missing from every category still need a home (Puck shows them under "Other").
    const listed = new Set(out.flatMap((g) => g.names));
    const rest = Object.keys(kit.editorConfig.components).filter((n) => !listed.has(n));
    if (rest.length) {
      const other = out.find((g) => g.key === "other");
      if (other) other.names.push(...rest);
      else out.push({ key: "other", title: "Other", names: rest, defaultExpanded: true });
    }
    return out;
  }, [kit]);

  const filtered = groups
    .map((g) => ({ ...g, names: g.names.filter((n) => matchComponent(kit.meta(n) ?? { name: n, label: n, keywords: [] }, q)) }))
    .filter((g) => g.names.length);

  const insert = (name: string) => {
    if (permissions.insert === false) return;
    dispatch({ type: "insert", componentType: name, destinationIndex: contentLength, destinationZone: "root:default-zone" });
  };
  // Puck renders each Drawer.Item twice (a static clone + the dnd-kit draggable, which is the focusable
  // role=button). Keyboard handling lives on the list (capture phase, before dnd-kit sees Enter).
  const rows = () => Array.from(list.current?.querySelectorAll<HTMLElement>('[data-puck-drawer-item][tabindex]') ?? []);
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    const all = rows();
    const i = all.indexOf(target);
    if (i < 0) return;
    // Grid view: 2D roving focus within a category (Left/Right ±1, Up/Down ±columns), wrapping across categories.
    const step = grid ? columnsOf(target) : 1;
    const back = () => (i - step < 0 ? list.current?.closest("[data-pk-panel]")?.querySelector<HTMLElement>("input") : all[i - step])?.focus();
    if (e.key === "ArrowDown") { e.preventDefault(); all[Math.min(all.length - 1, i + step)]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); back(); }
    else if (grid && e.key === "ArrowRight") { e.preventDefault(); all[Math.min(all.length - 1, i + 1)]?.focus(); }
    else if (grid && e.key === "ArrowLeft") { e.preventDefault(); if (i > 0) all[i - 1]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); all[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); all.at(-1)?.focus(); }
    else if (e.key === "Enter") {
      const name = target.querySelector<HTMLElement>("[data-pk-insert-row]")?.dataset.pkInsertRow;
      if (name) { e.preventDefault(); e.stopPropagation(); insert(name); }
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-pk-panel="insert">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <label className="relative block min-w-0 flex-1">
          <Search size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ui-tertiary" />
          <input
            type="search"
            aria-label={t["pagekit.insert.search"]}
            placeholder={t["pagekit.insert.search"]}
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); rows()[0]?.focus(); }
            }}
            className="h-8 w-full rounded-ui-sm border border-ui-border-input bg-ui-panel pr-2 pl-8 text-ui-body text-ui-text placeholder:text-ui-tertiary hover:border-ui-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent"
          />
        </label>
        <Segmented
          label={t["pagekit.insert.view"]}
          value={view}
          onChange={setView}
          items={[
            { value: "list", label: t["pagekit.insert.view.list"], icon: <List size={14} strokeWidth={1.5} aria-hidden /> },
            { value: "grid", label: t["pagekit.insert.view.grid"], icon: <LayoutGrid size={14} strokeWidth={1.5} aria-hidden /> },
          ]}
        />
      </div>
      <div ref={list} data-pk-insert-view={view} className="pk-scroll @container min-h-0 flex-1 overflow-y-auto pb-3" onKeyDownCapture={onKey}>
        {filtered.length === 0 ? <p className="px-4 py-6 text-center text-ui-body text-ui-tertiary">{t["pagekit.insert.empty"]}</p> : null}
        <Drawer>
          {filtered.map((g) => {
            const open = q ? true : !(collapsed[g.key] ?? !g.defaultExpanded);
            return (
              <section key={g.key} aria-label={g.title} className="pt-1">
                <SectionHeader open={open} onToggle={() => setCollapsed((c) => ({ ...c, [g.key]: open }))} count={g.names.length}>{g.title}</SectionHeader>
                {open ? (
                  <div data-pk-insert-items="" className={grid ? "grid grid-cols-2 gap-1.5 px-2 pt-1 pb-1 @[22rem]:grid-cols-3" : undefined}>
                  {g.names.map((name) => {
                      const meta = kit.meta(name);
                      return (
                        <Drawer.Item key={name} name={name} label={meta?.label ?? name} isDragDisabled={permissions.insert === false}>
                          {() => grid ? (
                            <div
                              data-pk-insert-row={name}
                              data-pk-insert-tile=""
                              title={meta?.description ?? t["pagekit.insert.hint"]}
                              onDoubleClick={() => insert(name)}
                              className={cx(
                                "flex aspect-[1.4] cursor-grab flex-col items-center justify-center gap-1.5 rounded-ui-md border border-ui-divider bg-ui-panel px-1.5 text-center select-none",
                                "hover:border-ui-border-input hover:bg-ui-subtle [[data-puck-drawer-item]:focus-visible>&]:ring-2 [[data-puck-drawer-item]:focus-visible>&]:ring-ui-accent",
                              )}
                            >
                              <span className="text-ui-secondary"><ComponentIcon name={meta?.icon} size={20} /></span>
                              <span className="line-clamp-2 w-full text-ui-label leading-tight text-ui-text">{meta?.label ?? name}</span>
                            </div>
                          ) : (
                            <div
                              data-pk-insert-row={name}
                              title={meta?.description ?? t["pagekit.insert.hint"]}
                              onDoubleClick={() => insert(name)}
                              className={cx(
                                "group mx-2 flex h-(--pagekit-ui-insert-row-h) cursor-grab items-center gap-2.5 rounded-ui-sm px-2 text-ui-body text-ui-text select-none",
                                "hover:bg-ui-subtle [[data-puck-drawer-item]:focus-visible>&]:bg-ui-subtle [[data-puck-drawer-item]:focus-visible>&]:ring-2 [[data-puck-drawer-item]:focus-visible>&]:ring-ui-accent",
                              )}
                            >
                              <span className="text-ui-secondary"><ComponentIcon name={meta?.icon} /></span>
                              <span className="min-w-0 flex-1 truncate">{meta?.label ?? name}</span>
                              <GripVertical size={14} aria-hidden className="text-ui-tertiary opacity-0 group-hover:opacity-100" />
                            </div>
                          )}
                        </Drawer.Item>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </Drawer>
      </div>
    </div>
  );
}
