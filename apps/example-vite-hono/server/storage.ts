import type { Client } from "@libsql/client";
import type { PageEnvelope } from "@pagekit/core";
import { clock, ConflictError, newEnvelope, NotFoundError, type PageSummary, type Storage } from "@pagekit/persistence";
import { and, asc, desc, eq, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { DDL, pages } from "./schema";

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
 * Slug uniqueness is the UNIQUE constraint.
 */
export async function drizzleStorage(client: Client): Promise<Storage> {
  for (const stmt of DDL) await client.execute(stmt);
  const db = drizzle(client);
  const now = clock();
  const one = async (id: string) => (await db.select().from(pages).where(eq(pages.id, id)).limit(1))[0];
  const conflictOrMissing = async (id: string): Promise<never> => {
    throw (await one(id)) ? new ConflictError() : new NotFoundError(`Page "${id}" not found`);
  };

  return {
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
      return res[0] ? toEnvelope(res[0]) : conflictOrMissing(id);
    },
    async publish(id, expectedRevision, by) {
      const cur = await one(id);
      if (!cur) throw new NotFoundError(`Page "${id}" not found`);
      if (cur.revision !== expectedRevision) throw new ConflictError();
      const at = now();
      const revision = expectedRevision + 1;
      const meta = cur.meta as PageEnvelope["meta"];
      const published = { data: cur.draft, meta, at, revision, ...(by ? { by } : {}) };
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
      return res[0] ? toEnvelope(res[0]) : conflictOrMissing(id);
    },
    async delete(id) {
      const r = await db.delete(pages).where(eq(pages.id, id)).returning({ id: pages.id });
      if (!r.length) throw new NotFoundError(`Page "${id}" not found`);
    },
  };
}
