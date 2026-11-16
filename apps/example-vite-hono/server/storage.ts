import type { Client } from "@libsql/client";
import type { PageEnvelope, Theme } from "@pagekitjs/core";
import { clock, ConflictError, DEFAULT_PREVIEW_TTL_MS, hashPreviewToken, isPreviewToken, isPreviewTtl, MAX_PREVIEW_TTL_MS, mintPreviewToken, newEnvelope, NotFoundError, ValidationError, type PageSummary, type PreviewAccess, type PreviewGrant, type RevisionInfo, type RevisionSnapshot, type SiteTheme, type Storage } from "@pagekitjs/persistence";
import { and, asc, desc, eq, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { DDL, pages, previews, revisions, siteTheme } from "./schema";

type Row = typeof pages.$inferSelect;

const toEnvelope = (r: Row): PageEnvelope => ({
  id: r.id,
  schemaVersion: 1,
  puck: r.puck,
  components: r.components as Record<string, number>,
  meta: r.meta as PageEnvelope["meta"],
  draft: r.draft as PageEnvelope["draft"],
  ...(r.published ? { published: r.published as NonNullable<PageEnvelope["published"]> } : {}),
  revision: r.revision,
  updatedAt: r.updatedAt,
  ...(r.updatedBy ? { updatedBy: r.updatedBy } : {}),
});

const isUnique = (e: unknown) => /UNIQUE constraint failed/i.test(String((e as { message?: string })?.message ?? e) + String((e as { cause?: unknown })?.cause ?? ""));

/**
 * HOST CODE: a pagekit `Storage` on SQLite via Drizzle + libSQL. Concurrency is a conditional UPDATE
 * (`WHERE id = ? AND revision = ?`): zero affected rows means stale (ConflictError) or missing (NotFoundError).
 * Slug uniqueness is the UNIQUE constraint. History rows are written after each successful write (keyed by
 * page + revision, so a duplicate can't exist); pruned to `historyLimit` per page.
 */
export async function drizzleStorage(client: Client, opts: { historyLimit?: number } = {}): Promise<Storage> {
  const historyLimit = opts.historyLimit ?? 200;
  for (const stmt of DDL) await client.execute(stmt);
  const db = drizzle(client);
  const now = clock();
  const one = async (id: string) => (await db.select().from(pages).where(eq(pages.id, id)).limit(1))[0];
  const conflictOrMissing = async (id: string): Promise<never> => {
    throw (await one(id)) ? new ConflictError() : new NotFoundError(`Page "${id}" not found`);
  };

  const record = async (p: PageEnvelope, kind: RevisionInfo["kind"], by?: string) => {
    await db.insert(revisions).values({ pageId: p.id, revision: p.revision, kind, at: p.updatedAt, by: by ?? null, title: p.meta.title, data: p.draft, meta: p.meta, components: p.components }).onConflictDoNothing();
    await db.delete(revisions).where(and(eq(revisions.pageId, p.id), sql`${revisions.revision} <= ${p.revision - historyLimit}`));
  };

  const readTheme = async (): Promise<SiteTheme | null> => {
    const r = (await db.select().from(siteTheme).where(eq(siteTheme.id, 1)).limit(1))[0];
    return r ? { theme: r.theme as Theme, revision: r.revision, updatedAt: r.updatedAt, ...(r.updatedBy ? { updatedBy: r.updatedBy } : {}) } : null;
  };

  return {
    getTheme: readTheme,
    // First save inserts (a racing insert loses on the primary key); later saves are conditional UPDATEs.
    async saveTheme(theme, expectedRevision, by) {
      const row = { theme, revision: expectedRevision + 1, updatedAt: now(), updatedBy: by ?? null };
      const res = expectedRevision === 0
        ? await db.insert(siteTheme).values({ id: 1, ...row }).onConflictDoNothing()
        : await db.update(siteTheme).set(row).where(and(eq(siteTheme.id, 1), eq(siteTheme.revision, expectedRevision)));
      if (!res.rowsAffected) throw new ConflictError(`Theme revision is not ${expectedRevision}`);
      return (await readTheme())!;
    },
    async get(id) {
      const r = await one(id);
      return r ? toEnvelope(r) : null;
    },
    async getBySlug(slug, opts) {
      const r = (await db.select().from(pages).where(opts?.published ? eq(pages.publishedSlug, slug) : eq(pages.slug, slug)).limit(1))[0];
      return r ? toEnvelope(r) : null;
    },
    async list(q = {}) {
      const limit = Math.min(Math.max(q.limit ?? 50, 1), 500);
      const offset = q.cursor ? Math.max(0, Number.parseInt(q.cursor, 10) || 0) : 0;
      const s = q.search?.trim().toLowerCase();
      const where = s ? or(like(sql`lower(${pages.title})`, `%${s}%`), like(sql`lower(${pages.slug})`, `%${s}%`)) : undefined;
      const rows = await db
        .select({ id: pages.id, title: pages.title, slug: pages.slug, updatedAt: pages.updatedAt, publishedAt: pages.publishedAt })
        .from(pages).where(where).orderBy(desc(pages.updatedAt), asc(pages.id)).limit(limit + 1).offset(offset);
      const items: PageSummary[] = rows.slice(0, limit).map((r) => ({ id: r.id, title: r.title, slug: r.slug, updatedAt: r.updatedAt, ...(r.publishedAt ? { publishedAt: r.publishedAt } : {}) }));
      return rows.length > limit ? { items, cursor: String(offset + limit) } : { items };
    },
    async create(input) {
      const env = newEnvelope(`pg_${crypto.randomUUID().slice(0, 12)}`, input, now());
      try {
        await db.insert(pages).values({
          id: env.id, slug: env.meta.slug, title: env.meta.title, meta: env.meta, draft: env.draft, components: env.components,
          revision: 1, schemaVersion: 1, puck: env.puck, updatedAt: env.updatedAt,
        });
      } catch (e) {
        if (isUnique(e)) throw new ConflictError(`Slug "${input.slug}" is already used`);
        throw e;
      }
      await record(env, "create");
      return env;
    },
    async saveDraft(id, patch, expectedRevision) {
      const cur = await one(id);
      if (!cur) throw new NotFoundError(`Page "${id}" not found`);
      const meta = { ...(cur.meta as PageEnvelope["meta"]), ...patch.meta };
      let res;
      try {
        res = await db.update(pages).set({
          draft: patch.data, meta, slug: meta.slug, title: meta.title,
          ...(patch.components ? { components: patch.components } : {}),
          revision: sql`${pages.revision} + 1`, updatedAt: now(), ...(patch.by ? { updatedBy: patch.by } : {}),
        }).where(and(eq(pages.id, id), eq(pages.revision, expectedRevision))).returning();
      } catch (e) {
        if (isUnique(e)) throw new ConflictError(`Slug "${meta.slug}" is already used`);
        throw e;
      }
      if (!res[0]) return conflictOrMissing(id);
      const env = toEnvelope(res[0]);
      await record(env, "draft", patch.by);
      return env;
    },
    async publish(id, expectedRevision, by) {
      const cur = await one(id);
      if (!cur) throw new NotFoundError(`Page "${id}" not found`);
      if (cur.revision !== expectedRevision) throw new ConflictError();
      const at = now();
      const revision = expectedRevision + 1;
      const meta = cur.meta as PageEnvelope["meta"];
      const published = { data: cur.draft, meta, at, revision, components: cur.components as Record<string, number>, ...(by ? { by } : {}) };
      // The revision guard also proves the draft we snapshot is the one at expectedRevision.
      // Clear a stale published_slug held by another page's old snapshot? No: slugs are unique among drafts, and a page
      // only frees its published slug by re-publishing; a collision means another page's live URL, so it's a conflict.
      let res;
      try {
        res = await db.update(pages).set({ published, publishedSlug: meta.slug, publishedAt: at, revision, updatedAt: at, ...(by ? { updatedBy: by } : {}) })
          .where(and(eq(pages.id, id), eq(pages.revision, expectedRevision))).returning();
      } catch (e) {
        if (isUnique(e)) throw new ConflictError(`Another page is live at "/${meta.slug}"`);
        throw e;
      }
      if (!res[0]) return conflictOrMissing(id);
      const env = toEnvelope(res[0]);
      await record(env, "publish", by);
      return env;
    },
    async delete(id) {
      const r = await db.delete(pages).where(eq(pages.id, id)).returning({ id: pages.id });
      if (!r.length) throw new NotFoundError(`Page "${id}" not found`);
      await db.delete(revisions).where(eq(revisions.pageId, id));
      await db.delete(previews).where(eq(previews.pageId, id));
    },
    async createPreview(pageId, options): Promise<PreviewGrant> {
      if (!(await one(pageId))) throw new NotFoundError(`Page "${pageId}" not found`);
      const ttl = options?.ttlMs ?? DEFAULT_PREVIEW_TTL_MS;
      if (!isPreviewTtl(ttl)) throw new ValidationError(`ttlMs must be an integer from 1 to ${MAX_PREVIEW_TTL_MS}`);
      const expiresAt = Date.now() + ttl;
      let token = mintPreviewToken();
      let hash = await hashPreviewToken(token);
      for (let i = 0; i < 3; i++) {
        const clash = (await db.select({ hash: previews.hash }).from(previews).where(eq(previews.hash, hash)).limit(1))[0];
        if (!clash) break;
        token = mintPreviewToken();
        hash = await hashPreviewToken(token);
      }
      await db.insert(previews).values({ hash, pageId, expiresAt }).onConflictDoNothing();
      return { token, pageId, expiresAt: new Date(expiresAt).toISOString() };
    },
    async readPreview(token): Promise<PreviewAccess | null> {
      if (!isPreviewToken(token)) return null;
      const hash = await hashPreviewToken(token);
      const row = (await db.select().from(previews).where(eq(previews.hash, hash)).limit(1))[0];
      if (!row) return null;
      if (Date.now() >= row.expiresAt) {
        await db.delete(previews).where(eq(previews.hash, hash));
        return null;
      }
      const page = await one(row.pageId);
      if (!page) {
        await db.delete(previews).where(eq(previews.hash, hash));
        return null;
      }
      return { page: toEnvelope(page), expiresAt: new Date(row.expiresAt).toISOString() };
    },
    async revokePreview(token) {
      if (!isPreviewToken(token)) return;
      await db.delete(previews).where(eq(previews.hash, await hashPreviewToken(token)));
    },
    async history(id, q = {}) {
      if (!(await one(id))) throw new NotFoundError(`Page "${id}" not found`);
      const limit = Math.min(Math.max(q.limit ?? 50, 1), 500);
      const offset = q.cursor ? Math.max(0, Number.parseInt(q.cursor, 10) || 0) : 0;
      const rows = await db.select({ revision: revisions.revision, kind: revisions.kind, at: revisions.at, by: revisions.by, title: revisions.title })
        .from(revisions).where(eq(revisions.pageId, id)).orderBy(desc(revisions.revision)).limit(limit + 1).offset(offset);
      const items: RevisionInfo[] = rows.slice(0, limit).map((r) => ({ revision: r.revision, kind: r.kind, at: r.at, title: r.title, ...(r.by ? { by: r.by } : {}) }));
      return rows.length > limit ? { items, cursor: String(offset + limit) } : { items };
    },
    async getRevision(id, revision) {
      const r = (await db.select().from(revisions).where(and(eq(revisions.pageId, id), eq(revisions.revision, revision))).limit(1))[0];
      if (!r) throw new NotFoundError(`Revision ${revision} of "${id}" not found`);
      const snap: RevisionSnapshot = { revision: r.revision, kind: r.kind, at: r.at, title: r.title, ...(r.by ? { by: r.by } : {}), data: r.data as RevisionSnapshot["data"], meta: r.meta as RevisionSnapshot["meta"], components: r.components as Record<string, number> };
      return snap;
    },
  };
}
