import { z } from "zod";
import { flattenIssues } from "./issues";
import { COLOR_TOKENS } from "./values";

/* Site theme (roadmap Phase 6c): a Zod-validated JSON document mapping 1:1 to the `--pagekit-*` CSS variables. */

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "expected #rrggbb");
const cssLen = z.string().regex(/^(0|\d+(\.\d+)?(px|rem|em))$/, "expected a length (px/rem/em)");
const fontStack = z.string().min(1).max(300).regex(/^[^;{}<>]+$/, "invalid font stack");
const shadow = z.string().max(200).regex(/^[^;{}<>]*$/, "invalid shadow");
const ms = z.number().int().min(0).max(5000);
const easing = z.string().regex(/^(linear|cubic-bezier\(\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\))$/, "expected cubic-bezier(a, b, c, d) or linear");
/** Motion tokens (#28): `--pagekit-duration-*` (ms) and `--pagekit-ease-*`. */
const DEFAULT_MOTION = {
  durations: { fast: 200, base: 300, slow: 600 },
  easings: { standard: "cubic-bezier(0.2, 0, 0, 1)", out: "cubic-bezier(0.16, 1, 0.3, 1)", "in-out": "cubic-bezier(0.65, 0, 0.35, 1)" },
};

const colorSet = z.object(Object.fromEntries(COLOR_TOKENS.map((t) => [t, hex])) as Record<(typeof COLOR_TOKENS)[number], typeof hex>);
export const SPACE_STEPS = ["1", "2", "3", "4", "6", "8", "12", "16", "24"] as const;

export const ThemeSchema = z.object({
  $schema: z.string().optional(),
  schemaVersion: z.literal(1),
  name: z.string().min(1).max(60),
  colors: z.object({ light: colorSet, dark: colorSet }),
  typography: z.object({
    sans: fontStack, serif: fontStack, mono: fontStack,
    /** Which family headings use. */
    heading: z.enum(["sans", "serif", "mono"]),
    headingWeight: z.union([z.literal(500), z.literal(600), z.literal(700), z.literal(800)]),
    /** Root text size in px. */
    baseSize: z.number().int().min(12).max(22),
  }),
  /** Spacing unit in px; step N = N × unit. */
  spacing: z.object({ unit: z.number().min(2).max(8) }),
  radius: z.object({ sm: cssLen, md: cssLen, lg: cssLen, xl: cssLen }),
  shadows: z.object({ sm: shadow, md: shadow, lg: shadow }),
  breakpoints: z.object({ sm: z.number().int().min(320).max(4000), md: z.number().int().min(320).max(4000), lg: z.number().int().min(320).max(4000) })
    .refine((b) => b.sm < b.md && b.md < b.lg, "breakpoints must increase (sm < md < lg)"),
  containers: z.object({ sm: cssLen, md: cssLen, lg: cssLen, xl: cssLen }),
  /** Optional in stored documents (themes saved before #28 get the defaults). */
  motion: z.object({ durations: z.object({ fast: ms, base: ms, slow: ms }), easings: z.object({ standard: easing, out: easing, "in-out": easing }) }).default(DEFAULT_MOTION),
});
export type Theme = z.infer<typeof ThemeSchema>;
export type ThemeColorToken = (typeof COLOR_TOKENS)[number];
export type ThemeMode = "light" | "dark";

/** JSON Schema of a theme document (for editors / CI validation of exported files). */
export const themeJsonSchema = z.toJSONSchema(ThemeSchema, { target: "draft-2020-12" });

/** Defaults: the values of tooling/tokens/tokens.css (as hex). */
export const DEFAULT_THEME: Theme = {
  schemaVersion: 1,
  name: "Default",
  colors: {
    light: { primary: "#3e5ed8", "primary-fg": "#fcfcfc", secondary: "#eff0f5", "secondary-fg": "#1d2433", accent: "#e6763c", bg: "#ffffff", fg: "#161b26", muted: "#f4f5f7", "muted-fg": "#5f6571", surface: "#fafafb", border: "#e3e5e9" },
    dark: { primary: "#7f97f5", "primary-fg": "#0b0f17", secondary: "#262b36", "secondary-fg": "#f0f0f0", accent: "#e6763c", bg: "#0e121b", fg: "#f2f2f2", muted: "#1c212c", "muted-fg": "#a7abb6", surface: "#161a24", border: "#303541" },
  },
  typography: { sans: "ui-sans-serif, system-ui, sans-serif", serif: "ui-serif, Georgia, serif", mono: "ui-monospace, SFMono-Regular, Menlo, monospace", heading: "sans", headingWeight: 600, baseSize: 16 },
  spacing: { unit: 4 },
  radius: { sm: "0.25rem", md: "0.5rem", lg: "0.75rem", xl: "1rem" },
  shadows: { sm: "0 1px 2px rgb(0 0 0 / 0.06)", md: "0 4px 12px rgb(0 0 0 / 0.08)", lg: "0 12px 32px rgb(0 0 0 / 0.12)" },
  breakpoints: { sm: 640, md: 768, lg: 1024 },
  containers: { sm: "40rem", md: "48rem", lg: "64rem", xl: "80rem" },
  motion: DEFAULT_MOTION,
};

const withColors = (name: string, light: Partial<Theme["colors"]["light"]>, dark: Partial<Theme["colors"]["dark"]>, rest: Partial<Omit<Theme, "colors">> = {}): Theme => ({
  ...DEFAULT_THEME, ...rest, name,
  colors: { light: { ...DEFAULT_THEME.colors.light, ...light }, dark: { ...DEFAULT_THEME.colors.dark, ...dark } },
});
export const THEME_PRESETS: Record<string, Theme> = {
  default: DEFAULT_THEME,
  ocean: withColors("Ocean", { primary: "#0e7490", accent: "#f59e0b", secondary: "#e0f2fe", "secondary-fg": "#0c4a6e" }, { primary: "#22d3ee", "primary-fg": "#062029", accent: "#fbbf24", bg: "#071a23", surface: "#0b2330", muted: "#10293a", border: "#1d3b4d", secondary: "#123145" }, { radius: { sm: "0.375rem", md: "0.75rem", lg: "1rem", xl: "1.5rem" } }),
  forest: withColors("Forest", { primary: "#15803d", accent: "#b45309", secondary: "#ecfdf5", "secondary-fg": "#14532d", bg: "#fdfdf8", surface: "#f7f7ef" }, { primary: "#4ade80", "primary-fg": "#052e16", accent: "#f59e0b", bg: "#0b1510", surface: "#111d16", muted: "#16241b", border: "#25392c", secondary: "#173022" }, {
    typography: { ...DEFAULT_THEME.typography, heading: "serif", headingWeight: 600 },
  }),
  sunset: withColors("Sunset", { primary: "#be185d", accent: "#ea580c", secondary: "#fdf2f8", "secondary-fg": "#831843" }, { primary: "#f472b6", "primary-fg": "#2a0718", accent: "#fb923c", bg: "#1a0d14", surface: "#22121b", muted: "#2b1622", border: "#432536", secondary: "#3a1a2c" }, { radius: { sm: "0.5rem", md: "1rem", lg: "1.25rem", xl: "2rem" } }),
  mono: withColors("Mono", { primary: "#111111", "primary-fg": "#ffffff", accent: "#111111", secondary: "#f2f2f2", "secondary-fg": "#111111" }, { primary: "#f5f5f5", "primary-fg": "#0a0a0a", accent: "#f5f5f5", bg: "#0a0a0a", surface: "#121212", muted: "#1a1a1a", border: "#2a2a2a", secondary: "#1f1f1f" }, {
    typography: { ...DEFAULT_THEME.typography, heading: "mono", headingWeight: 600 },
    radius: { sm: "0", md: "0", lg: "0", xl: "0" },
    shadows: { sm: "none", md: "none", lg: "none" },
  }),
};

/** Parse/validate a theme document (e.g. an imported JSON file). Throws a readable error listing every issue. */
export function parseTheme(input: unknown): Theme {
  const r = ThemeSchema.safeParse(typeof input === "string" ? safeJson(input) : input);
  if (r.success) { const { $schema: _s, ...t } = r.data; return t as Theme; }
  throw new Error(`Invalid theme:\n${flattenIssues(r.error.issues as never).map((i) => `- ${i.path || "(root)"}: ${i.message}`).join("\n")}`);
}
function safeJson(s: string): unknown {
  try { return JSON.parse(s); } catch { throw new Error("Invalid theme: not valid JSON"); }
}
/** Pretty JSON for export (with `$schema` hint). */
export const themeToJson = (t: Theme) => `${JSON.stringify({ $schema: "https://pagekit.dev/schema/theme.v1.json", ...t }, null, 2)}\n`;

/** The `--pagekit-*` variables for one mode (colours of that mode + every non-colour token). */
export function themeVars(t: Theme, mode: ThemeMode = "light"): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, c] of Object.entries(t.colors[mode])) v[`--pagekit-color-${k}`] = c;
  v["--pagekit-font-sans"] = t.typography.sans;
  v["--pagekit-font-serif"] = t.typography.serif;
  v["--pagekit-font-mono"] = t.typography.mono;
  v["--pagekit-font-heading"] = `var(--pagekit-font-${t.typography.heading})`;
  v["--pagekit-heading-weight"] = String(t.typography.headingWeight);
  v["--pagekit-text-base"] = `${t.typography.baseSize}px`;
  v["--pagekit-space-0"] = "0px";
  for (const s of SPACE_STEPS) v[`--pagekit-space-${s}`] = `${(Number(s) * t.spacing.unit) / 16}rem`;
  for (const [k, r] of Object.entries(t.radius)) v[`--pagekit-radius-${k}`] = r;
  for (const [k, s] of Object.entries(t.shadows)) v[`--pagekit-shadow-${k}`] = s;
  for (const [k, c] of Object.entries(t.containers)) v[`--pagekit-container-${k}`] = c;
  for (const [k, b] of Object.entries(t.breakpoints)) v[`--pagekit-breakpoint-${k}`] = `${b}px`;
  const motion = t.motion ?? DEFAULT_MOTION;
  for (const [k, d] of Object.entries(motion.durations)) v[`--pagekit-duration-${k}`] = `${d}ms`;
  for (const [k, e] of Object.entries(motion.easings)) v[`--pagekit-ease-${k}`] = e;
  return v;
}

/**
 * A CSS block hosts can inline (no rebuild): light variables on `selector`, dark colours on
 * `selector[data-theme=dark]` (the root carries `data-theme`). Default selector `.pagekit__root`.
 */
export function themeToCss(t: Theme, selector = ".pagekit__root"): string {
  const block = (sel: string, vars: Record<string, string>) => `${sel} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}`;
  const dark = Object.fromEntries(Object.entries(t.colors.dark).map(([k, c]) => [`--pagekit-color-${k}`, c]));
  return `${block(selector, themeVars(t, "light"))}\n${block(`${selector}[data-theme="dark"]`, dark)}\n`;
}

/**
 * Tailwind v4 `@theme` block for a HOST build with this theme's static values (breakpoints can't be variables in
 * media queries). Pair with `@pagekitjs/blocks/theme.css` for the `pk-*` colour/font/radius utilities.
 */
export function themeToTailwind(t: Theme): string {
  return `@theme {\n${Object.entries(t.breakpoints).map(([k, b]) => `  --breakpoint-pk-${k}: ${b}px;`).join("\n")}\n}\n`;
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}
/** Foreground/background pairs the theme panel checks (text pairs need 4.5:1). */
export const CONTRAST_PAIRS: Array<[ThemeColorToken, ThemeColorToken]> = [["fg", "bg"], ["muted-fg", "bg"], ["muted-fg", "muted"], ["fg", "surface"], ["primary-fg", "primary"], ["secondary-fg", "secondary"]];
