import type { MediaAdapter } from "./media";
import type { Data, PageEnvelope, PageMeta, Theme } from "@pagekitjs/core";

/** The site theme (theme builder) with optimistic-concurrency revision (0 = never saved). */

/** How long a new preview token stays valid. Default 15 minutes; maximum 24 hours. */
export interface CreatePreviewOptions { ttlMs?: number }

/**
 * A capability to read one page's current draft. `token` is shown once; storage should keep only a hash.
 * `expiresAt` is ISO-8601. At and after that instant the token reads as missing.
 */
export interface PreviewGrant { token: string; pageId: string; expiresAt: string }

/** What `readPreview` returns for a token that is still valid. `page` is a copy of the current envelope. */
export interface PreviewAccess { page: PageEnvelope; expiresAt: string }

/**
 * Draft envelope served by `GET /preview/:token`. No `published` snapshot, so `resolvePage` renders the draft.
 * `expiresAt` is when the token stops working, not a cache lifetime.
 */
export type PreviewDocument = Omit<PageEnvelope, "published" | "updatedBy"> & { expiresAt: string };
export interface SiteTheme { theme: Theme; revision: number; updatedAt: string; updatedBy?: string }

export interface PageSummary { id: string; title: string; slug: string; updatedAt: string; publishedAt?: string }
export interface NewPage { title: string; slug: string; template?: string; data?: Data }
export interface DraftPatch {
  data: Data;
  meta?: Partial<PageMeta>;
  /** Component versions at save time (prop migrations, Phase 6). */
  components?: Record<string, number>;
  /** Who saved (from `authorize`), stored as `updatedBy`. */
  by?: string;
}

/** What the editor needs, client side (roadmap §11.2). */
export interface Transport {
  load(id: string): Promise<PageEnvelope>;
  /** `components`: the kit's component versions the data conforms to (after migrate-on-read); stored with the draft. */
  saveDraft(id: string, input: { data: Data; meta?: Partial<PageMeta>; revision: number; components?: Record<string, number> }): Promise<{ revision: number; updatedAt: string }>;
  publish(id: string, input: { data?: Data; meta?: Partial<PageMeta>; revision: number; components?: Record<string, number> }): Promise<{ revision: number; publishedAt: string }>;
  /** Revision history (optional; enables the editor's History panel). */
  history?(id: string, q?: { cursor?: string; limit?: number }): Promise<{ items: RevisionInfo[]; cursor?: string }>;
  getRevision?(id: string, revision: number): Promise<RevisionSnapshot>;
  listPages?(q?: { search?: string }): Promise<Array<{ id: string; title: string; slug: string }>>;
  create?(input: NewPage): Promise<PageEnvelope>;
  /**
   * @deprecated since 0.2.0: implement `media` (a MediaAdapter, e.g. `fetchTransport({ media: true })`). Still works:
   * the editor wraps it with `mediaFromTransport`, so image fields get the media modal either way.
   */
  uploadAsset?(file: File): Promise<AssetResult>;
  /** Media library (#21). When present, the editor's media modal uses it; otherwise it falls back to `uploadAsset`. */
  media?: MediaAdapter;
  /** Site theme (Phase 6c). Both or neither; without them the Theme tab works locally and can only export. */
  getTheme?(): Promise<SiteTheme | null>;
  saveTheme?(theme: Theme, revision: number): Promise<SiteTheme>;
  /**
   * Mint a short-lived token for the page's current draft (optional, #70). The token is the secret.
   * Throws NotFoundError when the page does not exist. A token keeps reading the latest draft until it
   * expires or is revoked — it is not a snapshot from mint time.
   */
  createPreview?(pageId: string, opts?: CreatePreviewOptions): Promise<PreviewGrant>;
  /** Revoke a preview token (optional). Unknown tokens are a no-op. */
  revokePreview?(token: string): Promise<void>;
}

/** One entry of a page's history: every successful saveDraft/publish creates one. */
export interface RevisionInfo {
  revision: number;
  kind: "create" | "draft" | "publish";
  at: string;
  by?: string;
  title: string;
}
/** The page state at that revision (draft data + meta + component versions). */
export interface RevisionSnapshot extends RevisionInfo {
  data: Data;
  meta: PageMeta;
  components: Record<string, number>;
}

export interface AssetResult { src: string; width?: number; height?: number; alt?: string }

/** Where uploaded assets go (server side or in-process). The reference HTTP protocol exposes it as `POST /assets`. */
export interface AssetStore {
  upload(file: File): Promise<AssetResult>;
}

/**
 * What a backend needs, server side or in-process (roadmap §11.3). Semantics (checked by `runStorageContract`):
 * - `revision` starts at 1 and every successful `saveDraft`/`publish` increments it by exactly 1;
 * - a stale `expectedRevision` throws `ConflictError` and changes nothing; concurrent writes with the same
 *   revision: exactly one wins (do it atomically, e.g. `UPDATE … WHERE id = ? AND revision = ?`);
 * - slugs are unique among pages (draft meta); `create`/`saveDraft` with a taken slug throw `ConflictError`;
 * - `publish` snapshots the current draft + meta; later drafts don't change `published`;
 * - `getBySlug(s, { published: true })` matches the *published* slug; unknown ids throw `NotFoundError` on writes;
 * - returned envelopes are copies (mutating them does not change storage);
 * - `list` is ordered by `updatedAt` desc then id, `search` matches title or slug case-insensitively, and the
 *   opaque `cursor` pages through results without gaps or duplicates;
 * - `publish` stores the draft's `components` with the snapshot (`published.components`);
 * - optional `history`: newest first, one entry per create/saveDraft/publish; `getRevision` returns that state
 *   (or throws NotFoundError when pruned/unknown). Adapters may cap history length;
 * - optional preview tokens: `createPreview` throws NotFoundError for an unknown page; `readPreview` returns
 *   null for unknown, expired, revoked and deleted pages (do not throw, and do not distinguish those cases).
 *   Store a hash of the token. `ttlMs` is an integer from 1 ms to 24 hours (default 15 minutes).
 */
export interface Storage {
  get(id: string): Promise<PageEnvelope | null>;
  getBySlug(slug: string, opts?: { published?: boolean }): Promise<PageEnvelope | null>;
  list(q?: { search?: string; cursor?: string; limit?: number }): Promise<{ items: PageSummary[]; cursor?: string }>;
  create(input: NewPage): Promise<PageEnvelope>;
  saveDraft(id: string, patch: DraftPatch, expectedRevision: number): Promise<PageEnvelope>;
  publish(id: string, expectedRevision: number, by?: string): Promise<PageEnvelope>;
  delete?(id: string): Promise<void>;
  history?(id: string, q?: { cursor?: string; limit?: number }): Promise<{ items: RevisionInfo[]; cursor?: string }>;
  getRevision?(id: string, revision: number): Promise<RevisionSnapshot>;
  /** Site theme (Phase 6c, optional): one per storage. `expectedRevision` is 0 for the first save; stale → ConflictError. */
  getTheme?(): Promise<SiteTheme | null>;
  saveTheme?(theme: Theme, expectedRevision: number, by?: string): Promise<SiteTheme>;
  /** Draft preview token (optional, #70). See the interface notes. */
  createPreview?(pageId: string, opts?: CreatePreviewOptions): Promise<PreviewGrant>;
  /** Current draft for a token, or null when the token must not reveal a draft. */
  readPreview?(token: string): Promise<PreviewAccess | null>;
  /** Drop a token. Unknown tokens are a no-op. */
  revokePreview?(token: string): Promise<void>;
}
