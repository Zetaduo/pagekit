import type { ComponentData, Config, Data } from "@puckeditor/core";

/** Puck's root zone compound. */
export const ROOT_ZONE = "root:default-zone";

/** Splits a Puck zone compound (`"<parentId>:<slot>"`, or the root zone) into its parts. */
export function parseZone(zone: string): { parentId: string; slot: string } {
  const i = zone.lastIndexOf(":");
  return i < 0 ? { parentId: "root", slot: zone } : { parentId: zone.slice(0, i), slot: zone.slice(i + 1) };
}

const isItem = (v: unknown): v is ComponentData =>
  !!v && typeof v === "object" && typeof (v as ComponentData).type === "string" && !!(v as ComponentData).props && typeof (v as ComponentData).props === "object";

/** The items currently in `zone` (root content, or a slot array on the parent block). */
export function zoneItems(data: Data, zone: string, getItemById: (id: string) => ComponentData | undefined): ComponentData[] {
  if (zone === ROOT_ZONE) return data.content ?? [];
  const { parentId, slot } = parseZone(zone);
  const parent = parentId === "root" ? { props: data.root.props ?? {} } : getItemById(parentId);
  const v = (parent?.props as Record<string, unknown> | undefined)?.[slot];
  return Array.isArray(v) ? v.filter(isItem) : [];
}

/**
 * Component types that may be inserted into `zone`, honouring the slot field's `allow`/`disallow`.
 * Zones that aren't slot fields (root, legacy DropZones) accept every component.
 */
export function allowedIn(config: Config, zone: string, getItemById: (id: string) => ComponentData | undefined): string[] {
  const all = Object.keys(config.components);
  if (zone === ROOT_ZONE) return all;
  const { parentId, slot } = parseZone(zone);
  const type = parentId === "root" ? null : getItemById(parentId)?.type;
  const fields = (type ? config.components[type]?.fields : config.root?.fields) as Record<string, { type?: string; allow?: string[]; disallow?: string[] }> | undefined;
  const f = fields?.[slot];
  if (!f || f.type !== "slot") return all;
  return all.filter((n) => (!f.allow || f.allow.includes(n)) && !f.disallow?.includes(n));
}

let seq = 0;
/** A fresh Puck-style id (`Type-<uuid>`). */
export function newId(type: string): string {
  const uuid = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now().toString(36)}-${(seq++).toString(36)}`;
  return `${type}-${uuid}`;
}

/** Deep copy of a block with new ids for it and every nested slot child (so a paste never duplicates ids). */
export function cloneWithNewIds<T extends ComponentData>(item: T, id = newId(item.type)): T {
  const props: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(item.props as Record<string, unknown>)) props[k] = k === "id" ? id : cloneValue(v);
  return { ...item, props } as T;
}

function cloneValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map((x) => (isItem(x) && typeof (x.props as { id?: unknown }).id === "string" ? cloneWithNewIds(x) : cloneValue(x)));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cloneValue(x)]));
  return v;
}

/** The pagekit clipboard MIME type (written as JSON text when the async clipboard is allowed). */
export const CLIPBOARD_MIME = "application/x-pagekit+json";

/**
 * In-memory clipboard shared by every editor in this page session (module scope), so a block copied on one
 * page can be pasted on another without leaving the editor.
 */
let clip: ComponentData | null = null;
export const clipboard = {
  get: (): ComponentData | null => clip,
  set(item: ComponentData | null): void {
    clip = item ? (JSON.parse(JSON.stringify(item)) as ComponentData) : null;
    if (!item) return;
    // Best effort: also put JSON on the system clipboard (ignored when not permitted).
    try {
      void navigator.clipboard?.writeText(JSON.stringify({ type: CLIPBOARD_MIME, item: clip })).catch(() => {});
    } catch { /* not available */ }
  },
};
