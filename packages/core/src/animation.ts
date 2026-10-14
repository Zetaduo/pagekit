/**
 * Animation values (#27): the `animation` field stores an {@link AnimationValue}; blocks spread
 * {@link animationAttrs} on an element (data attributes + CSS variables, no JS). The CSS runtime lives in
 * `@pagekitjs/blocks` (native scroll-driven animations under `prefers-reduced-motion: no-preference`).
 */
export const ANIMATION_PRESETS = ["none", "fade-in", "fade-up", "fade-down", "zoom-in", "slide-left", "slide-right", "blur-in"] as const;
export type AnimationPreset = (typeof ANIMATION_PRESETS)[number];
export const ANIMATION_TRIGGERS = ["load", "in-view", "scroll"] as const;
export type AnimationTrigger = (typeof ANIMATION_TRIGGERS)[number];
export const HOVER_EFFECTS = ["none", "lift", "grow", "glow", "tilt"] as const;
export type HoverEffect = (typeof HOVER_EFFECTS)[number];
export const TAP_EFFECTS = ["none", "press", "shrink"] as const;
export type TapEffect = (typeof TAP_EFFECTS)[number];

/** Easing presets → CSS timing functions (also emitted as `--pagekit-ease-*` theme tokens). */
export const EASINGS = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  out: "cubic-bezier(0.16, 1, 0.3, 1)",
  "in-out": "cubic-bezier(0.65, 0, 0.35, 1)",
  linear: "linear",
  back: "cubic-bezier(0.34, 1.56, 0.64, 1)",
} as const;
export type EasingPreset = keyof typeof EASINGS;

export interface AnimationValue {
  preset: AnimationPreset;
  /** When the entrance plays (default "in-view"). */
  trigger?: AnimationTrigger;
  /** ms (default 600; 0–5000). Scroll-driven triggers follow scroll position instead. */
  duration?: number;
  /** ms (default 0; 0–5000). */
  delay?: number;
  /** An {@link EASINGS} key or a `cubic-bezier(a, b, c, d)` string. */
  easing?: EasingPreset | string;
  /** ms between children for blocks that stagger their items (0 = all together). */
  stagger?: number;
  /** Parallax speed for the block's media layer, -1…1 (0 = off). */
  parallax?: number;
  hover?: HoverEffect;
  tap?: TapEffect;
  /** Spring physics for hover/tap (opt-in: lazily loads a small `motion` island). */
  spring?: boolean;
}

export const DEFAULT_ANIMATION: Required<Omit<AnimationValue, "spring">> & { spring: boolean } = {
  preset: "none", trigger: "in-view", duration: 600, delay: 0, easing: "out", stagger: 0, parallax: 0, hover: "none", tap: "none", spring: false,
};

const BEZIER = /^cubic-bezier\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*\)$/;
const clamp = (n: unknown, lo: number, hi: number, d: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d);
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);

/** Parse a `cubic-bezier()` string into its 4 numbers (x values clamped to 0–1), or null. */
export function parseBezier(s: unknown): [number, number, number, number] | null {
  const m = typeof s === "string" ? BEZIER.exec(s.trim()) : null;
  if (!m) return null;
  const [a, b, c, d] = m.slice(1).map(Number) as [number, number, number, number];
  return [clamp(a, 0, 1, 0), clamp(b, -2, 3, 0), clamp(c, 0, 1, 1), clamp(d, -2, 3, 1)];
}
/** CSS timing function for an easing value (unknown input → the "out" preset). */
export function easingCss(e: unknown): string {
  if (typeof e === "string" && e in EASINGS) return EASINGS[e as EasingPreset];
  const b = parseBezier(e);
  return b ? `cubic-bezier(${b.join(", ")})` : EASINGS.out;
}

/** Normalise untrusted stored input (unknown enums → defaults, numbers clamped). Null for "no animation at all". */
export function normalizeAnimation(v: unknown): Required<AnimationValue> | null {
  if (!v || typeof v !== "object") return null;
  const a = v as Record<string, unknown>;
  const out: Required<AnimationValue> = {
    preset: pick(ANIMATION_PRESETS, a.preset, "none"),
    trigger: pick(ANIMATION_TRIGGERS, a.trigger, "in-view"),
    duration: Math.round(clamp(a.duration, 0, 5000, 600)),
    delay: Math.round(clamp(a.delay, 0, 5000, 0)),
    easing: typeof a.easing === "string" && (a.easing in EASINGS || parseBezier(a.easing)) ? a.easing : "out",
    stagger: Math.round(clamp(a.stagger, 0, 1000, 0)),
    parallax: Math.round(clamp(a.parallax, -1, 1, 0) * 100) / 100,
    hover: pick(HOVER_EFFECTS, a.hover, "none"),
    tap: pick(TAP_EFFECTS, a.tap, "none"),
    spring: a.spring === true,
  };
  return out.preset === "none" && out.hover === "none" && out.tap === "none" && out.parallax === 0 ? null : out;
}

export type AnimationAttrs = Record<`data-pk-${string}`, string | undefined> & { style: Record<string, string> };

/**
 * Server-safe attributes for an animated element: `data-pk-anim` (+ trigger, hover, tap, spring, stagger) and
 * `--pk-anim-*` variables. Spread on the element and merge `style`. Without CSS support, JS or under reduced
 * motion the element simply renders in its final state. `{ stagger: true }` animates `[data-pk-anim-item]`
 * children (see {@link animationItemAttrs}) instead of the element itself. Parallax is NOT applied here: put
 * {@link parallaxAttrs} on the layer that should move.
 */
export function animationAttrs(value: unknown, opts: { stagger?: boolean; interactions?: boolean } = {}): AnimationAttrs {
  const a = normalizeAnimation(value);
  if (!a) return { style: {} };
  const anim = a.preset !== "none";
  const style: Record<string, string> = {};
  if (anim) {
    if (a.duration !== 600) style["--pk-anim-dur"] = `${a.duration}ms`;
    if (a.delay) style["--pk-anim-delay"] = `${a.delay}ms`;
    if (a.easing !== "out") style["--pk-anim-ease"] = easingCss(a.easing);
    if (opts.stagger && a.stagger) style["--pk-anim-stagger"] = `${a.stagger}ms`;
  }
  return {
    "data-pk-anim": anim ? a.preset : undefined,
    "data-pk-trigger": anim ? a.trigger : undefined,
    "data-pk-stagger": anim && opts.stagger ? "" : undefined,
    ...(opts.interactions === false ? {} : interactionAttrs(a)),
    style,
  };
}

/**
 * Only the hover/tap micro-interaction attributes of a value, for blocks that apply them per item (cards) while the
 * entrance goes on the container: `animationAttrs(v, { stagger: true, interactions: false })` + this on each item.
 */
export function interactionAttrs(value: unknown): Record<"data-pk-hover" | "data-pk-tap" | "data-pk-spring", string | undefined> {
  const a = normalizeAnimation(value);
  return {
    "data-pk-hover": a && a.hover !== "none" ? a.hover : undefined,
    "data-pk-tap": a && a.tap !== "none" ? a.tap : undefined,
    "data-pk-spring": a?.spring && (a.hover !== "none" || a.tap !== "none") ? "" : undefined,
  };
}

/**
 * Attributes for the i-th child of a staggering element (`animationAttrs(v, { stagger: true })`). Pass the value as
 * the second argument to get nothing when it has no entrance.
 */
export function animationItemAttrs(index: number, value?: unknown): { "data-pk-anim-item"?: string; style: Record<string, string> } {
  if (arguments.length > 1 && (normalizeAnimation(value)?.preset ?? "none") === "none") return { style: {} };
  return { "data-pk-anim-item": "", style: index ? { "--pk-anim-i": String(Math.max(0, Math.min(50, Math.floor(index)))) } : {} };
}

/** Attributes for a parallax layer (scroll-driven, CSS only). Empty when parallax is 0. */
export function parallaxAttrs(value: unknown): { "data-pk-parallax"?: string; style: Record<string, string> } {
  const p = normalizeAnimation(value)?.parallax ?? 0;
  return p ? { "data-pk-parallax": "", style: { "--pk-parallax": String(p) } } : { style: {} };
}
