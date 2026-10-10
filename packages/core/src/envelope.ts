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
  /** `components`: component versions of the snapshot (so a later migrated draft doesn't skip migrating it). */
  published?: { data: D; meta: PageMeta; at: string; by?: string; revision: number; components?: Record<string, number> };
  revision: number;
  updatedAt: string;
  updatedBy?: string;
}

export const ENVELOPE_SCHEMA_VERSION = 1 as const;

/** Puck data-model version pagekit writes (`envelope.puck`). */
export const PUCK_DATA_VERSION = "0.23.0";

/**
 * Typed pages: `pagekit generate` augments this with `declare module "@pagekitjs/core" { interface Register { props: PagekitProps } }`.
 * Without augmentation everything stays loosely typed.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Register {}

type AnyProps = Record<string, unknown>;
/** Mapped copy: turns interfaces into type literals (assignable to index signatures). */
type Loose<T> = { [K in keyof T]: T[K] };
/** `{ Hero: { title: string }, … }` from the Register, or a loose map. */
export type RegisteredProps = Register extends { props: infer P extends object } ? { [K in keyof P]: Loose<P[K]> } : Record<string, AnyProps>;
export type RegisteredComponentName = Extract<keyof RegisteredProps, string>;
/** A node of the page tree, discriminated by `type` when registered. */
export type PagekitNode = {
  [K in RegisteredComponentName]: { type: K; props: RegisteredProps[K] & { id: string }; readOnly?: Record<string, boolean> };
}[RegisteredComponentName];
/** Puck `Data` typed with the registered props. */
export type PagekitData = Data<{ [K in RegisteredComponentName]: RegisteredProps[K] & { id: string } }>;
export type TypedPageEnvelope = PageEnvelope<PagekitData>;
