import type { Data } from "@puckeditor/core";

export interface PageMeta {
  title: string;
  slug: string;
  seo?: Record<string, unknown>;
  [k: string]: unknown;
}

/** Storage format for a page (roadmap §11.1). */
export interface PageEnvelope<D = Data> {
  id: string;
  schemaVersion: 1;
  puck: string;
  components: Record<string, number>;
  meta: PageMeta;
  draft: D;
  published?: { data: D; meta: PageMeta; at: string; by?: string; revision: number };
  revision: number;
  updatedAt: string;
  updatedBy?: string;
}

export const ENVELOPE_SCHEMA_VERSION = 1 as const;
