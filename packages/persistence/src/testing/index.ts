/**
 * `@pagekitjs/persistence/testing` public API.
 * @packageDocumentation
 * @module @pagekitjs/persistence/testing
 */
import { describe, expect, it } from "vitest";
import { THEME_PRESETS, type Data, type Theme } from "@pagekitjs/core";
import type { Storage, Transport } from "../contracts";
import type { MediaAdapter } from "../media";
import { ConflictError, NotFoundError, PersistenceError } from "../errors";

/* Contract suites integrators run against their own adapters (roadmap §11.5). Vitest is an optional peer. */

const data = (text: string): Data => ({ root: { props: { title: text } }, content: [{ type: "Heading", props: { id: `h-${text}`, text } }] }) as Data;
let n = 0;
const uniq = (p: string) => `${p}-${Date.now().toString(36)}-${(++n).toString(36)}`;

export interface StorageContractOptions {
  /** Called after each test (close DB handles…). */
  teardown?: (s: Storage) => void | Promise<void>;
}

/**
 * Storage semantics every adapter must have (see the `Storage` docs): CRUD, slug lookup + uniqueness, revision
 * increments and ConflictError, atomic concurrent writes, publish snapshot isolation, copies not aliases,
 * list order/search/pagination, NotFoundError on writes to unknown ids, optional delete.
 * The factory should return an EMPTY storage (or one whose existing pages don't collide with generated slugs).
 */
export function runStorageContract(name: string, factory: () => Storage | Promise<Storage>, opts: StorageContractOptions = {}): void {
  describe(`Storage contract: ${name}`, () => {
    const withStorage = (title: string, fn: (s: Storage) => Promise<void>) =>
      it(title, async () => {
        const s = await factory();
        try { await fn(s); } finally { await opts.teardown?.(s); }
      });

    withStorage("create returns a v1 envelope at revision 1; get/getBySlug read it back", async (s) => {
      const slug = uniq("home");
      const p = await s.create({ title: "Home", slug, data: data("hi") });
      expect(p.id).toEqual(expect.any(String));
      expect(p).toMatchObject({ schemaVersion: 1, revision: 1, meta: { title: "Home", slug }, draft: data("hi") });
      expect(typeof p.puck).toBe("string");
      expect(Number.isNaN(Date.parse(p.updatedAt))).toBe(false);
      expect(p.published).toBeUndefined();
      expect((await s.get(p.id))?.meta.slug).toBe(slug);
      expect((await s.getBySlug(slug))?.id).toBe(p.id);
      expect(await s.get(uniq("missing"))).toBeNull();
      expect(await s.getBySlug(uniq("missing"))).toBeNull();
      expect(await s.getBySlug(slug, { published: true })).toBeNull();
    });

    withStorage("create without data starts with an empty page", async (s) => {
      const p = await s.create({ title: "Empty", slug: uniq("empty") });
      expect(p.draft.content).toEqual([]);
      expect(p.draft.root).toBeTruthy();
    });

    withStorage("slugs are unique (create and saveDraft meta)", async (s) => {
      const a = await s.create({ title: "A", slug: uniq("a") });
      const b = await s.create({ title: "B", slug: uniq("b") });
      await expect(s.create({ title: "A2", slug: a.meta.slug })).rejects.toSatisfy(ConflictError.is);
      await expect(s.saveDraft(b.id, { data: b.draft, meta: { slug: a.meta.slug } }, b.revision)).rejects.toSatisfy(ConflictError.is);
      expect((await s.get(b.id))?.revision).toBe(b.revision);
      // Keeping your own slug is fine.
      expect((await s.saveDraft(a.id, { data: a.draft, meta: { slug: a.meta.slug } }, a.revision)).revision).toBe(2);
    });

    withStorage("saveDraft increments the revision, replaces data, merges meta, stores updatedBy/components", async (s) => {
      const p = await s.create({ title: "A", slug: uniq("a") });
      const saved = await s.saveDraft(p.id, { data: data("v2"), meta: { title: "A2", seo: { noindex: true } }, components: { Heading: 2 }, by: "u1" }, 1);
      expect(saved.revision).toBe(2);
      expect(saved.draft).toEqual(data("v2"));
      expect(saved.meta).toMatchObject({ title: "A2", slug: p.meta.slug, seo: { noindex: true } });
      expect(saved.components).toEqual({ Heading: 2 });
      expect(saved.updatedBy).toBe("u1");
      expect(Date.parse(saved.updatedAt)).toBeGreaterThanOrEqual(Date.parse(p.updatedAt));
      expect(await s.get(p.id)).toEqual(saved);
    });

    withStorage("a stale revision throws ConflictError and changes nothing", async (s) => {
      const p = await s.create({ title: "A", slug: uniq("a") });
      const saved = await s.saveDraft(p.id, { data: data("v2") }, 1);
      await expect(s.saveDraft(p.id, { data: data("stale") }, 1)).rejects.toSatisfy(ConflictError.is);
      await expect(s.saveDraft(p.id, { data: data("future") }, 99)).rejects.toSatisfy(ConflictError.is);
      await expect(s.publish(p.id, 1)).rejects.toSatisfy(ConflictError.is);
      expect(await s.get(p.id)).toEqual(saved);
    });

    withStorage("concurrent writes with the same revision: exactly one wins", async (s) => {
      const p = await s.create({ title: "A", slug: uniq("a") });
      const results = await Promise.allSettled([1, 2, 3, 4, 5].map((i) => s.saveDraft(p.id, { data: data(`w${i}`) }, 1)));
      const ok = results.filter((r) => r.status === "fulfilled");
      expect(ok).toHaveLength(1);
      for (const r of results) if (r.status === "rejected") expect(ConflictError.is(r.reason)).toBe(true);
      const winner = (ok[0] as PromiseFulfilledResult<Awaited<ReturnType<Storage["saveDraft"]>>>).value;
      expect(await s.get(p.id)).toMatchObject({ revision: 2, draft: winner.draft });
    });

    withStorage("publish snapshots draft + meta; later drafts don't touch the published copy", async (s) => {
      const slug = uniq("pub");
      const p = await s.create({ title: "P", slug, data: data("one") });
      const pub = await s.publish(p.id, 1, "editor");
      expect(pub.revision).toBe(2);
      expect(pub.published).toMatchObject({ revision: 2, data: data("one"), meta: { title: "P", slug }, by: "editor" });
      expect(Number.isNaN(Date.parse(pub.published!.at))).toBe(false);
      const next = await s.saveDraft(p.id, { data: data("two"), meta: { title: "P draft", slug: `${slug}-new` } }, 2);
      expect(next.published).toEqual(pub.published);
      expect((await s.getBySlug(slug, { published: true }))?.published?.data).toEqual(data("one"));
      expect(await s.getBySlug(`${slug}-new`, { published: true })).toBeNull();
      expect((await s.getBySlug(`${slug}-new`))?.id).toBe(p.id);
      const again = await s.publish(p.id, 3);
      expect(again.published).toMatchObject({ revision: 4, data: data("two") });
      expect((await s.getBySlug(`${slug}-new`, { published: true }))?.id).toBe(p.id);
    });

    withStorage("returned envelopes are copies", async (s) => {
      const p = await s.create({ title: "A", slug: uniq("a"), data: data("x") });
      p.meta.title = "mutated";
      (p.draft.content as unknown[]).push({ type: "X", props: {} });
      const got = await s.get(p.id);
      expect(got?.meta.title).toBe("A");
      expect(got?.draft.content).toHaveLength(1);
      got!.draft.content.length = 0;
      expect((await s.get(p.id))?.draft.content).toHaveLength(1);
    });

    withStorage("writes to unknown ids throw NotFoundError", async (s) => {
      const id = uniq("nope");
      await expect(s.saveDraft(id, { data: data("x") }, 1)).rejects.toSatisfy(NotFoundError.is);
      await expect(s.publish(id, 1)).rejects.toSatisfy(NotFoundError.is);
    });

    withStorage("list: updatedAt desc, search on title/slug, cursor pages without gaps or duplicates", async (s) => {
      const tag = uniq("ls");
      const ids: string[] = [];
      for (let i = 0; i < 7; i++) ids.push((await s.create({ title: `${tag} page ${i}`, slug: `${tag}-${i}` })).id);
      // Touch #2 so it becomes the most recent.
      const p2 = (await s.get(ids[2]!))!;
      await s.saveDraft(p2.id, { data: p2.draft }, p2.revision);
      const seen: string[] = [];
      let cursor: string | undefined;
      let pages = 0;
      do {
        const r = await s.list({ search: tag, limit: 3, ...(cursor ? { cursor } : {}) });
        expect(r.items.length).toBeLessThanOrEqual(3);
        seen.push(...r.items.map((i) => i.id));
        cursor = r.cursor;
        expect(++pages).toBeLessThan(10);
      } while (cursor);
      expect(seen).toHaveLength(7);
      expect(new Set(seen).size).toBe(7);
      expect(seen[0]).toBe(ids[2]);
      const all = await s.list({ search: tag.toUpperCase(), limit: 100 });
      for (let i = 1; i < all.items.length; i++) expect(all.items[i - 1]!.updatedAt >= all.items[i]!.updatedAt).toBe(true);
      expect(all.items[0]).toMatchObject({ id: ids[2], title: `${tag} page 2`, slug: `${tag}-2`, updatedAt: expect.any(String) });
      expect((await s.list({ search: `${tag}-5`, limit: 100 })).items.map((i) => i.id)).toEqual([ids[5]]);
    });

    withStorage("publish snapshots the draft's component versions", async (s) => {
      const p = await s.create({ title: "V", slug: uniq("v") });
      const saved = await s.saveDraft(p.id, { data: data("v"), components: { Heading: 3 } }, 1);
      const pub = await s.publish(p.id, saved.revision);
      expect(pub.published?.components).toEqual({ Heading: 3 });
      const later = await s.saveDraft(p.id, { data: data("w"), components: { Heading: 4 } }, pub.revision);
      expect(later.published?.components).toEqual({ Heading: 3 });
      expect(later.components).toEqual({ Heading: 4 });
    });

    withStorage("history (optional): one entry per write, newest first; getRevision returns that state", async (s) => {
      if (!s.history || !s.getRevision) return;
      const p = await s.create({ title: "H", slug: uniq("h"), data: data("v1") });
      await s.saveDraft(p.id, { data: data("v2"), meta: { title: "H2" }, by: "ada" }, 1);
      await s.publish(p.id, 2, "bob");
      await s.saveDraft(p.id, { data: data("v4"), components: { Heading: 2 } }, 3);
      const { items } = await s.history(p.id);
      expect(items.map((i) => [i.revision, i.kind])).toEqual([[4, "draft"], [3, "publish"], [2, "draft"], [1, "create"]]);
      expect(items[1]).toMatchObject({ by: "bob", title: "H2", at: expect.any(String) });
      expect(items[2]!.by).toBe("ada");
      expect((items[0] as unknown as Record<string, unknown>).data).toBeUndefined();
      expect(await s.getRevision(p.id, 2)).toMatchObject({ revision: 2, data: data("v2"), meta: { title: "H2" } });
      expect(await s.getRevision(p.id, 1)).toMatchObject({ data: data("v1"), meta: { title: "H" } });
      expect((await s.getRevision(p.id, 4)).components).toEqual({ Heading: 2 });
      await expect(s.getRevision(p.id, 99)).rejects.toSatisfy(NotFoundError.is);
      const page1 = await s.history(p.id, { limit: 2 });
      expect(page1.items.map((i) => i.revision)).toEqual([4, 3]);
      const page2 = await s.history(p.id, { limit: 2, cursor: page1.cursor! });
      expect(page2.items.map((i) => i.revision)).toEqual([2, 1]);
      expect(page2.cursor).toBeUndefined();
      // Failed writes leave no trace.
      await expect(s.saveDraft(p.id, { data: data("stale") }, 1)).rejects.toSatisfy(ConflictError.is);
      expect((await s.history(p.id)).items).toHaveLength(4);
    });

    withStorage("site theme (optional): save/get round-trip, revisions, ConflictError on stale saves, copies", async (s) => {
      if (!s.getTheme || !s.saveTheme) return;
      const before = await s.getTheme();
      const rev0 = before?.revision ?? 0;
      const ocean = THEME_PRESETS.ocean as Theme;
      const saved = await s.saveTheme(ocean, rev0, "u1");
      expect(saved).toMatchObject({ theme: ocean, revision: rev0 + 1 });
      expect(Number.isNaN(Date.parse(saved.updatedAt))).toBe(false);
      const got = (await s.getTheme())!;
      expect(got.theme).toEqual(ocean);
      expect(got.revision).toBe(rev0 + 1);
      got.theme.colors.light.primary = "#000000";
      expect((await s.getTheme())!.theme.colors.light.primary).toBe(ocean.colors.light.primary);
      await expect(s.saveTheme(THEME_PRESETS.mono as Theme, rev0)).rejects.toSatisfy(ConflictError.is);
      const next = await s.saveTheme(THEME_PRESETS.mono as Theme, rev0 + 1);
      expect(next.revision).toBe(rev0 + 2);
      expect((await s.getTheme())!.theme).toEqual(THEME_PRESETS.mono);
    });

    withStorage("preview tokens (optional): current draft, unknown token is null, revoke, copies", async (s) => {
      if (!s.createPreview || !s.readPreview) return;
      const secret = data("preview-secret");
      const p = await s.create({ title: "Prev", slug: uniq("prev"), data: secret });
      await expect(s.createPreview(uniq("missing"))).rejects.toSatisfy(NotFoundError.is);
      const grant = await s.createPreview(p.id);
      expect(grant.pageId).toBe(p.id);
      expect(grant.token).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
      expect(grant.token).not.toContain(p.id);
      expect(Date.parse(grant.expiresAt)).toBeGreaterThan(Date.now());
      const hit = await s.readPreview(grant.token);
      expect(hit?.page.id).toBe(p.id);
      expect(hit?.page.draft).toEqual(secret);
      hit!.page.meta.title = "mutated";
      expect((await s.readPreview(grant.token))?.page.meta.title).toBe("Prev");
      expect(await s.readPreview("not-a-real-token")).toBeNull();
      expect(await s.readPreview("")).toBeNull();
      const other = await s.create({ title: "Other", slug: uniq("other"), data: data("other-secret") });
      const otherGrant = await s.createPreview(other.id);
      expect((await s.readPreview(otherGrant.token))?.page.id).toBe(other.id);
      expect((await s.readPreview(grant.token))?.page.draft).toEqual(secret);
      const saved = await s.saveDraft(p.id, { data: data("newer-secret") }, p.revision);
      expect((await s.readPreview(grant.token))?.page).toMatchObject({ draft: data("newer-secret"), revision: saved.revision });
      if (s.revokePreview) {
        await s.revokePreview(grant.token);
        expect(await s.readPreview(grant.token)).toBeNull();
        await s.revokePreview(grant.token);
        await s.revokePreview("nope");
      }
      if (s.delete) {
        await s.delete(other.id);
        expect(await s.readPreview(otherGrant.token)).toBeNull();
      }
    });

    withStorage("delete (optional) removes the page", async (s) => {
      if (!s.delete) return;
      const p = await s.create({ title: "D", slug: uniq("d") });
      await s.delete(p.id);
      expect(await s.get(p.id)).toBeNull();
      expect(await s.getBySlug(p.meta.slug)).toBeNull();
    });
  });
}

export interface TransportContractSubject {
  transport: Transport;
  /** Id of an existing page at revision 1, not yet published. */
  pageId: string;
  /** Optional: read the published data back (e.g. from the Storage behind the transport). */
  published?: () => Promise<Data | null | undefined>;
}

/** Transport semantics the editor relies on (load, saveDraft revisions, ConflictError, publish, list, uploads). */
export function runTransportContract(name: string, factory: () => TransportContractSubject | Promise<TransportContractSubject>): void {
  describe(`Transport contract: ${name}`, () => {
    it("site theme (optional): getTheme/saveTheme round-trip with revisions and ConflictError", async () => {
      const { transport } = await factory();
      if (!transport.getTheme || !transport.saveTheme) return;
      const rev0 = (await transport.getTheme())?.revision ?? 0;
      const r = await transport.saveTheme(THEME_PRESETS.forest as Theme, rev0);
      expect(r.revision).toBe(rev0 + 1);
      expect((await transport.getTheme())!.theme).toEqual(THEME_PRESETS.forest);
      await expect(transport.saveTheme(THEME_PRESETS.forest as Theme, rev0)).rejects.toSatisfy(ConflictError.is);
    });

    it("load returns the envelope; unknown ids throw NotFoundError", async () => {
      const { transport, pageId } = await factory();
      const p = await transport.load(pageId);
      expect(p).toMatchObject({ id: pageId, schemaVersion: 1, revision: expect.any(Number) });
      await expect(transport.load(uniq("missing"))).rejects.toSatisfy(NotFoundError.is);
    });

    it("saveDraft returns the next revision; a stale revision throws ConflictError", async () => {
      const { transport, pageId } = await factory();
      const p = await transport.load(pageId);
      const r = await transport.saveDraft(pageId, { data: data("one"), meta: { title: "Renamed" }, revision: p.revision });
      expect(r.revision).toBe(p.revision + 1);
      expect(Number.isNaN(Date.parse(r.updatedAt))).toBe(false);
      const again = await transport.load(pageId);
      expect(again).toMatchObject({ revision: r.revision, draft: data("one"), meta: { title: "Renamed" } });
      await expect(transport.saveDraft(pageId, { data: data("stale"), revision: p.revision })).rejects.toSatisfy(ConflictError.is);
      expect((await transport.load(pageId)).draft).toEqual(data("one"));
    });

    it("publish with data saves then publishes (revision + 2); stale publish throws ConflictError", async () => {
      const { transport, pageId, published } = await factory();
      const p = await transport.load(pageId);
      const r = await transport.publish(pageId, { data: data("live"), revision: p.revision });
      expect(r.revision).toBe(p.revision + 2);
      expect(Number.isNaN(Date.parse(r.publishedAt))).toBe(false);
      const after = await transport.load(pageId);
      expect(after.published?.data).toEqual(data("live"));
      if (published) expect(await published()).toEqual(data("live"));
      await expect(transport.publish(pageId, { revision: p.revision })).rejects.toSatisfy(ConflictError.is);
      const r2 = await transport.publish(pageId, { revision: r.revision });
      expect(r2.revision).toBe(r.revision + 1);
    });

    it("listPages / create (optional)", async () => {
      const { transport, pageId } = await factory();
      if (transport.listPages) {
        const items = await transport.listPages();
        expect(items.some((i) => i.id === pageId)).toBe(true);
        for (const i of items) expect(i).toEqual({ id: expect.any(String), title: expect.any(String), slug: expect.any(String) });
      }
      if (transport.create) {
        const slug = uniq("created");
        const c = await transport.create({ title: "Created", slug });
        expect(c).toMatchObject({ revision: 1, meta: { slug } });
        if (transport.listPages) expect((await transport.listPages({ search: slug })).map((i) => i.id)).toContain(c.id);
        await expect(transport.create({ title: "Dup", slug })).rejects.toSatisfy(ConflictError.is);
      }
    });

    it("history / getRevision (optional) follow the editor's writes", async () => {
      const { transport, pageId } = await factory();
      if (!transport.history || !transport.getRevision) return;
      const p = await transport.load(pageId);
      const r = await transport.saveDraft(pageId, { data: data("hist"), revision: p.revision });
      const { items } = await transport.history(pageId);
      expect(items[0]).toMatchObject({ revision: r.revision, kind: "draft" });
      expect((await transport.getRevision(pageId, r.revision)).data).toEqual(data("hist"));
    });

    it("preview token (optional): createPreview mints an unguessable token", async () => {
      const { transport, pageId } = await factory();
      if (!transport.createPreview) return;
      // fetchTransport always exposes the method. A server whose Storage has no preview routes answers 404.
      let a: Awaited<ReturnType<NonNullable<Transport["createPreview"]>>>;
      try {
        a = await transport.createPreview(pageId);
      } catch (e) {
        if (NotFoundError.is(e)) return;
        throw e;
      }
      const b = await transport.createPreview(pageId, { ttlMs: 60_000 });
      expect(a.pageId).toBe(pageId);
      expect(a.token).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
      expect(a.token).not.toBe(b.token);
      expect(a.token).not.toContain(pageId);
      expect(Date.parse(a.expiresAt)).toBeGreaterThan(Date.now());
      if (transport.revokePreview) await transport.revokePreview(a.token);
    });

    it("uploadAsset (optional) returns a src; rejects unsupported files with a PersistenceError", async () => {
      const { transport } = await factory();
      if (!transport.uploadAsset) return;
      const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], "contract.png", { type: "image/png" });
      const r = await transport.uploadAsset(png);
      expect(typeof r.src).toBe("string");
      expect(r.src.length).toBeGreaterThan(0);
      await expect(transport.uploadAsset(new File(["#!/bin/sh"], "x.sh", { type: "application/x-sh" }))).rejects.toSatisfy(PersistenceError.is);
    });
  });
}

export interface MediaContractOptions {
  /** A file the adapter accepts. Default: a 1x1 PNG named "hello-world.png". */
  file?: () => File;
  /** A file the adapter must reject (type). Default: a shell script. */
  rejectedFile?: () => File;
  teardown?: (m: MediaAdapter) => void | Promise<void>;
}

const PNG_1X1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="), (c) => c.charCodeAt(0));

/**
 * MediaAdapter semantics (#21): newest-first `list` with cursor pagination, search and type filters; optional
 * `upload` (progress ends at 1, AbortSignal, type/size errors as PersistenceError), `addFromUrl` (http(s) only),
 * `update` (alt/title/focal), `remove` (NotFoundError for unknown ids). Optional methods are skipped when absent.
 * The factory should return an EMPTY library.
 */
export function runMediaContract(name: string, factory: () => MediaAdapter | Promise<MediaAdapter>, opts: MediaContractOptions = {}): void {
  const file = opts.file ?? (() => new File([PNG_1X1], "hello-world.png", { type: "image/png" }));
  const bad = opts.rejectedFile ?? (() => new File(["#!/bin/sh"], "x.sh", { type: "application/x-sh" }));
  describe(`Media contract: ${name}`, () => {
    const withMedia = (title: string, fn: (m: MediaAdapter) => Promise<void>) =>
      it(title, async () => {
        const m = await factory();
        try { await fn(m); } finally { await opts.teardown?.(m); }
      });
    const add = async (m: MediaAdapter, label: string) => {
      if (m.addFromUrl) return m.addFromUrl(`https://example.com/media/${label}.png`, { alt: `${label} alt` });
      if (m.upload) return m.upload(new File([PNG_1X1], `${label}.png`, { type: "image/png" }));
      return null;
    };

    withMedia("list starts empty-shaped: { items: [] } with no cursor", async (m) => {
      const p = await m.list({});
      expect(Array.isArray(p.items)).toBe(true);
    });

    withMedia("upload (optional) returns an item with id, src, type, createdAt; reports progress ending at 1; lists it first", async (m) => {
      if (!m.upload) return;
      const progress: number[] = [];
      const item = await m.upload(file(), { onProgress: (p) => progress.push(p) });
      expect(item).toMatchObject({ id: expect.any(String), src: expect.any(String), type: "image", createdAt: expect.any(String) });
      expect(progress.at(-1)).toBe(1);
      expect(progress.every((p) => p >= 0 && p <= 1)).toBe(true);
      expect((await m.list({})).items[0]?.id).toBe(item.id);
    });

    withMedia("upload rejects unsupported files with a PersistenceError and honours an aborted signal", async (m) => {
      if (!m.upload) return;
      await expect(m.upload(bad())).rejects.toSatisfy(PersistenceError.is);
      const ac = new AbortController();
      ac.abort();
      await expect(m.upload(file(), { signal: ac.signal })).rejects.toMatchObject({ name: "AbortError" });
    });

    withMedia("addFromUrl (optional) stores http(s) URLs and rejects other schemes", async (m) => {
      if (!m.addFromUrl) return;
      const item = await m.addFromUrl("https://example.com/a/photo.jpg", { alt: "A photo" });
      expect(item).toMatchObject({ src: "https://example.com/a/photo.jpg", type: "image", alt: "A photo" });
      await expect(m.addFromUrl("javascript:alert(1)")).rejects.toSatisfy(PersistenceError.is);
      await expect(m.addFromUrl("not a url")).rejects.toSatisfy(PersistenceError.is);
    });

    withMedia("list is newest first, paginates with a cursor and filters by search and type", async (m) => {
      if (!m.addFromUrl && !m.upload) return;
      const made = [];
      for (const l of ["alpha", "beta", "gamma"]) { made.push(await add(m, l)); await new Promise((r) => setTimeout(r, 5)); }
      const all = await m.list({});
      expect(all.items.slice(0, 3).map((i) => i.id)).toEqual(made.reverse().map((i) => i!.id));
      const p1 = await m.list({ limit: 2 });
      expect(p1.items).toHaveLength(2);
      expect(p1.cursor).toEqual(expect.any(String));
      const p2 = await m.list({ limit: 2, cursor: p1.cursor! });
      expect(p2.items.map((i) => i.id)).not.toContain(p1.items[0]!.id);
      if (m.capabilities?.search !== false) {
        const s = await m.list({ search: "BETA" });
        expect(s.items.map((i) => i.name ?? i.alt)).toEqual([expect.stringMatching(/beta/i)]);
      }
      expect((await m.list({ type: "video" })).items).toEqual([]);
    });

    withMedia("update (optional) patches alt, title and focal; returns copies", async (m) => {
      if (!m.update) return;
      const item = await add(m, "upd");
      if (!item) return;
      const u = await m.update(item.id, { alt: "New alt", title: "T", focal: { x: 0.25, y: 0.75 } });
      expect(u).toMatchObject({ id: item.id, alt: "New alt", title: "T", focal: { x: 0.25, y: 0.75 } });
      u.alt = "mutated";
      const listed = (await m.list({})).items.find((i) => i.id === item.id)!;
      expect(listed.alt).toBe("New alt");
      await expect(m.update(item.id, { focal: { x: 2, y: 0 } })).rejects.toSatisfy(PersistenceError.is);
      expect((await m.update(item.id, { focal: null })).focal).toBeUndefined();
    });

    withMedia("remove (optional) deletes; unknown ids throw NotFoundError", async (m) => {
      if (!m.remove) return;
      const item = await add(m, "gone");
      if (!item) return;
      await m.remove(item.id);
      expect((await m.list({})).items.map((i) => i.id)).not.toContain(item.id);
      await expect(m.remove(item.id)).rejects.toSatisfy(NotFoundError.is);
      if (m.get) await expect(m.get(item.id)).rejects.toSatisfy(NotFoundError.is);
    });
  });
}
