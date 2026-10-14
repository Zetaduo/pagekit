import type { SaveStatus } from "./persistence/controller";

/**
 * pagekit editor strings. Override through the `dictionary` prop using `pagekit.*` keys
 * (the same object is passed to Puck's Dictionary API, which ignores keys it doesn't know).
 */
export const defaultStrings = {
  "pagekit.tabs.insert": "Insert",
  "pagekit.tabs.layers": "Layers",
  "pagekit.tabs.theme": "Theme",
  "pagekit.tabs.properties": "Properties",
  "pagekit.tabs.page": "Page",
  "pagekit.insert.search": "Search blocks",
  "pagekit.insert.empty": "No blocks match",
  "pagekit.insert.view": "Blocks view",
  "pagekit.insert.view.list": "List view",
  "pagekit.insert.view.grid": "Grid view",
  "pagekit.insert.hint": "Drag into the canvas, or press Enter to add at the end",
  "pagekit.properties.empty": "Select a section or block",
  "pagekit.properties.root": "Page style",
  "pagekit.page.title": "Page settings",
  "pagekit.status.pending": "Unsaved changes",
  "pagekit.status.saving": "Saving…",
  "pagekit.status.saved": "Draft saved",
  "pagekit.status.error": "Save failed",
  "pagekit.status.conflict": "Edited elsewhere",
  "pagekit.action.undo": "Undo",
  "pagekit.action.redo": "Redo",
  "pagekit.action.preview": "Preview",
  "pagekit.action.motion": "Play animations",
  "pagekit.action.edit": "Back to editing",
  "pagekit.action.publish": "Publish",
  "pagekit.action.publishing": "Publishing…",
  "pagekit.action.published": "Published",
  "pagekit.action.exit": "Exit editor",
  "pagekit.action.retry": "Retry",
  "pagekit.history.open": "Revision history",
  "pagekit.history.title": "Revision history",
  "pagekit.history.restore": "Restore",
  "pagekit.history.current": "Current",
  "pagekit.history.more": "Load more",
  "pagekit.history.compare": "Compare",
  "pagekit.history.back": "All revisions",
  "pagekit.history.same": "Identical to the current draft.",
  "pagekit.history.diffTitle": "Changes since this revision",
  "pagekit.history.preview": "Preview",
  "pagekit.history.kind.create": "Created",
  "pagekit.history.kind.draft": "Draft saved",
  "pagekit.history.kind.publish": "Published",
  "pagekit.action.collapse": "Collapse panel",
  "pagekit.action.inspector": "Toggle properties",
  "pagekit.conflict.message": "This page was changed somewhere else. Reload their version or overwrite it with yours.",
  "pagekit.conflict.reload": "Reload",
  "pagekit.conflict.overwrite": "Overwrite",
  "pagekit.load.loading": "Loading page…",
  "pagekit.load.error": "Couldn’t load the page",
  "pagekit.viewport": "Viewport",
  "pagekit.field.required": "Required",
  "pagekit.field.pattern": "Invalid format",
  "pagekit.menu.block": "Block actions",
  "pagekit.menu.zone": "Drop area actions",
  "pagekit.menu.selectParent": "Select parent",
  "pagekit.menu.duplicate": "Duplicate",
  "pagekit.menu.copy": "Copy",
  "pagekit.menu.paste": "Paste here",
  "pagekit.menu.pasteAfter": "Paste after",
  "pagekit.menu.pasteProps": "Paste properties",
  "pagekit.menu.insertBefore": "Insert before…",
  "pagekit.menu.insertAfter": "Insert after…",
  "pagekit.menu.insertHere": "Insert block here…",
  "pagekit.menu.insertTitle": "Insert block",
  "pagekit.menu.search": "Search blocks",
  "pagekit.menu.moveUp": "Move up",
  "pagekit.menu.moveDown": "Move down",
  "pagekit.menu.delete": "Delete",
  "pagekit.chrome.insertAfter": "Insert block after",
  "pagekit.chrome.reorder": "Reorder",
  "pagekit.chrome.actions": "actions",
} as const;

export type EditorStringKey = keyof typeof defaultStrings;
export type EditorStrings = Record<EditorStringKey, string>;

export function resolveStrings(dictionary?: Record<string, string | undefined>): EditorStrings {
  const out = { ...defaultStrings } as EditorStrings;
  for (const k of Object.keys(defaultStrings) as EditorStringKey[]) {
    const v = dictionary?.[k];
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function statusLabel(s: SaveStatus, t: EditorStrings): string {
  switch (s) {
    case "idle":
      return "";
    case "pending":
      return t["pagekit.status.pending"];
    case "saving":
      return t["pagekit.status.saving"];
    case "saved":
      return t["pagekit.status.saved"];
    case "error":
      return t["pagekit.status.error"];
    case "conflict":
      return t["pagekit.status.conflict"];
    default: {
      const exhaustive: never = s;
      return exhaustive;
    }
  }
}
