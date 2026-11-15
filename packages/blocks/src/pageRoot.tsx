import { PAGEKIT_SCOPE_CLASS, RENDERS_SCOPE, themeVars, type PagekitAdapters, type Theme } from "@pagekitjs/core";
import type { CSSProperties, ReactNode } from "react";
import { MotionRuntime } from "./MotionRuntime";
import { cn, opts, toneClass, toneOptions, type Tone } from "./util";

export type FontPair = "system" | "serif-headings" | "serif" | "mono-headings";
const fontPairs: Record<FontPair, Record<string, string>> = {
  system: {},
  "serif-headings": { "--pagekit-font-heading": "var(--pagekit-font-serif)" },
  serif: { "--pagekit-font-sans": "var(--pagekit-font-serif)", "--pagekit-font-heading": "var(--pagekit-font-serif)" },
  "mono-headings": { "--pagekit-font-heading": "var(--pagekit-font-mono)" },
};
type Width = "md" | "lg" | "xl" | "full";
const maxW: Record<Width, string> = { md: "max-w-pk-md", lg: "max-w-pk-lg", xl: "max-w-pk-xl", full: "max-w-none" };

export interface TokenOverride { token: string; value: string }

export interface PagekitRootProps {
  children?: ReactNode;
  theme?: "light" | "dark";
  fontPair?: FontPair;
  maxWidth?: Width;
  background?: Tone;
  /** `--pagekit-*` overrides (other names are ignored). */
  tokens?: TokenOverride[] | Record<string, string>;
  className?: string;
  /** Site theme (theme builder): its variables for the current mode; page `tokens` still win. */
  siteTheme?: Theme | null;
  /**
   * Variables from a `ThemeAdapter`. When set, they replace `themeVars(siteTheme)` (the adapter already
   * decided the mapping). Page `tokens` still win.
   */
  variables?: Record<string, string>;
  /** CSS from `ThemeAdapter.canvasStyles`, injected for the editor canvas and the public page. */
  canvasCss?: string;
  /** Fill the viewport (the editor canvas sets this so the page surface covers the whole iframe). */
  fill?: boolean;
}

/** Only `--pagekit-*` custom properties with a simple value are applied (no `;`/`{` injection). */
export function tokenStyle(tokens: PagekitRootProps["tokens"]): Record<string, string> {
  const entries = Array.isArray(tokens) ? tokens.map((t) => [t.token, t.value] as const) : Object.entries(tokens ?? {});
  const out: Record<string, string> = {};
  for (const [k, v] of entries) if (/^--pagekit-[\w-]+$/.test(k ?? "") && typeof v === "string" && v && !/[;{}]/.test(v)) out[k] = v;
  return out;
}

/**
 * The `.pagekit__root` wrapper. Scoped block CSS only matches inside it: in Puck's iframe, the editor preview
 * and on public pages (roadmap §13.4). Custom roots MUST render this.
 */
export function PagekitRoot({ children, theme = "light", fontPair = "system", maxWidth = "full", background = "bg", tokens, className, fill, siteTheme, variables, canvasCss }: PagekitRootProps) {
  const style = { ...(variables ? variables : siteTheme ? themeVars(siteTheme, theme) : {}), ...fontPairs[fontPair], ...tokenStyle(tokens) } as CSSProperties;
  const css = canvasCss?.replace(/<\/style/gi, "");
  return (
    // Utilities can't style the scope element itself (prefixwrap emits `.pagekit__root .x`), so the page surface
    // is an inner element; the root only carries the scope class, theme and token variables.
    <div className={cn(PAGEKIT_SCOPE_CLASS, className)} data-pk-root="" data-theme={theme} style={style}>
      {css ? <style data-pk-canvas-theme="">{css}</style> : null}
      <div data-pk-page="" className={cn(fill ? "min-h-screen" : "min-h-full", "font-pk-sans text-[length:var(--pagekit-text-base,1rem)] antialiased", toneClass[background] || "text-pk-fg")}>
        <div className={cn("mx-auto w-full", maxW[maxWidth])}>{children}</div>
      </div>
      <MotionRuntime />
    </div>
  );
}

export interface PageRootProps extends Omit<PagekitRootProps, "tokens" | "className"> {
  title?: string;
  tokens?: TokenOverride[];
}

/** Root preset (`createPagekit({ root: pageRoot })`): page title + theme, fonts, width, background, token overrides. */
export const pageRoot = {
  /** Renders `.pagekit__root` itself, so `PageRender` doesn't wrap again. */
  [RENDERS_SCOPE]: true,
  fields: {
    title: { type: "text" as const, label: "Page title" },
    theme: { type: "radio" as const, options: [{ label: "Light", value: "light" }, { label: "Dark", value: "dark" }] },
    fontPair: { type: "select" as const, label: "Fonts", options: opts<FontPair>(["system", "System"], ["serif-headings", "Serif headings"], ["serif", "Serif"], ["mono-headings", "Mono headings"]) },
    maxWidth: { type: "select" as const, label: "Max width", options: opts<Width>(["md", "M"], ["lg", "L"], ["xl", "XL"], ["full", "Full"]) },
    background: { type: "select" as const, options: toneOptions.filter((o) => o.value !== "none") },
    tokens: {
      type: "array" as const,
      label: "Token overrides",
      arrayFields: { token: { type: "text" as const, label: "Token (--pagekit-…)" }, value: { type: "text" as const } },
      defaultItemProps: { token: "--pagekit-color-primary", value: "" },
      getItemSummary: (t: Partial<TokenOverride>) => t?.token || "Token",
    },
  },
  defaultProps: { title: "", theme: "light" as const, fontPair: "system" as const, maxWidth: "full" as const, background: "bg" as const, tokens: [] },
  render: ({ children, title: _t, ...p }: PageRootProps & { children?: ReactNode; puck?: unknown; editMode?: boolean }) => {
    const { puck, editMode: _e, ...rest } = p as PageRootProps & { puck?: { isEditing?: boolean; metadata?: { pagekitTheme?: Theme | null; pagekitPreviewMode?: "light" | "dark" | null; pagekitTokens?: Record<string, string>; pagekitAdapters?: PagekitAdapters } }; editMode?: boolean };
    // The site theme arrives as render metadata (`<PageRender siteTheme>`, the editor's Theme tab, which can also
    // preview the other colour mode while editing). A ThemeAdapter, when present, maps that document onto host tokens.
    const md = puck?.metadata;
    const theme = (puck?.isEditing && md?.pagekitPreviewMode) || rest.theme;
    const siteTheme = md?.pagekitTheme ?? null;
    const adapter = md?.pagekitAdapters?.theme;
    const mode = theme === "dark" ? "dark" : "light";
    const variables = siteTheme && adapter ? adapter.tokens(siteTheme, mode) : undefined;
    const canvasCss = siteTheme && adapter?.canvasStyles ? adapter.canvasStyles(siteTheme, mode) : undefined;
    const adapterClass = siteTheme && adapter?.className ? adapter.className(siteTheme, mode) : undefined;
    // Kit-level token overrides (createPagekit({ theme: { tokens } })) arrive from PageRender; page tokens win.
    const tokens = md?.pagekitTokens ? { ...md.pagekitTokens, ...tokenStyle(rest.tokens) } : rest.tokens;
    return <PagekitRoot {...rest} tokens={tokens} {...(theme ? { theme } : {})} siteTheme={siteTheme} {...(variables ? { variables } : {})} {...(canvasCss ? { canvasCss } : {})} {...(adapterClass ? { className: adapterClass } : {})} fill={!!puck?.isEditing}>{children}</PagekitRoot>;
  },
};
