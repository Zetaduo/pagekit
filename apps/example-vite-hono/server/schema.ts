import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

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

/** Revision history: one row per successful create/saveDraft/publish (the page state at that revision). */
export const revisions = sqliteTable("page_revisions", {
  pageId: text("page_id").notNull(),
  revision: integer("revision").notNull(),
  kind: text("kind", { enum: ["create", "draft", "publish"] }).notNull(),
  at: text("at").notNull(),
  by: text("by"),
  title: text("title").notNull(),
  data: text("data", { mode: "json" }).notNull(),
  meta: text("meta", { mode: "json" }).notNull(),
  components: text("components", { mode: "json" }).notNull(),
}, (t) => [primaryKey({ columns: [t.pageId, t.revision] })]);

/** Draft preview tokens. `hash` is SHA-256 of the bearer token; the token itself is not stored. `expires_at` is epoch ms. */
export const previews = sqliteTable("preview_tokens", {
  hash: text("hash").primaryKey(),
  pageId: text("page_id").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

/** The site theme (theme builder): a single row (id = 1) with optimistic-concurrency revision. */
export const siteTheme = sqliteTable("site_theme", {
  id: integer("id").primaryKey(),
  theme: text("theme", { mode: "json" }).notNull(),
  revision: integer("revision").notNull(),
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
  `CREATE TABLE IF NOT EXISTS page_revisions (
    page_id TEXT NOT NULL, revision INTEGER NOT NULL, kind TEXT NOT NULL, at TEXT NOT NULL, by TEXT, title TEXT NOT NULL,
    data TEXT NOT NULL, meta TEXT NOT NULL, components TEXT NOT NULL, PRIMARY KEY (page_id, revision))`,
  `CREATE TABLE IF NOT EXISTS site_theme (id INTEGER PRIMARY KEY CHECK (id = 1), theme TEXT NOT NULL, revision INTEGER NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT)`,
  `CREATE TABLE IF NOT EXISTS preview_tokens (hash TEXT PRIMARY KEY, page_id TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS preview_tokens_page ON preview_tokens (page_id)`,
];
