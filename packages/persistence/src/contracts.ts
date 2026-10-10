import type { Data, PageEnvelope, PageMeta } from "@pagekit/core";

export interface PageSummary { id: string; title: string; slug: string; updatedAt: string }
export interface NewPage { title: string; slug: string; template?: string; data?: Data }
export interface DraftPatch { data: Data; meta?: Partial<PageMeta> }

/** What the editor needs, client side (roadmap §11.2). */
export interface Transport {
  load(id: string): Promise<PageEnvelope>;
  saveDraft(id: string, input: { data: Data; meta?: Partial<PageMeta>; revision: number }): Promise<{ revision: number; updatedAt: string }>;
  publish(id: string, input: { data?: Data; meta?: Partial<PageMeta>; revision: number }): Promise<{ revision: number; publishedAt: string }>;
  listPages?(q?: { search?: string }): Promise<Array<{ id: string; title: string; slug: string }>>;
  create?(input: NewPage): Promise<PageEnvelope>;
  uploadAsset?(file: File): Promise<AssetResult>;
}

export interface AssetResult { src: string; width?: number; height?: number; alt?: string }

/** Where uploaded assets go (server side or in-process). The reference HTTP protocol exposes it as `POST /assets`. */
export interface AssetStore {
  upload(file: File): Promise<AssetResult>;
}

/** What a backend needs, server side or in-process (roadmap §11.3). */
export interface Storage {
  get(id: string): Promise<PageEnvelope | null>;
  getBySlug(slug: string, opts?: { published?: boolean }): Promise<PageEnvelope | null>;
  list(q?: { search?: string; cursor?: string; limit?: number }): Promise<{ items: PageSummary[]; cursor?: string }>;
  create(input: NewPage): Promise<PageEnvelope>;
  saveDraft(id: string, patch: DraftPatch, expectedRevision: number): Promise<PageEnvelope>;
  publish(id: string, expectedRevision: number, by?: string): Promise<PageEnvelope>;
  delete?(id: string): Promise<void>;
}
