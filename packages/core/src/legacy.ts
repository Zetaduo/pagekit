import type { Data } from "@puckeditor/core";
import { ENVELOPE_SCHEMA_VERSION, type PageEnvelope, type PageMeta } from "./envelope";
import { mapNodes } from "./tree";

/* eslint-disable @typescript-eslint/no-explicit-any -- legacy payloads are untyped */
type AnyRecord = Record<string, any>;

export interface LegacyImportOptions {
  /** Old component name → current name. */
  components?: Record<string, string>;
  /** Per (new) component: old prop → new prop, or a function rewriting the props. */
  props?: Record<string, Record<string, string> | ((props: AnyRecord) => AnyRecord)>;
  /** DropZone `zones` → slot props: `{ Columns: { "left-zone": "left", "right-zone": "right" } }` (zone suffix → slot prop). */
  zonesToSlots?: Record<string, Record<string, string>>;
  /** Old page settings → meta (default: title/slug/seo* keys, the rest kept as-is). */
  meta?: (settings: AnyRecord, raw: AnyRecord) => PageMeta;
  /** Id for the imported page (default: raw.id ?? slug). */
  id?: (raw: AnyRecord) => string;
}

export interface LegacyImportResult {
  page: PageEnvelope;
  /** Human-readable list of what was rewritten. */
  notes: string[];
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s/-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^\/+|\/+$/g, "");

/** Find the Puck data in the shapes older apps stored: bare Data, `{ data }`, `{ puckData }`, `{ content, root }`, `{ page: … }`. */
function pickData(raw: AnyRecord): AnyRecord {
  for (const k of ["draft", "data", "puckData", "puck", "page"]) {
    const v = raw[k];
    if (v && typeof v === "object" && (Array.isArray(v.content) || v.root || v.zones)) return v;
  }
  if (Array.isArray(raw.content) || raw.zones) return { root: raw.root ?? { props: {} }, content: raw.content ?? [], ...(raw.zones ? { zones: raw.zones } : {}) };
  throw new Error("pagekit legacy import: no Puck data found (expected `content`, `data`, `puckData` or `draft`)");
}

function defaultMeta(settings: AnyRecord, raw: AnyRecord, data: AnyRecord): PageMeta {
  const title = String(settings.title ?? raw.title ?? data.root?.props?.title ?? data.root?.title ?? "Untitled");
  const slug = slugify(String(settings.slug ?? raw.slug ?? raw.path ?? title));
  const { title: _t, slug: _s, seoTitle, seoDescription, description, noindex, seo, ...rest } = settings;
  const seoOut = { ...(seo ?? {}), ...(seoTitle ? { title: seoTitle } : {}), ...(seoDescription ?? description ? { description: seoDescription ?? description } : {}), ...(noindex !== undefined ? { noindex } : {}) };
  return { title, slug: slug || "home", ...(Object.keys(seoOut).length ? { seo: seoOut } : {}), ...((seoDescription ?? description) ? { description: seoDescription ?? description } : {}), ...rest };
}

/**
 * One-off importer for pages saved by an earlier app (roadmap §12 "Legacy import"): finds the Puck data in common
 * wrapper shapes, renames components and props, moves DropZone `zones` into slot props, lifts legacy root props,
 * and wraps the result in a v1 envelope with `components: {}` (version 1 everywhere) so `migratePage` then applies
 * the kit's own component migrations. Pure; never mutates `raw`.
 */
export function importLegacyPage(raw: AnyRecord, o: LegacyImportOptions = {}): LegacyImportResult {
  const notes: string[] = [];
  const src = structuredClone(pickData(raw));
  // Legacy root: `root: { title }` (Puck < 0.15) → `root: { props: { title } }`.
  if (src.root && !("props" in src.root)) {
    src.root = { props: { ...src.root } };
    notes.push("root: legacy root props moved into root.props");
  }
  src.root ??= { props: {} };
  src.content ??= [];

  const rename = (n: AnyRecord): AnyRecord => {
    let type = n.type as string;
    if (o.components?.[type]) {
      notes.push(`component ${type} → ${o.components[type]}`);
      type = o.components[type]!;
    }
    let props: AnyRecord = { ...n.props };
    const pr = o.props?.[type];
    if (typeof pr === "function") props = { ...pr(props), id: props.id };
    else if (pr) for (const [from, to] of Object.entries(pr)) if (from in props) { props[to] = props[from]; delete props[from]; notes.push(`${type}.${from} → ${to}`); }
    return { ...n, type, props };
  };

  // zones: "<parentId>:<zone>" → parent.props[slot]
  const zones: Record<string, AnyRecord[]> = { ...(src.zones ?? {}) };
  const take = (parent: AnyRecord): AnyRecord => {
    const map = o.zonesToSlots?.[parent.type];
    if (!map) return parent;
    const props = { ...parent.props };
    for (const [zone, slot] of Object.entries(map)) {
      const key = `${parent.props.id}:${zone}`;
      if (zones[key]) {
        props[slot] = zones[key]!.map((c) => take(rename(c)));
        delete zones[key];
        notes.push(`zone ${key} → ${parent.type}.${slot}`);
      } else props[slot] ??= [];
    }
    return { ...parent, props };
  };
  let data: AnyRecord = { root: src.root, content: (src.content as AnyRecord[]).map((c) => take(rename(c))) };
  // Renames inside existing slots too (slot content that wasn't a zone).
  data = mapNodes(data, (n) => (o.components?.[n.type] || o.props?.[n.type] ? rename(n) : n) as never) as AnyRecord;
  const left = Object.keys(zones).filter((k) => zones[k]?.length);
  if (left.length) {
    data.zones = Object.fromEntries(left.map((k) => [k, zones[k]!.map((c) => rename(c))]));
    notes.push(`unmapped zones kept: ${left.join(", ")}`);
  }

  const settings: AnyRecord = raw.settings ?? raw.meta ?? raw.pageSettings ?? {};
  const meta = o.meta ? o.meta(settings, raw) : defaultMeta(settings, raw, data);
  const id = o.id ? o.id(raw) : String(raw.id ?? meta.slug);
  const publishedRaw = raw.published ?? raw.publishedData;
  const now = String(raw.updatedAt ?? raw.updated_at ?? new Date(0).toISOString());
  const page: PageEnvelope = {
    id,
    schemaVersion: ENVELOPE_SCHEMA_VERSION,
    puck: String(raw.puckVersion ?? "legacy"),
    components: {},
    meta,
    draft: data as Data,
    revision: 1,
    updatedAt: now,
    ...(publishedRaw ? { published: { data: importLegacyPage({ data: publishedRaw }, { ...o, meta: () => meta, id: () => id }).page.draft, meta, at: String(raw.publishedAt ?? now), revision: 1, components: {} } } : {}),
  };
  return { page, notes: [...new Set(notes)] };
}
