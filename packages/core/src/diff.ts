/* Structural page diff (Phase 8: revision compare). Nodes are matched by `props.id`. */
import { eachNode, type Node } from "./tree";

type AnyRecord = Record<string, unknown>;
export interface NodeChange { id: string; type: string; path: string; props?: string[] }
export interface PageDiff {
  added: NodeChange[];
  removed: NodeChange[];
  changed: NodeChange[];
  moved: NodeChange[];
  /** Root props (page settings) that differ. */
  root: string[];
  /** Page meta keys that differ (when meta is passed). */
  meta: string[];
  /** True when nothing differs. */
  same: boolean;
}

const isNode = (v: unknown): v is Node => !!v && typeof v === "object" && typeof (v as AnyRecord).type === "string" && !!(v as AnyRecord).props;
const isSlot = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every(isNode);
const stable = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as AnyRecord)[k]])) : x));
/** Keys whose values differ, ignoring `id` and nested slot content (children are diffed as their own nodes). */
export function changedKeys(a: AnyRecord = {}, b: AnyRecord = {}): string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => k !== "id" && !(isSlot(a[k]) || isSlot(b[k])) && stable(a[k]) !== stable(b[k])).sort();
}

function index(data: Parameters<typeof eachNode>[0]) {
  const nodes: Array<{ id: string; node: Node; path: string }> = [];
  eachNode(data, (node, path) => nodes.push({ id: String(node.props.id ?? path), node, path }));
  const idAt = new Map(nodes.map((x) => [x.path, x.id]));
  const m = new Map<string, { node: Node; path: string; parent: string }>();
  for (const x of nodes) {
    const container = x.path.replace(/\[\d+\]$/, "");
    const cut = container.lastIndexOf(".props.");
    const parent = cut < 0 ? container : `${idAt.get(container.slice(0, cut)) ?? container.slice(0, cut)}/${container.slice(cut + 7)}`;
    m.set(x.id, { node: x.node, path: x.path, parent });
  }
  return m;
}

/** Compare two page states (Puck `Data`): what was added, removed, edited or moved; plus root and meta changes. */
export function diffPages(before: AnyRecord, after: AnyRecord, meta?: { before?: AnyRecord; after?: AnyRecord }): PageDiff {
  const a = index(before as never);
  const b = index(after as never);
  const d: PageDiff = { added: [], removed: [], changed: [], moved: [], root: [], meta: [], same: true };
  for (const [id, x] of b) {
    const y = a.get(id);
    if (!y) { d.added.push({ id, type: x.node.type, path: x.path }); continue; }
    const props = changedKeys(y.node.props, x.node.props);
    if (props.length) d.changed.push({ id, type: x.node.type, path: x.path, props });
    if (y.parent !== x.parent) d.moved.push({ id, type: x.node.type, path: x.path });
  }
  for (const [id, y] of a) if (!b.has(id)) d.removed.push({ id, type: y.node.type, path: y.path });
  // Reorders within the same container: compare the order of the siblings both versions share.
  const siblings = (m: Map<string, { parent: string }>, parent: string) => [...m].filter(([id, v]) => v.parent === parent && a.has(id) && b.has(id)).map(([id]) => id);
  for (const [id, x] of b) {
    const y = a.get(id);
    if (!y || y.parent !== x.parent) continue;
    if (siblings(a, x.parent).indexOf(id) !== siblings(b, x.parent).indexOf(id)) d.moved.push({ id, type: x.node.type, path: x.path });
  }
  d.root = changedKeys(((before.root as AnyRecord)?.props ?? {}) as AnyRecord, ((after.root as AnyRecord)?.props ?? {}) as AnyRecord);
  if (meta) d.meta = changedKeys(meta.before ?? {}, meta.after ?? {});
  d.same = !d.added.length && !d.removed.length && !d.changed.length && !d.moved.length && !d.root.length && !d.meta.length;
  return d;
}
