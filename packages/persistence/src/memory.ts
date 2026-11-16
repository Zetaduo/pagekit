import { inlineAssetStore } from "./assets";
import type { AssetStore } from "./contracts";
import type { PageEnvelope, Theme } from "@pagekitjs/core";
import type { CreatePreviewOptions, NewPage, PageSummary, PreviewAccess, PreviewGrant, RevisionInfo, RevisionSnapshot, SiteTheme, Storage, Transport } from "./contracts";
import { ConflictError, NotFoundError, ValidationError } from "./errors";
import { DEFAULT_PREVIEW_TTL_MS, hashPreviewToken, isPreviewToken, isPreviewTtl, MAX_PREVIEW_TTL_MS, mintPreviewToken } from "./preview-token";

export const PUCK_VERSION = "0.23.0";
const clone = <T>(v: T): T => structuredClone(v);

/** Monotonic ISO timestamps (two writes in the same millisecond still order correctly). */
export function clock(): () => string {
  let last = 0;
  return () => {
    last = Math.max(Date.now(), last + 1);
    return new Date(last).toISOString();
  };
}

/** Shared list semantics for reference storages: updatedAt desc, id asc; search on title/slug; offset cursor. */
export function listPages(all: PageEnvelope[], q: { search?: string; cursor?: string; limit?: number } = {}): { items: PageSummary[]; cursor?: string } {
  const s = q.search?.trim().toLowerCase();
  const rows = all
    .filter((p) => !s || p.meta.title.toLowerCase().includes(s) || p.meta.slug.toLowerCase().includes(s))
    .sort((a, b) => (a.updatedAt === b.updatedAt ? a.id.localeCompare(b.id) : a.updatedAt < b.updatedAt ? 1 : -1));
  const start = q.cursor ? Math.max(0, Number.parseInt(q.cursor, 10) || 0) : 0;
  const limit = Math.min(Math.max(q.limit ?? 50, 1), 500);
  const items = rows.slice(start, start + limit).map((p) => ({
    id: p.id, title: p.meta.title, slug: p.meta.slug, updatedAt: p.updatedAt, ...(p.published ? { publishedAt: p.published.at } : {}),
  }));
  return start + limit < rows.length ? { items, cursor: String(start + limit) } : { items };
}

/** Build a fresh envelope (shared by reference storages). */
export function newEnvelope(id: string, input: NewPage, at: string): PageEnvelope {
  return {
    id, schemaVersion: 1, puck: PUCK_VERSION, components: {},
    meta: { title: input.title, slug: input.slug },
    draft: clone(input.data ?? { root: { props: {} }, content: [] }),
    revision: 1, updatedAt: at,
  };
}

/** Snapshot an envelope as a history entry. */
export function snapshotOf(p: PageEnvelope, kind: RevisionInfo["kind"], by?: string): RevisionSnapshot {
  return { revision: p.revision, kind, at: p.updatedAt, ...(by ? { by } : {}), title: p.meta.title, data: clone(p.draft), meta: clone(p.meta), components: { ...p.components } };
}

/** Shared history paging for reference storages (newest first, offset cursor). */
export function pageHistory(entries: RevisionSnapshot[], q: { cursor?: string; limit?: number } = {}): { items: RevisionInfo[]; cursor?: string } {
  const sorted = [...entries].sort((a, b) => b.revision - a.revision);
  const start = q.cursor ? Math.max(0, Number.parseInt(q.cursor, 10) || 0) : 0;
  const limit = Math.min(Math.max(q.limit ?? 50, 1), 500);
  const items = sorted.slice(start, start + limit).map(({ data: _d, meta: _m, components: _c, ...info }) => info);
  return start + limit < sorted.length ? { items, cursor: String(start + limit) } : { items };
}

export interface MemoryStorageOptions {
  /** Revisions kept per page (oldest pruned). Default 100; 0 disables history. */
  historyLimit?: number;
  /** Initial site theme. */
  theme?: Theme;
  /** Clock for preview-token expiry (`Date.now` by default). Page timestamps keep their own clock. */
  now?: () => number;
}

/** In-memory reference Storage for tests, demos and the playground. Synchronous inside, so writes are atomic. */
export function memoryStorage(seed: PageEnvelope[] = [], opts: MemoryStorageOptions = {}): Storage {
  const pages = new Map<string, PageEnvelope>(seed.map((p) => [p.id, clone(p)]));
  const limit = opts.historyLimit ?? 100;
  const hist = new Map<string, RevisionSnapshot[]>();
  const record = (p: PageEnvelope, kind: RevisionInfo["kind"], by?: string) => {
    if (!limit) return;
    const list = hist.get(p.id) ?? [];
    list.push(snapshotOf(p, kind, by));
    if (list.length > limit) list.splice(0, list.length - limit);
    hist.set(p.id, list);
  };
  const now = clock();
  const previewNow = opts.now ?? Date.now;
  const previews = new Map<string, { pageId: string; expiresAt: number }>();
  const dropPageTokens = (pageId: string) => {
    for (const [hash, grant] of previews) if (grant.pageId === pageId) previews.delete(hash);
  };
  let seq = pages.size;
  const must = (id: string): PageEnvelope => {
    const p = pages.get(id);
    if (!p) throw new NotFoundError(`Page "${id}" not found`);
    return p;
  };
  const slugTaken = (slug: string, except?: string) => [...pages.values()].some((p) => p.id !== except && p.meta.slug === slug);
  let site: SiteTheme | null = opts.theme ? { theme: clone(opts.theme), revision: 1, updatedAt: now() } : null;
  return {
    async getTheme() { return site ? clone(site) : null; },
    async saveTheme(theme, expectedRevision, by) {
      if ((site?.revision ?? 0) !== expectedRevision) throw new ConflictError(`Theme revision is ${site?.revision ?? 0}, not ${expectedRevision}`);
      site = { theme: clone(theme), revision: expectedRevision + 1, updatedAt: now(), ...(by ? { updatedBy: by } : {}) };
      return clone(site);
    },
    async get(id) { const p = pages.get(id); return p ? clone(p) : null; },
    async getBySlug(slug, opts) {
      for (const p of pages.values()) {
        if (opts?.published ? p.published?.meta.slug === slug : p.meta.slug === slug) return clone(p);
      }
      return null;
    },
    async list(q) { return listPages([...pages.values()], q); },
    async create(input: NewPage) {
      if (slugTaken(input.slug)) throw new ConflictError(`Slug "${input.slug}" is already used`);
      let id: string;
      do id = `page_${++seq}`; while (pages.has(id));
      const page = newEnvelope(id, input, now());
      pages.set(id, page);
      record(page, "create");
      return clone(page);
    },
    async saveDraft(id, patch, expectedRevision) {
      const p = must(id);
      if (p.revision !== expectedRevision) throw new ConflictError();
      if (patch.meta?.slug !== undefined && slugTaken(patch.meta.slug, id)) throw new ConflictError(`Slug "${patch.meta.slug}" is already used`);
      const next: PageEnvelope = {
        ...p, draft: clone(patch.data), meta: { ...p.meta, ...clone(patch.meta) },
        components: patch.components ? { ...patch.components } : p.components,
        revision: p.revision + 1, updatedAt: now(),
        ...(patch.by ? { updatedBy: patch.by } : {}),
      };
      pages.set(id, next);
      record(next, "draft", patch.by);
      return clone(next);
    },
    async publish(id, expectedRevision, by) {
      const p = must(id);
      if (p.revision !== expectedRevision) throw new ConflictError();
      const revision = p.revision + 1;
      const at = now();
      const next: PageEnvelope = {
        ...p, revision, updatedAt: at, ...(by ? { updatedBy: by } : {}),
        published: { data: clone(p.draft), meta: clone(p.meta), at, revision, components: { ...p.components }, ...(by ? { by } : {}) },
      };
      pages.set(id, next);
      record(next, "publish", by);
      return clone(next);
    },
    async delete(id) {
      must(id);
      pages.delete(id);
      hist.delete(id);
      dropPageTokens(id);
    },
    async createPreview(pageId, options): Promise<PreviewGrant> {
      must(pageId);
      const ttl = options?.ttlMs ?? DEFAULT_PREVIEW_TTL_MS;
      if (!isPreviewTtl(ttl)) throw new ValidationError(`ttlMs must be an integer from 1 to ${MAX_PREVIEW_TTL_MS}`);
      let token = mintPreviewToken();
      let hash = await hashPreviewToken(token);
      for (let i = 0; i < 3 && previews.has(hash); i++) {
        token = mintPreviewToken();
        hash = await hashPreviewToken(token);
      }
      const expiresAt = previewNow() + ttl;
      previews.set(hash, { pageId, expiresAt });
      return { token, pageId, expiresAt: new Date(expiresAt).toISOString() };
    },
    async readPreview(token): Promise<PreviewAccess | null> {
      if (!isPreviewToken(token)) return null;
      const hash = await hashPreviewToken(token);
      const grant = previews.get(hash);
      if (!grant) return null;
      if (previewNow() >= grant.expiresAt) {
        previews.delete(hash);
        return null;
      }
      const page = pages.get(grant.pageId);
      if (!page) {
        previews.delete(hash);
        return null;
      }
      return { page: clone(page), expiresAt: new Date(grant.expiresAt).toISOString() };
    },
    async revokePreview(token) {
      if (!isPreviewToken(token)) return;
      previews.delete(await hashPreviewToken(token));
    },
    ...(limit
      ? {
          async history(id: string, q?: { cursor?: string; limit?: number }) {
            must(id);
            return pageHistory(hist.get(id) ?? [], q);
          },
          async getRevision(id: string, revision: number) {
            must(id);
            const r = (hist.get(id) ?? []).find((h) => h.revision === revision);
            if (!r) throw new NotFoundError(`Revision ${revision} of "${id}" not found`);
            return clone(r);
          },
        }
      : {}),
  };
}

/** In-process Transport backed by any Storage (no HTTP). */
export function transportFromStorage(storage: Storage, opts: { assets?: AssetStore } = {}): Transport {
  return {
    ...(opts.assets ? { uploadAsset: (file: File) => opts.assets!.upload(file) } : {}),
    async load(id) {
      const p = await storage.get(id);
      if (!p) throw new NotFoundError(`Page "${id}" not found`);
      return p;
    },
    async saveDraft(id, { data, meta, revision, components }) {
      const p = await storage.saveDraft(id, { data, ...(meta ? { meta } : {}), ...(components ? { components } : {}) }, revision);
      return { revision: p.revision, updatedAt: p.updatedAt };
    },
    async publish(id, { data, meta, revision, components }) {
      let rev = revision;
      if (data) rev = (await storage.saveDraft(id, { data, ...(meta ? { meta } : {}), ...(components ? { components } : {}) }, revision)).revision;
      const p = await storage.publish(id, rev);
      return { revision: p.revision, publishedAt: p.published?.at ?? p.updatedAt };
    },
    async listPages(q) { return (await storage.list(q)).items.map(({ id, title, slug }) => ({ id, title, slug })); },
    create: (input) => storage.create(input),
    ...(storage.history ? { history: (id: string, q?: { cursor?: string; limit?: number }) => storage.history!(id, q) } : {}),
    ...(storage.getRevision ? { getRevision: (id: string, rev: number) => storage.getRevision!(id, rev) } : {}),
    ...(storage.getTheme && storage.saveTheme ? { getTheme: () => storage.getTheme!(), saveTheme: (t: Theme, rev: number) => storage.saveTheme!(t, rev) } : {}),
    ...(storage.createPreview ? { createPreview: (pageId: string, opts?: CreatePreviewOptions) => storage.createPreview!(pageId, opts) } : {}),
    ...(storage.revokePreview ? { revokePreview: (token: string) => storage.revokePreview!(token) } : {}),
  };
}

/** Zero-backend Transport (memory). */
/** Uploads are stored inline (data URLs) unless `assets` is given; pass `assets: null` to disable uploads. */
export function memoryTransport(seed?: PageEnvelope[], opts: { assets?: AssetStore | null } = {}): Transport {
  const assets = opts.assets === undefined ? inlineAssetStore() : opts.assets;
  return transportFromStorage(memoryStorage(seed), assets ? { assets } : {});
}
