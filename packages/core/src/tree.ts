/* Config-independent tree helpers: a slot is any prop holding an array of `{ type: string, props: {} }` nodes. */
/* eslint-disable @typescript-eslint/no-explicit-any -- page trees are dynamic */
type AnyRecord = Record<string, any>;
export interface Node { type: string; props: AnyRecord; [k: string]: unknown }

export const isNode = (v: unknown): v is Node =>
  !!v && typeof v === "object" && typeof (v as Node).type === "string" && !!(v as Node).props && typeof (v as Node).props === "object";
export const isContent = (v: unknown): v is Node[] => Array.isArray(v) && v.length > 0 && v.every(isNode);

/**
 * Map every node (depth-first, children before parents), including nodes in slots and legacy `zones`. `fn` may
 * return a replacement node or null to remove it. Returns a new tree; untouched branches keep their identity.
 */
export function mapNodes<D extends { root?: AnyRecord; content?: unknown[]; zones?: Record<string, unknown[]> }>(data: D, fn: (node: Node, path: string) => Node | null): D {
  const mapProps = (props: AnyRecord, path: string): AnyRecord => {
    let out: AnyRecord | null = null;
    for (const [k, v] of Object.entries(props)) {
      if (isContent(v)) {
        const next = mapList(v, `${path}.${k}`);
        if (next !== v) (out ??= { ...props })[k] = next;
      }
    }
    return out ?? props;
  };
  const mapList = (list: unknown[], path: string): unknown[] => {
    let changed = false;
    const out: unknown[] = [];
    list.forEach((n, i) => {
      if (!isNode(n)) { out.push(n); return; }
      const p = `${path}[${i}]`;
      const props = mapProps(n.props, `${p}.props`);
      const withKids = props === n.props ? n : { ...n, props };
      const r = fn(withKids, p);
      if (r !== n) changed = true;
      if (r) out.push(r);
    });
    return changed ? out : list;
  };
  let next: D = data;
  if (Array.isArray(data.content)) {
    const c = mapList(data.content, "content");
    if (c !== data.content) next = { ...next, content: c };
  }
  if (data.root?.props) {
    const rp = mapProps(data.root.props, "root.props");
    if (rp !== data.root.props) next = { ...next, root: { ...data.root, props: rp } };
  }
  if (data.zones) {
    let zones: Record<string, unknown[]> | null = null;
    for (const [z, list] of Object.entries(data.zones)) {
      const m = mapList(list, `zones.${z}`);
      if (m !== list) (zones ??= { ...data.zones })[z] = m;
    }
    if (zones) next = { ...next, zones };
  }
  return next;
}

/** Visit every node (read-only). */
export function eachNode(data: Parameters<typeof mapNodes>[0], fn: (node: Node, path: string) => void): void {
  mapNodes(data, (n, p) => { fn(n, p); return n; });
}

/**
 * Apply `fn` at a field path inside props: `image`, `items[].image`, `media.poster`, `rows[].cells[].icon`.
 * Missing/undefined values are left alone. Returns new objects along the changed path only.
 */
export function transformAtPath(props: AnyRecord, path: string, fn: (v: unknown) => unknown): AnyRecord {
  const segs = path.split(".");
  const go = (obj: unknown, i: number): unknown => {
    if (!obj || typeof obj !== "object") return obj;
    const raw = segs[i]!;
    const isArr = raw.endsWith("[]");
    const key = isArr ? raw.slice(0, -2) : raw;
    const cur = (obj as AnyRecord)[key];
    if (cur === undefined || cur === null) return obj;
    let next: unknown;
    if (isArr) {
      if (!Array.isArray(cur)) return obj;
      next = i === segs.length - 1 ? cur.map((x) => (x === undefined ? x : fn(x))) : cur.map((x) => go(x, i + 1));
    } else next = i === segs.length - 1 ? fn(cur) : go(cur, i + 1);
    return next === cur ? obj : { ...(obj as AnyRecord), [key]: next };
  };
  return go(props, 0) as AnyRecord;
}
