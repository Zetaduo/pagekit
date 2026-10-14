/* Pure value shapes + CSS helpers shared by @pagekitjs/fields (editor UIs, schemas) and @pagekitjs/blocks (render).
   No React, no DOM: safe in RSC and any server runtime. */

/* ---------- color ---------- */
/** Semantic site colour tokens (`--pagekit-color-<name>`). */
export const COLOR_TOKENS = ["primary", "primary-fg", "secondary", "secondary-fg", "accent", "bg", "fg", "muted", "muted-fg", "surface", "border"] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];
/** A colour value: `#rgb[a]`/`#rrggbb[aa]`, or a token reference `token:primary`. */
export type ColorValue = string;
/** `token:primary` → `var(--pagekit-color-primary)`; hex passes through; empty → undefined. */
export function colorCss(v: ColorValue | null | undefined): string | undefined {
  if (!v) return undefined;
  if (v.startsWith("token:")) return `var(--pagekit-color-${v.slice(6)})`;
  return v;
}

/* ---------- spacing ---------- */
export const SPACE_KEYS = ["0", "1", "2", "3", "4", "6", "8", "12", "16", "24"] as const;
export type SpaceKey = (typeof SPACE_KEYS)[number];
/** A side is a token step, or `auto` (margins only). */
export type SpaceSide = SpaceKey | "auto";
export interface SpacingSides { top: SpaceSide; right: SpaceSide; bottom: SpaceSide; left: SpaceSide }
export interface SpacingValue { margin?: SpacingSides; padding?: SpacingSides }
const SIDES = ["top", "right", "bottom", "left"] as const;
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** `{ padding: { top: "4", … } }` → `{ paddingTop: "var(--pagekit-space-4)", … }`. */
export function spacingStyle(v: SpacingValue | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const ring of ["margin", "padding"] as const) {
    const s = v?.[ring];
    if (!s) continue;
    for (const side of SIDES) out[`${ring}${cap(side)}`] = s[side] === "auto" ? "auto" : `var(--pagekit-space-${s[side]})`;
  }
  return out;
}

/* ---------- typography ---------- */
export const FONT_FAMILIES = ["sans", "serif", "mono", "heading"] as const;
export const FONT_SIZES = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl"] as const;
export const FONT_WEIGHTS = [300, 400, 500, 600, 700, 800] as const;
export const LINE_HEIGHTS = ["none", "tight", "snug", "normal", "relaxed", "loose"] as const;
export const LETTER_SPACINGS = ["tighter", "tight", "normal", "wide", "wider"] as const;
export interface TypographyValue {
  preset?: keyof typeof TYPE_PRESETS;
  family?: (typeof FONT_FAMILIES)[number];
  size?: (typeof FONT_SIZES)[number];
  weight?: (typeof FONT_WEIGHTS)[number];
  lineHeight?: (typeof LINE_HEIGHTS)[number];
  letterSpacing?: (typeof LETTER_SPACINGS)[number];
  italic?: boolean;
  uppercase?: boolean;
}
const SIZE_REM: Record<string, string> = { xs: "0.75rem", sm: "0.875rem", base: "1rem", lg: "1.125rem", xl: "1.25rem", "2xl": "1.5rem", "3xl": "1.875rem", "4xl": "2.25rem", "5xl": "3rem", "6xl": "3.75rem" };
const LH: Record<string, string> = { none: "1", tight: "1.15", snug: "1.3", normal: "1.5", relaxed: "1.65", loose: "2" };
const LS: Record<string, string> = { tighter: "-0.04em", tight: "-0.02em", normal: "0", wide: "0.02em", wider: "0.06em" };
/** Token presets (heading/body styles); explicit properties override the preset. */
export const TYPE_PRESETS = {
  display: { family: "heading", size: "6xl", weight: 700, lineHeight: "none", letterSpacing: "tighter" },
  h1: { family: "heading", size: "5xl", weight: 700, lineHeight: "tight", letterSpacing: "tight" },
  h2: { family: "heading", size: "4xl", weight: 700, lineHeight: "tight", letterSpacing: "tight" },
  h3: { family: "heading", size: "2xl", weight: 600, lineHeight: "snug" },
  lead: { family: "sans", size: "xl", weight: 400, lineHeight: "relaxed" },
  body: { family: "sans", size: "base", weight: 400, lineHeight: "relaxed" },
  small: { family: "sans", size: "sm", weight: 400, lineHeight: "normal" },
  eyebrow: { family: "sans", size: "sm", weight: 600, lineHeight: "normal", letterSpacing: "wider", uppercase: true },
} as const satisfies Record<string, Omit<TypographyValue, "preset">>;
/** Resolve preset + overrides into inline CSS (token variables for families). */
export function typographyStyle(v: TypographyValue | null | undefined): Record<string, string | number> {
  if (!v) return {};
  const t: TypographyValue = { ...(v.preset ? TYPE_PRESETS[v.preset] : {}), ...v };
  const out: Record<string, string | number> = {};
  if (t.family) out.fontFamily = `var(--pagekit-font-${t.family})`;
  if (t.size) out.fontSize = SIZE_REM[t.size]!;
  if (t.weight) out.fontWeight = t.weight;
  if (t.lineHeight) out.lineHeight = LH[t.lineHeight]!;
  if (t.letterSpacing) out.letterSpacing = LS[t.letterSpacing]!;
  if (t.italic) out.fontStyle = "italic";
  if (t.uppercase) out.textTransform = "uppercase";
  return out;
}

/* ---------- responsive ---------- */
export const BREAKPOINTS = { sm: 640, md: 768, lg: 1024 } as const;
export type Breakpoint = keyof typeof BREAKPOINTS;
/** A per-breakpoint value (mobile first): `base` always, `sm`/`md`/`lg` override from that width up. */
export interface Responsive<V> { base: V; sm?: V; md?: V; lg?: V }
export const isResponsive = <V,>(v: unknown): v is Responsive<V> => !!v && typeof v === "object" && "base" in (v as object);
/** Accept a plain value or a responsive one. */
export const toResponsive = <V,>(v: V | Responsive<V>): Responsive<V> => (isResponsive<V>(v) ? v : { base: v });
/** The effective value at a viewport width (editor previews, tests). */
export function valueAt<V>(v: V | Responsive<V>, width: number): V {
  const r = toResponsive(v);
  let out = r.base;
  for (const bp of ["sm", "md", "lg"] as const) if (width >= BREAKPOINTS[bp] && r[bp] !== undefined) out = r[bp]!;
  return out;
}
/**
 * CSS custom properties for a responsive value: `--{name}` (base) and `--{name}-sm|md|lg` (only set ones).
 * Block CSS reads them through `.pk-r` media rules (see @pagekitjs/blocks `blocks.css`). `map` turns a value into CSS.
 */
export function responsiveVars<V>(name: string, v: V | Responsive<V> | undefined, map: (x: V) => string = String): Record<string, string> {
  if (v === undefined || v === null) return {};
  const r = toResponsive(v as V | Responsive<V>);
  const out: Record<string, string> = { [`--${name}`]: map(r.base) };
  for (const bp of ["sm", "md", "lg"] as const) if (r[bp] !== undefined) out[`--${name}-${bp}`] = map(r[bp]!);
  return out;
}

/* ---------- gradient ---------- */
export interface GradientStop { color: ColorValue; at: number }
export interface GradientValue { kind: "linear" | "radial"; angle: number; stops: GradientStop[] }
export function gradientCss(g: GradientValue | null | undefined): string | undefined {
  if (!g || g.stops.length < 2) return undefined;
  const stops = [...g.stops].sort((a, b) => a.at - b.at).map((s) => `${colorCss(s.color) ?? "transparent"} ${Math.max(0, Math.min(100, s.at))}%`).join(", ");
  return g.kind === "radial" ? `radial-gradient(circle, ${stops})` : `linear-gradient(${g.angle}deg, ${stops})`;
}

/* ---------- shadow ---------- */
export const SHADOW_TOKENS = ["none", "sm", "md", "lg"] as const;
export interface ShadowLayer { x: number; y: number; blur: number; spread: number; color: ColorValue; inset?: boolean }
/** A token (`"md"` → `var(--pagekit-shadow-md)`) or custom layers. */
export type ShadowValue = (typeof SHADOW_TOKENS)[number] | { layers: ShadowLayer[] };
export function shadowCss(s: ShadowValue | null | undefined): string | undefined {
  if (!s) return undefined;
  if (typeof s === "string") return s === "none" ? "none" : `var(--pagekit-shadow-${s})`;
  if (!s.layers.length) return "none";
  return s.layers.map((l) => `${l.inset ? "inset " : ""}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${colorCss(l.color) ?? "rgb(0 0 0 / 0.15)"}`).join(", ");
}

/* ---------- media ---------- */
export interface FocalPoint { x: number; y: number }
/** `mediaId`: the library item this came from (optional; set by the media modal, dropped when the URL is edited by hand). */
export interface MediaValue { src: string; alt?: string; width?: number; height?: number; focal?: FocalPoint; mediaId?: string }
/** `object-position` for a focal point (percentages, default centre). */
export const focalPosition = (f: FocalPoint | undefined): string => `${Math.round((f?.x ?? 0.5) * 100)}% ${Math.round((f?.y ?? 0.5) * 100)}%`;

/* ---------- link ---------- */
/**
 * `ref` (#36): the provider entity this link was picked from. `href` stays the rendered source of truth;
 * `resolveLinks` / `resolvePage({ links })` can refresh it from the provider (renamed slugs).
 */
export interface LinkValue { href: string; target?: "_self" | "_blank"; rel?: string; anchor?: string; title?: string; ref?: LinkRef }
/** A provider entity: `{ provider: "products", id: "p_42" }`. */
export interface LinkRef { provider: string; id: string }
const SAFE_HREF = /^(https?:|mailto:|tel:|\/|#)/i;
export const isSafeHref = (href: string) => SAFE_HREF.test(href.trim());
/** Anchor props for a link value: safe href only, `#anchor` appended, `noopener noreferrer` for new tabs. */
export function linkProps(v: LinkValue | null | undefined): { href?: string; target?: string; rel?: string; title?: string } {
  if (!v?.href && !v?.anchor) return {};
  const base = v.href && isSafeHref(v.href) ? v.href : v.href ? "#" : "";
  const href = v.anchor ? `${base.replace(/#.*$/, "")}#${v.anchor.replace(/^#/, "")}` : base;
  const rel = [v.rel, v.target === "_blank" ? "noopener noreferrer" : ""].filter(Boolean).join(" ").trim();
  return { href, ...(v.target === "_blank" ? { target: "_blank" } : {}), ...(rel ? { rel: [...new Set(rel.split(/\s+/))].join(" ") } : {}), ...(v.title ? { title: v.title } : {}) };
}

/* ---------- date ---------- */
/** Locale-aware display of an ISO date / datetime value (UTC-safe for date-only values). */
export function formatDate(iso: string | null | undefined, locale?: string, withTime = false): string {
  if (!iso) return "";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const d = new Date(dateOnly ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", ...(withTime && !dateOnly ? { timeStyle: "short" } : {}), ...(dateOnly ? { timeZone: "UTC" } : {}) }).format(d);
}

/* ---------- placeholder images (empty image src) ---------- */

/** What a block asks for when its image is empty: a size matching its aspect ratio and a short label. */
export interface PlaceholderImageRequest { width: number; height: number; text?: string }
/** Builds a placeholder image URL for a request. */
export type PlaceholderImageUrl = (req: PlaceholderImageRequest) => string;
export interface PlaceholderImageOptions {
  /** URL builder (default {@link placeholderSrc}: inline SVG, no network). */
  url?: PlaceholderImageUrl;
  /** "all" (default): editor and public render. "editor": only while editing (public pages keep the empty state). */
  scope?: "all" | "editor";
}
/**
 * `metadata.placeholderImage` on `<PageRender>` / `<PageEditor>`: `true`/omitted = built-in SVG everywhere,
 * `false` = off, a function = custom URL builder, or options.
 */
export type PlaceholderImageSetting = boolean | PlaceholderImageUrl | PlaceholderImageOptions;

const xmlEscape = (t: string) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Built-in placeholder: a tiny, deterministic SVG data URI (network-free, SSR-safe) showing `text` or
 * the dimensions ("1200 × 675") on neutral greys.
 */
export function placeholderSrc({ width, height, text }: PlaceholderImageRequest): string {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const label = xmlEscape(text ?? `${w} × ${h}`);
  const fs = Math.max(10, Math.round(Math.min(w, h) / 10));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#e5e7eb"/><text x="50%" y="50%" fill="#6b7280" font-family="system-ui,sans-serif" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Placeholder src for an empty image, or null when the setting disables it (for this mode). */
export function placeholderImageSrc(setting: PlaceholderImageSetting | null | undefined, req: PlaceholderImageRequest, editing = false): string | null {
  if (setting === false) return null;
  if (typeof setting === "function") return setting(req);
  const o: PlaceholderImageOptions = setting && typeof setting === "object" ? setting : {};
  if (o.scope === "editor" && !editing) return null;
  return (o.url ?? placeholderSrc)(req);
}

/** Pixel size for a CSS aspect ratio ("16/9", "1/1"; "auto" → 16/9) at a given width. */
export function placeholderSize(aspect: string, width = 1200): { width: number; height: number } {
  const m = /^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(aspect);
  const r = m ? Number(m[1]) / Number(m[2]) : 16 / 9;
  return { width, height: Math.round(width / r) };
}
