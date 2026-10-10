import { inlineAssetStore } from "./assets";
import type { AssetStore } from "./contracts";
import type { PageEnvelope } from "@pagekit/core";
import type { NewPage, Storage, Transport } from "./contracts";
import { ConflictError, NotFoundError } from "./errors";

const PUCK_VERSION = "0.23.0";
const now = (): string => new Date().toISOString();
const clone = <T>(v: T): T => structuredClone(v);

/** In-memory reference Storage for tests, demos and the playground. */
export function memoryStorage(seed: PageEnvelope[] = []): Storage {
  const pages = new Map<string, PageEnvelope>(seed.map((p) => [p.id, clone(p)]));
  let seq = pages.size;
  const must = (id: string): PageEnvelope => {
    const p = pages.get(id);
    if (!p) throw new NotFoundError(`Page "${id}" not found`);
    return p;
  };
  return {
    async get(id) { const p = pages.get(id); return p ? clone(p) : null; },
    async getBySlug(slug, opts) {
      for (const p of pages.values()) {
        if (opts?.published ? p.published?.meta.slug === slug : p.meta.slug === slug) return clone(p);
      }
      return null;
    },
    async list(q) {
      const all = [...pages.values()].filter((p) => !q?.search || p.meta.title.toLowerCase().includes(q.search.toLowerCase()));
      const start = q?.cursor ? Number(q.cursor) : 0;
      const limit = q?.limit ?? 50;
      const items = all.slice(start, start + limit).map((p) => ({ id: p.id, title: p.meta.title, slug: p.meta.slug, updatedAt: p.updatedAt }));
      const next = start + limit < all.length ? String(start + limit) : undefined;
      return next ? { items, cursor: next } : { items };
    },
    async create(input: NewPage) {
      const id = `page_${++seq}`;
      const page: PageEnvelope = {
        id, schemaVersion: 1, puck: PUCK_VERSION, components: {},
        meta: { title: input.title, slug: input.slug },
        draft: input.data ?? { root: { props: {} }, content: [] },
        revision: 1, updatedAt: now(),
      };
      pages.set(id, page);
      return clone(page);
    },
    async saveDraft(id, patch, expectedRevision) {
      const p = must(id);
      if (p.revision !== expectedRevision) throw new ConflictError();
      const next: PageEnvelope = { ...p, draft: clone(patch.data), meta: { ...p.meta, ...patch.meta }, revision: p.revision + 1, updatedAt: now() };
      pages.set(id, next);
      return clone(next);
    },
    async publish(id, expectedRevision, by) {
      const p = must(id);
      if (p.revision !== expectedRevision) throw new ConflictError();
      const revision = p.revision + 1;
      const at = now();
      const next: PageEnvelope = {
        ...p, revision, updatedAt: at,
        published: { data: clone(p.draft), meta: clone(p.meta), at, revision, ...(by ? { by } : {}) },
      };
      pages.set(id, next);
      return clone(next);
    },
    async delete(id) { pages.delete(id); },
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
    async saveDraft(id, { data, meta, revision }) {
      const p = await storage.saveDraft(id, meta ? { data, meta } : { data }, revision);
      return { revision: p.revision, updatedAt: p.updatedAt };
    },
    async publish(id, { data, meta, revision }) {
      let rev = revision;
      if (data) rev = (await storage.saveDraft(id, meta ? { data, meta } : { data }, revision)).revision;
      const p = await storage.publish(id, rev);
      return { revision: p.revision, publishedAt: p.published?.at ?? p.updatedAt };
    },
    async listPages(q) { return (await storage.list(q)).items; },
    create: (input) => storage.create(input),
  };
}

/** Zero-backend Transport (memory). */
/** Uploads are stored inline (data URLs) unless `assets` is given; pass `assets: null` to disable uploads. */
export function memoryTransport(seed?: PageEnvelope[], opts: { assets?: AssetStore | null } = {}): Transport {
  const assets = opts.assets === undefined ? inlineAssetStore() : opts.assets;
  return transportFromStorage(memoryStorage(seed), assets ? { assets } : {});
}
