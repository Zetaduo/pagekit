import type { CSSProperties } from "react";
import { twMerge } from "tailwind-merge";
import { linkProps, safeLinkResolution, type LinkResolution, type PagekitAdapters, type LinkValue } from "@pagekitjs/core";

/** Merge class lists; later classes win (user `className` passthrough). Literal classes only (Tailwind scanner). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return twMerge(parts.filter(Boolean).join(" "));
}

export { opts, sizeOptions, alignOptions, toneOptions, section, motionField, toggle, responsiveSelect, columnOptions, ctaFields, type Size, type Align, type Tone } from "./schema-options";
import { type Size, type Align, type Tone } from "./schema-options";

export const textAlign: Record<Align, string> = { left: "text-left", center: "text-center", right: "text-right" };

export const toneClass: Record<Tone, string> = {
  none: "",
  bg: "bg-pk-bg text-pk-fg",
  muted: "bg-pk-muted text-pk-fg",
  surface: "bg-pk-surface text-pk-fg",
  primary: "bg-pk-primary text-pk-primary-fg",
  secondary: "bg-pk-secondary text-pk-secondary-fg",
};

export const gapClass: Record<Size, string> = { none: "gap-0", sm: "gap-2", md: "gap-4", lg: "gap-8", xl: "gap-12" };

/** Merge `animationAttrs()` output with a block's own style. */
export const withStyle = <A extends { style: Record<string, string> }>(a: A, style?: object): Omit<A, "style"> & { style: CSSProperties } =>
  ({ ...a, style: { ...(style ?? {}), ...a.style } as CSSProperties });

/** Values of the @pagekitjs/fields `image` / `link` field types (shapes live in @pagekitjs/core). */
export type { MediaValue as ImageValue, LinkValue } from "@pagekitjs/core";
import type { Responsive } from "@pagekitjs/core";

/**
 * Responsive CSS variables for a value: `--{n}` plus `--{n}-sm|md|lg`. Unset breakpoints are written as `initial`
 * (guaranteed-invalid) so a nested block never inherits its ancestor's override and `var(…, fallback)` cascades
 * mobile-first. Pair with the literal `rcols` / similar classes below.
 */
export function rvars<V>(n: string, v: V | Responsive<V> | null | undefined, map: (x: V) => string = String): Record<string, string> {
  if (v === undefined || v === null) return {};
  const r = (typeof v === "object" && "base" in (v as object) ? v : { base: v }) as Responsive<V>;
  const out: Record<string, string> = { [`--${n}`]: map(r.base) };
  for (const bp of ["sm", "md", "lg"] as const) out[`--${n}-${bp}`] = r[bp] === undefined ? "initial" : map(r[bp]!);
  return out;
}
/** Grid columns driven by `rvars("pk-c", columns)`. */
export const rcols =
  "grid grid-cols-[repeat(var(--pk-c,1),minmax(0,1fr))] sm:grid-cols-[repeat(var(--pk-c-sm,var(--pk-c,1)),minmax(0,1fr))] md:grid-cols-[repeat(var(--pk-c-md,var(--pk-c-sm,var(--pk-c,1))),minmax(0,1fr))] lg:grid-cols-[repeat(var(--pk-c-lg,var(--pk-c-md,var(--pk-c-sm,var(--pk-c,1)))),minmax(0,1fr))]";

/**
 * Host-injected components via `<Render metadata={{ components: { Image, Link } }}>`.
 * @deprecated since 0.3.0. Prefer adapters: `LinkAdapter` (`metadata.pagekitAdapters.link`) for navigation
 * and `metadata.pagekitAdapters` for the rest. `Image` still reads this until a later phase. Passing
 * `metadata.components` keeps working.
 */
export interface InjectedComponents {
  Image?: React.ComponentType<{ src: string; alt: string; width?: number; height?: number; className?: string; style?: React.CSSProperties }>;
  Link?: React.ComponentType<{ href: string; target?: string; rel?: string; title?: string; className?: string; children?: React.ReactNode }>;
}
/** @deprecated since 0.3.0. Use {@link resolveHostLink} for links. Images still come from `metadata.components`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const injected = (puck: any): InjectedComponents => (puck?.metadata?.components ?? {}) as InjectedComponents;

/**
 * Resolve a stored link for render. Uses `LinkAdapter` when the page metadata carries `pagekitAdapters`
 * (set by `<PageRender>` and `<PageEditor>`), and falls back to a safe `<a>` plus the deprecated
 * `metadata.components.Link` when the adapter doesn't supply its own component.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function resolveHostLink(value: LinkValue | null | undefined, puck: any): LinkResolution {
  const metadata = (puck?.metadata ?? {}) as { pagekitAdapters?: PagekitAdapters; pagekitMode?: string; components?: InjectedComponents };
  const legacy = metadata.components ?? {};
  const mode = metadata.pagekitMode === "draft" ? "draft" : "published";
  const raw = metadata.pagekitAdapters?.link
    ? metadata.pagekitAdapters.link.resolve(value, { mode, metadata: puck?.metadata })
    : fallbackLink(value);
  const resolved = safeLinkResolution(raw);
  return { ...resolved, ...(resolved.Link || !legacy.Link ? {} : { Link: legacy.Link }) };
}

function fallbackLink(value: LinkValue | null | undefined): LinkResolution {
  const lp = linkProps(value);
  const out: LinkResolution = { href: lp.href ?? "" };
  if (lp.target) out.target = lp.target;
  if (lp.rel) out.rel = lp.rel;
  if (lp.title) out.title = lp.title;
  return out;
}
