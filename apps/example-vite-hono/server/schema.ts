import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** One row per page. JSON columns hold Puck data/meta; `published_slug` indexes the public lookup. */
export const pages = sqliteTable("pages", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  meta: text("meta", { mode: "json" }).notNull(),
  draft: text("draft", { mode: "json" }).notNull(),
  components: text("components", { mode: "json" }).notNull(),
  published: text("published", { mode: "json" }),
  publishedSlug: text("published_slug").unique(),
  publishedAt: text("published_at"),
  revision: integer("revision").notNull(),
  schemaVersion: integer("schema_version").notNull(),
  puck: text("puck").notNull(),
  updatedAt: text("updated_at").notNull(),
  updatedBy: text("updated_by"),
});

/** No drizzle-kit in the example: one idempotent DDL statement list. */
export const DDL = [
  `CREATE TABLE IF NOT EXISTS pages (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, meta TEXT NOT NULL, draft TEXT NOT NULL,
    components TEXT NOT NULL, published TEXT, published_slug TEXT UNIQUE, published_at TEXT, revision INTEGER NOT NULL,
    schema_version INTEGER NOT NULL, puck TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT)`,
  `CREATE INDEX IF NOT EXISTS pages_updated ON pages (updated_at DESC, id)`,
];
